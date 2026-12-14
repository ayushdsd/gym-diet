"""
Shared meal logging + gamification.

Both POST /meals and meals logged through the AI chat go through log_meal(),
so every meal earns XP, counts for streaks and can unlock badges.

All "today" calculations use the user's local day (gym timezone, IST for
Indian gyms) rather than the UTC day.
"""
from __future__ import annotations

import logging
from datetime import date, datetime, timedelta, timezone

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.models import MealLog, User, XPLog
from app.services.achievement_system import check_badge_unlocks
from app.services.level_system import calculate_level, check_level_up, is_milestone_level
from app.services.foods import describe_items, normalize_items, sum_items
from app.services.nutrition import sanitize_meal_input
from app.services.streak_tracker import mark_day_active
from app.services.timezone_utils import get_day_boundary, get_user_date, get_user_timezone
from app.services.xp_manager import award_xp

logger = logging.getLogger(__name__)

MACROS = ("protein", "carbs", "fats")
# The daily goal is protein + calories: hit at least 90% of protein, and land
# calories within 10% of target. Carbs and fats are shown but not graded,
# since hitting all three within 10% was almost impossible in practice.
GOALS = ("protein", "calories")
PROTEIN_MIN_SHARE = 0.90
GOAL_TOLERANCE = 0.10
# Only the first few meals of a day earn meal XP, so logging snacks
# one by one (or empty meals) can't farm XP.
MEAL_XP_DAILY_LIMIT = 5
MEAL_TYPES = ("breakfast", "lunch", "snack", "dinner")


# ---------------------------------------------------------------------------
# Day helpers
# ---------------------------------------------------------------------------

def local_today(user: User, now: datetime | None = None) -> date:
    now = now or datetime.now(timezone.utc)
    return get_user_date(now, get_user_timezone(user))


def local_day_bounds(user: User, day: date) -> tuple[datetime, datetime]:
    """UTC [start, end) for the user's local calendar day."""
    tz = get_user_timezone(user)
    start = get_day_boundary(tz, day)
    end = get_day_boundary(tz, day + timedelta(days=1))
    return start, end


def meal_local_date(user: User, meal: MealLog) -> date:
    return get_user_date(meal.created_at, get_user_timezone(user))


# ---------------------------------------------------------------------------
# Targets and totals
# ---------------------------------------------------------------------------

def get_user_targets(user: User) -> dict:
    """Personalised targets after onboarding, otherwise defaults."""
    if user.onboarding_completed and user.target_protein:
        return {
            "calories": user.target_calories or settings.DEFAULT_TARGET_CALORIES,
            "protein": user.target_protein,
            "carbs": user.target_carbs or settings.DEFAULT_TARGET_CARBS,
            "fats": user.target_fats or settings.DEFAULT_TARGET_FATS,
        }
    return {
        "calories": settings.DEFAULT_TARGET_CALORIES,
        "protein": settings.DEFAULT_TARGET_PROTEIN,
        "carbs": settings.DEFAULT_TARGET_CARBS,
        "fats": settings.DEFAULT_TARGET_FATS,
    }


def day_totals(db: Session, user: User, day: date) -> dict:
    start, end = local_day_bounds(user, day)
    row = (
        db.query(
            func.coalesce(func.sum(MealLog.protein), 0),
            func.coalesce(func.sum(MealLog.carbs), 0),
            func.coalesce(func.sum(MealLog.fats), 0),
            func.coalesce(func.sum(MealLog.calories), 0),
        )
        .filter(
            MealLog.user_id == user.id,
            MealLog.gym_id == user.gym_id,
            MealLog.created_at >= start,
            MealLog.created_at < end,
        )
        .one()
    )
    return {"protein": int(row[0]), "carbs": int(row[1]), "fats": int(row[2]), "calories": int(row[3])}


def macro_in_range(actual: int, target: int) -> bool:
    return bool(target) and abs(actual - target) <= target * GOAL_TOLERANCE


def goal_hit(key: str, actual: int, target: int) -> bool:
    if not target:
        return False
    if key == "protein":
        return actual >= target * PROTEIN_MIN_SHARE
    return macro_in_range(actual, target)


def completed_goals(totals: dict, targets: dict) -> list[str]:
    return [g for g in GOALS if goal_hit(g, totals[g], targets[g])]


