from fastapi import FastAPI

from app.core.config import settings

from app.api.analysis import router as analysis_router
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(

    title=settings.APP_NAME,

    description=(
        "Assistant intelligent d'analyse et "
        "de prédiction sanitaire arboricole."
    ),

    version="1.0.0"
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "*"
    ],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"]
)

app.include_router(analysis_router)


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