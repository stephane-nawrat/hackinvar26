from uuid import uuid4

from sqlalchemy import (
    Column,
    String,
    DateTime,
    ForeignKey,
    Index,
    func
)

from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import relationship

from app.core.database import Base


class Analysis(Base):

    __tablename__ = "analyses"

    id = Column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid4
    )

    tree_id = Column(
        UUID(as_uuid=True),
        ForeignKey("trees.id"),
        nullable=False
    )

    analyzed_at = Column(
        DateTime(timezone=True),
        nullable=False
    )

    health_status = Column(
        String(50),
        nullable=True
    )

    urgency = Column(
        String(20),
        nullable=True
    )

    analysis_data = Column(
        JSONB,
        nullable=False
    )

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False
    )

    tree = relationship(
        "Tree",
        back_populates="analyses"
    )

    photos = relationship(
        "Photo",
        back_populates="analysis"
    )

    __table_args__ = (
        Index(
            "ix_analyses_tree_date",
            "tree_id",
            "analyzed_at"
        ),
    )