# Old name, still used by callers
completed_macros = completed_goals


# ---------------------------------------------------------------------------
# Goal XP: at most one award per macro per day, and one daily-goal award per day
# ---------------------------------------------------------------------------

def macro_goal_reason(macro: str, day: date) -> str:
    return f"macro_goal:{macro}:{day.isoformat()}"


def daily_goal_reason(day: date) -> str:
    return f"daily_goal:{day.isoformat()}"


def _xp_log_by_reason(db: Session, user: User, reason: str) -> XPLog | None:
    return (
        db.query(XPLog)
        .filter(XPLog.user_id == user.id, XPLog.gym_id == user.gym_id, XPLog.reason == reason)
        .first()
    )


def award_goal_xp(db: Session, user: User, day: date, totals: dict, targets: dict) -> dict:
    """Award macro/daily goal XP that hasn't been awarded for this day yet."""
    result = {"xp": 0, "macros": [], "macro_xp": 0, "daily_goal": False, "daily_xp": 0}
    done = completed_macros(totals, targets)

    for macro in done:
        reason = macro_goal_reason(macro, day)
        if _xp_log_by_reason(db, user, reason):
            continue
        r = award_xp(db, user, "macro_goal", {"completed_macros": [macro], "reason": reason})
        result["macros"].append(macro)
        result["macro_xp"] += r.total_xp_awarded
        result["xp"] += r.total_xp_awarded

    if len(done) == len(GOALS):
        reason = daily_goal_reason(day)
        if not _xp_log_by_reason(db, user, reason):
            r = award_xp(db, user, "daily_goal", {"reason": reason})
            result["daily_goal"] = True
            result["daily_xp"] = r.total_xp_awarded
            result["xp"] += r.total_xp_awarded
    return result


def revoke_unearned_goal_xp(db: Session, user: User, day: date) -> int:
    """After a meal is deleted, take back goal XP the day no longer earns."""
    totals = day_totals(db, user, day)
    targets = get_user_targets(user)
    done = set(completed_macros(totals, targets))
    removed = 0
    reasons = [macro_goal_reason(m, day) for m in GOALS if m not in done]
    if len(done) < len(GOALS):
        reasons.append(daily_goal_reason(day))
    for reason in reasons:
        log = _xp_log_by_reason(db, user, reason)
        if log:
            removed += log.delta
            db.delete(log)
    if removed:
        user.total_xp = max(0, (user.total_xp or 0) - removed)
    return removed


# ---------------------------------------------------------------------------
# Logging a meal
# ---------------------------------------------------------------------------

def serialize_meal(meal: MealLog) -> dict:
    return {
        "id": meal.id,
        "description": meal.description,
        "protein": meal.protein,
        "carbs": meal.carbs,
        "fats": meal.fats,
        "calories": meal.calories,
        "created_at": meal.created_at.isoformat() if meal.created_at else None,
        "meal_type": meal.meal_type,
        "items": meal.items or [],
        "source": meal.source,
        "user_id": meal.user_id,
        "gym_id": meal.gym_id,
    }


def _empty_gamification(user: User) -> dict:
    level = calculate_level(user.total_xp or 0)
    return {
        "xp_awarded": 0,
        "xp_breakdown": {},
        "new_total_xp": user.total_xp or 0,
        "level_up": False,
        "old_level": level,
        "new_level": level,
        "current_streak": user.current_streak or 0,
        "streak_freeze_earned": False,
        "badges_unlocked": [],
    }


