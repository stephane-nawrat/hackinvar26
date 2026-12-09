import logging

from io import BytesIO

from fastapi import (
    APIRouter,
    UploadFile,
    File,
    HTTPException
)

from PIL import (
    Image,
    ImageOps,
    UnidentifiedImageError
)

from openai import APIError

from app.core.config import settings
from app.schemas.analysis import AnalysisResponse
from app.services.vision_service import analyze_images
from app.services.knowledge_service import generate_diagnosis


logger = logging.getLogger(__name__)


router = APIRouter(
    prefix="/api/analysis",
    tags=["Analysis"]
)


MAX_SIZE = settings.MAX_IMAGE_SIZE_MB * 1024 * 1024
MAX_IMAGES = settings.MAX_IMAGES

ALLOWED_TYPES = {
    "image/jpeg",
    "image/png",
    "image/webp"
}

ALLOWED_FORMATS = {
    "JPEG",
    "PNG",
    "WEBP"
}


@router.post("", response_model=AnalysisResponse)
async def analyze(
    files: list[UploadFile] = File(...)
):

    # 1. Vérification du nombre d'images

    if not 1 <= len(files) <= MAX_IMAGES:

        raise HTTPException(
            status_code=400,
            detail=(
                f"Entre 1 et {MAX_IMAGES} "
                "images sont autorisées."
            )
        )

    images = []

    # 2. Validation et préparation des images

    for file in files:

        if file.content_type not in ALLOWED_TYPES:

            raise HTTPException(
                status_code=415,
                detail="Format d'image non supporté."
            )

        data = await file.read(MAX_SIZE + 1)

        if len(data) > MAX_SIZE:

            raise HTTPException(
                status_code=413,
                detail=(
                    "Image supérieure à "
                    f"{settings.MAX_IMAGE_SIZE_MB} Mo."
                )
            )

        try:

            with Image.open(BytesIO(data)) as img:

                if img.format not in ALLOWED_FORMATS:

                    raise HTTPException(
                        status_code=415,
                        detail="Format réel non supporté."
                    )

                if img.width * img.height > 25_000_000:

                    raise HTTPException(
                        status_code=413,
                        detail="Résolution trop importante."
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

                img.save(
                    buffer,
                    format="JPEG",
                    quality=90
                )

                images.append(
                    (
                        buffer.getvalue(),
                        "image/jpeg"
                    )
                )

        except (
            UnidentifiedImageError,
            OSError,
            Image.DecompressionBombError
        ):

            raise HTTPException(
                status_code=400,
                detail="Image invalide."
            )

    # 3. Analyse visuelle avec OpenAI

    try:

        vision = await analyze_images(images)

    except (APIError, ValueError):

        logger.exception("Erreur pendant l'analyse Vision")

        raise HTTPException(
            status_code=502,
            detail="Erreur pendant l'analyse IA."
        )

    # 4. Génération du pré-diagnostic

    try:

        diagnosis = generate_diagnosis(vision)

    except Exception:

        logger.exception(
            "Erreur pendant le pré-diagnostic"
        )

        raise HTTPException(
            status_code=500,
            detail="Erreur pendant le pré-diagnostic."
        )

    # 5. Retour de la réponse complète

    return AnalysisResponse(
        vision=vision,
        diagnosis=diagnosis
    )