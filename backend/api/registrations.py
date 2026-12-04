from datetime import datetime, timezone, tzinfo
from fastapi import APIRouter, HTTPException, Depends, Response
from sqlalchemy import select, func, delete
from sqlalchemy.ext.asyncio import AsyncSession
from starlette.concurrency import run_in_threadpool

from db.database import get_db
from api.dependencies import get_current_user
from models.registration_model import Registration
from models.events_model import Event
from models.user_model import User
from models.ticket_model import Ticket
from schemas.registrations_schemas import (
    RegistrationRead,
    RegistrationCreate,
    MyRegistrationRead,
)
from services.ticket_pdf import build_ticket_pdf

router = APIRouter(prefix="/events", tags=["Registrations"])

my_registration_router = APIRouter(
    prefix="/me/registrations",
    tags=["My Registrations"],
)


@router.post(
    "/{event_id}/registrations", response_model=RegistrationRead, status_code=201
)
async def register_for_event(
    event_id: int,
    data: RegistrationCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Registration:

    event = await db.scalar(select(Event).where(Event.id == event_id).with_for_update())
    if event is None or event.status != "published":
        raise HTTPException(status_code=400, detail="Event not found")

    now_utc = datetime.now(timezone.utc).replace(tzinfo=None)
    if event.starts_at <= now_utc:
        raise HTTPException(status_code=409, detail="Registration is closed")

    existing_registration = await db.scalar(
        select(Registration)
        .where(
            Registration.event_id == event.id,
            Registration.user_id == current_user.id,
        )
        .with_for_update()
    )

    if (
        existing_registration is not None
        and existing_registration.status != "cancelled"
    ):
        raise HTTPException(
            status_code=409, detail="You already have a booking for this event."
        )

    reserved_ids = await db.scalars(
        select(Ticket.id)
        .join(Registration, Ticket.registration_id == Registration.id)
        .where(Registration.event_id == event.id, Registration.status == "confirmed")
        .limit(event.capacity)
        .with_for_update()
    )

    remaining = event.capacity - len(reserved_ids.all())
    if data.quantity > remaining:
        raise HTTPException(
            status_code=409, detail=f"Only {remaining} ticket(s) available"
        )

    if existing_registration is None:
        registration = Registration(event_id=event.id, user_id=current_user.id)
        db.add(registration)
        await db.flush()
    else:
        registration = existing_registration

    await db.execute(delete(Ticket).where(Ticket.registration_id == registration.id))

    registration.status = "confirmed"
    registration.registered_at = now_utc
    db.add_all([Ticket(registration_id=registration.id) for _ in range(data.quantity)])

    await db.commit()
    await db.refresh(registration)

    return registration


@my_registration_router.get("/{registration_id}/tickets.pdf")
async def download_tickets(
    registration_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Response:
    registration = await db.scalar(
        select(Registration).where(
            Registration.id == registration_id,
            Registration.user_id == current_user.id,
            Registration.status == "confirmed",
        )
    )

    if registration is None:
        raise HTTPException(status_code=404, detail="Booking not found")

    event = await db.get(Event, registration.event_id)
    if event is None or event.status != "published":
        raise HTTPException(status_code=409, detail="Tickets are unavailable")

    result = await db.scalars(
        select(Ticket)
        .where(Ticket.registration_id == registration.id)
        .order_by(Ticket.id)
    )

    tickets = list(result.all())
    if not tickets:
        raise HTTPException(status_code=409, detail="No ticket for this booking")

    pdf = await run_in_threadpool(build_ticket_pdf, event, tickets)

    return Response(
        content=pdf,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="tickets-eventpro-{current_user.last_name}.pdf"',
            "Cache-Control": "no-store",
        },
    )


@my_registration_router.get("/", response_model=list[MyRegistrationRead])
async def list_my_registrations(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    ticket_count = (
        select(func.count(Ticket.id))
        .where(Ticket.registration_id == Registration.id)
        .scalar_subquery()
    )

    result = await db.execute(
        select(Registration, Event, ticket_count.label("quantity"))
        .join(Event, Event.id == Registration.event_id)
        .where(Registration.user_id == current_user.id)
        .order_by(Registration.id.desc()),
    )

    return [
        MyRegistrationRead(
            id=registration.id,
            event_title=event.title,
            quantity=quantity,
            status=registration.status,
            can_download=(
                registration.status == "confirmed"
                and event.status == "published"
                and quantity > 0
            ),
        )
        for registration, event, quantity in result.all()
    ]


@my_registration_router.post("/{registration_id}/cancel", status_code=204)
async def cancel_registration(
    registration_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    owner_filter = (
        Registration.id == registration_id,
        Registration.user_id == current_user.id,
    )

    event_id = await db.scalar(select(Registration.event_id).where(*owner_filter))

    if event_id is None:
        raise HTTPException(status_code=404, detail="Booking not found.")

    event = await db.scalar(select(Event).where(Event.id == event_id).with_for_update())

    if event is None:
        raise HTTPException(status_code=404, detail="Event not found")

    registration = await db.scalar(
        select(Registration).where(*owner_filter).with_for_update()
    )
    if registration is None:
        raise HTTPException(status_code=404, detail="Booking not found.")

    if registration.status == "cancelled":
        return Response(status_code=204)

    now_utc = datetime.now(timezone.utc).replace(tzinfo=None)
    if (
        registration.status != "confirmed"
        or event.status != "published"
        or event.starts_at <= now_utc
    ):
        raise HTTPException(
            status_code=409, detail="This booking can no longer be cancelled."
        )

    checked_in_ticket_id = await db.scalar(
        select(Ticket.id)
        .where(
            Ticket.registration_id == registration.id,
            Ticket.checked_in_at.is_not(None),
        )
        .limit(1)
        .with_for_update()
    )

    if checked_in_ticket_id is not None:
        raise HTTPException(
            status_code=409,
            detail="A ticket from this booking has already been checked in.",
        )

    registration.status = "cancelled"
    await db.commit()
    return Response(status_code=204)
