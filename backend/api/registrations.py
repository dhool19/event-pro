from datetime import datetime, timezone, tzinfo
from fastapi import APIRouter, HTTPException, Depends, Response
from sqlalchemy import select, func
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
        select(Registration.id).where(
            Registration.event_id == event.id,
            Registration.user_id == current_user.id,
        )
    )

    if existing_registration is not None:
        raise HTTPException(status_code=409, detail="You are already registered")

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

    registration = Registration(event_id=event.id, user_id=current_user.id)

    db.add(registration)
    await db.flush()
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
