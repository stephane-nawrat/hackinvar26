import json
import re
import unicodedata

from pathlib import Path
from functools import lru_cache

from app.schemas.vision import VisionAnalysis
from app.schemas.diagnosis import Diagnosis, Hypothesis


KNOWLEDGE_PATH = (
    Path(__file__).resolve().parents[1]
    / "knowledge"
    / "diseases.json"
)


@lru_cache(maxsize=1)
def load_knowledge():

    with open(KNOWLEDGE_PATH, encoding="utf-8") as file:
        return json.load(file)


def normalize_text(value: str) -> str:

    value = unicodedata.normalize("NFKD", value)

    return "".join(
        char for char in value
        if not unicodedata.combining(char)
    ).lower().strip()


def is_species_compatible(
    analysis: VisionAnalysis,
    supported_species: list[str]
) -> bool:

    if "all" in supported_species:
        return True

    if analysis.identification.confidence == "low":
        return False

    identification = analysis.identification

    names = [
        identification.common_name,
        identification.scientific_name,
        identification.family
    ]

    species_text = normalize_text(
        " ".join(name for name in names if name)
    )

    species_words = set(
        re.findall(r"\w+", species_text)
    )

    for species in supported_species:

        expected_words = set(
            re.findall(
                r"\w+",
                normalize_text(species)
            )
        )

        if expected_words and expected_words.issubset(species_words):
            return True

    return False


def generate_diagnosis(
    analysis: VisionAnalysis
) -> Diagnosis:

    identification = analysis.identification

    species = (
        identification.scientific_name
        or identification.common_name
        or "Espèce inconnue"
    )

    # Ne pas produire d'hypothèses si les images
    # ne permettent pas une observation exploitable.

    if not analysis.image_quality.usable:

        return Diagnosis(
            species=species,
            hypotheses=[],
            requires_expert_validation=True
        )

    diseases = load_knowledge()

    symptoms = analysis.symptoms.model_dump()

    hypotheses = []

    for disease in diseases:

        if not is_species_compatible(
            analysis,
            disease["species"]
        ):
            continue

        total_weight = sum(
            disease["symptoms"].values()
        )

        if total_weight <= 0:
            continue

        observed_weight = 0
        score = 0

        matched = []
        missing = []

        for symptom, weight in disease["symptoms"].items():

            value = symptoms.get(symptom)

            # Information inconnue

            if value is None:

                missing.append(symptom)
                continue

            observed_weight += weight

            # Normalisation de la gravité

            severity = (
                float(value)
                if isinstance(value, bool)
                else value / 3
            )

            score += severity * weight

            if value > 0:
                matched.append(symptom)

        if not matched or observed_weight == 0:
            continue

        matching_score = (
            score / observed_weight
        ) * 100

        coverage = (
            observed_weight / total_weight
        ) * 100

        hypotheses.append(
            Hypothesis(
                id=disease["id"],
                name=disease["name"],
                category=disease["category"],

                matching_score=round(
                    matching_score, 2
                ),

                evidence_coverage=round(
                    coverage, 2
                ),

                matched_symptoms=matched,
                missing_information=missing,

                recommendations=disease["recommendations"],
                source=disease["source"]
            )
        )

    # Classement selon la concordance
    # et la couverture des observations

    hypotheses.sort(
        key=lambda item: (
            item.matching_score
            * item.evidence_coverage
        ),
        reverse=True
    )

    return Diagnosis(
        species=species,
        hypotheses=hypotheses[:3],
        requires_expert_validation=True
    )