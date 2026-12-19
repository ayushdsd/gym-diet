import logging
from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import exc as sa_exc, func
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.core.config import settings
from app.core.rate_limit import limiter
from app.core.security import create_access_token, get_password_hash, verify_password
from app.models.models import Gym, User
from app.schemas.user import Token, UserCreate, UserOut
from app.services.profile import clean_name
from app.services.solo import get_solo_gym

router = APIRouter()
logger = logging.getLogger(__name__)


def _client_ip(request: Request) -> str:
    # Render (and Railway) put the real client IP first in X-Forwarded-For
    fwd = request.headers.get("x-forwarded-for")
    if fwd:
        return fwd.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


@router.post("/register", response_model=UserOut)
def register(payload: UserCreate, request: Request, db: Session = Depends(get_db)):
    limiter.check(f"register:{_client_ip(request)}", settings.LOGIN_RATE_LIMIT_PER_MINUTE, 60)
    if payload.solo or payload.gym_id is None:
        gym = get_solo_gym(db)
    else:
        gym = db.get(Gym, payload.gym_id)
    if not gym:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="gym_not_found")
    email = payload.email.lower()
    existing = db.query(User).filter(func.lower(User.email) == email).first()
    if existing:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="email_exists")
    # Public sign-up always creates a member. Admins are promoted by scripts/promote_admin.py.
    user = User(
        email=email,
        hashed_password=get_password_hash(payload.password),
        gym_id=gym.id,
        role="member",
        display_name=clean_name(payload.display_name),
    )
    db.add(user)
    try:
        db.commit()
    except sa_exc.IntegrityError:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="email_exists")
    db.refresh(user)
    return user


@router.post("/login", response_model=Token)
def login(request: Request, form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    email = (form_data.username or "").strip().lower()
    limiter.check(f"login-ip:{_client_ip(request)}", settings.LOGIN_RATE_LIMIT_PER_MINUTE * 3, 60, "too_many_attempts")
    limiter.check(f"login-email:{email}", settings.LOGIN_RATE_LIMIT_PER_MINUTE, 60, "too_many_attempts")
    user = db.query(User).filter(func.lower(User.email) == email).first()
    if not user or not verify_password(form_data.password, user.hashed_password):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="invalid_credentials")
    token = create_access_token(
        {"sub": str(user.id), "gym_id": user.gym_id, "role": user.role},
        timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES),
    )
    return {
        "access_token": token,
        "token_type": "bearer",
        "user_id": user.id,
        "gym_id": user.gym_id,
        "onboarding_completed": bool(user.onboarding_completed),
    }
