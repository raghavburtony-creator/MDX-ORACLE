"""Open-Meteo adapter. Coordinates must be explicitly configured; never guessed."""
from datetime import datetime, timedelta, timezone
import json
import os
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from backend.providers.environment import EnvironmentalObservation, WeatherSnapshot

BASE_URL = "https://api.open-meteo.com/v1/forecast"
SOURCE_ID = "OPEN_METEO"
SOURCE_URL = "https://open-meteo.com/"


class OpenMeteoProvider:
    def __init__(self, *, latitude=None, longitude=None, locality=None, timeout=8):
        self.latitude = latitude if latitude is not None else os.getenv("WEATHER_LATITUDE")
        self.longitude = longitude if longitude is not None else os.getenv("WEATHER_LONGITUDE")
        self.locality = (locality if locality is not None else os.getenv("WEATHER_LOCALITY", "")).strip()
        self.timeout = timeout

    def weather(self):
        if not self.locality or self.latitude is None or self.longitude is None:
            raise RuntimeError("Weather location is not configured.")
        try:
            lat, lon = float(self.latitude), float(self.longitude)
        except (TypeError, ValueError):
            raise RuntimeError("Weather coordinates are invalid.") from None
        if not (-90 <= lat <= 90 and -180 <= lon <= 180):
            raise RuntimeError("Weather coordinates are invalid.")

        params = urlencode({
            "latitude": lat,
            "longitude": lon,
            "current": "temperature_2m,precipitation,relative_humidity_2m,wind_speed_10m",
            "hourly": "temperature_2m,precipitation,relative_humidity_2m,wind_speed_10m",
            "forecast_days": 2,
            "timezone": "auto",
            "wind_speed_unit": "ms",
        })
        request = Request(
            f"{BASE_URL}?{params}",
            headers={"Accept": "application/json", "User-Agent": "MDX-ORACLE/1.0"},
        )
        with urlopen(request, timeout=self.timeout) as response:
            payload = json.loads(response.read().decode("utf-8"))

        current = payload["current"]
        local_current = datetime.fromisoformat(current["time"])
        observed = local_current.replace(tzinfo=timezone.utc) - timedelta(
            seconds=int(payload.get("utc_offset_seconds", 0))
        )
        current_units = payload.get("current_units", {})
        values = {
            "temperature_c": _number(current.get("temperature_2m")),
            "precipitation_mm": _number(current.get("precipitation")),
            "humidity_pct": _number(current.get("relative_humidity_2m")),
            "wind_m_s": _wind_m_s(
                current.get("wind_speed_10m"),
                current_units.get("wind_speed_10m", "m/s"),
            ),
        }
        metrics = {
            "temperature_c": ("TEMPERATURE", "°C"),
            "precipitation_mm": ("PRECIPITATION", "mm"),
            "humidity_pct": ("HUMIDITY", "%"),
            "wind_m_s": ("WIND", "m/s"),
        }
        observations = [
            EnvironmentalObservation(
                self.locality, observed, SOURCE_ID, metrics[key][0],
                value, metrics[key][1], "OBSERVED", "LOCALITY", "LOCALITY",
            )
            for key, value in values.items()
            if value is not None
        ]

        hourly = payload.get("hourly", {})
        times = hourly.get("time", [])
        # Forecast from three hours after the current local observation,
        # then every three hours. Open-Meteo's array begins at local midnight.
        next_time = local_current + timedelta(hours=3)
        forecast = []
        for index, timestamp in enumerate(times):
            point_time = datetime.fromisoformat(timestamp)
            if point_time < next_time:
                continue
            hours_from_start = (point_time - next_time).total_seconds() / 3600
            if hours_from_start % 3:
                continue
            forecast.append({
                "label": point_time.strftime("%a %H:%M"),
                "temperature_c": _at(hourly, "temperature_2m", index),
                "precipitation_mm": _at(hourly, "precipitation", index),
            })
            if len(forecast) == 3:
                break

        return WeatherSnapshot(
            self.locality, observed, values, forecast, "Open-Meteo", SOURCE_URL, observations
        )


def _number(value):
    return float(value) if isinstance(value, (int, float)) else None


def _at(data, key, index):
    values = data.get(key, [])
    return _number(values[index]) if index < len(values) else None


def _wind_m_s(value, unit):
    if value is None:
        return None
    if not isinstance(value, (int, float)):
        return None
    if unit in {"km/h", "kmh"}:
        return float(value) / 3.6
    if unit in {"m/s", "ms"}:
        return float(value)
    raise ValueError("Unsupported wind speed unit.")
