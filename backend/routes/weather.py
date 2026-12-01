"""Public, non-personal weather context. It never produces agronomic advice."""
from datetime import datetime, timezone
import logging

from fastapi import APIRouter, HTTPException, Query, Request

from backend.providers.open_meteo import OpenMeteoProvider

router = APIRouter()
FRESHNESS_SECONDS = 3 * 60 * 60
logger = logging.getLogger(__name__)


def _cache(pool, snapshot):
    if pool is None:
        return
    sql = """MERGE INTO env_observations target
      USING (SELECT :locality locality, :observed_at observed_at, :source_id source_id,
                    :metric metric, :value value, :unit unit, :quality quality,
                    :location_precision location_precision FROM dual) source
      ON (target.locality = source.locality AND target.observed_at = source.observed_at
          AND target.source_id = source.source_id AND target.metric = source.metric)
      WHEN MATCHED THEN UPDATE SET target.value=source.value, target.unit=source.unit,
          target.quality=source.quality, target.location_precision=source.location_precision
      WHEN NOT MATCHED THEN INSERT (locality, observed_at, source_id, metric, value, unit, quality, location_precision)
          VALUES (source.locality, source.observed_at, source.source_id, source.metric, source.value, source.unit, source.quality, source.location_precision)"""
    with pool.acquire() as connection:
        with connection.cursor() as cursor:
            for item in snapshot.observations:
                cursor.execute(sql, {"locality": item.locality, "observed_at": item.observed_at,
                    "source_id": item.source_id, "metric": item.metric, "value": item.value,
                    "unit": item.unit, "quality": item.quality, "location_precision": item.location_precision})
        connection.commit()


def _history(pool, locality, days):
    if pool is None:
        return []
    sql = """SELECT observed_at, metric, value, unit, quality FROM env_observations
             WHERE locality=:locality AND source_id='OPEN_METEO'
               AND observed_at >= SYSTIMESTAMP - NUMTODSINTERVAL(:days, 'DAY')
             ORDER BY observed_at, metric"""
    with pool.acquire() as connection:
        with connection.cursor() as cursor:
            cursor.execute(sql, {"locality": locality, "days": days})
            return [{"observed_at": row[0].isoformat(), "metric": row[1], "value": float(row[2]), "unit": row[3], "quality": row[4]} for row in cursor.fetchall()]


@router.get("/api/weather")
def get_weather(request: Request):
    """Return fresh current conditions and a short forecast; stale/provider errors are 503."""
    try:
        snapshot = OpenMeteoProvider().weather()
        age = (datetime.now(timezone.utc) - snapshot.observed_at).total_seconds()
        if age < -300 or age > FRESHNESS_SECONDS:
            raise HTTPException(503, "Weather context is temporarily unavailable.")
    except HTTPException:
        raise
    except Exception as error:
        logger.warning("Weather provider unavailable (%s).", type(error).__name__)
        raise HTTPException(503, "Weather context is temporarily unavailable.") from None

    # Oracle is a best-effort history cache: a write failure must not hide fresh data.
    try:
        _cache(getattr(request.app.state, "pool", None), snapshot)
    except Exception as error:
        logger.warning("Weather cache write failed (%s).", type(error).__name__)

    return {
        "location_label": snapshot.locality,
        "observed_at": snapshot.observed_at.isoformat(),
        "current": {**snapshot.current, "condition": None},
        "forecast": snapshot.forecast[:3],
        "source": {"name": snapshot.source_name, "url": snapshot.source_url},
        "context_label": "Context",
    }


@router.get("/api/weather/history")
def weather_history(request: Request, days: int = Query(default=7, ge=1, le=30)):
    """Read cached observations only; history is not presented as a forecast or causal signal."""
    try:
        locality = OpenMeteoProvider().locality
        if not locality:
            raise HTTPException(503, "Weather context is temporarily unavailable.")
        return {"location_label": locality, "days": days,
                "observations": _history(getattr(request.app.state, "pool", None), locality, days),
                "context_label": "Context"}
    except HTTPException:
        raise
    except Exception as error:
        logger.warning("Weather history unavailable (%s).", type(error).__name__)
        raise HTTPException(503, "Weather context is temporarily unavailable.") from None
