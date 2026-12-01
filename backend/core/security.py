import os
from datetime import datetime, timedelta, timezone
from pathlib import Path

import jwt
from dotenv import load_dotenv
from pwdlib import PasswordHash

load_dotenv(Path(__file__).resolve().parents[1] / ".env")

password_hasher = PasswordHash.recommended()


def hash_password(password: str) -> str:
    return password_hasher.hash(password)


def verify_password(plain_password: str, hash_password: str) -> bool:
    return password_hasher.verify(plain_password, hash_password)


def create_access_token(user_id: int) -> str:
    secret_key = os.environ["JWT_SECRET_KEY"]
    token_minutes = int(os.environ["JWT_ACCESS_TOKEN_MINUTES"])

    if token_minutes <= 0:
        raise ValueError("Access token minutes should be greater than 0.")

    now = datetime.now(timezone.utc)

    return jwt.encode(
        {
            "sub": str(user_id),
            "iat": now,
            "exp": now + timedelta(minutes=token_minutes),
        },
        secret_key,
        algorithm=os.environ["JWT_ALGORITHM"],
    )


def decode_access_token(token: str):
    payload = jwt.decode(
        token,
        os.environ["JWT_SECRET_KEY"],
        algorithms=os.environ["JWT_ALGORITHM"],
        options={"require": ["exp", "sub"]},
    )
    return int(payload["sub"])
