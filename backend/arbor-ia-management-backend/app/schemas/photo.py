from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class PhotoResponse(BaseModel):

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    analysis_id: UUID
    original_filename: str
    content_type: str
    size_bytes: int
    image_index: int
    created_at: datetime
    url: str