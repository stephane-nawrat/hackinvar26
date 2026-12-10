from pathlib import Path
from uuid import UUID, uuid4
from io import BytesIO

from fastapi import HTTPException, UploadFile

from PIL import Image, ImageOps, UnidentifiedImageError

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.analysis import Analysis
from app.models.photo import Photo
from app.schemas.photo import PhotoResponse


BASE_DIR = Path(__file__).resolve().parents[2]

UPLOAD_DIR = (BASE_DIR / settings.UPLOAD_DIR).resolve()

MAX_SIZE = 10 * 1024 * 1024
MAX_IMAGES = 12

ALLOWED_FORMATS = {"JPEG", "PNG", "WEBP", "MPO"}


def to_response(photo: Photo) -> PhotoResponse:

    return PhotoResponse(
        id=photo.id,
        analysis_id=photo.analysis_id,
        original_filename=photo.original_filename,
        content_type=photo.content_type,
        size_bytes=photo.size_bytes,
        image_index=photo.image_index,
        created_at=photo.created_at,
        url=f"/api/photos/{photo.id}/content"
    )


def save_photos(
    db: Session,
    analysis_id: UUID,
    files: list[UploadFile]
) -> list[PhotoResponse]:

    analysis = db.scalar(
        select(Analysis)
        .where(Analysis.id == analysis_id)
        .with_for_update()
    )

    if analysis is None:
        raise HTTPException(404, "Analyse introuvable.")

    if analysis.tree.is_archived:
        raise HTTPException(409, "Cet arbre est archivé.")

    if not 1 <= len(files) <= MAX_IMAGES:
        raise HTTPException(400, "Entre 1 et 12 images autorisées.")

    existing = db.scalar(
        select(Photo.id)
        .where(Photo.analysis_id == analysis_id)
        .limit(1)
    )

    if existing is not None:
        raise HTTPException(409, "Photos déjà enregistrées.")

    directory = (
        UPLOAD_DIR
        / str(analysis.tree_id)
        / str(analysis.id)
    )

    saved_paths = []
    photos = []

    try:

        directory.mkdir(parents=True, exist_ok=True)

        for index, file in enumerate(files, start=1):

            data = file.file.read(MAX_SIZE + 1)

            if not data:
                raise HTTPException(400, "Fichier vide.")

            if len(data) > MAX_SIZE:
                raise HTTPException(413, "Image trop volumineuse.")

            try:

                with Image.open(BytesIO(data)) as img:

                    if img.format not in ALLOWED_FORMATS:
                        raise HTTPException(415, "Format non supporté.")

                    if img.width * img.height > 25_000_000:
                        raise HTTPException(413, "Résolution trop importante.")

                    if img.format == "MPO":
                        img.seek(0)

                    img = ImageOps.exif_transpose(img)

                    img = img.convert("RGB")

                    img.thumbnail((2048, 2048))

                    img.info.clear()

                    buffer = BytesIO()

                    img.save(
                        buffer,
                        format="JPEG",
                        quality=90
                    )

                    content = buffer.getvalue()

            except (
                UnidentifiedImageError,
                OSError,
                Image.DecompressionBombError
            ):
                raise HTTPException(400, "Image invalide.")

            filename = f"{index:02d}-{uuid4().hex}.jpg"

            path = directory / filename

            saved_paths.append(path)

            path.write_bytes(content)

            photo = Photo(
                analysis_id=analysis.id,
                original_filename=(file.filename or filename)[:255],
                storage_path=path.relative_to(UPLOAD_DIR).as_posix(),
                content_type="image/jpeg",
                size_bytes=len(content),
                image_index=index
            )

            db.add(photo)

            photos.append(photo)

        db.flush()

        responses = [
            to_response(photo)
            for photo in photos
        ]

        db.commit()

        return responses

    except Exception:

        db.rollback()

        for path in saved_paths:
            path.unlink(missing_ok=True)

        raise


def get_analysis_photos(
    db: Session,
    analysis_id: UUID
) -> list[PhotoResponse]:

    if db.get(Analysis, analysis_id) is None:
        raise HTTPException(404, "Analyse introuvable.")

    statement = (
        select(Photo)
        .where(Photo.analysis_id == analysis_id)
        .order_by(Photo.image_index)
    )

    return [
        to_response(photo)
        for photo in db.scalars(statement).all()
    ]