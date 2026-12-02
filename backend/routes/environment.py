"""Read-only regional Earth-observation context. Never used for treatment decisions."""
from __future__ import annotations

from calendar import monthrange
from datetime import date, datetime, timedelta, timezone
import logging
import math

from fastapi import APIRouter, Request

from backend.providers.environment import EnvironmentalObservation
from backend.providers.nasa_earth_observations import (
    LATENCY_TARGET, PRODUCT, SOURCE_ID, SOURCE_NAME, SOURCE_URL, SPATIAL_RESOLUTION,
    UNIT, VERSION, NasaGpmProvider, NasaGpmDataset,
)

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




def _cached_dataset(pool, provider: NasaGpmProvider, now: datetime) -> NasaGpmDataset | None:
    """Reuse the most recent validated NASA batch for 12 hours; no stale fallback."""
    if pool is None or not provider.token or not provider.locality:
        return None
    try:
        with pool.acquire() as connection, connection.cursor() as cursor:
            cursor.execute(
                """SELECT MAX(retrieved_at) FROM env_observations
                   WHERE locality=:locality AND source_id=:source_id
                     AND metric='PRECIPITATION' AND retrieved_at IS NOT NULL""",
                {"locality": provider.locality, "source_id": SOURCE_ID},
            )
            latest_row = cursor.fetchone()
            latest_retrieval = latest_row[0] if latest_row else None
            if latest_retrieval is None:
                return None
            if latest_retrieval.tzinfo is None:
                latest_retrieval = latest_retrieval.replace(tzinfo=timezone.utc)
            if now - latest_retrieval > timedelta(hours=12) or latest_retrieval > now + timedelta(minutes=5):
                return None
            cursor.execute(
                """SELECT observed_at, value, unit, quality, location_precision,
                          retrieved_at, spatial_resolution
                   FROM env_observations
                   WHERE locality=:locality AND source_id=:source_id
                     AND metric='PRECIPITATION' AND retrieved_at=:retrieved_at
                   ORDER BY observed_at""",
                {"locality": provider.locality, "source_id": SOURCE_ID,
                 "retrieved_at": latest_row[0]},
            )
            rows = cursor.fetchall()
    except Exception as error:
        logger.warning("NASA observation cache read failed (%s).", type(error).__name__)
        return None
    if not rows:
        return None
    observations = []
    for row in rows:
        observed_at, value, unit, quality, precision, retrieved_at, resolution = row
        if unit != UNIT or quality != "ESTIMATED" or resolution != SPATIAL_RESOLUTION:
            continue
        if observed_at.tzinfo is None:
            observed_at = observed_at.replace(tzinfo=timezone.utc)
        if retrieved_at.tzinfo is None:
            retrieved_at = retrieved_at.replace(tzinfo=timezone.utc)
        observations.append(EnvironmentalObservation(
            locality=provider.locality,
            observed_at=observed_at,
            source_id=SOURCE_ID,
            metric="PRECIPITATION",
            value=float(value),
            unit=unit,
            quality=quality,
            location_precision=precision,
            location_scope="REGIONAL_GRID",
            retrieved_at=retrieved_at,
            spatial_resolution=resolution,
        ))
    if not observations:
        return None
    try:
        latitude, longitude = float(provider.latitude), float(provider.longitude)
    except (TypeError, ValueError):
        return None
    return NasaGpmDataset(
        locality=provider.locality,
        latitude=latitude,
        longitude=longitude,
        retrieved_at=latest_retrieval,
        observations=observations,
        source={
            "id": SOURCE_ID, "name": SOURCE_NAME, "product": PRODUCT,
            "version": VERSION, "url": SOURCE_URL, "unit": UNIT,
            "spatial_resolution": SPATIAL_RESOLUTION, "latency_target": LATENCY_TARGET,
        },
    )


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


def _available(dataset: NasaGpmDataset, now: datetime) -> dict:
    by_day = {item.observed_at.date(): item.value for item in dataset.observations}
    # The display window follows the expected data period, not the last valid
    # reading. This keeps trailing gaps visible instead of silently hiding delays.
    through = now.astimezone(timezone.utc).date() - timedelta(days=1)
    latest_observation = max((day for day, value in by_day.items() if value is not None), default=None)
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
    age_days = (now.astimezone(timezone.utc).date() - latest_observation).days if latest_observation else DISPLAY_DAYS
    retrieval_age = now - dataset.retrieved_at
    state = "AVAILABLE" if 0 <= age_days <= 2 and timedelta(0) <= retrieval_age <= timedelta(hours=24) else "DELAYED"
    return {
        "status": state,
        "location_label": dataset.locality,
        "context_label": "Regional context — not a field measurement",
        "period": {"start": start.isoformat(), "end": through.isoformat()},
        "latest_observation_at": latest_observation.isoformat() if latest_observation else None,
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
        "monthly_comparison": _monthly_comparison({day: value for day, value in by_day.items() if day <= through}, through),
        "baseline_note": "Seasonal comparisons are hidden until at least three prior years have adequate daily coverage.",
    }


@router.get("/api/environment/context")
def regional_environment_context(request: Request):
    """One configured GPM reference grid, with explicit provenance and missing-data states."""
    try:
        provider = NasaGpmProvider()
        now = datetime.now(timezone.utc)
        pool = getattr(request.app.state, "pool", None)
        dataset = _cached_dataset(pool, provider, now)
        if dataset is None:
            dataset = provider.fetch()
            try:
                _cache(pool, dataset)
            except Exception as error:
                logger.warning("NASA observation cache write failed (%s).", type(error).__name__)
        return _available(dataset, now)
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
