from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.tree import Tree


def create_tree(
    db: Session,
    common_name: str | None,
    scientific_name: str | None,
    family: str | None,
    latitude: float,
    longitude: float
) -> Tree:

    tree = Tree(
        common_name=common_name,
        scientific_name=scientific_name,
        family=family,
        latitude=latitude,
        longitude=longitude
    )

    db.add(tree)
    db.flush()

    return tree


def get_tree_by_id(
    db: Session,
    tree_id: UUID
) -> Tree | None:

    return db.get(Tree, tree_id)


def get_all_trees(
    db: Session,
    skip: int = 0,
    limit: int = 100
) -> list[Tree]:

    statement = (
        select(Tree)
        .where(Tree.is_archived.is_(False))
        .order_by(Tree.created_at.desc(), Tree.id)
        .offset(skip)
        .limit(limit)
    )

    return list(
        db.scalars(statement).all()
    )


def update_tree(
    db: Session,
    tree: Tree,
    data: dict
) -> Tree:

    for field, value in data.items():

        setattr(tree, field, value)

    db.flush()

    return tree