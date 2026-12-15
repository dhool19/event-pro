from sqlalchemy import (
    Float,
    Column,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Enum,
    Text,
    Numeric,
    CheckConstraint,
    func,
)
from decimal import Decimal
from db.database import Base
from models.user_model import GermanState


class Event(Base):
    __tablename__ = "events"

    id = Column(Integer, primary_key=True)
    organizer_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)

    # Content
    title = Column(String(150), nullable=False)
    description = Column(Text, nullable=False)
    cover_image_url = Column(String(1000), nullable=True)

    # Lifecycle
    status = Column(String(20), nullable=False, server_default="draft")
    created_at = Column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    updated_at = Column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )

    # Schedule
    starts_at = Column(DateTime(timezone=True), nullable=False, index=True)
    ends_at = Column(DateTime(timezone=True), nullable=False)

    # Location
    venue_name = Column(String(200), nullable=False)
    address_line1 = Column(String(300), nullable=False)
    city = Column(String(100), nullable=False)
    state = Column(
        Enum(
            GermanState,
            name="german_state",
            validate_strings=True,
            values_callable=lambda e: [m.value for m in e],
        ),
        nullable=False,
    )
    postal_code = Column(String(5), nullable=False)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)

    # Ticketing
    capacity = Column(Integer, nullable=False)
    price_cents = Column(Numeric(10, 2), nullable=False)

    __table_args__ = (
        CheckConstraint("ends_at > starts_at", name="ck_events_time_order"),
        CheckConstraint("price_cents > 0", name="ck_events_price_nonnegitive"),
        CheckConstraint("capacity > 0", name="ck_events_capacity_positive"),
    )
