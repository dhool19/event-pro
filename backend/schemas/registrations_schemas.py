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


class RegistrationCreate(BaseModel):
    quantity: int = Field(strict=True, ge=1)
