from datetime import datetime, timezone
from statistics import mean

import httpx

from app.core.config import settings
from app.schemas.weather import WeatherData


def aggregate(values, operation):

    if not values or any(v is None for v in values):
        return None

    return round(operation(values), 2)


async def get_weather(
    latitude: float,
    longitude: float
) -> WeatherData:

    params = {
        "latitude": latitude,
        "longitude": longitude,

        "daily": ",".join([
            "temperature_2m_mean",
            "temperature_2m_max",
            "rain_sum"
        ]),

        "hourly": ",".join([
            "relative_humidity_2m",
            "soil_moisture_0_to_1cm"
        ]),

        "past_days": 30,
        "forecast_days": 8,
        "timezone": "GMT"
    }

    async with httpx.AsyncClient(
        timeout=20.0
    ) as client:

        response = await client.get(
            settings.WEATHER_API_URL,
            params=params
        )

        response.raise_for_status()

        data = response.json()

    daily = data["daily"]
    hourly = data["hourly"]

    # 30 jours passés, sans aujourd'hui
    past_30d = slice(0, 30)

    # 7 derniers jours complets
    past_7d = slice(23, 30)

    # 7 prochains jours, sans aujourd'hui
    future_7d = slice(31, 38)

    # 7 derniers jours en heures
    past_hours = slice(23 * 24, 30 * 24)

    rainfall = daily["rain_sum"][past_7d]

    dry_days = (
        sum(1 for value in rainfall if value < 1)
        if rainfall and all(v is not None for v in rainfall)
        else None
    )

    return WeatherData(

        latitude=latitude,
        longitude=longitude,

        temperature_avg_7d=aggregate(
            daily["temperature_2m_mean"][past_7d],
            mean
        ),

        temperature_max_7d=aggregate(
            daily["temperature_2m_max"][past_7d],
            max
        ),

        rainfall_7d=aggregate(
            rainfall,
            sum
        ),

        rainfall_30d=aggregate(
            daily["rain_sum"][past_30d],
            sum
        ),

        humidity_avg_7d=aggregate(
            hourly["relative_humidity_2m"][past_hours],
            mean
        ),

        dry_days_7d=dry_days,

        soil_moisture=aggregate(
            hourly["soil_moisture_0_to_1cm"][past_hours],
            mean
        ),

        forecast_temperature_max_7d=aggregate(
            daily["temperature_2m_max"][future_7d],
            max
        ),

        forecast_rainfall_7d=aggregate(
            daily["rain_sum"][future_7d],
            sum
        ),

        retrieved_at=datetime.now(timezone.utc)
    )