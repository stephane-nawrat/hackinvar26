from sqlalchemy.orm import Session

from app.repositories.map_repository import get_map_trees

from app.schemas.map import (
    TreeMapResponse,
    TreeMapFeature,
    TreeMapProperties,
    PointGeometry
)


def get_tree_map(
    db: Session,
    urgency: str | None = None,
    species: str | None = None
) -> TreeMapResponse:

    rows = get_map_trees(
        db=db,
        urgency=urgency,
        species=species
    )

    features = []

    for row in rows:

        tree = row[0]

        feature = TreeMapFeature(

            geometry=PointGeometry(
                coordinates=(
                    tree.longitude,
                    tree.latitude
                )
            ),

            properties=TreeMapProperties(

                tree_id=tree.id,

                common_name=tree.common_name,

                scientific_name=tree.scientific_name,

                urgency=row.urgency,

                health_status=row.health_status,

                last_analysis_at=row.analyzed_at,

                last_analysis_id=row.analysis_id

            )

        )

        features.append(feature)

    return TreeMapResponse(
        features=features
    )