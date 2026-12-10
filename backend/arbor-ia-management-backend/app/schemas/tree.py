from datetime import datetime
from uuid import UUID
from pydantic import Field
from pydantic import BaseModel, ConfigDict

from app.schemas.analysis import (
    AnalysisCreate,
    AnalysisResponse
)


class TreeCreate(AnalysisCreate):

    pass


class TreeResponse(BaseModel):

    model_config = ConfigDict(from_attributes=True)

    id: UUID

    common_name: str | None

    scientific_name: str | None

    family: str | None

    latitude: float

    longitude: float

    is_archived: bool

    created_at: datetime

    updated_at: datetime


class TreeCreatedResponse(BaseModel):

    tree: TreeResponse

    analysis: AnalysisResponse


class TreeDetailResponse(TreeResponse):

    latest_analysis: AnalysisResponse | None = None

    analysis_count: int

class TreeUpdate(BaseModel):

    common_name: str | None = Field(
        default=None,
        max_length=255
    )

    scientific_name: str | None = Field(
        default=None,
        max_length=255
    )

    family: str | None = Field(
        default=None,
        max_length=255
    )

    latitude: float | None = Field(
        default=None,
        ge=-90,
        le=90
    )

    longitude: float | None = Field(
        default=None,
        ge=-180,
        le=180
    )