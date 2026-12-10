from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel


class PointGeometry(BaseModel):

    type: Literal["Point"] = "Point"

    coordinates: tuple[float, float]


class TreeMapProperties(BaseModel):

    tree_id: UUID

    common_name: str | None

    scientific_name: str | None

    urgency: str | None

    health_status: str | None

    last_analysis_at: datetime | None

    last_analysis_id: UUID | None


class TreeMapFeature(BaseModel):

    type: Literal["Feature"] = "Feature"

    geometry: PointGeometry

    properties: TreeMapProperties


class TreeMapResponse(BaseModel):

    type: Literal["FeatureCollection"] = "FeatureCollection"

    features: list[TreeMapFeature]