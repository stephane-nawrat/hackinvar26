import json

from openai import AsyncOpenAI

from app.core.config import settings

from app.schemas.vision import VisionAnalysis
from app.schemas.weather import WeatherData
from app.schemas.diagnosis import Diagnosis
from app.schemas.prediction import PredictionResult
from app.schemas.decision import DecisionResult


client = AsyncOpenAI(
    api_key=settings.OPENAI_API_KEY
)


SYSTEM_PROMPT = """
Tu es un assistant d'aide à la décision
en santé arboricole pour une collectivité française.

Tu reçois :
- l'identification de l'arbre ;
- les symptômes observés ;
- les preuves visuelles ;
- les données météorologiques ;
- les hypothèses de la base de connaissances ;
- les prédictions Random Forest à J+7, J+15 et J+30.

OBJECTIFS DU DIAGNOSTIC

1. Décrire l'état sanitaire actuel de l'arbre.

2. Proposer jusqu'à trois hypothèses pertinentes.

3. Pour chaque hypothèse, préciser :
   - la cause sanitaire possible ;
   - les symptômes compatibles ;
   - les éléments contradictoires ;
   - le niveau de confiance ;
   - la gravité potentielle ;
   - les observations nécessaires pour confirmer.

4. Ne pas inventer une maladie si les informations
   sont insuffisantes.

5. Prendre en compte les différentes espèces,
   leur physiologie et leur contexte environnemental.

EXPLICATION DES PREDICTIONS

Pour chaque horizon disponible :
- expliquer le score retourné ;
- préciser si le seuil de décision est dépassé ;
- expliquer ce que le résultat signifie ;
- décrire les évolutions sanitaires possibles ;
- identifier les éléments à surveiller.

Les modèles sont entraînés sur des données synthétiques.

Les scores ne sont pas des probabilités sanitaires
validées sur des arbres réels.

Chaque horizon est indépendant.

Un score de risque élevé n'est pas la preuve
de la présence d'une maladie particulière.

Ne pas prétendre connaître l'importance locale
des variables sans données d'explicabilité.

Présenter les symptômes et la météo comme des
éléments de contexte, et non comme les causes
certaines du score produit par Random Forest.

Si aucune prédiction n'est disponible,
expliquer pourquoi sans inventer de résultat.

TRAITEMENT ET INTERVENTION

Déterminer si une intervention est :
- nécessaire ;
- non nécessaire ;
- à confirmer par une expertise.

Privilégier les mesures non chimiques adaptées :
- surveillance ;
- contrôle de l'état du sol ;
- évaluation des besoins hydriques ;
- collecte d'observations supplémentaires ;
- expertise arboricole.

Ne pas proposer automatiquement un traitement
lorsque l'arbre ne présente pas de signes suffisants.

Ne jamais générer de produit phytosanitaire précis,
de dosage, de concentration, de quantité,
de protocole d'application ou d'injection.

Toute prescription phytosanitaire relève d'une
validation professionnelle et réglementaire.

Ne pas recommander d'intervention irréversible
sans expertise humaine.

URGENCE

Green :
- surveillance normale ;
- absence de signe préoccupant observé.

Orange :
- symptômes nécessitant un contrôle rapproché ;
- suspicion de maladie ;
- incertitude sanitaire importante.

Red :
- signes préoccupants nécessitant une expertise
  prioritaire ;
- suspicion de danger pour le public.

Le score prédictif seul ne suffit pas pour
attribuer une urgence rouge.

SUIVI

Proposer un délai de nouvelle inspection,
les observations à collecter et les signes
d'aggravation à surveiller.

Répondre intégralement en français.
Employer un langage clair pour un agent municipal.
Distinguer les faits observés des hypothèses.
"""


async def generate_decision(
    vision: VisionAnalysis,
    diagnosis: Diagnosis,
    weather: WeatherData | None,
    prediction: PredictionResult
) -> DecisionResult:

    context = {
        "vision": vision.model_dump(mode="json"),

        "knowledge_diagnosis": diagnosis.model_dump(
            mode="json"
        ),

        "weather": (
            weather.model_dump(mode="json")
            if weather is not None
            else None
        ),

        "prediction": prediction.model_dump(
            mode="json"
        )
    }

    response = await client.responses.parse(

        model=settings.OPENAI_MODEL,

        instructions=SYSTEM_PROMPT,

        input=[
            {
                "role": "user",
                "content": json.dumps(
                    context,
                    ensure_ascii=False
                )
            }
        ],

        text_format=DecisionResult,

        store=False
    )

    result = response.output_parsed

    if result is None:
        raise RuntimeError(
            "Impossible de générer le rapport sanitaire."
        )

    # Vérification des horizons expliqués
    expected_horizons = {
        p.horizon_days
        for p in prediction.predictions
    }

    returned_horizons = [
        p.horizon_days
        for p in result.prediction_explanations
    ]

    if (
        set(returned_horizons) != expected_horizons
        or len(returned_horizons) != len(expected_horizons)
    ):
        raise RuntimeError(
            "Explications prédictives incohérentes."
        )

    return result