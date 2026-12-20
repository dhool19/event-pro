from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from starlette.concurrency import run_in_threadpool

from db.database import get_db
from ai.event_search import search_events
from api.public_events import upcoming_published_events
from schemas.ai_schema import SearchRequest
from schemas.events_schema import PublicEventRead

router = APIRouter(prefix="/ai", tags=["AI Events"])


@router.post("/", response_model=list[PublicEventRead])
async def ai_event_search(
    request: SearchRequest,
    db: AsyncSession = Depends(get_db),
):
    result = await db.scalars(upcoming_published_events())

    events = list(result.all())

    return await run_in_threadpool(search_events, request.query, events)
