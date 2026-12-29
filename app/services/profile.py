"""Profile helpers for the launch design: names, meal times, settings and the full profile payload."""
from __future__ import annotations

import re
from datetime import timedelta

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.models import MealLog, User
from app.services.avatar import avatar_url
from app.services.level_system import calculate_level
from app.services.meal_logging import get_user_targets, local_today
from app.services.nutrition import PROTEIN_G_PER_KG, calorie_floor, protein_bounds
from app.services.solo import is_solo_gym

DEFAULT_MEAL_TIMES = {
    "breakfast": {"time": "08:30", "on": True},
    "lunch": {"time": "13:30", "on": True},
    "snack": {"time": "17:00", "on": False},
    "dinner": {"time": "20:30", "on": True},
}
GOAL_LABELS = {
    "muscle_gain": "Build muscle",
    "recomp": "Recomp",
    "maintenance": "Stay fit",
    "fat_loss": "Lose fat",
}
AI_SOURCES = ("ai", "photo", "voice")


def clean_name(name: str | None) -> str | None:
    if not name:
        return None
    name = re.sub(r"\s+", " ", name).strip()[:40]
    return name or None


def display_name(user: User) -> str:
    """The user's chosen name, or a tidy version of their email's first part."""
    if user.display_name:
        return user.display_name
    local = (user.email or "member").split("@")[0]
    local = re.sub(r"[._\-+]+", " ", local)
    local = re.sub(r"\d+", "", local).strip()
    return (local.title() or "Member")[:40]


def short_display_name(user: User) -> str:
    """'Priya Kapoor' -> 'Priya K.' for the gym board."""
    parts = display_name(user).split()
    if len(parts) >= 2:
        return f"{parts[0]} {parts[-1][0].upper()}."
    return parts[0] if parts else "Member"


def initials(user: User) -> str:
    parts = display_name(user).split()
    if not parts:
        return "M"
    if len(parts) == 1:
        return parts[0][:2].upper() if len(parts[0]) > 1 else parts[0].upper()
    return (parts[0][0] + parts[-1][0]).upper()


def meal_times(user: User) -> dict:
    out = {k: dict(v) for k, v in DEFAULT_MEAL_TIMES.items()}
    for k, v in (user.meal_times or {}).items():
        if k in out and isinstance(v, dict):
            out[k].update({kk: vv for kk, vv in v.items() if kk in ("time", "on")})
    return out


def ai_meal_count(db: Session, user: User) -> int:
    return (
        db.query(func.count(MealLog.id))
        .filter(MealLog.user_id == user.id, MealLog.source.in_(AI_SOURCES))
        .scalar()
        or 0
    )


def festival_active(user: User) -> bool:
    return bool(user.festival_until and user.festival_until >= local_today(user))


def full_profile(db: Session, user: User) -> dict:
    targets = get_user_targets(user)
    p_lo, p_hi = protein_bounds(user.weight)
    gpk = round(targets["protein"] / user.weight, 1) if user.weight else None
    return {
        "id": user.id,
        "email": user.email,
        "display_name": display_name(user),
        "initials": initials(user),
        "avatar_url": avatar_url(user),
        "member_since": user.created_at.date().isoformat() if user.created_at else None,
        "goal": GOAL_LABELS.get(user.goal_type, user.goal_type or "Not set"),
        "goal_type": user.goal_type,
        "gender": user.gender,
        "age": user.age,
        "height": user.height,
        "weight": user.weight,
        "food_style": user.food_style,
        "meal_times": meal_times(user),
        "track_weight": bool(user.track_weight),
        "board_opt_out": bool(user.board_opt_out),
        "festival_until": user.festival_until.isoformat() if festival_active(user) else None,
        "level": calculate_level(user.total_xp or 0),
        "targets": targets,
        "protein_per_kg": gpk,
        "protein_default_per_kg": PROTEIN_G_PER_KG.get(user.goal_type or "", 1.6),
        "protein_limits": {"min": p_lo, "max": p_hi},
        "calorie_floor": calorie_floor(user.gender, user.age, user.height, user.weight),
        "ai_meals_logged": ai_meal_count(db, user),
        "onboarding_completed": bool(user.onboarding_completed),
        "gym": {
            "id": user.gym.id,
            "name": user.gym.name,
            "location": user.gym.location,
            "is_solo": is_solo_gym(user.gym),
        } if user.gym else None,
    }


def festival_until_from_days(user: User, days: int):
    if days <= 0:
        return None
    return local_today(user) + timedelta(days=days - 1)
