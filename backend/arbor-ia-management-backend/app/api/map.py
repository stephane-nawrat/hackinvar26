from typing import Literal

from fastapi import (
    APIRouter,
    Depends,
    Query
)

from sqlalchemy.orm import Session

from app.core.database import get_db
from app.schemas.map import TreeMapResponse
from app.services.map_service import get_tree_map


router = APIRouter(
    prefix="/api/map",
    tags=["Map"]
)


@router.get(
    "/trees",
    response_model=TreeMapResponse
)
def list_map_trees(

    urgency: Literal[
        "green",
        "orange",
        "red",
        "unknown"
    ] | None = None,

    species: str | None = Query(
        default=None,
        max_length=255
    ),

    db: Session = Depends(get_db)

):

    return get_tree_map(
        db=db,
        urgency=urgency,
        species=species
    )