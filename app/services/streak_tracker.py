"""
StreakTracker Service

Handles daily streak tracking and freeze mechanics for the gamification system.
All streak calculations are timezone-aware using the user's gym location to
determine accurate day boundaries.

Always uses server time for calculations to prevent client time manipulation (Requirement 15.5).

References Requirements: 3.1, 3.2, 3.3, 3.7, 4.2, 4.3, 4.4, 15.5
"""

from datetime import datetime, date, timedelta
from sqlalchemy.orm import Session
from typing import Optional
import logging

from app.models.models import User, StreakHistory
from app.services.timezone_utils import (
    get_user_timezone,
    get_user_date,
    get_day_boundary,
)


# Configure logging
logger = logging.getLogger(__name__)


class StreakUpdateResult:
    """Result of marking a day as active"""
    def __init__(
        self,
        current_streak: int,
        highest_streak: int,
        streak_incremented: bool,
        freeze_used: bool = False
    ):
        self.current_streak = current_streak
        self.highest_streak = highest_streak
        self.streak_incremented = streak_incremented
        self.freeze_used = freeze_used


class StreakBreakResult:
    """Result of checking for streak breaks"""
    def __init__(
        self,
        streak_broken: bool,
        freeze_consumed: bool,
        current_streak: int
    ):
        self.streak_broken = streak_broken
        self.freeze_consumed = freeze_consumed
        self.current_streak = current_streak


def mark_day_active(
    db: Session,
    user: User,
    timestamp: datetime = None,
    day: date | None = None,
) -> StreakUpdateResult:
    """
    Mark a day as active and update the user's streak.
    
    This is called when a user logs their first meal of the day. It:
    1. Uses server time (ignores client-provided timestamp) for security (Requirement 15.5)
    2. Converts the timestamp to the user's local date
    3. Creates or updates a StreakHistory entry for that date
    4. Checks if this continues a streak from yesterday
    5. Updates current_streak and highest_streak accordingly
    
    Args:
        db: Database session
        user: User model instance (with gym relationship loaded)
        timestamp: IGNORED - server time is always used (Requirement 15.5)
        
    Returns:
        StreakUpdateResult with updated streak information
        
    References: Requirements 3.1, 3.2, 3.3, 3.7, 15.5
    """
    if day is not None:
        timezone_str = get_user_timezone(user)
        if day != get_user_date(datetime.utcnow(), timezone_str):
            return mark_past_day_active(db, user, day)

    # ALWAYS use server time, ignore client-provided timestamp (Requirement 15.5)
    server_timestamp = datetime.utcnow()
    
    if timestamp is not None and timestamp != server_timestamp:
        logger.warning(
            f"Client-provided timestamp ignored for user {user.id}. "
            f"Using server time for streak calculation (security measure)."
        )
    
    # Get user's timezone and convert timestamp to local date
    timezone_str = get_user_timezone(user)
    local_date = get_user_date(server_timestamp, timezone_str)
    
    # Check if this date is already marked as active
    existing_entry = db.query(StreakHistory).filter(
        StreakHistory.user_id == user.id,
        StreakHistory.date == local_date
    ).first()
    
    if existing_entry and existing_entry.is_active:
        # Day already marked active, no streak change
        return StreakUpdateResult(
            current_streak=user.current_streak,
            highest_streak=user.highest_streak,
            streak_incremented=False
        )
    
    # Mark this day as active
    if existing_entry:
        existing_entry.is_active = True
    else:
        new_entry = StreakHistory(
            user_id=user.id,
            date=local_date,
            is_active=True,
            freeze_used=False
        )
        db.add(new_entry)
    
    # Check if this continues the streak
    streak_incremented = False
    if check_streak_continuation(db, user, local_date):
        # Yesterday was active, increment streak
        user.current_streak += 1
        streak_incremented = True
    else:
        # This is a new streak starting today
        user.current_streak = 1
        streak_incremented = True
    
    # Update highest streak if current exceeds it
    if user.current_streak > user.highest_streak:
        user.highest_streak = user.current_streak
    
    db.flush()
    
    return StreakUpdateResult(
        current_streak=user.current_streak,
        highest_streak=user.highest_streak,
        streak_incremented=streak_incremented
    )


