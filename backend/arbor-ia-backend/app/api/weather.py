import httpx

from fastapi import APIRouter, HTTPException, Query

from app.schemas.weather import WeatherData
from app.services.weather_service import get_weather


router = APIRouter(
    prefix="/api/weather",
    tags=["Weather"]
)


@router.get("", response_model=WeatherData)
async def weather(

    latitude: float = Query(ge=-90, le=90),
    longitude: float = Query(ge=-180, le=180)

):

    try:

        return await get_weather(
            latitude,
            longitude
        )

    except (httpx.HTTPError, KeyError, ValueError):

        raise HTTPException(
            status_code=502,
            detail="Impossible de récupérer les données météo."
        )