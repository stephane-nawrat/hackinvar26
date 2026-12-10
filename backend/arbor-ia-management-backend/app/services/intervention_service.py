from uuid import UUID

from fastapi import HTTPException

from sqlalchemy.orm import Session

from app.repositories import (
    tree_repository,
    intervention_repository
)

from app.schemas.intervention import (
    InterventionCreate,
    InterventionUpdate,
    InterventionResponse
)


ALLOWED_TRANSITIONS = {

    "planned": {
        "in_progress",
        "completed",
        "cancelled"
    },

    "in_progress": {
        "completed",
        "cancelled"
    },

    "completed": set(),

    "cancelled": set()

}


def register_intervention(
    db: Session,
    tree_id: UUID,
    request: InterventionCreate
) -> InterventionResponse:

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

    try:

        intervention = (
            intervention_repository.create_intervention(
                db=db,
                tree_id=tree_id,
                data=request.model_dump()
            )
        )

        response = InterventionResponse.model_validate(
            intervention
        )

        db.commit()

        return response

    except Exception:

        db.rollback()

        raise


def list_tree_interventions(
    db: Session,
    tree_id: UUID,
    status: str | None = None,
    skip: int = 0,
    limit: int = 100
):

    tree = tree_repository.get_tree_by_id(
        db,
        tree_id
    )

    if tree is None:

        raise HTTPException(
            404,
            "Arbre introuvable."
        )

    return intervention_repository.get_interventions_by_tree(
        db=db,
        tree_id=tree_id,
        status=status,
        skip=skip,
        limit=limit
    )


def get_intervention(
    db: Session,
    intervention_id: UUID
):

    intervention = (
        intervention_repository.get_intervention_by_id(
            db,
            intervention_id
        )
    )

    if intervention is None:

        raise HTTPException(
            404,
            "Intervention introuvable."
        )

    return intervention


def modify_intervention(
    db: Session,
    intervention_id: UUID,
    request: InterventionUpdate
) -> InterventionResponse:

    intervention = (
        intervention_repository.get_intervention_by_id(
            db,
            intervention_id,
            for_update=True
        )
    )

    if intervention is None:

        raise HTTPException(
            404,
            "Intervention introuvable."
        )

    if intervention.tree.is_archived:

        raise HTTPException(
            409,
            "Cet arbre est archivé."
        )

    data = request.model_dump(
        exclude_unset=True
    )

    for field in [
        "intervention_date",
        "type",
        "description",
        "status"
    ]:

        if field in data and data[field] is None:

            raise HTTPException(
                422,
                f"Le champ {field} ne peut pas être null."
            )

    new_status = data.get("status")

    current_status = intervention.status

    if new_status and new_status != current_status:

        allowed = ALLOWED_TRANSITIONS.get(
            current_status,
            set()
        )

        if new_status not in allowed:

            raise HTTPException(
                409,
                f"Transition interdite : "
                f"{current_status} vers {new_status}"
            )

    try:

        intervention = (
            intervention_repository.update_intervention(
                db,
                intervention,
                data
            )
        )

        response = InterventionResponse.model_validate(
            intervention
        )

        db.commit()

        return response

    except Exception:

        db.rollback()

        raise