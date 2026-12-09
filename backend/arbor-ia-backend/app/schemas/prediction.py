from pydantic import BaseModel, Field


class PredictionFeatures(BaseModel):

    species: str

    # Symptômes OpenAI
    leaf_yellowing: int | None = Field(ge=0, le=3)
    leaf_drying: int | None = Field(ge=0, le=3)
    crown_damage: int | None = Field(ge=0, le=3)
    trunk_damage: int | None = Field(ge=0, le=3)

    pest_signs: int | None = Field(ge=0, le=1)
    fungal_signs: int | None = Field(ge=0, le=1)
    dead_branches: int | None = Field(ge=0, le=1)

    # Données météorologiques
    temperature_avg_7d: float | None
    temperature_max_7d: float | None

    rainfall_7d: float | None
    rainfall_30d: float | None

    humidity_avg_7d: float | None
    dry_days_7d: int | None

    # Informations complémentaires
    days_since_watering: int | None = Field(
        default=None,
        ge=0
    )

    intervention: str | None = None


class HorizonPrediction(BaseModel):

    horizon_days: int

    risk_score: float = Field(ge=0, le=1)

    threshold: float = Field(ge=0, le=1)

    degradation_predicted: bool


class PredictionResult(BaseModel):

    species: str

    available: bool

    predictions: list[HorizonPrediction]

    missing_features: list[str]

    model_name: str = "Random Forest"

    model_version: str = "1.0.0"

    data_origin: str = "synthetic"

    experimental: bool = True

    message: str | None = None