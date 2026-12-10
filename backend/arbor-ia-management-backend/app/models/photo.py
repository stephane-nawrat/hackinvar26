from uuid import uuid4

from sqlalchemy import (
    Column,
    String,
    Integer,
    DateTime,
    ForeignKey,
    func
)

from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from app.core.database import Base


class Photo(Base):

    __tablename__ = "photos"

    id = Column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid4
    )

    analysis_id = Column(
        UUID(as_uuid=True),
        ForeignKey("analyses.id"),
        nullable=False,
        index=True
    )

    original_filename = Column(
        String(255),
        nullable=False
    )

    storage_path = Column(
        String(500),
        nullable=False,
        unique=True
    )

    content_type = Column(
        String(100),
        nullable=False
    )

    size_bytes = Column(
        Integer,
        nullable=False
    )

    image_index = Column(
        Integer,
        nullable=False
    )

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False
    )

    analysis = relationship(
        "Analysis",
        back_populates="photos"
    )