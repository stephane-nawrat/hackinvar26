import unicodedata

from app.schemas.vision import VisionAnalysis
from app.schemas.weather import WeatherData
from app.schemas.prediction import PredictionFeatures


SPECIES_MAPPING = {
    "phoenix canariensis": "palmier",
    "palmier": "palmier",

    "pinus pinea": "pin_parasol",
    "pin parasol": "pin_parasol",

    "pinus pinaster": "pin_maritime",
    "pin maritime": "pin_maritime",

    "platanus": "platane",
    "platane": "platane",

    "olea europaea": "olivier",
    "olivier": "olivier",

    "celtis australis": "micocoulier",
    "micocoulier": "micocoulier"
}


def normalize_text(value: str) -> str:

    value = unicodedata.normalize("NFKD", value)

    return "".join(
        char for char in value
        if not unicodedata.combining(char)
    ).lower().strip()


def normalize_species(
    analysis: VisionAnalysis
) -> str:

    identification = analysis.identification

    if identification.confidence == "low":
        return "unknown"

    names = [
        identification.scientific_name,
        identification.common_name
    ]

    for name in names:

        if not name:
            continue

        normalized = normalize_text(name)

        for key, value in SPECIES_MAPPING.items():

            if (
                normalized == key
                or normalized.startswith(key + " ")
            ):
                return value

    return "unknown"


def boolean_to_int(
    value: bool | None
) -> int | None:

    if value is None:
        return None

    return int(value)


def build_features(
    analysis: VisionAnalysis,
    weather: WeatherData,
    days_since_watering: int | None = None,
    intervention: str | None = None
) -> PredictionFeatures:

    if not analysis.image_quality.usable:
        raise ValueError(
            "Les images ne sont pas exploitables."
        )

    symptoms = analysis.symptoms

    return PredictionFeatures(

        species=normalize_species(analysis),

        leaf_yellowing=symptoms.leaf_yellowing,
        leaf_drying=symptoms.leaf_drying,
        crown_damage=symptoms.crown_damage,
        trunk_damage=symptoms.trunk_damage,

        pest_signs=boolean_to_int(
            symptoms.pest_signs
        ),

        fungal_signs=boolean_to_int(
            symptoms.fungal_signs
        ),

        dead_branches=boolean_to_int(
            symptoms.dead_branches
        ),

        temperature_avg_7d=weather.temperature_avg_7d,
        temperature_max_7d=weather.temperature_max_7d,

        rainfall_7d=weather.rainfall_7d,
        rainfall_30d=weather.rainfall_30d,

        humidity_avg_7d=weather.humidity_avg_7d,
        dry_days_7d=weather.dry_days_7d,

        days_since_watering=days_since_watering,

        intervention=intervention
    )