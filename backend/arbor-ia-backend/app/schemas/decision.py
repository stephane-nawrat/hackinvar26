from typing import Literal
from pydantic import BaseModel, Field


class DiagnosticHypothesis(BaseModel):

    name: str

    category: Literal[
        "pest",
        "fungal",
        "bacterial",
        "environmental",
        "physiological",
        "other"
    ]

    confidence: Literal["low", "medium", "high"]

    severity: Literal[
        "low",
        "moderate",
        "high",
        "critical"
    ]

    description: str

    supporting_evidence: list[str]

    contradictory_evidence: list[str]

    confirmation_required: list[str]


class PredictionExplanation(BaseModel):

    horizon_days: Literal[7, 15, 30]

    interpretation: str

    contributing_context: list[str]

    possible_evolution: str

    monitoring_points: list[str]

    limitations: list[str]


class TreatmentRecommendation(BaseModel):

    treatment_required: Literal[
        "yes",
        "no",
        "to_confirm"
    ]

    treatment_type: Literal[
        "none",
        "monitoring",
        "maintenance",
        "preventive",
        "specialist_assessment"
    ]

    objective: str

    justification: str

    recommended_actions: list[str]

    professional_validation_required: bool


class FollowUpPlan(BaseModel):

    next_inspection_days: int | None = Field(
        ge=1
    )

    observations_to_collect: list[str]

    warning_signs: list[str]


class DecisionResult(BaseModel):

    health_status: Literal[
        "healthy",
        "stressed",
        "damaged",
        "critical",
        "unknown"
    ]

    urgency: Literal["green", "orange", "red"]

    summary: str

    hypotheses: list[DiagnosticHypothesis] = Field(
        max_length=3
    )

    prediction_explanations: list[
        PredictionExplanation
    ] = Field(max_length=3)

    overall_prediction_explanation: str

    treatment: TreatmentRecommendation

    follow_up: FollowUpPlan

    limitations: list[str]

    requires_expert_validation: bool