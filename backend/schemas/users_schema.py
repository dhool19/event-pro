import phonenumbers
from pydantic import field_validator
from typing import Annotated, Literal

from pydantic import (
    BaseModel,
    ConfigDict,
    EmailStr,
    Field,
    PastDate,
    StringConstraints,
    model_validator,
)

from models.user_model import GermanState

Name = Annotated[
    str,
    StringConstraints(strip_whitespace=True, min_length=1, max_length=60),
]


class UserCreate(BaseModel):
    first_name: Name
    last_name: Name
    dob: PastDate
    state: GermanState
    role: Literal["attendee", "organizer"]
    phone_number: str = Field(max_length=16)
    email: EmailStr = Field(max_length=255)
    password: str = Field(min_length=15, max_length=128)
    confirm_password: str = Field(min_length=1, max_length=128)

    @field_validator("phone_number", mode="before")
    @classmethod
    def validate_german_phone(cls, v: str) -> str:
        if not isinstance(v, str):
            raise ValueError("Phone number must not be string")
        v = v.strip()
        try:
            parsed = phonenumbers.parse(v, "DE")
        except phonenumbers.NumberParseException:
            raise ValueError("Invalid phone number format")

        if not phonenumbers.is_valid_number(parsed):
            raise ValueError("Invalid German phone number")

        if parsed.country_code != 49:
            raise ValueError("Only German phone numbers are allowed")

        return phonenumbers.format_number(parsed, phonenumbers.PhoneNumberFormat.E164)

    @model_validator(mode="after")
    def validate(self):
        if self.password != self.confirm_password:
            raise ValueError("Passwords do not match")
        if len(f"{self.first_name} {self.last_name}") > 120:
            raise ValueError("Full name must be at most 120 characters.")
        return self


class UserRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    first_name: str
    last_name: str
    email: EmailStr
    state: GermanState
    role: str


class UserLogin(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class TokenResponse(BaseModel):
    access_token: str
    token_type: Literal["bearer"] = "bearer"
