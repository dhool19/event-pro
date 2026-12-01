from fastapi import Depends, HTTPException
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.ext.asyncio import AsyncSession
from jwt import InvalidTokenError

from db.database import get_db
from core.security import decode_access_token
from models.user_model import User

bearer_schema = HTTPBearer(auto_error=False)


async def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_schema),
    db: AsyncSession = Depends(get_db),
):
    unauthorized = HTTPException(
        status_code=401,
        detail="Missing invalid or expired access token.",
        headers={"WWW-Authenticate": "Bearer"},
    )

    if credentials is None:
        return unauthorized

    try:
        user_id = decode_access_token(credentials.credentials)
    except (InvalidTokenError, ValueError, TypeError) as exc:
        raise unauthorized from exc

    user = await db.get(User, user_id)
    if user is None:
        raise unauthorized

    return user


async def require_organizer(
    current_user: User = Depends(get_current_user),
) -> User:
    if current_user.role != "organizer":
        raise HTTPException(status_code=403, detail="Organizer access required")

    return current_user
