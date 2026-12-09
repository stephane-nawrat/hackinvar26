from pydantic import BaseModel, Field


class Hypothesis(BaseModel):

    id: str
    name: str
    category: str

    matching_score: float = Field(ge=0, le=100)
    evidence_coverage: float = Field(ge=0, le=100)

    matched_symptoms: list[str]
    missing_information: list[str]

    recommendations: list[str]

    source: str


class Diagnosis(BaseModel):

    species: str
    hypotheses: list[Hypothesis]

    requires_expert_validation: bool = True