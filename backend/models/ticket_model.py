from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, func
from secrets import token_urlsafe
from db.database import Base


def generate_ticket_token() -> str:
    return token_urlsafe(32)


class Ticket(Base):
    __tablename__ = "tickets"
    id = Column(Integer, primary_key=True)
    registration_id = Column(
        Integer, ForeignKey("registrations.id"), nullable=False, index=True
    )
    qr_token = Column(
        String(64),
        nullable=False,
        unique=True,
        default=generate_ticket_token,
    )
    checked_in_at = Column(DateTime, nullable=True)
