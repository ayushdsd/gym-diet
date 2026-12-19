from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from datetime import date, datetime, timedelta, timezone

from sqlalchemy import func, or_

from app.api.deps import get_db, get_current_user, require_admin, require_admin_in_same_gym
from app.models.models import Gym, GymMembership, GymPost, User
from app.schemas.gym import GymBrandIn, GymCreate, GymOut, GymPostIn, MembershipIn
from app.services.meal_logging import local_today
from app.services.solo import SOLO_GYM_LOCATION, get_solo_gym, is_solo_gym

router = APIRouter()


def _out(gym: Gym) -> GymOut:
    return GymOut(id=gym.id, name=gym.name, location=gym.location, is_solo=is_solo_gym(gym))


@router.get("/locations", response_model=list[str])
def list_locations(db: Session = Depends(get_db)):
    """Public endpoint to list all unique gym locations"""
    locations = db.query(Gym.location).filter(Gym.location != SOLO_GYM_LOCATION).distinct().order_by(Gym.location).all()
    return [loc[0] for loc in locations]


@router.get("", response_model=list[GymOut])
def list_gyms(location: str = Query(None), db: Session = Depends(get_db)):
    """Public endpoint to list all gyms, optionally filtered by location"""
    query = db.query(Gym).filter(Gym.location != SOLO_GYM_LOCATION)
    if location:
        query = query.filter(func.lower(Gym.location) == func.lower(location))
    gyms = query.order_by(Gym.name).all()
    return gyms


@router.get("/solo", response_model=GymOut)
def get_solo(db: Session = Depends(get_db)):
    """Public. The shared league for people who sign up without a gym."""
    return _out(get_solo_gym(db))


@router.post("", response_model=GymOut, status_code=201)
def create_gym(payload: GymCreate, db: Session = Depends(get_db), admin=Depends(require_admin)):
    """Admins only. Previously anyone could create gyms without logging in."""
    existing = db.query(Gym).filter(Gym.name == payload.name).first()
    if existing:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Gym already exists")
    gym = Gym(name=payload.name, location=payload.location)
    db.add(gym)
    db.commit()
    db.refresh(gym)
    return gym


@router.get("/me", response_model=GymOut)
def get_my_gym(db: Session = Depends(get_db), user=Depends(get_current_user)):
    gym = db.get(Gym, user.gym_id)
    if not gym:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND)
    return _out(gym)


@router.get("/{gym_id}", response_model=GymOut)
def get_gym(gym_id: int, db: Session = Depends(get_db), user=Depends(require_admin_in_same_gym)):
    gym = db.get(Gym, gym_id)
    if not gym:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND)
    return _out(gym)


# ---------------------------------------------------------------------------
# Gym hub: the gym's own branding, announcements, events and the member's plan.
# Members read it; the gym's admin edits it.
# ---------------------------------------------------------------------------

BRAND_FIELDS = ("brand_color", "tagline", "logo_url", "address", "hours", "phone", "whatsapp", "maps_url")


def _post_out(p: GymPost) -> dict:
    return {
        "id": p.id,
        "kind": p.kind,
        "title": p.title,
        "body": p.body,
        "tag": p.tag,
        "pinned": p.pinned,
        "starts_at": p.starts_at.isoformat() if p.starts_at else None,
        "place": p.place,
        "created_at": p.created_at.isoformat() if p.created_at else None,
    }


def _membership_out(m: GymMembership | None, today: date) -> dict | None:
    if not m:
        return None
    total = max(1, (m.expires_on - m.started_on).days)
    left = (m.expires_on - today).days
    return {
        "plan_name": m.plan_name,
        "member_code": m.member_code,
        "started_on": m.started_on.isoformat(),
        "expires_on": m.expires_on.isoformat(),
        "days_left": max(0, left),
        "total_days": total,
        "status": "expired" if left < 0 else "renew_soon" if left <= 7 else "active",
        "perks": m.perks or [],
    }


@router.get("/me/hub")
def my_gym_hub(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    gym = db.get(Gym, user.gym_id)
    # The Solo league is not a real gym: it has no hub
    if not gym or is_solo_gym(gym):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND)
    today = local_today(user)
    now = datetime.now(timezone.utc)
    visible = or_(GymPost.expires_on.is_(None), GymPost.expires_on >= today)
    announcements = (
        db.query(GymPost)
        .filter(GymPost.gym_id == gym.id, GymPost.kind == "announcement", visible)
        .order_by(GymPost.pinned.desc(), GymPost.created_at.desc())
        .limit(10)
        .all()
    )
    # Events still to come (or started in the last 3 hours), soonest first
    events = (
        db.query(GymPost)
        .filter(
            GymPost.gym_id == gym.id,
            GymPost.kind == "event",
            visible,
            or_(GymPost.starts_at.is_(None), GymPost.starts_at >= now - timedelta(hours=3)),
        )
        .order_by(GymPost.starts_at.asc())
        .limit(10)
        .all()
    )
    membership = db.query(GymMembership).filter(GymMembership.user_id == user.id, GymMembership.gym_id == gym.id).first()
    return {
        "gym": {"id": gym.id, "name": gym.name, "location": gym.location, **{f: getattr(gym, f) for f in BRAND_FIELDS}},
        "announcements": [_post_out(p) for p in announcements],
        "events": [_post_out(p) for p in events],
        "membership": _membership_out(membership, today),
    }


@router.patch("/me/brand")
def update_my_gym_brand(payload: GymBrandIn, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    gym = db.get(Gym, admin.gym_id)
    if not gym:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(gym, field, value or None)
    db.commit()
    return {f: getattr(gym, f) for f in BRAND_FIELDS}


@router.post("/me/posts", status_code=201)
def create_gym_post(payload: GymPostIn, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    if payload.kind == "event" and not payload.starts_at:
        raise HTTPException(status_code=422, detail="event_needs_starts_at")
    post = GymPost(gym_id=admin.gym_id, **payload.model_dump())
    db.add(post)
    db.commit()
    db.refresh(post)
    return _post_out(post)


@router.delete("/me/posts/{post_id}", status_code=204)
def delete_gym_post(post_id: int, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    post = db.get(GymPost, post_id)
    if not post or post.gym_id != admin.gym_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND)
    db.delete(post)
    db.commit()


@router.put("/me/members/{user_id}/membership")
def set_membership(user_id: int, payload: MembershipIn, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    member = db.get(User, user_id)
    if not member or member.gym_id != admin.gym_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND)
    if payload.expires_on <= payload.started_on:
        raise HTTPException(status_code=422, detail="expires_before_start")
    m = db.query(GymMembership).filter(GymMembership.user_id == user_id).first()
    if not m:
        m = GymMembership(user_id=user_id, gym_id=admin.gym_id, plan_name=payload.plan_name, started_on=payload.started_on, expires_on=payload.expires_on)
        db.add(m)
    for field, value in payload.model_dump().items():
        setattr(m, field, value)
    m.gym_id = admin.gym_id
    m.updated_at = datetime.now(timezone.utc)
    db.commit()
    return _membership_out(m, local_today(member))
