from uuid import uuid4

from sqlalchemy import (
    Column,
    String,
    Float,
    DateTime,
    Boolean,
    CheckConstraint,
    func
)

from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from app.core.database import Base


class Tree(Base):

    __tablename__ = "trees"

    id = Column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid4
    )

    common_name = Column(String(255), nullable=True)

    scientific_name = Column(String(255), nullable=True)

    family = Column(String(255), nullable=True)

    latitude = Column(Float, nullable=False)

    longitude = Column(Float, nullable=False)

    is_archived = Column(
        Boolean,
        nullable=False,
        default=False
    )

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False
    )

    updated_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False
    )

    analyses = relationship(
        "Analysis",
        back_populates="tree",
        order_by="Analysis.analyzed_at.desc()"
    )

    interventions = relationship(
        "Intervention",
        back_populates="tree"
    )

    __table_args__ = (
        CheckConstraint(
            "latitude >= -90 AND latitude <= 90",
            name="check_tree_latitude"
        ),
        CheckConstraint(
            "longitude >= -180 AND longitude <= 180",
            name="check_tree_longitude"
        ),
    )