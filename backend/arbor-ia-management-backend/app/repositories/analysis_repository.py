from datetime import datetime
from uuid import UUID

from sqlalchemy import select, func
from sqlalchemy.orm import Session

from app.models.analysis import Analysis


def create_analysis(
    db: Session,
    tree_id: UUID,
    analyzed_at: datetime,
    health_status: str | None,
    urgency: str | None,
    analysis_data: dict
) -> Analysis:

    analysis = Analysis(

        tree_id=tree_id,

        analyzed_at=analyzed_at,

        health_status=health_status,

        urgency=urgency,

        analysis_data=analysis_data

    )

    db.add(analysis)

    db.flush()

    return analysis


def get_analyses_by_tree(
    db: Session,
    tree_id: UUID,
    skip: int = 0,
    limit: int = 100
) -> list[Analysis]:

    statement = (

        select(Analysis)

        .where(Analysis.tree_id == tree_id)

        .order_by(
            Analysis.analyzed_at.desc(),
            Analysis.created_at.desc(),
            Analysis.id.desc()
        )

        .offset(skip)

        .limit(limit)

    )

    return list(
        db.scalars(statement).all()
    )


def get_latest_analysis(
    db: Session,
    tree_id: UUID
) -> Analysis | None:

    statement = (

        select(Analysis)

        .where(Analysis.tree_id == tree_id)

        .order_by(
            Analysis.analyzed_at.desc(),
            Analysis.created_at.desc(),
            Analysis.id.desc()
        )

        .limit(1)

    )

    return db.scalars(statement).first()


def get_analysis_by_id(
    db: Session,
    analysis_id: UUID
) -> Analysis | None:

    return db.get(Analysis, analysis_id)


def count_analyses(
    db: Session,
    tree_id: UUID
) -> int:

    statement = (

        select(func.count(Analysis.id))

        .where(Analysis.tree_id == tree_id)

    )

    return db.scalar(statement) or 0