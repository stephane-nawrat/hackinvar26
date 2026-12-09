from fastapi import FastAPI
from app.api.weather import router as weather_router

from app.core.config import settings
from app.api.analysis import router as analysis_router


app = FastAPI(
    title=settings.APP_NAME,
    description=(
        "Assistant intelligent de santé arboricole "
        "pour les espaces verts de Sainte-Maxime."
    ),
    version="0.1.0"
)


app.include_router(analysis_router)
app.include_router(weather_router)


@app.get("/")
def root():

    return {
        "application": settings.APP_NAME,
        "environment": settings.APP_ENV,
        "status": "running"
    }


@app.get("/health")
def health():

    return {
        "status": "healthy"
    }