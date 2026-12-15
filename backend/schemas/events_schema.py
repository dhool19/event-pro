from typing import Optional, Self
from datetime import datetime, timezone
from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    model_validator,
    field_validator,
)
from models.user_model import GermanState


class EventCreate(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    title: str = Field(min_length=1, max_length=150)
    description: str = Field(min_length=1, max_length=5000)
    cover_image_url: Optional[str] = Field(None, max_length=1000)

    starts_at: datetime
    ends_at: datetime

    venue_name: str = Field(min_length=1, max_length=200)
    address_line1: str = Field(min_length=1, max_length=300)
    city: str = Field(min_length=1, max_length=100)
    state: GermanState
    postal_code: str = Field(min_length=1, max_length=5)
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)

    capacity: int = Field(gt=0)
    price_cents: int = Field(ge=0)

    @model_validator(mode="after")
    def validate_event_times(self) -> Self:
        if self.ends_at <= self.starts_at:
            raise ValueError("The event must end after it starts.")
        return self


class EventRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    description: str
    cover_image_url: str | None

    status: str
    created_at: datetime
    updated_at: datetime

    starts_at: datetime
    ends_at: datetime

    venue_name: str
    address_line1: str
    city: str
    state: GermanState
    postal_code: str
    latitude: float
    longitude: float

    capacity: int
    price_cents: int

    @field_validator("starts_at", "ends_at", mode="before")
    @classmethod
    def add_utc_timezone(cls, value):
        if isinstance(value, datetime) and value.tzinfo is None:
            return value.replace(tzinfo=timezone.utc)
        return value


class EventUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    title: Optional[str] = Field(None, min_length=1, max_length=150)
    description: Optional[str] = Field(None, min_length=1, max_length=5000)
    cover_image_url: Optional[str] = Field(None, max_length=1000)

    starts_at: Optional[datetime] = None
    ends_at: Optional[datetime] = None

    venue_name: Optional[str] = Field(None, min_length=1, max_length=200)
    address_line1: Optional[str] = Field(None, min_length=1, max_length=300)
    city: Optional[str] = Field(None, min_length=1, max_length=100)
    state: Optional[GermanState] = None
    postal_code: Optional[str] = Field(None, min_length=1, max_length=5)
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)

    capacity: Optional[int] = Field(None, gt=0)
    price_cents: Optional[int] = Field(None, ge=0)


class PublicEventRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    description: str

    starts_at: datetime
    ends_at: datetime

    venue_name: str
    address_line1: str
    city: str
    state: GermanState
    postal_code: str
    latitude: float
    longitude: float

    capacity: int
    price_cents: int

    @field_validator("starts_at", "ends_at", mode="before")
    @classmethod
    def add_utc_timezone(cls, value):
        if isinstance(value, datetime) and value.tzinfo is None:
            return value.replace(tzinfo=timezone.utc)
        return value
