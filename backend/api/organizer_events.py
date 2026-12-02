from fastapi import APIRouter, HTTPException, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from db.database import get_db
from api.dependencies import require_organizer
from models.user_model import User
from models.events_model import Event
from schemas.events_schema import EventCreate, EventRead, EventUpdate

router = APIRouter(prefix="/organizer/events", tags=["Organizer Events"])


@router.get("/", response_model=list[EventRead])
async def list_events(
    organizer: User = Depends(require_organizer),
    db: AsyncSession = Depends(get_db),
) -> list[Event]:
    statement = (
        select(Event)
        .where(Event.organizer_id == organizer.id)
        .order_by(Event.created_at.desc(), Event.id.desc())
    )

    result = await db.scalars(statement)
    return list(result.all())


@router.get("/{event_id}", response_model=EventRead)
async def read_event(
    event_id: int,
    organizer: User = Depends(require_organizer),
    db: AsyncSession = Depends(get_db),
) -> Event:
    event = await db.get(Event, event_id)
    if event is None:
        raise HTTPException(status_code=404, detail="Event not found")
    if event.organizer_id != organizer.id:
        raise HTTPException(status_code=403, detail="Not your event")
    return event


@router.post("/create", response_model=EventRead, status_code=201)
async def create_event(
    data: EventCreate,
    organizer: User = Depends(require_organizer),
    db: AsyncSession = Depends(get_db),
):
    event = Event(**data.model_dump(), organizer_id=organizer.id)

    db.add(event)
    await db.commit()
    await db.refresh(event)
    return event


@router.delete("/{event_id}")
async def delete_event(
    event_id: int,
    organizer: User = Depends(require_organizer),
    db: AsyncSession = Depends(get_db),
):
    event = await db.scalar(
        select(Event).where(
            Event.id == event_id,
            Event.organizer_id == organizer.id,
        )
    )

    if event is None:
        raise HTTPException(status_code=404, detail="Event not found")

    await db.delete(event)
    await db.commit()

    return {"event_deleted": event_id}


@router.patch("/{event_id}", response_model=EventRead)
async def update_event(
    event_id: int,
    data: EventUpdate,
    db: AsyncSession = Depends(get_db),
    organizer: User = Depends(require_organizer),
):
    event = await db.scalar(
        select(Event).where(
            Event.id == event_id,
            Event.organizer_id == organizer.id,
        )
    )

    if event is None:
        raise HTTPException(status_code=404, detail="Event not found")

    update_data = data.model_dump(exclude_unset=True)

    for key, value in update_data.items():
        setattr(event, key, value)

    await db.commit()
    await db.refresh(event)

    return event
