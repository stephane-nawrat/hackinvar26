from pydantic import BaseModel

from app.schemas.vision import VisionAnalysis
from app.schemas.diagnosis import Diagnosis
from app.schemas.weather import WeatherData
from app.schemas.prediction import PredictionResult
from app.schemas.decision import DecisionResult


class Location(BaseModel):

    latitude: float
    longitude: float


class AnalysisResponse(BaseModel):

    location: Location

    vision: VisionAnalysis

    diagnosis: Diagnosis

    weather: WeatherData | None

    prediction: PredictionResult

    decision: DecisionResult | None = None

    warnings: list[str]