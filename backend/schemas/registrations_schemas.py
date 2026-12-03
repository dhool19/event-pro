from typing import Optional
from datetime import datetime
from pydantic import BaseModel, ConfigDict

from models.registration_model import Registration


class RegistrationRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    event_id: int
    user_id: int
    status: str
    registered_at: datetime
