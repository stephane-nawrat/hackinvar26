from uuid import UUID

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Query
)
from app.schemas.tree import TreeUpdate
from sqlalchemy.orm import Session

from app.core.database import get_db

from app.schemas.tree import (
    TreeCreate,
    TreeResponse,
    TreeCreatedResponse,
    TreeDetailResponse
)

from app.schemas.analysis import (
    AnalysisCreate,
    AnalysisResponse
)

from app.services import (
    tree_service,
    analysis_service
)

from app.repositories import (
    tree_repository,
    analysis_repository
)


router = APIRouter(
    prefix="/api/trees",
    tags=["Trees"]
)


@router.post(
    "",
    response_model=TreeCreatedResponse,
    status_code=201
)
def create_tree(
    request: TreeCreate,
    db: Session = Depends(get_db)
):

    return tree_service.register_tree(
        db,
        request
    )


@router.get(
    "",
    response_model=list[TreeResponse]
)
def list_trees(

    skip: int = Query(0, ge=0),

    limit: int = Query(100, ge=1, le=500),

    db: Session = Depends(get_db)

):

    return tree_repository.get_all_trees(
        db,
        skip,
        limit
    )


@router.get(
    "/{tree_id}",
    response_model=TreeDetailResponse
)
def get_tree(

    tree_id: UUID,

    db: Session = Depends(get_db)

):

    return tree_service.get_tree_details(
        db,
        tree_id
    )


@router.post(
    "/{tree_id}/analyses",
    response_model=AnalysisResponse,
    status_code=201
)
def create_analysis(

    tree_id: UUID,

    request: AnalysisCreate,

    db: Session = Depends(get_db)

):

    return analysis_service.register_analysis(
        db,
        tree_id,
        request
    )


@router.get(
    "/{tree_id}/analyses",
    response_model=list[AnalysisResponse]
)
def get_tree_analyses(

    tree_id: UUID,

    skip: int = Query(0, ge=0),

    limit: int = Query(100, ge=1, le=500),

    db: Session = Depends(get_db)

):

    tree = tree_repository.get_tree_by_id(
        db,
        tree_id
    )

    if tree is None:

        raise HTTPException(
            status_code=404,
            detail="Arbre introuvable."
        )

    return analysis_repository.get_analyses_by_tree(
        db,
        tree_id,
        skip,
        limit
    )

@router.patch(
    "/{tree_id}",
    response_model=TreeResponse
)
def update_tree(
    tree_id: UUID,
    request: TreeUpdate,
    db: Session = Depends(get_db)
):

    return tree_service.modify_tree(
        db,
        tree_id,
        request
    )


@router.delete(
    "/{tree_id}",
    response_model=TreeResponse
)
def archive_tree(
    tree_id: UUID,
    db: Session = Depends(get_db)
):

    return tree_service.set_tree_archived(
        db,
        tree_id,
        True
    )


@router.patch(
    "/{tree_id}/restore",
    response_model=TreeResponse
)
def restore_tree(
    tree_id: UUID,
    db: Session = Depends(get_db)
):

    return tree_service.set_tree_archived(
        db,
        tree_id,
        False
    )