def _run_gamification(db: Session, user: User, meal: MealLog) -> dict:
    data = _empty_gamification(user)
    old_xp = user.total_xp or 0

    day = meal_local_date(user, meal)
    start, end = local_day_bounds(user, day)
    meals_that_day = (
        db.query(func.count(MealLog.id))
        .filter(MealLog.user_id == user.id, MealLog.created_at >= start, MealLog.created_at < end)
        .scalar()
        or 0
    )
    if meals_that_day <= MEAL_XP_DAILY_LIMIT:
        meal_xp = award_xp(db, user, "meal_logged", {"meal_id": meal.id})
        data["xp_awarded"] += meal_xp.total_xp_awarded
        data["xp_breakdown"].update(meal_xp.breakdown)
    else:
        data["xp_breakdown"]["meal_xp_limit_reached"] = True

    streak = mark_day_active(db, user, day=day)
    data["current_streak"] = streak.current_streak

    goals = award_goal_xp(db, user, day, day_totals(db, user, day), get_user_targets(user))
    data["xp_awarded"] += goals["xp"]
    if goals["macros"]:
        data["xp_breakdown"]["macro_goals_completed"] = goals["macros"]
        data["xp_breakdown"]["macro_goal_xp"] = goals["macro_xp"]
    if goals["daily_goal"]:
        data["xp_breakdown"]["daily_goal_completed"] = True
        data["xp_breakdown"]["daily_goal_xp"] = goals["daily_xp"]

    new_xp = user.total_xp or 0
    level_up, old_level, new_level = check_level_up(old_xp, new_xp)
    data.update(level_up=level_up, old_level=old_level, new_level=new_level, new_total_xp=new_xp)

    if level_up and is_milestone_level(new_level):
        user.streak_freeze_count = (user.streak_freeze_count or 0) + 1
        data["streak_freeze_earned"] = True

    context = {
        "meal_count": db.query(func.count(MealLog.id)).filter(MealLog.user_id == user.id).scalar() or 0,
        "new_level": new_level,
        "level_up": level_up,
    }
    badges = check_badge_unlocks(db, user, context)
    data["badges_unlocked"] = [
        {"id": b.id, "name": b.name, "description": b.description, "tier": b.tier, "icon": b.icon}
        for b in badges
    ]
    db.flush()
    return data


def guess_meal_type(user: User, when: datetime) -> str:
    tz = get_user_timezone(user)
    from zoneinfo import ZoneInfo

    hour = when.astimezone(ZoneInfo(tz)).hour
    if 4 <= hour < 11:
        return "breakfast"
    if 11 <= hour < 16:
        return "lunch"
    if 16 <= hour < 19:
        return "snack"
    return "dinner"


def resolve_eaten_at(user: User, eaten_at: datetime | None, now: datetime | None = None) -> datetime:
    """When the meal was eaten: now by default, otherwise any time from the start of yesterday until now."""
    now = now or datetime.now(timezone.utc)
    if eaten_at is None:
        return now
    if eaten_at.tzinfo is None:
        eaten_at = eaten_at.replace(tzinfo=timezone.utc)
    if eaten_at > now + timedelta(minutes=5):
        raise ValueError("eaten_at_in_future")
    yesterday_start, _ = local_day_bounds(user, local_today(user, now) - timedelta(days=1))
    if eaten_at < yesterday_start:
        raise ValueError("eaten_at_too_old")
    return min(eaten_at, now)


def build_meal_fields(
    protein: int | None,
    carbs: int | None,
    fats: int | None,
    description: str | None,
    items: list[dict] | None,
) -> dict:
    """Macros come from items when there are any, otherwise from the numbers given."""
    clean_items = normalize_items(items or [])
    if clean_items:
        totals = sum_items(clean_items)
        protein, carbs, fats = totals["protein"], totals["carbs"], totals["fats"]
        description = (description or "").strip() or describe_items(clean_items)
    normalized = sanitize_meal_input(protein, carbs, fats, None)
    if normalized["calories"] <= 0:
        raise ValueError("empty_meal")
    return {**normalized, "items": clean_items or None, "description": (description or "").strip() or None}


def log_meal(
    db: Session,
    user: User,
    protein: int | None = None,
    carbs: int | None = None,
    fats: int | None = None,
    description: str | None = None,
    *,
    items: list[dict] | None = None,
    meal_type: str | None = None,
    eaten_at: datetime | None = None,
    source: str | None = None,
) -> dict:
    """Save a meal and run gamification. Commits. Returns {"meal", "gamification"}.

    Gamification runs inside a SAVEPOINT: if anything in it fails, only the
    gamification changes are rolled back and the meal is still saved.
    Raises ValueError for empty meals or an eaten_at outside today/yesterday.
    """
    fields = build_meal_fields(protein, carbs, fats, description, items)
    now = datetime.now(timezone.utc)
    when = resolve_eaten_at(user, eaten_at, now)
    if meal_type not in MEAL_TYPES:
        meal_type = guess_meal_type(user, when)
    meal = MealLog(
        user_id=user.id,
        gym_id=user.gym_id,
        protein=fields["protein"],
        carbs=fields["carbs"],
        fats=fields["fats"],
        calories=fields["calories"],
        description=fields["description"],
        items=fields["items"],
        meal_type=meal_type,
        source=source or ("food" if fields["items"] else "manual"),
        created_at=when,
        logged_at=now,
    )
    db.add(meal)
    db.flush()

    savepoint = db.begin_nested()
    try:
        gamification = _run_gamification(db, user, meal)
        savepoint.commit()
    except Exception:
        logger.exception("Gamification failed for meal %s (meal kept)", meal.id)
        savepoint.rollback()
        db.refresh(user)
        gamification = _empty_gamification(user)

    db.commit()
    db.refresh(meal)
    return {"meal": serialize_meal(meal), "gamification": gamification}


