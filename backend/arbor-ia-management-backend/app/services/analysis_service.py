from datetime import datetime, timezone
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.schemas.analysis import (
    AnalysisCreate,
    AnalysisResponse
)

from app.repositories import (
    tree_repository,
    analysis_repository
)


def register_analysis(
    db: Session,
    tree_id: UUID,
    request: AnalysisCreate
) -> AnalysisResponse:

    tree = tree_repository.get_tree_by_id(
        db,
        tree_id
    )

    if tree is None:

        raise HTTPException(
            status_code=404,
            detail="Arbre introuvable."
        )

    if tree.is_archived:

        raise HTTPException(
            status_code=409,
            detail="Cet arbre est archivé."
        )

    data = request.analysis_data

    decision = data.decision

    try:

        analysis = analysis_repository.create_analysis(

            db=db,

            tree_id=tree.id,

            analyzed_at=(
                request.analyzed_at
                or datetime.now(timezone.utc)
            ),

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

        tree.updated_at = datetime.now(timezone.utc)

        db.commit()

        db.refresh(analysis)

        return AnalysisResponse.model_validate(
            analysis
        )

    except Exception:

        db.rollback()

        raise