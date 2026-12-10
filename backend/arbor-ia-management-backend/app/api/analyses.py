from uuid import UUID

from fastapi import (
    APIRouter,
    Depends,
    HTTPException
)

from sqlalchemy.orm import Session

from app.core.database import get_db

from app.schemas.analysis import AnalysisResponse

from app.repositories.analysis_repository import (
    get_analysis_by_id
)


router = APIRouter(
    prefix="/api/analyses",
    tags=["Analyses"]
)


@router.get(
    "/{analysis_id}",
    response_model=AnalysisResponse
)
def get_analysis(

    analysis_id: UUID,

    db: Session = Depends(get_db)

):

    analysis = get_analysis_by_id(
        db,
        analysis_id
    )

    if analysis is None:

        raise HTTPException(
            status_code=404,
            detail="Analyse introuvable."
        )

    return analysis