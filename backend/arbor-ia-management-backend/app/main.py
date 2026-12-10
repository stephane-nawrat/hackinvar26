import logging

from fastapi import FastAPI, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware

from sqlalchemy import text
from sqlalchemy.orm import Session
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.core.database import get_db
from app.api.trees import router as trees_router
from app.api.analyses import router as analyses_router
from app.api.photos import router as photos_router
from app.api.map import router as map_router
from app.api.interventions import router as interventions_router

import app.models


logger = logging.getLogger(__name__)


app = FastAPI(
    title=settings.APP_NAME,
    description=(
        "API de gestion des arbres, "
        "des analyses sanitaires et de la cartographie."
    ),
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"]
)
app.include_router(trees_router)
app.include_router(photos_router)
app.include_router(analyses_router)
app.include_router(map_router)
app.include_router(interventions_router)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5500",
        "http://127.0.0.1:5500",
        "http://localhost:4200",
        "http://localhost:8100"
    ],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"]
)


@app.get("/")
def root():

    return {
        "application": settings.APP_NAME,
        "environment": settings.APP_ENV,
        "status": "running"
    }


@app.get("/health")
def health(db: Session = Depends(get_db)):

    try:

        db.execute(text("SELECT 1"))

        return {
            "status": "healthy",
            "database": "connected"
        }

    except Exception:

        logger.exception("Connexion PostgreSQL impossible")

        raise HTTPException(
            status_code=503,
            detail="Database unavailable"
        )