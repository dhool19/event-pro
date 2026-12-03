from datetime import datetime, timezone, tzinfo
from fastapi import APIRouter, HTTPException, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from db.database import get_db
from api.dependencies import get_current_user
from models.registration_model import Registration
from models.events_model import Event
from models.user_model import User
from schemas.registrations_schemas import RegistrationRead

router = APIRouter(prefix="/events", tags=["Registrations"])


@router.post("/{event_id}/registrations", response_model=RegistrationRead)
async def register_for_event(
    db: AsyncSession = Depends(get_db),
    event_id=int,
    current_user: User = Depends(get_current_user),
) -> Registration:

    event = await db.scalar(select(Event).where(Event.id == event_id).with_for_update())
    if event is None or event.status != "published":
        raise HTTPException(status_code=400, detail="Event not found")

    now_utc = datetime.now(timezone.utc).replace(tzinfo=None)
    if event.starts_at <= now_utc:
        raise HTTPException(status_code=409, detail="Registration is closed")

    existing_registration = await db.scalar(
        select(Registration.id).where(
            Registration.event_id == event.id,
            Registration.user_id == current_user.id,
        )
    )

    if existing_registration is not None:
        raise HTTPException(status_code=409, detail="You are already registered")

    confirmed_ids = await db.scalars(
        select(Registration.id)
        .where(
            Registration.event_id == event.id,
            Registration.status == "confirmed",
        )
        .limit(event.capacity)
        .with_for_update()
    )
    if len(confirmed_ids.all()) >= event.capacity:
        raise HTTPException(status_code=409, detail="This event is full")

    registration = Registration(event_id=event.id, user_id=current_user.id)
    db.add(registration)
    await db.commit()
    await db.refresh(registration)

    return registration
