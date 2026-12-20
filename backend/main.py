from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from db.database import engine

from api.auth import router as auth_router
from api.organizer_events import router as organizer_events_router
from api.public_events import router as public_events_router
from api.registrations import router as registrations_users
from api.registrations import router as my_registration_router
from api.locations import router as locations_router
from api.ai_search import router as ai_router

app = FastAPI(title="EventPro: Event Management System")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_headers=["*"],
    allow_methods=["GET", "POST", "DELETE", "PATCH"],
)

app.include_router(auth_router)
app.include_router(organizer_events_router)
app.include_router(public_events_router)
app.include_router(registrations_users)
app.include_router(my_registration_router)
app.include_router(locations_router)
app.include_router(ai_router)


@app.get("/health")
def health_status():
    return {"status": "ok"}


@app.get("/db-check")
async def database_status():
    async with engine.connect() as connection:
        result = await connection.execute(text("SELECT 1"))
        return {"mysql_connected": result.scalar_one() == 1}
