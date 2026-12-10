from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.intervention import Intervention


def create_intervention(
    db: Session,
    tree_id: UUID,
    data: dict
) -> Intervention:

    intervention = Intervention(
        tree_id=tree_id,
        **data
    )

    db.add(intervention)

    db.flush()

    return intervention


def get_intervention_by_id(
    db: Session,
    intervention_id: UUID,
    for_update: bool = False
) -> Intervention | None:

    statement = select(Intervention).where(
        Intervention.id == intervention_id
    )

    if for_update:
        statement = statement.with_for_update()

    return db.scalar(statement)


def get_interventions_by_tree(
    db: Session,
    tree_id: UUID,
    status: str | None = None,
    skip: int = 0,
    limit: int = 100
) -> list[Intervention]:

    statement = select(Intervention).where(
        Intervention.tree_id == tree_id
    )

    if status:

        statement = statement.where(
            Intervention.status == status
        )

    statement = (
        statement
        .order_by(
            Intervention.intervention_date.desc(),
            Intervention.id.desc()
        )
        .offset(skip)
        .limit(limit)
    )

    return list(
        db.scalars(statement).all()
    )


def update_intervention(
    db: Session,
    intervention: Intervention,
    data: dict
) -> Intervention:

    for field, value in data.items():

        setattr(intervention, field, value)

    db.flush()

    return intervention