from datetime import datetime

from pydantic import BaseModel


class WeatherData(BaseModel):

    latitude: float
    longitude: float

    temperature_avg_7d: float | None
    temperature_max_7d: float | None

    rainfall_7d: float | None
    rainfall_30d: float | None

    humidity_avg_7d: float | None
    dry_days_7d: int | None

    soil_moisture: float | None

    forecast_temperature_max_7d: float | None
    forecast_rainfall_7d: float | None

    retrieved_at: datetime

    source: str = "Open-Meteo"