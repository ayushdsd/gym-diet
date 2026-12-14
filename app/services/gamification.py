from datetime import datetime

from sqlalchemy.orm import Session

from app.models.models import User
from app.services.level_system import calculate_level
from app.services.meal_logging import day_totals, get_user_targets, local_today


def level_from_xp(total_xp: int) -> int:
    """Kept for compatibility; the level system is the single source of truth."""
    return calculate_level(total_xp or 0)


def progress_snapshot(db: Session, user: User, now: datetime):
    """Today's progress against the user's own targets, in their local day."""
    t = get_user_targets(user)
    totals = day_totals(db, user, local_today(user, now))
    today_pct = min(100.0, (totals["calories"] / t["calories"]) * 100.0) if t["calories"] > 0 else 0.0
    macro_parts = []
    for k in ["protein", "carbs", "fats"]:
        target = t[k] or 0
        macro_parts.append(min(1.0, totals[k] / target) if target > 0 else 1.0)
    macro_completion = sum(macro_parts) / 3.0 * 100.0
    return {
        "total_xp": user.total_xp or 0,
        "level": calculate_level(user.total_xp or 0),
        "streak_days": user.current_streak or 0,
        "today_progress_percentage": today_pct,
        "macro_completion_percentage": macro_completion,
    }
