from fastapi import APIRouter, HTTPException, Depends
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from starlette.concurrency import run_in_threadpool

from db.database import get_db
from models.user_model import User
from schemas.users_schema import UserCreate, UserRead
from core.security import hash_password

router = APIRouter(prefix="/auth", tags=["Auth"])

@router.post("/register", response_model=UserRead, status_code=201)
async def register_user(data: UserCreate, db: AsyncSession = Depends(get_db)):
    email = str(data.email).lower()
    result = await db.execute(select(User).where(User.email == email))
    existing_user = result.scalar_one_or_none()

    if existing_user:
        raise HTTPException(status_code=409, detail="Email alreday registered")

    password_hash = await run_in_threadpool(hash_password, data.password)

    user = User(
        name=f"{data.first_name} {data.last_name}",
        first_name=data.first_name,
        last_name=data.last_name,
        email=email,
        dob=data.dob,
        phone_number=data.phone_number,
        state=data.state,
        hashed_password=password_hash,
    )
    db.add(user)

    try:
        await db.commit()
    except IntegrityError as e:
        await db.rollback()

        if e.orig.args[0] == 1062:
            raise HTTPException(status_code=409, detail="Email already exists") from e
        raise
    await db.refresh(user)
    return user
