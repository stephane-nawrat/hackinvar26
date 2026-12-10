from datetime import datetime, timezone
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy.orm import Session
from app.schemas.tree import TreeUpdate
from app.schemas.tree import (
    TreeCreate,
    TreeResponse,
    TreeCreatedResponse,
    TreeDetailResponse
)

from app.schemas.analysis import AnalysisResponse

from app.repositories import (
    tree_repository,
    analysis_repository
)


def register_tree(
    db: Session,
    request: TreeCreate
) -> TreeCreatedResponse:

    data = request.analysis_data

    identification = data.vision.identification

    location = data.location

    decision = data.decision

    analyzed_at = (
        request.analyzed_at
        or datetime.now(timezone.utc)
    )

    try:

        tree = tree_repository.create_tree(

            db=db,

            common_name=identification.common_name,

            scientific_name=identification.scientific_name,

            family=identification.family,

            latitude=location.latitude,

            longitude=location.longitude

        )

        analysis = analysis_repository.create_analysis(

            db=db,

            tree_id=tree.id,

            analyzed_at=analyzed_at,

            health_status=(
                decision.health_status
                if decision else None
            ),

            urgency=(
                decision.urgency
                if decision else None
            ),

            analysis_data=data.model_dump(mode="json")

        )

        db.commit()

        db.refresh(tree)

        db.refresh(analysis)

        return TreeCreatedResponse(

            tree=TreeResponse.model_validate(tree),

            analysis=AnalysisResponse.model_validate(
                analysis
            )

        )

    except Exception:

        db.rollback()

        raise


def get_tree_details(
    db: Session,
    tree_id: UUID
) -> TreeDetailResponse:

    tree = tree_repository.get_tree_by_id(
        db,
        tree_id
    )

    if tree is None:

        raise HTTPException(
            status_code=404,
            detail="Arbre introuvable."
        )

    latest_analysis = (
        analysis_repository.get_latest_analysis(
            db,
            tree_id
        )
    )

    analysis_count = (
        analysis_repository.count_analyses(
            db,
            tree_id
        )
    )

    return TreeDetailResponse(

        **TreeResponse.model_validate(tree).model_dump(),

        latest_analysis=(
            AnalysisResponse.model_validate(
                latest_analysis
            )
            if latest_analysis else None
        ),

        analysis_count=analysis_count

    )

def modify_tree(
    db: Session,
    tree_id: UUID,
    request: TreeUpdate
) -> TreeResponse:

    tree = tree_repository.get_tree_by_id(
        db,
        tree_id
    )

    if tree is None:
        raise HTTPException(
            404,
            "Arbre introuvable."
        )

    if tree.is_archived:
        raise HTTPException(
            409,
            "Cet arbre est archivé."
        )

    data = request.model_dump(
        exclude_unset=True
    )

    for field in ["latitude", "longitude"]:

        if field in data and data[field] is None:

            raise HTTPException(
                422,
                f"Le champ {field} ne peut pas être null."
            )

    try:

        tree = tree_repository.update_tree(
            db,
            tree,
            data
        )

        response = TreeResponse.model_validate(tree)

        db.commit()

        return response

    except Exception:

        db.rollback()

        raise


def set_tree_archived(
    db: Session,
    tree_id: UUID,
    archived: bool
) -> TreeResponse:

    tree = tree_repository.get_tree_by_id(
        db,
        tree_id
    )

    if tree is None:
        raise HTTPException(
            404,
            "Arbre introuvable."
        )

    try:

        tree = tree_repository.update_tree(
            db,
            tree,
            {"is_archived": archived}
        )

        response = TreeResponse.model_validate(tree)

        db.commit()

        return response

    except Exception:

        db.rollback()

        raise