from pathlib import Path
from functools import lru_cache

import joblib
import numpy as np
import pandas as pd
import sklearn

from app.schemas.prediction import (
    PredictionFeatures,
    PredictionResult,
    HorizonPrediction
)


BASE_DIR = Path(__file__).resolve().parents[2]

MODEL_DIR = BASE_DIR / "trained_models"

HORIZONS = [7, 15, 30]


SUPPORTED_SPECIES = {
    "palmier",
    "pin_parasol",
    "pin_maritime",
    "platane",
    "olivier",
    "micocoulier"
}


@lru_cache(maxsize=3)
def load_model(horizon: int):

    path = MODEL_DIR / f"prediction_{horizon}d.joblib"

    if not path.exists():
        raise FileNotFoundError(
            f"Modèle introuvable : {path}"
        )

    artifact = joblib.load(path)

    if artifact["sklearn_version"] != sklearn.__version__:
        raise RuntimeError(
            "Version Scikit-learn incompatible."
        )

    return artifact


def predict_degradation(
    features: PredictionFeatures
) -> PredictionResult:

    data = features.model_dump()

    # Vérification de l'espèce

    if features.species not in SUPPORTED_SPECIES:

        return PredictionResult(
            species=features.species,
            available=False,
            predictions=[],
            missing_features=[],
            message=(
                "Cette espèce n'est pas couverte "
                "par le modèle prédictif."
            )
        )

    predictions = []
    missing_features = set()

    for horizon in HORIZONS:

        artifact = load_model(horizon)

        model = artifact["model"]
        threshold = artifact["threshold"]
        columns = artifact["features"]

        # Identifier les variables manquantes

        missing = [
            col for col in columns
            if data.get(col) is None
        ]

        missing_features.update(missing)

        # Ne pas produire de prédiction si trop
        # d'informations sont manquantes

        if len(missing) / len(columns) > 0.30:

            return PredictionResult(
                species=features.species,
                available=False,
                predictions=[],
                missing_features=sorted(missing_features),
                message=(
                    "Informations insuffisantes "
                    "pour effectuer une prédiction."
                )
            )

        # Construction du DataFrame

        row = {
            col: (
                data[col]
                if data.get(col) is not None
                else np.nan
            )
            for col in columns
        }

        X = pd.DataFrame(
            [row],
            columns=columns
        )

        # Prédiction

        risk_score = float(
            model.predict_proba(X)[0, 1]
        )

        predictions.append(

            HorizonPrediction(

                horizon_days=horizon,

                risk_score=round(risk_score, 4),

                threshold=float(threshold),

                degradation_predicted=(
                    risk_score >= threshold
                )
            )
        )

    return PredictionResult(

        species=features.species,

        available=True,

        predictions=predictions,

        missing_features=sorted(missing_features),

        message=(
            "Prédiction expérimentale issue "
            "d'un modèle entraîné sur des "
            "données synthétiques."
        )
    )