def check_streak_continuation(
    db: Session,
    user: User,
    current_date: date
) -> bool:
    """
    Check if the current date continues the streak from yesterday.
    
    Args:
        db: Database session
        user: User model instance
        current_date: The date being checked (in user's local timezone)
        
    Returns:
        True if yesterday was active (or used a freeze), False otherwise
        
    References: Requirement 3.2
    """
    yesterday = current_date - timedelta(days=1)
    
    yesterday_entry = db.query(StreakHistory).filter(
        StreakHistory.user_id == user.id,
        StreakHistory.date == yesterday
    ).first()
    
    if not yesterday_entry:
        # No entry for yesterday means streak doesn't continue
        return False
    
    # Streak continues if yesterday was active OR a freeze was used
    return yesterday_entry.is_active or yesterday_entry.freeze_used


def check_for_streak_break(
    db: Session,
    user: User
) -> StreakBreakResult:
    """
    Check if the user missed a day and handle freeze consumption.
    
    This should be called by a scheduled job at the day boundary to check
    if the user was active yesterday. If not, it will:
    1. Try to consume a streak freeze if available
    2. Reset the streak to 0 if no freeze available
    
    Args:
        db: Database session
        user: User model instance (with gym relationship loaded)
        
    Returns:
        StreakBreakResult with information about what happened
        
    References: Requirements 3.3, 3.7, 4.2, 4.3
    """
    # Get user's timezone and yesterday's date
    timezone_str = get_user_timezone(user)
    today = get_user_date(datetime.utcnow(), timezone_str)
    yesterday = today - timedelta(days=1)
    
    # Check if yesterday was active
    yesterday_entry = db.query(StreakHistory).filter(
        StreakHistory.user_id == user.id,
        StreakHistory.date == yesterday
    ).first()
    
    if yesterday_entry and (yesterday_entry.is_active or yesterday_entry.freeze_used):
        # Yesterday was covered, no break
        return StreakBreakResult(
            streak_broken=False,
            freeze_consumed=False,
            current_streak=user.current_streak
        )
    
    # User missed yesterday - try to consume a freeze
    if user.streak_freeze_count > 0:
        freeze_consumed = consume_streak_freeze(db, user, yesterday)
        return StreakBreakResult(
            streak_broken=False,
            freeze_consumed=freeze_consumed,
            current_streak=user.current_streak
        )
    
    # No freeze available, streak is broken
    user.current_streak = 0
    db.flush()
    
    return StreakBreakResult(
        streak_broken=True,
        freeze_consumed=False,
        current_streak=0
    )


def consume_streak_freeze(
    db: Session,
    user: User,
    date: date
) -> bool:
    """
    Consume a streak freeze to prevent streak loss for a specific date.
    
    Args:
        db: Database session
        user: User model instance
        date: The date to apply the freeze to (in user's local timezone)
        
    Returns:
        True if freeze was consumed successfully, False otherwise
        
    References: Requirements 4.2, 4.3, 4.4
    """
    if user.streak_freeze_count <= 0:
        return False
    
    # Check if freeze already used for this date
    existing_entry = db.query(StreakHistory).filter(
        StreakHistory.user_id == user.id,
        StreakHistory.date == date
    ).first()
    
    if existing_entry and existing_entry.freeze_used:
        # Freeze already consumed for this date (idempotent)
        return True
    
    # Create or update streak history entry
    if existing_entry:
        existing_entry.freeze_used = True
    else:
        new_entry = StreakHistory(
            user_id=user.id,
            date=date,
            is_active=False,
            freeze_used=True
        )
        db.add(new_entry)
    
    # Decrement freeze count
    user.streak_freeze_count -= 1
    db.flush()
    
    return True


