from uuid import uuid4

from sqlalchemy import (
    Column,
    String,
    Text,
    DateTime,
    ForeignKey,
    CheckConstraint,
    func
)

from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from app.core.database import Base


class Intervention(Base):

    __tablename__ = "interventions"

    id = Column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid4
    )

    tree_id = Column(
        UUID(as_uuid=True),
        ForeignKey("trees.id"),
        nullable=False,
        index=True
    )

    intervention_date = Column(
        DateTime(timezone=True),
        nullable=False
    )

    type = Column(
        String(100),
        nullable=False
    )

    description = Column(
        Text,
        nullable=False
    )

    status = Column(
        String(30),
        nullable=False,
        default="planned"
    )

    notes = Column(
        Text,
        nullable=True
    )

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False
    )

    tree = relationship(
        "Tree",
        back_populates="interventions"
    )

    __table_args__ = (
        CheckConstraint(
            "status IN ('planned', 'in_progress', "
            "'completed', 'cancelled')",
            name="check_intervention_status"
        ),
    )