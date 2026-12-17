"""Weather Advisory Widget powered by Open-Meteo."""
import json
import math
from urllib.parse import urlencode
from urllib.request import urlopen
from flask import Blueprint, request
from errors import ApiError
from helpers import reply

bp = Blueprint("weather", __name__)

@bp.get("")
def forecast():
    try:
        lat = float(request.args.get("latitude", ""))
        lon = float(request.args.get("longitude", ""))

        if not math.isfinite(lat) or not math.isfinite(lon):
            raise ValueError()

        if not (20 <= lat <= 27 and 88 <= lon <= 93):
            raise ValueError()

    except (ValueError, TypeError):
        raise ApiError(400, "Valid Bangladesh coordinates are required")

    params = {
        "latitude": lat,
        "longitude": lon,
        "current": "temperature_2m,relative_humidity_2m,weather_code",
        "daily": "temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code",
        "timezone": "Asia/Dhaka",
        "forecast_days": 7
    }

    url = "https://api.open-meteo.com/v1/forecast?" + urlencode(params)

    try:
        with urlopen(url, timeout=10) as response:
            data = json.load(response)

        if "current" not in data or "daily" not in data:
            raise ValueError("Incomplete forecast")

    except Exception:
        raise ApiError(503, "Weather forecast temporarily unavailable")

    return reply(
        source="Open-Meteo",
        weather=data
    )
