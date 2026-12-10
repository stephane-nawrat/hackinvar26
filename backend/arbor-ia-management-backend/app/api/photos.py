from uuid import UUID

from fastapi import (
    APIRouter,
    Depends,
    File,
    UploadFile,
    HTTPException
)

from fastapi.responses import FileResponse

from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.photo import Photo
from app.schemas.photo import PhotoResponse

from app.services.photo_service import (
    save_photos,
    get_analysis_photos,
    UPLOAD_DIR
)


router = APIRouter(
    prefix="/api",
    tags=["Photos"]
)


@router.post(
    "/analyses/{analysis_id}/photos",
    response_model=list[PhotoResponse],
    status_code=201
)
def upload_photos(
    analysis_id: UUID,
    files: list[UploadFile] = File(...),
    db: Session = Depends(get_db)
):

    return save_photos(
        db,
        analysis_id,
        files
    )


@router.get(
    "/analyses/{analysis_id}/photos",
    response_model=list[PhotoResponse]
)
def list_photos(
    analysis_id: UUID,
    db: Session = Depends(get_db)
):

    return get_analysis_photos(
        db,
        analysis_id
    )


@router.get("/photos/{photo_id}/content")
def get_photo(
    photo_id: UUID,
    db: Session = Depends(get_db)
):

    photo = db.get(Photo, photo_id)

    if photo is None:
        raise HTTPException(404, "Photo introuvable.")

    path = (UPLOAD_DIR / photo.storage_path).resolve()

    if (
        not path.is_relative_to(UPLOAD_DIR)
        or not path.is_file()
    ):
        raise HTTPException(404, "Fichier introuvable.")

    return FileResponse(
        path=path,
        media_type=photo.content_type
    )