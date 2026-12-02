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
    phone_number: str = Field(
        pattern=r"^\+[1-9][0-9]{1,14}$",
        max_length=16,
    )
    email: EmailStr = Field(max_length=255)
    password: str = Field(min_length=15, max_length=128)

    @classmethod
    @model_validator(mode="after")
    def validate(self):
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