def update_meal(db: Session, user: User, meal: MealLog, changes: dict) -> dict:
    """
    Edit a meal in place. Goal XP is rechecked for the day(s) involved:
    XP the day no longer earns is taken back, newly reached goals are awarded.
    The meal's own 10 XP is kept. Commits.
    """
    old_xp = user.total_xp or 0
    old_day = meal_local_date(user, meal)

    if any(k in changes for k in ("protein", "carbs", "fats", "items", "description")):
        if "items" in changes:
            items = changes["items"]
        elif any(k in changes for k in ("protein", "carbs", "fats")):
            items = None  # typed macros replace the item list
        else:
            items = meal.items
        if "description" in changes:
            description = changes["description"]
        elif "items" in changes and items:
            description = None  # rebuilt from the new items
        else:
            description = meal.description
        fields = build_meal_fields(
            changes.get("protein", meal.protein),
            changes.get("carbs", meal.carbs),
            changes.get("fats", meal.fats),
            description,
            items,
        )
        meal.protein, meal.carbs, meal.fats = fields["protein"], fields["carbs"], fields["fats"]
        meal.calories = fields["calories"]
        meal.items = fields["items"]
        meal.description = fields["description"]
    if changes.get("meal_type") in MEAL_TYPES:
        meal.meal_type = changes["meal_type"]
    if changes.get("eaten_at") is not None:
        meal.created_at = resolve_eaten_at(user, changes["eaten_at"])
    db.flush()

    new_day = meal_local_date(user, meal)
    goals = {"xp": 0}
    savepoint = db.begin_nested()
    try:
        for day in {old_day, new_day}:
            revoke_unearned_goal_xp(db, user, day)
        goals = award_goal_xp(db, user, new_day, day_totals(db, user, new_day), get_user_targets(user))
        if new_day != old_day:
            mark_day_active(db, user, day=new_day)
        savepoint.commit()
    except Exception:
        logger.exception("Goal XP recheck failed for edited meal %s", meal.id)
        savepoint.rollback()
    db.commit()
    db.refresh(meal)
    db.refresh(user)

    new_xp = user.total_xp or 0
    old_level, new_level = calculate_level(old_xp), calculate_level(new_xp)
    return {
        "meal": serialize_meal(meal),
        "xp_change": new_xp - old_xp,
        "new_total_xp": new_xp,
        "old_level": old_level,
        "new_level": new_level,
        "level_changed": old_level != new_level,
        "goals_completed": goals.get("macros", []),
        "current_streak": user.current_streak or 0,
    }


def delete_meal_and_xp(db: Session, user: User, meal: MealLog) -> dict:
    """Delete a meal, its meal XP, and any goal XP the day no longer earns. Commits."""
    old_xp = user.total_xp or 0
    day = meal_local_date(user, meal)

    meal_logs = (
        db.query(XPLog)
        .filter(XPLog.reference_id == meal.id, XPLog.source == "meal_log", XPLog.user_id == user.id)
        .all()
    )
    removed = sum(log.delta for log in meal_logs)
    for log in meal_logs:
        db.delete(log)
    user.total_xp = max(0, old_xp - removed)

    db.delete(meal)
    db.flush()
    removed += revoke_unearned_goal_xp(db, user, day)
    db.commit()

    new_xp = user.total_xp or 0
    old_level = calculate_level(old_xp)
    new_level = calculate_level(new_xp)
    return {
        "success": True,
        "xp_removed": removed,
        "new_total_xp": new_xp,
        "old_level": old_level,
        "new_level": new_level,
        "level_changed": old_level != new_level,
    }
