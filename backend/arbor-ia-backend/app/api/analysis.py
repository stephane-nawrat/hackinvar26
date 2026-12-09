import asyncio
import logging

from io import BytesIO

from fastapi import (
    APIRouter,
    UploadFile,
    File,
    Form,
    HTTPException
)

from fastapi.concurrency import run_in_threadpool

from PIL import (
    Image,
    ImageOps,
    UnidentifiedImageError
)

from app.core.config import settings

from app.schemas.analysis import (
    AnalysisResponse,
    Location
)

from app.schemas.prediction import PredictionResult

from app.services.vision_service import analyze_images
from app.services.knowledge_service import generate_diagnosis
from app.services.weather_service import get_weather
from app.services.prediction_service import predict_degradation
from app.services.decision_service import generate_decision

from app.services.feature_service import (
    build_features,
    normalize_species
)


logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/api/analysis",
    tags=["Analysis"]
)

MAX_SIZE = settings.MAX_IMAGE_SIZE_MB * 1024 * 1024
MAX_IMAGES = settings.MAX_IMAGES

ALLOWED_FORMATS = {
    "JPEG",
    "PNG",
    "WEBP",
    "MPO"
}

@router.post("", response_model=AnalysisResponse)
async def analyze(
    files: list[UploadFile] = File(...),
    latitude: float = Form(..., ge=-90, le=90),
    longitude: float = Form(..., ge=-180, le=180)
):

    warnings = []

    # ==========================================
    # 1. VALIDATION DU NOMBRE D'IMAGES
    # ==========================================

    if not 1 <= len(files) <= MAX_IMAGES:

        raise HTTPException(
            status_code=400,
            detail=(
                f"Entre 1 et {MAX_IMAGES} "
                "images sont autorisées."
            )
        )

    images = []

    # ==========================================
    # 2. PREPARATION DES IMAGES
    # ==========================================

    for file in files:

        logger.info(
            "Image reçue : %s | MIME : %s",
            file.filename,
            file.content_type
        )

        try:

            data = await file.read(MAX_SIZE + 1)

        finally:

            await file.close()

        # Vérification du contenu

        if not data:

            raise HTTPException(
                status_code=400,
                detail=f"Fichier vide : {file.filename}"
            )

        # Vérification de la taille

        if len(data) > MAX_SIZE:

            raise HTTPException(
                status_code=413,
                detail=(
                    f"Image trop volumineuse : {file.filename}. "
                    f"Maximum {settings.MAX_IMAGE_SIZE_MB} Mo."
                )
            )

        try:

            with Image.open(BytesIO(data)) as img:

                logger.info(
                    "Format réel : %s | Dimensions : %s",
                    img.format,
                    img.size
                )

                # Vérification du véritable format

                if img.format not in ALLOWED_FORMATS:

                    raise HTTPException(
                        status_code=415,
                        detail=(
                            f"Format non supporté : {img.format}. "
                            f"Fichier : {file.filename}. "
                            "Formats autorisés : JPEG, PNG, WEBP."
                        )
                    )

                # Vérification de la résolution

                if img.width * img.height > 25_000_000:

                    raise HTTPException(
                        status_code=413,
                        detail=(
                            f"Résolution trop importante : "
                            f"{file.filename}"
                        )
                    )

                # Correction de l'orientation

                img = ImageOps.exif_transpose(img)

                # Conversion RGB

                img = img.convert("RGB")

                # Redimensionnement

                img.thumbnail((2048, 2048))

                # Suppression des métadonnées

                img.info.clear()

                buffer = BytesIO()

                # Conversion systématique en JPEG

                img.save(
                    buffer,
                    format="JPEG",
                    quality=90
                )

                images.append((
                    buffer.getvalue(),
                    "image/jpeg"
                ))

                logger.info(
                    "Image préparée avec succès : %s",
                    file.filename
                )

        except (
            UnidentifiedImageError,
            OSError,
            Image.DecompressionBombError
        ):

            raise HTTPException(
                status_code=400,
                detail=f"Image invalide : {file.filename}"
            )

    logger.info(
        "%s image(s) préparée(s)",
        len(images)
    )

    # ==========================================
    # 3. OPENAI ET METEO EN PARALLELE
    # ==========================================

    logger.info(
        "Démarrage de l'analyse visuelle et météo"
    )

    vision_result, weather_result = await asyncio.gather(

        analyze_images(images),

        get_weather(latitude, longitude),

        return_exceptions=True
    )

    # Vérification du résultat OpenAI

    if isinstance(vision_result, Exception):

        logger.error(
            "Erreur Vision : %s",
            vision_result
        )

        raise HTTPException(
            status_code=502,
            detail="Erreur pendant l'analyse visuelle."
        )

    vision = vision_result

    # Vérification du résultat météo

    if isinstance(weather_result, Exception):

        logger.error(
            "Erreur météo : %s",
            weather_result
        )

        weather = None

        warnings.append(
            "Données météorologiques indisponibles."
        )

    else:

        weather = weather_result

    # ==========================================
    # 4. PRE-DIAGNOSTIC METIER
    # ==========================================

    logger.info(
        "Génération du pré-diagnostic métier"
    )

    diagnosis = generate_diagnosis(vision)

    # ==========================================
    # 5. PREDICTION RANDOM FOREST
    # ==========================================

    species = normalize_species(vision)

    if not vision.image_quality.usable:

        prediction = PredictionResult(
            species=species,
            available=False,
            predictions=[],
            missing_features=[],
            message="Images non exploitables."
        )

    elif weather is None:

        prediction = PredictionResult(
            species=species,
            available=False,
            predictions=[],
            missing_features=[
                "temperature_avg_7d",
                "temperature_max_7d",
                "rainfall_7d",
                "rainfall_30d",
                "humidity_avg_7d",
                "dry_days_7d"
            ],
            message="Données météo indisponibles."
        )

    else:

        try:

            logger.info(
                "Construction des variables prédictives"
            )

            features = build_features(
                analysis=vision,
                weather=weather
            )

            logger.info(
                "Exécution des modèles Random Forest"
            )

            prediction = await run_in_threadpool(
                predict_degradation,
                features
            )

        except Exception:

            logger.exception(
                "Erreur pendant la prédiction"
            )

            warnings.append(
                "Le service prédictif est indisponible."
            )

            prediction = PredictionResult(
                species=species,
                available=False,
                predictions=[],
                missing_features=[],
                message=(
                    "Impossible de calculer "
                    "les prédictions."
                )
            )

    # ==========================================
    # 6. OPENAI - DIAGNOSTIC APPROFONDI
    # ==========================================

    decision = None

    if vision.image_quality.usable:

        try:

            logger.info(
                "Démarrage du deuxième appel OpenAI"
            )

            decision = await generate_decision(
                vision=vision,
                diagnosis=diagnosis,
                weather=weather,
                prediction=prediction
            )

            logger.info(
                "Rapport sanitaire généré avec succès"
            )

        except Exception:

            logger.exception(
                "Erreur pendant la génération du rapport"
            )

            warnings.append(
                "Le rapport sanitaire approfondi "
                "est temporairement indisponible."
            )

    else:

        warnings.append(
            "Images insuffisantes pour établir "
            "un rapport sanitaire."
        )

    # ==========================================
    # 7. REPONSE GLOBALE
    # ==========================================

    logger.info("Analyse terminée")

    return AnalysisResponse(

        location=Location(
            latitude=latitude,
            longitude=longitude
        ),

        vision=vision,

        diagnosis=diagnosis,

        weather=weather,

        prediction=prediction,

        decision=decision,

        warnings=warnings
    )