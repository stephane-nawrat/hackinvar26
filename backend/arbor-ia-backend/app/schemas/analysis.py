from pydantic import BaseModel

from app.schemas.vision import VisionAnalysis
from app.schemas.diagnosis import Diagnosis


class AnalysisResponse(BaseModel):

    vision: VisionAnalysis
    diagnosis: Diagnosis