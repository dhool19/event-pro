from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field

from models.registration_model import Registration


class RegistrationRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    event_id: int
    user_id: int
    status: str
    registered_at: datetime


class MyRegistrationRead(BaseModel):
    id: int
    event_title: str
    quantity: int
    status: str
    can_download: bool


class RegistrationCreate(BaseModel):
    quantity: int = Field(strict=True, ge=1)


class TicketCheckIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    qr_token: str = Field(pattern=r"^[A-Za-z0-9_-]{43}$")


class TicketCheckInRead(BaseModel):
    ticket_id: int
    registration_id: int
    checked_in_at: datetime
