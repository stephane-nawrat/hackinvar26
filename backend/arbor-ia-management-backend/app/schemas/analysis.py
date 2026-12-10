from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    AwareDatetime
)


class AnalysisLocation(BaseModel):

    latitude: float = Field(ge=-90, le=90)

    longitude: float = Field(ge=-180, le=180)


class TreeIdentification(BaseModel):

    model_config = ConfigDict(extra="allow")

    common_name: str | None = Field(
        default=None, max_length=255
    )

    scientific_name: str | None = Field(
        default=None, max_length=255
    )

    family: str | None = Field(
        default=None, max_length=255
    )


class AnalysisVision(BaseModel):

    model_config = ConfigDict(extra="allow")

    identification: TreeIdentification


class AnalysisDecision(BaseModel):

    model_config = ConfigDict(extra="allow")

    health_status: Literal[
        "healthy",
        "stressed",
        "damaged",
        "critical",
        "unknown"
    ]

    urgency: Literal[
        "green",
        "orange",
        "red"
    ]


class AIAnalysisData(BaseModel):

    model_config = ConfigDict(extra="allow")

    location: AnalysisLocation

    vision: AnalysisVision

    diagnosis: dict[str, Any]

    weather: dict[str, Any] | None

    prediction: dict[str, Any]

    decision: AnalysisDecision | None = None

    warnings: list[str] = Field(default_factory=list)


class AnalysisCreate(BaseModel):

    analyzed_at: AwareDatetime | None = None

    analysis_data: AIAnalysisData


class AnalysisResponse(BaseModel):

    model_config = ConfigDict(from_attributes=True)

    id: UUID

    tree_id: UUID

    analyzed_at: datetime

    health_status: str | None

    urgency: str | None

    analysis_data: dict[str, Any]

    created_at: datetime