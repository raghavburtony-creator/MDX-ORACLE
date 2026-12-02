"""Read-only regional Earth-observation context. Never used for treatment decisions."""
from __future__ import annotations

from calendar import monthrange
from datetime import date, datetime, timedelta, timezone
import logging
import math

from fastapi import APIRouter, Request

from backend.providers.nasa_earth_observations import NasaGpmProvider, NasaGpmDataset

router = APIRouter()
logger = logging.getLogger(__name__)
DISPLAY_DAYS = 365
BASELINE_YEARS = 5
MIN_BASELINE_YEARS = 3


def _cache(pool, dataset: NasaGpmDataset) -> None:
    if pool is None:
        return
    sql = """MERGE INTO env_observations target
      USING (SELECT :locality locality, :observed_at observed_at, :source_id source_id,
                    :metric metric, :value value, :unit unit, :quality quality,
                    :location_precision location_precision, :retrieved_at retrieved_at,
                    :spatial_resolution spatial_resolution FROM dual) source
      ON (target.locality = source.locality AND target.observed_at = source.observed_at
          AND target.source_id = source.source_id AND target.metric = source.metric)
      WHEN MATCHED THEN UPDATE SET target.value=source.value, target.unit=source.unit,
          target.quality=source.quality, target.location_precision=source.location_precision,
          target.retrieved_at=source.retrieved_at, target.spatial_resolution=source.spatial_resolution
      WHEN NOT MATCHED THEN INSERT (locality, observed_at, source_id, metric, value, unit, quality,
          location_precision, retrieved_at, spatial_resolution)
          VALUES (source.locality, source.observed_at, source.source_id, source.metric, source.value,
          source.unit, source.quality, source.location_precision, source.retrieved_at, source.spatial_resolution)"""
    with pool.acquire() as connection:
        with connection.cursor() as cursor:
            for item in dataset.observations:
                cursor.execute(sql, {
                    "locality": item.locality, "observed_at": item.observed_at,
                    "source_id": item.source_id, "metric": item.metric, "value": item.value,
                    "unit": item.unit, "quality": item.quality,
                    "location_precision": item.location_precision,
                    "retrieved_at": item.retrieved_at,
                    "spatial_resolution": item.spatial_resolution,
                })
        connection.commit()


def _percentile(values: list[float], fraction: float) -> float:
    ordered = sorted(values)
    position = (len(ordered) - 1) * fraction
    lower = math.floor(position)
    upper = math.ceil(position)
    if lower == upper:
        return ordered[lower]
    return ordered[lower] + (ordered[upper] - ordered[lower]) * (position - lower)


def _monthly_comparison(values: dict[date, float | None], through: date) -> list[dict]:
    first_baseline_year = through.year - BASELINE_YEARS
    result = []
    for month in range(1, 13):
        baseline = []
        for year in range(first_baseline_year, through.year):
            days = monthrange(year, month)[1]
            readings = [
                values.get(date(year, month, day))
                for day in range(1, days + 1)
            ]
            valid = [value for value in readings if value is not None]
            if len(valid) >= math.ceil(days * 0.9):
                baseline.append(sum(valid))
        month_days = monthrange(through.year, month)[1]
        if month < through.month:
            current_days = month_days
        elif month == through.month:
            current_days = through.day
        else:
            current_days = 0
        current_values = [
            values.get(date(through.year, month, day))
            for day in range(1, current_days + 1)
        ] if current_days else []
        current_valid = [value for value in current_values if value is not None]
        current_total = None
        if current_days == month_days and len(current_valid) >= math.ceil(month_days * 0.9):
            current_total = round(sum(current_valid), 2)

        adequate = len(baseline) >= MIN_BASELINE_YEARS
        median = _percentile(baseline, 0.5) if adequate else None
        anomaly = round(current_total - median, 2) if current_total is not None and median is not None else None
        anomaly_pct = round((anomaly / median) * 100, 1) if anomaly is not None and median not in (None, 0) else None
        result.append({
            "month": month,
            "label": date(2000, month, 1).strftime("%b"),
            "q1_mm": round(_percentile(baseline, 0.25), 2) if adequate else None,
            "median_mm": round(median, 2) if median is not None else None,
            "q3_mm": round(_percentile(baseline, 0.75), 2) if adequate else None,
            "current_total_mm": current_total,
            "anomaly_mm": anomaly,
            "anomaly_pct": anomaly_pct,
            "baseline_years": len(baseline),
            "baseline_start_year": first_baseline_year,
            "baseline_end_year": through.year - 1,
            "baseline_method": "monthly totals; median and interquartile range; only months with at least 90% daily coverage",
        })
    return result


def _available(dataset: NasaGpmDataset, today: date) -> dict:
    by_day = {item.observed_at.date(): item.value for item in dataset.observations}
    through = max(by_day)
    start = through - timedelta(days=DISPLAY_DAYS - 1)
    expected = DISPLAY_DAYS
    calendar = []
    available = 0
    for offset in range(DISPLAY_DAYS):
        day = start + timedelta(days=offset)
        value = by_day.get(day)
        if value is not None:
            available += 1
        calendar.append({
            "date": day.isoformat(),
            "value": round(value, 2) if value is not None else None,
            "status": "ESTIMATED" if value is not None else "MISSING",
        })
    coverage = round(available / expected * 100, 1)
    age_days = (today - through).days
    state = "AVAILABLE" if age_days <= 2 else "DELAYED"
    return {
        "status": state,
        "location_label": dataset.locality,
        "context_label": "Regional context — not a field measurement",
        "period": {"start": start.isoformat(), "end": through.isoformat()},
        "latest_observation_at": through.isoformat(),
        "retrieved_at": dataset.retrieved_at.isoformat(),
        "quality": "ESTIMATED",
        "source": dataset.source,
        "metric": "PRECIPITATION",
        "unit": "mm/day",
        "coverage": {
            "expected_days": expected,
            "available_days": available,
            "completeness_pct": coverage,
            "missing_days": expected - available,
        },
        "calendar": calendar,
        "monthly_comparison": _monthly_comparison(by_day, through),
        "baseline_note": "Seasonal comparisons are hidden until at least three prior years have adequate daily coverage.",
    }


@router.get("/api/environment/context")
def regional_environment_context(request: Request):
    """One configured GPM reference grid, with explicit provenance and missing-data states."""
    try:
        dataset = NasaGpmProvider().fetch()
        try:
            _cache(getattr(request.app.state, "pool", None), dataset)
        except Exception as error:
            logger.warning("NASA observation cache write failed (%s).", type(error).__name__)
        return _available(dataset, datetime.now(timezone.utc).date())
    except Exception as error:
        # Never log the upstream response or bearer token; keep only the exception class.
        logger.warning("NASA environmental context unavailable (%s).", type(error).__name__)
        return {
            "status": "UNAVAILABLE",
            "context_label": "Regional context — not a field measurement",
            "quality": "ESTIMATED",
            "source": {
                "id": "NASA_GPM_IMERG_EARLY",
                "name": "NASA GPM IMERG Early",
                "product": "GPM_3IMERGDE_07_precipitation",
                "version": "V07",
                "url": "https://gpm.nasa.gov/data/imerg",
                "unit": "mm/day",
                "spatial_resolution": "0.1° (~10 km)",
                "latency_target": "~4 hours",
            },
            "calendar": [],
            "monthly_comparison": [],
            "coverage": {"expected_days": 0, "available_days": 0, "completeness_pct": 0, "missing_days": 0},
        }