def reconcile_streak(db: Session, user: User) -> int:
    """
    Bring the stored streak up to date when the user opens the app.

    Nothing runs at midnight, so a user who stopped logging would keep showing
    their old streak. This looks at the days missed since the last active (or
    frozen) day, uses streak freezes to cover them if the user has enough,
    and otherwise resets the streak to 0. Safe to call on every read.

    Returns the current streak. Flushes but doesn't commit.
    """
    grant_weekly_freeze(db, user)
    if not user.current_streak:
        return user.current_streak or 0

    timezone_str = get_user_timezone(user)
    today = get_user_date(datetime.utcnow(), timezone_str)
    yesterday = today - timedelta(days=1)

    last_covered = (
        db.query(StreakHistory.date)
        .filter(
            StreakHistory.user_id == user.id,
            StreakHistory.date <= today,
            (StreakHistory.is_active == True) | (StreakHistory.freeze_used == True),  # noqa: E712
        )
        .order_by(StreakHistory.date.desc())
        .first()
    )
    if last_covered is None:
        # No history to judge from (e.g. legacy data); leave the streak alone
        return user.current_streak

    last_date = last_covered[0]
    if last_date >= yesterday:
        return user.current_streak

    missed_days = [last_date + timedelta(days=i) for i in range(1, (yesterday - last_date).days + 1)]
    # Festival mode: days inside the pause are covered without spending freezes
    paused_days = [d for d in missed_days if in_festival_pause(user, d)]
    if paused_days:
        for day in paused_days:
            pause_day(db, user, day)
        missed_days = [d for d in missed_days if d not in paused_days]
    if not missed_days:
        db.flush()
        return user.current_streak
    if (user.streak_freeze_count or 0) >= len(missed_days):
        for day in missed_days:
            consume_streak_freeze(db, user, day)
        logger.info(f"Used {len(missed_days)} streak freeze(s) for user {user.id}")
    else:
        user.current_streak = 0
    db.flush()
    return user.current_streak


# ---------------------------------------------------------------------------
# Forgiving streaks: logging a missed day late, and a free freeze every week
# ---------------------------------------------------------------------------

FREE_FREEZE_CAP = 2  # weekly free freezes stop piling up past this many


def _is_covered(entry: StreakHistory | None) -> bool:
    return bool(entry and (entry.is_active or entry.freeze_used))


def recompute_streak(db: Session, user: User, today: date | None = None) -> int:
    """
    Recount the current streak from history: consecutive covered days ending
    today (or yesterday, if today has nothing logged yet). Flushes.
    """
    if today is None:
        today = get_user_date(datetime.utcnow(), get_user_timezone(user))
    db.flush()
    rows = (
        db.query(StreakHistory)
        .filter(StreakHistory.user_id == user.id, StreakHistory.date <= today)
        .order_by(StreakHistory.date.desc())
        .limit(400)
        .all()
    )
    by_date = {r.date: r for r in rows}
    day = today if _is_covered(by_date.get(today)) else today - timedelta(days=1)
    streak = 0
    while _is_covered(by_date.get(day)):
        # A frozen day keeps the streak alive but doesn't add to it
        if by_date[day].is_active:
            streak += 1
        day -= timedelta(days=1)
    user.current_streak = streak
    if streak > (user.highest_streak or 0):
        user.highest_streak = streak
    db.flush()
    return streak


def mark_past_day_active(db: Session, user: User, day: date) -> StreakUpdateResult:
    """
    A meal was logged for an earlier day (e.g. last night's dinner, logged
    this morning). Mark that day active, give back a freeze if one was spent
    on it, and recount the streak so the gap is repaired.
    """
    entry = db.query(StreakHistory).filter(StreakHistory.user_id == user.id, StreakHistory.date == day).first()
    if entry and entry.is_active:
        return StreakUpdateResult(user.current_streak, user.highest_streak, streak_incremented=False)
    old = user.current_streak or 0
    if entry:
        if entry.freeze_used and not entry.paused:
            user.streak_freeze_count = (user.streak_freeze_count or 0) + 1
        entry.freeze_used = False
        entry.paused = False
        entry.is_active = True
    else:
        db.add(StreakHistory(user_id=user.id, date=day, is_active=True, freeze_used=False))
    new = recompute_streak(db, user)
    return StreakUpdateResult(new, user.highest_streak, streak_incremented=new > old)


