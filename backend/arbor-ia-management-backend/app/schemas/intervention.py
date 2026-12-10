from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    AwareDatetime
)


InterventionStatus = Literal[
    "planned",
    "in_progress",
    "completed",
    "cancelled"
]


class InterventionCreate(BaseModel):

    intervention_date: AwareDatetime

    type: str = Field(
        min_length=1,
        max_length=100
    )

    description: str = Field(
        min_length=1,
        max_length=5000
    )

    status: InterventionStatus = "planned"

    notes: str | None = Field(
        default=None,
        max_length=5000
    )


class InterventionUpdate(BaseModel):

    intervention_date: AwareDatetime | None = None

    type: str | None = Field(
        default=None,
        min_length=1,
        max_length=100
    )

    description: str | None = Field(
        default=None,
        min_length=1,
        max_length=5000
    )

    status: InterventionStatus | None = None

    notes: str | None = Field(
        default=None,
        max_length=5000
    )


class InterventionResponse(BaseModel):

    model_config = ConfigDict(from_attributes=True)

    id: UUID

    tree_id: UUID

    intervention_date: datetime

    type: str

    description: str

    status: InterventionStatus

    notes: str | None

    created_at: datetime