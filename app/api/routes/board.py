"""
Weekly gym board.

Points reward showing up, not eating less: 10 points for each day a member
logs a meal and 5 more when they hit their protein target. The board resets
every Monday (the gym's local week). Members who train at home can leave the
board. Weight and calories are never shown here.
"""
from __future__ import annotations

from datetime import date, timedelta

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.models.models import FistBump, MealLog, User
from app.services.avatar import avatar_url
from app.services.meal_logging import PROTEIN_MIN_SHARE, get_user_targets, local_day_bounds, local_today, meal_local_date
from app.services.profile import initials, short_display_name
from app.services.solo import is_solo_gym
from app.services.streak_tracker import iso_week

router = APIRouter()

POINTS_PER_LOGGED_DAY = 10
POINTS_PER_PROTEIN_DAY = 5
BOARD_SIZE = 50

FALLBACK_TIPS = [
    "Add one protein to the meal you skip most. Breakfast is the easy win: 2 eggs or a bowl of curd.",
    "Dal + curd at lunch is 15 g of protein without trying. Make it your default plate.",
    "Log right after you eat. Members who log within the hour keep their streak twice as long.",
    "Training late? A whey shake or paneer roll after the session covers a big chunk of your target.",
]


def week_bounds(today: date) -> tuple[date, date]:
    monday = today - timedelta(days=today.weekday())
    return monday, monday + timedelta(days=7)


def win_text(logged: int, protein: int, elapsed: int) -> str:
    if logged == 0:
        return "Fresh week, first log wins points"
    if protein == elapsed and elapsed > 1:
        return f"Protein every day, {protein} of {elapsed}"
    if logged == elapsed and elapsed > 1:
        return f"Logged all {logged} days"
    if protein:
        return f"Protein on {protein} day{'s' if protein != 1 else ''}"
    return f"Logged {logged} day{'s' if logged != 1 else ''}"


def board_scores(db: Session, viewer: User, monday: date, end: date) -> list[dict]:
    members = (
        db.query(User)
        .filter(User.gym_id == viewer.gym_id, User.board_opt_out == False)  # noqa: E712
        .all()
    )
    if not members:
        return []
    start_utc, _ = local_day_bounds(viewer, monday - timedelta(days=1))
    _, end_utc = local_day_bounds(viewer, end)
    rows = (
        db.query(MealLog)
        .filter(
            MealLog.gym_id == viewer.gym_id,
            MealLog.user_id.in_([m.id for m in members]),
            MealLog.created_at >= start_utc,
            MealLog.created_at < end_utc,
        )
        .all()
    )
    by_member: dict[int, dict[date, int]] = {}
    by_id = {m.id: m for m in members}
    for meal in rows:
        d = meal_local_date(by_id[meal.user_id], meal)
        if monday <= d < end:
            days = by_member.setdefault(meal.user_id, {})
            days[d] = days.get(d, 0) + (meal.protein or 0)

    scores = []
    for m in members:
        days = by_member.get(m.id, {})
        target = get_user_targets(m)["protein"] or 1
        logged = len(days)
        protein = sum(1 for p in days.values() if p >= target * PROTEIN_MIN_SHARE)
        scores.append({
            "user": m,
            "logged_days": logged,
            "protein_days": protein,
            "points": logged * POINTS_PER_LOGGED_DAY + protein * POINTS_PER_PROTEIN_DAY,
        })
    # Ties: more protein days first, then whoever joined first
    scores.sort(key=lambda s: (-s["points"], -s["protein_days"], s["user"].id))
    return scores


@router.get("")
def get_board(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    today = local_today(user)
    monday, end = week_bounds(today)
    week = iso_week(today)
    elapsed = (today - monday).days + 1
    scores = board_scores(db, user, monday, end)

    bumps = dict(
        db.query(FistBump.to_user_id, func.count(FistBump.id))
        .filter(FistBump.week == week, FistBump.to_user_id.in_([s["user"].id for s in scores] or [0]))
        .group_by(FistBump.to_user_id)
        .all()
    )
    mine = {
        r[0]
        for r in db.query(FistBump.to_user_id).filter(FistBump.week == week, FistBump.from_user_id == user.id).all()
    }

    rows, rank, prev = [], 0, None
    for i, s in enumerate(scores):
        key = (s["points"], s["protein_days"])
        if key != prev:
            rank = i + 1
            prev = key
        m = s["user"]
        rows.append({
            "rank": rank,
            "user_id": m.id,
            "name": short_display_name(m),
            "initials": initials(m),
            "avatar_url": avatar_url(m),
            "points": s["points"],
            "logged_days": s["logged_days"],
            "protein_days": s["protein_days"],
            "win": win_text(s["logged_days"], s["protein_days"], elapsed),
            "bumps": bumps.get(m.id, 0),
            "bumped_by_me": m.id in mine,
            "is_me": m.id == user.id,
        })

    me = next((r for r in rows if r["is_me"]), None)
    to_next = None
    if me and me["rank"] > 1:
        above = next(r for r in reversed(rows) if r["rank"] < me["rank"])
        to_next = {"rank": above["rank"], "points": max(1, above["points"] - me["points"] + 1)}

    gym = user.gym
    tip_index = (monday.toordinal() // 7) % len(FALLBACK_TIPS)
    shown = rows[:BOARD_SIZE]
    if me and me not in shown:
        shown.append(me)
    return {
        "gym": {"id": gym.id, "name": gym.name} if gym else None,
        # Solo members share one league: the board of everyone who signed up without a gym
        "solo": is_solo_gym(gym),
        "week": int(week.split("W")[1]),
        "week_id": week,
        "starts": monday.isoformat(),
        "resets_on": end.isoformat(),
        "points_rule": {"logged_day": POINTS_PER_LOGGED_DAY, "protein_day": POINTS_PER_PROTEIN_DAY},
        "opted_out": bool(user.board_opt_out),
        "members": len(rows),
        "me": me,
        "to_next": to_next,
        "podium": rows[:3],
        "rows": shown,
        "coach": {
            "name": (gym.coach_name if gym and gym.coach_name else "Coach"),
            "tip": (gym.coach_tip if gym and gym.coach_tip else FALLBACK_TIPS[tip_index]),
        },
    }


@router.post("/{user_id}/bump")
def toggle_bump(user_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    """Give (or take back) a fist bump to a member of your gym, once per week."""
    if user_id == user.id:
        raise HTTPException(status_code=400, detail="cannot_bump_self")
    target = db.get(User, user_id)
    if not target or target.gym_id != user.gym_id or target.board_opt_out:
        raise HTTPException(status_code=404, detail="Member not found")
    week = iso_week(local_today(user))
    existing = (
        db.query(FistBump)
        .filter(FistBump.from_user_id == user.id, FistBump.to_user_id == user_id, FistBump.week == week)
        .first()
    )
    if existing:
        db.delete(existing)
        bumped = False
    else:
        db.add(FistBump(from_user_id=user.id, to_user_id=user_id, week=week))
        bumped = True
    db.commit()
    count = db.query(func.count(FistBump.id)).filter(FistBump.to_user_id == user_id, FistBump.week == week).scalar() or 0
    return {"user_id": user_id, "bumped_by_me": bumped, "bumps": count}
