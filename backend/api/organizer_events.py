from datetime import datetime, timezone
from fastapi import APIRouter, HTTPException, Depends
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from db.database import get_db
from api.dependencies import require_organizer_or_admin, require_admin
from models.user_model import User
from models.events_model import Event
from models.registration_model import Registration
from models.ticket_model import Ticket
from schemas.events_schema import EventCreate, EventRead, EventUpdate
from schemas.registrations_schemas import TicketCheckIn, TicketCheckInRead

router = APIRouter(prefix="/organizer/events", tags=["Organizer Events"])


async def get_manageable_event(
    db: AsyncSession,
    event_id: int,
    actor: User,
):
    statement = select(Event).where(Event.id == event_id)

    if actor.role != "admin":
        statement = statement.where(Event.organizer_id == actor.id)

    event = await db.scalar(statement)
    if event is None:
        raise HTTPException(status_code=404, detail="Event not found")

    return event


@router.get("/", response_model=list[EventRead])
async def list_events(
    actor: User = Depends(require_organizer_or_admin),
    db: AsyncSession = Depends(get_db),
) -> list[Event]:
    statement = select(Event)

    if actor.role != "admin":
        statement = statement.where(Event.organizer_id == actor.id)

    statement = statement.order_by(Event.created_at.desc(), Event.id.desc())
    result = await db.scalars(statement)
    return list(result.all())


@router.get("/{event_id}", response_model=EventRead)
async def read_event(
    event_id: int,
    actor: User = Depends(require_organizer_or_admin),
    db: AsyncSession = Depends(get_db),
) -> Event:
    event = await db.get(Event, event_id)
    if event is None:
        raise HTTPException(status_code=404, detail="Event not found")

    if event.organizer_id != actor.id:
        raise HTTPException(status_code=403, detail="Not your event")

    return await get_manageable_event(db, event_id, actor)


@router.post("/create", response_model=EventRead, status_code=201)
async def create_event(
    data: EventCreate,
    actor: User = Depends(require_organizer_or_admin),
    db: AsyncSession = Depends(get_db),
):
    event = Event(**data.model_dump(), organizer_id=actor.id)

    db.add(event)
    await db.commit()
    await db.refresh(event)
    return event


@router.delete("/{event_id}")
async def delete_event(
    event_id: int,
    actor: User = Depends(require_organizer_or_admin),
    db: AsyncSession = Depends(get_db),
):
    event = await get_manageable_event(db, event_id, actor)

    await db.delete(event)
    await db.commit()

    return {"event_deleted": event_id}


@router.patch("/{event_id}", response_model=EventRead)
async def update_event(
    event_id: int,
    data: EventUpdate,
    db: AsyncSession = Depends(get_db),
    actor: User = Depends(require_organizer_or_admin),
):
    event = await get_manageable_event(db, event_id, actor)

    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(event, field, value)

    await db.commit()
    await db.refresh(event)

    return event


@router.post("/{event_id}/publish", response_model=EventRead)
async def publish_event(
    event_id: int,
    actor: User = Depends(require_organizer_or_admin),
    db: AsyncSession = Depends(get_db),
):
    event = await get_manageable_event(db, event_id, actor)

    if event.status == "published":
        return event

    if event.status != "draft":
        raise HTTPException(
            status_code=409, detail="Only draft events can be published."
        )

    now_utc = datetime.now(timezone.utc).replace(tzinfo=None)
    if event.starts_at <= now_utc:
        raise HTTPException(
            status_code=409, detail="The event must start in the future."
        )

    event.status = "published"
    await db.commit()
    await db.refresh(event)

    return event


@router.post("/{event_id}/cancel", response_model=EventRead)
async def cancel_event(
    event_id: int,
    actor: User = Depends(require_organizer_or_admin),
    db: AsyncSession = Depends(get_db),
):
    event = await get_manageable_event(db, event_id, actor)
    if event.status == "cancelled":
        return event

    if event.status != "published":
        raise HTTPException(
            status_code=409, detail="Only published events can be cancelled."
        )

    now = datetime.now(timezone.utc).replace(tzinfo=None)
    if event.starts_at <= now:
        raise HTTPException(
            status_code=409, detail="An event cannot be cancelled after it starts."
        )

    event.status = "cancelled"
    await db.commit()
    await db.refresh(event)
    return event


@router.post("/{event_id}/check-in", response_model=TicketCheckInRead)
async def check_in_ticket(
    event_id: int,
    data: TicketCheckIn,
    actor: User = Depends(require_organizer_or_admin),
    db: AsyncSession = Depends(get_db),
):
    event_query = select(Event).where(Event.id == event_id)
    if actor.role != "admin":
        event_query = event_query.where(Event.organizer_id == actor.id)

    event = await db.scalar(event_query.with_for_update())
    if event is None:
        raise HTTPException(status_code=404, detail="Event not found")

    if event.status != "published":
        raise HTTPException(status_code=409, detail="Check in is unavailable")

    ticket = await db.scalar(
        select(Ticket)
        .join(Registration, Ticket.registration_id == Registration.id)
        .where(
            Ticket.qr_token == data.qr_token,
            Registration.event_id == event.id,
            Registration.status == "confirmed",
        )
        .with_for_update()
    )

    if ticket is None or ticket.qr_token != data.qr_token:
        raise HTTPException(status_code=404, detail="Ticket not found.")

    if ticket.checked_in_at is not None:
        raise HTTPException(status_code=409, detail="Ticket already checked in.")

    now = datetime.now(timezone.utc)
    ticket.checked_in_at = now.replace(tzinfo=None)

    response = TicketCheckInRead(
        ticket_id=ticket.id,
        registration_id=ticket.registration_id,
        checked_in_at=ticket.checked_in_at.replace(tzinfo=timezone.utc),
    )
    await db.commit()

    return response


@router.get("/{event_id}/attendance")
async def read_attendance(
    event_id: int,
    actor: User = Depends(require_organizer_or_admin),
    db: AsyncSession = Depends(get_db),
):
    await get_manageable_event(db, event_id, actor)
    result = await db.execute(
        select(func.count(Ticket.id), func.count(Ticket.checked_in_at))
        .select_from(Ticket)
        .join(Registration, Registration.id == Ticket.registration_id)
        .where(
            Registration.event_id == event_id,
            Registration.status == "confirmed",
        )
    )
    booked, checked_in = result.one()

    return {
        "booked": booked,
        "checked_in": checked_in,
        "not_checked_in": booked - checked_in,
    }


@router.get("/{event_id}/registrations")
async def list_event_registrations(
    event_id: int,
    actor: User = Depends(require_organizer_or_admin),
    db: AsyncSession = Depends(get_db),
):
    await get_manageable_event(db, event_id, actor)

    statement = (
        select(
            Registration.id,
            User.name,
            func.count(Ticket.id),
            func.count(Ticket.checked_in_at),
        )
        .select_from(Registration)
        .join(User, User.id == Registration.user_id)
        .join(Ticket, Ticket.registration_id == Registration.id)
        .where(
            Registration.event_id == event_id,
            Registration.status == "confirmed",
        )
        .group_by(Registration.id, User.name)
        .order_by(Registration.id.desc())
    )

    result = await db.execute(statement)

    return [
        {
            "registration_id": registration_id,
            "buyer_name": buyer_name,
            "booked": booked,
            "checked_in": checked_in,
        }
        for registration_id, buyer_name, booked, checked_in in result.all()
    ]
