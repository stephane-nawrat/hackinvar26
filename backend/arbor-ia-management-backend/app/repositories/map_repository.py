from sqlalchemy import select, func
from sqlalchemy.orm import Session

from app.models.tree import Tree
from app.models.analysis import Analysis


def get_map_trees(
    db: Session,
    urgency: str | None = None,
    species: str | None = None
):

    latest_analysis = (

        select(
            Analysis.id.label("analysis_id"),
            Analysis.tree_id,
            Analysis.urgency,
            Analysis.health_status,
            Analysis.analyzed_at,

            func.row_number().over(
                partition_by=Analysis.tree_id,
                order_by=[
                    Analysis.analyzed_at.desc(),
                    Analysis.created_at.desc(),
                    Analysis.id.desc()
                ]
            ).label("position")
        )

    ).subquery()

    statement = (

        select(
            Tree,
            latest_analysis.c.analysis_id,
            latest_analysis.c.urgency,
            latest_analysis.c.health_status,
            latest_analysis.c.analyzed_at
        )

        .outerjoin(
            latest_analysis,
            (latest_analysis.c.tree_id == Tree.id)
            & (latest_analysis.c.position == 1)
        )

        .where(
            Tree.is_archived.is_(False)
        )

        .order_by(Tree.id)

    )

    if urgency == "unknown":

        statement = statement.where(
            latest_analysis.c.urgency.is_(None)
        )

    elif urgency:

        statement = statement.where(
            latest_analysis.c.urgency == urgency
        )

    if species:

        statement = statement.where(
            Tree.scientific_name.ilike(f"%{species}%")
            | Tree.common_name.ilike(f"%{species}%")
        )

    return db.execute(statement).all()