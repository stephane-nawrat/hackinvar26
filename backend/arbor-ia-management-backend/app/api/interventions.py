from uuid import UUID

from fastapi import (
    APIRouter,
    Depends,
    Query
)

from sqlalchemy.orm import Session

from app.core.database import get_db

from app.schemas.intervention import (
    InterventionCreate,
    InterventionUpdate,
    InterventionResponse,
    InterventionStatus
)

from app.services import intervention_service


router = APIRouter(
    prefix="/api",
    tags=["Interventions"]
)


@router.post(
    "/trees/{tree_id}/interventions",
    response_model=InterventionResponse,
    status_code=201
)
def create_intervention(

    tree_id: UUID,

    request: InterventionCreate,

    db: Session = Depends(get_db)

):

    return intervention_service.register_intervention(
        db,
        tree_id,
        request
    )


@router.get(
    "/trees/{tree_id}/interventions",
    response_model=list[InterventionResponse]
)
def list_interventions(

    tree_id: UUID,

    status: InterventionStatus | None = None,

    skip: int = Query(0, ge=0),

    limit: int = Query(100, ge=1, le=500),

    db: Session = Depends(get_db)

):

    return intervention_service.list_tree_interventions(
        db=db,
        tree_id=tree_id,
        status=status,
        skip=skip,
        limit=limit
    )


@router.get(
    "/interventions/{intervention_id}",
    response_model=InterventionResponse
)
def get_intervention(

    intervention_id: UUID,

    db: Session = Depends(get_db)

):

    return intervention_service.get_intervention(
        db,
        intervention_id
    )


@router.patch(
    "/interventions/{intervention_id}",
    response_model=InterventionResponse
)
def update_intervention(

    intervention_id: UUID,

    request: InterventionUpdate,

    db: Session = Depends(get_db)

):

    return intervention_service.modify_intervention(
        db,
        intervention_id,
        request
    )