def iso_week(day: date) -> str:
    y, w, _ = day.isocalendar()
    return f"{y}-W{w:02d}"


def grant_weekly_freeze(db: Session, user: User, today: date | None = None) -> bool:
    """Give one free streak freeze per calendar week (up to FREE_FREEZE_CAP held)."""
    if today is None:
        today = get_user_date(datetime.utcnow(), get_user_timezone(user))
    week = iso_week(today)
    if user.free_freeze_week == week:
        return False
    user.free_freeze_week = week
    if (user.streak_freeze_count or 0) >= FREE_FREEZE_CAP:
        db.flush()
        return False
    user.streak_freeze_count = (user.streak_freeze_count or 0) + 1
    db.flush()
    return True


# ---------------------------------------------------------------------------
# Festival mode: pause the streak for weddings, festivals and travel
# ---------------------------------------------------------------------------

FESTIVAL_MAX_DAYS = 7


def in_festival_pause(user: User, day: date) -> bool:
    until = user.festival_until
    return bool(until and until - timedelta(days=FESTIVAL_MAX_DAYS - 1) <= day <= until)


def pause_day(db: Session, user: User, day: date) -> None:
    entry = db.query(StreakHistory).filter(StreakHistory.user_id == user.id, StreakHistory.date == day).first()
    if entry:
        if not entry.is_active and not entry.freeze_used:
            entry.freeze_used = True
            entry.paused = True
    else:
        db.add(StreakHistory(user_id=user.id, date=day, is_active=False, freeze_used=True, paused=True))
    db.flush()


MILESTONES = (3, 7, 30, 100)


def streak_summary(db: Session, user: User) -> dict:
    """Everything the Streak screen shows. Call reconcile_streak first."""
    today = get_user_date(datetime.utcnow(), get_user_timezone(user))
    yesterday = today - timedelta(days=1)
    rows = (
        db.query(StreakHistory)
        .filter(StreakHistory.user_id == user.id, StreakHistory.date <= today, StreakHistory.date >= today - timedelta(days=400))
        .all()
    )
    by_date = {r.date: r for r in rows}

    # Walk back over the current streak, oldest day first, to build its weekly bands
    days = []
    day = today if _is_covered(by_date.get(today)) else yesterday
    while _is_covered(by_date.get(day)) and len(days) < 400:
        r = by_date[day]
        days.append("paused" if r.paused else ("active" if r.is_active else "freeze"))
        day -= timedelta(days=1)
    days.reverse()
    if not user.current_streak:
        days = []
    weeks = [days[i:i + 7] for i in range(0, len(days), 7)]
    bands = [{"week": i + 1, "days": w} for i, w in enumerate(weeks)][-3:]

    best = max(user.highest_streak or 0, user.current_streak or 0)
    y = by_date.get(yesterday)
    can_repair = not _is_covered(y) or bool(y and y.freeze_used and not y.paused)
    next_monday = today + timedelta(days=(7 - today.weekday()) or 7)
    return {
        "current_streak": user.current_streak or 0,
        "best_streak": best,
        "logged_today": bool(by_date.get(today) and by_date[today].is_active),
        "freezes": user.streak_freeze_count or 0,
        "freeze_cap": FREE_FREEZE_CAP,
        "next_freeze": next_monday.isoformat(),
        "festival_until": user.festival_until.isoformat() if user.festival_until and user.festival_until >= today else None,
        "festival_max_days": FESTIVAL_MAX_DAYS,
        "bands": bands,
        "milestones": [{"days": m, "reached": best >= m} for m in MILESTONES],
        "next_milestone": next((m for m in MILESTONES if best < m), None),
        "repair": {"available": can_repair, "date": yesterday.isoformat()},
    }
