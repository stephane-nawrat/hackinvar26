from typing import Literal

from pydantic import BaseModel, Field


class TreeIdentification(BaseModel):

    common_name: str | None
    scientific_name: str | None
    family: str | None

    confidence: Literal["low", "medium", "high"]


class ImageQuality(BaseModel):

    usable: bool
    images_analyzed: int = Field(ge=0)
    issues: list[str]
    missing_views: list[str]


class Symptoms(BaseModel):

    leaf_yellowing: int | None = Field(ge=0, le=3)
    leaf_drying: int | None = Field(ge=0, le=3)
    crown_damage: int | None = Field(ge=0, le=3)
    trunk_damage: int | None = Field(ge=0, le=3)

    pest_signs: bool | None
    fungal_signs: bool | None
    dead_branches: bool | None


class AdditionalSymptom(BaseModel):

    name: str
    organ: str

    severity: int = Field(ge=1, le=3)

    image_indices: list[int]

    description: str


class VisualEvidence(BaseModel):

    image_index: int = Field(ge=0)
    organ: str
    description: str


class VisionAnalysis(BaseModel):

    identification: TreeIdentification

    image_quality: ImageQuality

    symptoms: Symptoms

    additional_symptoms: list[AdditionalSymptom]

    visual_evidence: list[VisualEvidence]

    summary: str

    additional_questions: list[str]