from datetime import date
from enum import Enum as PythonEnum

from db.database import Base
from sqlalchemy import Column, String, Integer, DateTime, Enum, Date, func
from sqlalchemy.orm import validates


class GermanState(str, PythonEnum):
    """German federal states shown in the signup dropdown."""

    BADEN_WUERTTEMBERG = "Baden-Württemberg"
    BAVARIA = "Bayern"
    BERLIN = "Berlin"
    BRANDENBURG = "Brandenburg"
    BREMEN = "Bremen"
    HAMBURG = "Hamburg"
    HESSE = "Hessen"
    LOWER_SAXONY = "Niedersachsen"
    MECKLENBURG_VORPOMMERN = "Mecklenburg-Vorpommern"
    NORTH_RHINE_WESTPHALIA = "Nordrhein-Westfalen"
    RHINELAND_PALATINATE = "Rheinland-Pfalz"
    SAARLAND = "Saarland"
    SAXONY = "Sachsen"
    SAXONY_ANHALT = "Sachsen-Anhalt"
    SCHLESWIG_HOLSTEIN = "Schleswig-Holstein"
    THURINGIA = "Thüringen"


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False)
    email = Column(String(255), unique=True, index=True)
    hashed_password = Column(String(255), nullable=False)
    role = Column(String(20), nullable=False, server_default="attendee")
    created_at = Column(DateTime, nullable=False, server_default=func.now())

    first_name = Column(String(60), nullable=False)
    last_name = Column(String(60), nullable=False)
    dob = Column(Date, nullable=False)
    phone_number = Column(String(16), nullable=False, unique=True, index=True)
    state = Column(
        Enum(GermanState, name="german_state", validate_strings=True),
        nullable=False,
    )

    @validates("dob")
    def validate_dob(self, key, value):
        if value is not None and value >= date.today():
            raise ValueError("Date of birth must be in past.")
        return value

    @validates("first_name", "last_name")
    def validate_names(self, key, value):
        if value is None:
            return None

        value = value.strip()
        if not value:
            raise ValueError(f"{key} cannot be empty")
        return value

    @validates("phone_number")
    def validate_phone(self, key, value):
        if value is None:
            return None

        value = value.strip()

        if not value.startswith("+49"):
            raise ValueError("Phone number must start with +49")

        if len(value) > 16:
            raise ValueError("Phone number too long")

        return value
