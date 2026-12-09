from fastapi import APIRouter, HTTPException

from app.schemas.prediction import (
    PredictionFeatures,
    PredictionResult
)

from app.services.prediction_service import (
    predict_degradation
)


router = APIRouter(
    prefix="/api/prediction",
    tags=["Prediction"]
)


@router.post("", response_model=PredictionResult)
def predict(features: PredictionFeatures):

    try:

        return predict_degradation(features)

    except (FileNotFoundError, RuntimeError) as error:

        raise HTTPException(
            status_code=503,
            detail=str(error)
        )