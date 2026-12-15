from datetime import datetime, timezone
from fastapi import APIRouter, HTTPException, Query, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from db.database import get_db
from schemas.events_schema import PublicEventRead
from models.events_model import Event

router = APIRouter(prefix="/events", tags=["Public Events"])


def upcoming_published_events():
    now_utc = datetime.now(timezone.utc).replace(tzinfo=None)

    return select(Event).where(
        Event.status == "published",
        Event.starts_at > now_utc,
    )


def past_published_events():
    now_utc = datetime.now(timezone.utc).replace(tzinfo=None)

    return select(Event).where(
        Event.status == "published",
        Event.starts_at <= now_utc,
    )


@router.get("/", response_model=list[PublicEventRead])
async def list_public_events(
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: AsyncSession = Depends(get_db),
):
    statement = (
        upcoming_published_events()
        .order_by(Event.starts_at.asc(), Event.id.asc())
        .offset(offset)
        .limit(limit)
    )

    result = await db.scalars(statement)
    return list(result.all())


@router.get("/past-events", response_model=list[PublicEventRead])
async def list_past_public_events(
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: AsyncSession = Depends(get_db),
):
    statement = (
        past_published_events()
        .order_by(Event.starts_at.desc(), Event.id.desc())
        .offset(offset)
        .limit(limit)
    )

    result = await db.scalars(statement)
    return list(result.all())


@router.get("/{event_id}", response_model=PublicEventRead)
async def read_public_event(
    event_id: int,
    db: AsyncSession = Depends(get_db),
):
    event = await db.scalar(upcoming_published_events().where(Event.id == event_id))

    if event is None:
        raise HTTPException(status_code=404, detail="Event not found")

    return event
