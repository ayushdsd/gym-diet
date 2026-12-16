"""
Workouts: the member's training plan, finished workouts and personal records.

The app keeps the exercise library and the ready-made plans offline; the server
only stores what the member chose and what they lifted. Exercise ids are the
library ids (wger ids). A finished workout is saved once, with its sets, after
the member taps Finish; client_id makes that save safe to retry.

XP: 30 for the first finished workout of the member's local day. Gym board
points and the streak are not changed by workouts (yet).
"""
from __future__ import annotations

from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.models.models import User, WorkoutPlan, WorkoutSession, WorkoutSet, XPLog
from app.services.level_system import check_level_up, is_milestone_level
from app.services.meal_logging import local_day_bounds, local_today
from app.services.timezone_utils import get_user_date, get_user_timezone
from app.services.xp_manager import award_xp

router = APIRouter()

MAX_DAYS = 7
MAX_EXERCISES = 15
MAX_SETS = 12
MAX_WORKOUT_HOURS = 6


# ---------------------------------------------------------------------------
# Schemas
# ---------------------------------------------------------------------------

class PlanExercise(BaseModel):
    id: int = Field(ge=1, le=1_000_000)
    sets: int = Field(ge=1, le=10)
    reps: str = Field(min_length=1, max_length=12)


class PlanDay(BaseModel):
    name: str = Field(min_length=1, max_length=40)
    exercises: list[PlanExercise] = Field(min_length=1, max_length=MAX_EXERCISES)


class PlanIn(BaseModel):
    name: str = Field(min_length=1, max_length=60)
    template: str | None = Field(default=None, max_length=40)
    days: list[PlanDay] = Field(min_length=1, max_length=MAX_DAYS)

    @field_validator("name")
    @classmethod
    def strip_name(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("name is empty")
        return v


class SetIn(BaseModel):
    kg: float = Field(ge=0, le=1000)
    reps: int = Field(ge=1, le=200)


class ExerciseIn(BaseModel):
    id: int = Field(ge=1, le=1_000_000)
    sets: list[SetIn] = Field(min_length=1, max_length=MAX_SETS)


class SessionIn(BaseModel):
    client_id: str = Field(min_length=6, max_length=40)
    name: str = Field(min_length=1, max_length=60)
    plan_day: int | None = Field(default=None, ge=0, le=MAX_DAYS - 1)
    started_at: datetime
    finished_at: datetime
    exercises: list[ExerciseIn] = Field(min_length=1, max_length=MAX_EXERCISES * 2)


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def e1rm(kg: float, reps: int) -> float:
    """Estimated one-rep max (Epley). Only sets of 12 reps or fewer count."""
    if kg <= 0 or reps > 12:
        return 0.0
    return kg * (1 + reps / 30) if reps > 1 else kg


def _aware(dt: datetime) -> datetime:
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def serialize_plan(plan: WorkoutPlan, next_day: int) -> dict:
    return {
        "id": plan.id,
        "name": plan.name,
        "template": plan.template,
        "days": plan.days,
        "next_day": next_day,
        "updated_at": plan.updated_at.isoformat() if plan.updated_at else None,
    }


def serialize_session(s: WorkoutSession, with_sets: bool = False) -> dict:
    exercises: dict[int, dict] = {}
    for st in s.sets:
        ex = exercises.setdefault(st.exercise_id, {"id": st.exercise_id, "position": st.position, "sets": []})
        ex["sets"].append({"kg": st.kg, "reps": st.reps})
    ordered = sorted(exercises.values(), key=lambda e: e["position"])
    out = {
        "id": s.id,
        "name": s.name,
        "plan_day": s.plan_day,
        "started_at": _aware(s.started_at).isoformat(),
        "finished_at": _aware(s.finished_at).isoformat(),
        "duration_s": s.duration_s,
        "volume_kg": round(s.volume_kg, 1),
        "set_count": s.set_count,
        "exercise_count": len(ordered),
        "exercise_ids": [e["id"] for e in ordered],
        "prs": s.prs or [],
        "xp_awarded": s.xp_awarded,
    }
    if with_sets:
        out["exercises"] = [{"id": e["id"], "sets": e["sets"]} for e in ordered]
    return out


def next_plan_day(db: Session, user: User, plan: WorkoutPlan) -> int:
    """The day after the last plan day the member saved a workout for (since this plan was saved)."""
    last = (
        db.query(WorkoutSession.plan_day)
        .filter(
            WorkoutSession.user_id == user.id,
            WorkoutSession.plan_day.isnot(None),
            WorkoutSession.created_at >= plan.updated_at,
        )
        .order_by(WorkoutSession.created_at.desc(), WorkoutSession.id.desc())
        .first()
    )
    n = len(plan.days or []) or 1
    if not last or last[0] is None:
        return 0
    return (last[0] + 1) % n


def history_bests(db: Session, user: User, exercise_ids: list[int], exclude_session: int | None = None) -> dict[int, dict]:
    q = db.query(WorkoutSet).filter(WorkoutSet.user_id == user.id, WorkoutSet.exercise_id.in_(exercise_ids or [0]))
    if exclude_session:
        q = q.filter(WorkoutSet.session_id != exclude_session)
    bests: dict[int, dict] = {}
    for st in q.all():
        b = bests.setdefault(st.exercise_id, {"kg": 0.0, "e1rm": 0.0, "reps": 0, "bw_reps": 0})
        b["kg"] = max(b["kg"], st.kg)
        b["e1rm"] = max(b["e1rm"], e1rm(st.kg, st.reps))
        if st.kg <= 0:
            b["bw_reps"] = max(b["bw_reps"], st.reps)
    return bests


def find_prs(exercises: list[ExerciseIn], before: dict[int, dict]) -> list[dict]:
    """Records beaten in this workout. A first-ever exercise is not a record."""
    prs = []
    for ex in exercises:
        old = before.get(ex.id)
        if not old:
            continue
        top_kg = max(s.kg for s in ex.sets)
        top_e1rm = max(e1rm(s.kg, s.reps) for s in ex.sets)
        top_bw = max((s.reps for s in ex.sets if s.kg <= 0), default=0)
        if top_kg > 0 and top_kg > old["kg"]:
            prs.append({"exercise_id": ex.id, "kind": "weight", "value": top_kg, "previous": old["kg"]})
        elif top_e1rm > 0 and top_e1rm > old["e1rm"] + 0.01:
            prs.append({"exercise_id": ex.id, "kind": "e1rm", "value": round(top_e1rm, 1), "previous": round(old["e1rm"], 1)})
        elif top_kg <= 0 and top_bw > old["bw_reps"] and old["bw_reps"] > 0:
            prs.append({"exercise_id": ex.id, "kind": "reps", "value": top_bw, "previous": old["bw_reps"]})
    return prs


def workout_reason(day) -> str:
    return f"workout_logged:{day.isoformat()}"


# ---------------------------------------------------------------------------
# Plan
# ---------------------------------------------------------------------------

@router.get("/plan")
def get_plan(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    plan = db.query(WorkoutPlan).filter(WorkoutPlan.user_id == user.id).first()
    if not plan:
        return {"plan": None}
    return {"plan": serialize_plan(plan, next_plan_day(db, user, plan))}


@router.put("/plan")
def save_plan(body: PlanIn, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    now = datetime.now(timezone.utc)
    days = [d.model_dump() for d in body.days]
    plan = db.query(WorkoutPlan).filter(WorkoutPlan.user_id == user.id).first()
    if plan:
        plan.name, plan.template, plan.days, plan.updated_at = body.name, body.template, days, now
    else:
        plan = WorkoutPlan(user_id=user.id, name=body.name, template=body.template, days=days, created_at=now, updated_at=now)
        db.add(plan)
    db.commit()
    db.refresh(plan)
    return {"plan": serialize_plan(plan, 0)}


@router.delete("/plan")
def delete_plan(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    db.query(WorkoutPlan).filter(WorkoutPlan.user_id == user.id).delete()
    db.commit()
    return {"plan": None}


# ---------------------------------------------------------------------------
# Workouts
# ---------------------------------------------------------------------------

@router.post("/sessions")
def save_session(body: SessionIn, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    existing = (
        db.query(WorkoutSession)
        .filter(WorkoutSession.user_id == user.id, WorkoutSession.client_id == body.client_id)
        .first()
    )
    if existing:  # a retry of a save that already went through
        return {"session": serialize_session(existing, with_sets=True), "prs": existing.prs or [],
                "xp_awarded": existing.xp_awarded, "new_total_xp": user.total_xp or 0, "level_up": False,
                "duplicate": True}

    started, finished = _aware(body.started_at), _aware(body.finished_at)
    now = datetime.now(timezone.utc)
    if finished < started:
        raise HTTPException(status_code=422, detail="finished_at is before started_at")
    if finished > now + timedelta(minutes=10) or finished < now - timedelta(days=2):
        raise HTTPException(status_code=422, detail="finished_at must be within the last 2 days")
    duration = int((finished - started).total_seconds())
    duration = min(duration, MAX_WORKOUT_HOURS * 3600)

    ids = list(dict.fromkeys(ex.id for ex in body.exercises))
    before = history_bests(db, user, ids)
    prs = find_prs(body.exercises, before)

    session = WorkoutSession(
        user_id=user.id, gym_id=user.gym_id, client_id=body.client_id, name=body.name.strip()[:60] or "Workout",
        plan_day=body.plan_day, started_at=started, finished_at=finished, duration_s=duration,
        created_at=now, prs=prs,
    )
    volume, count = 0.0, 0
    for pos, ex in enumerate(body.exercises):
        for n, s in enumerate(ex.sets, start=1):
            session.sets.append(WorkoutSet(user_id=user.id, exercise_id=ex.id, position=pos, set_no=n, kg=s.kg, reps=s.reps))
            volume += s.kg * s.reps
            count += 1
    session.volume_kg = round(volume, 1)
    session.set_count = count
    db.add(session)
    try:
        db.flush()
    except IntegrityError:  # two saves of the same workout raced
        db.rollback()
        existing = db.query(WorkoutSession).filter(
            WorkoutSession.user_id == user.id, WorkoutSession.client_id == body.client_id).first()
        if not existing:
            raise
        return {"session": serialize_session(existing, with_sets=True), "prs": existing.prs or [],
                "xp_awarded": existing.xp_awarded, "new_total_xp": user.total_xp or 0, "level_up": False,
                "duplicate": True}

    # XP once per local day, and only for members in a gym (XP lives on the gym's ledger)
    old_xp = user.total_xp or 0
    xp = 0
    if user.gym_id:
        day = get_user_date(finished, get_user_timezone(user))
        reason = workout_reason(day)
        done = db.query(XPLog.id).filter(
            XPLog.user_id == user.id, XPLog.gym_id == user.gym_id, XPLog.reason == reason).first()
        if not done:
            xp = award_xp(db, user, "workout_logged", {"session_id": session.id, "reason": reason}).total_xp_awarded
    session.xp_awarded = xp
    new_xp = user.total_xp or 0
    level_up, old_level, new_level = check_level_up(old_xp, new_xp)
    if level_up and is_milestone_level(new_level):
        user.streak_freeze_count = (user.streak_freeze_count or 0) + 1
    db.commit()
    db.refresh(session)
    return {
        "session": serialize_session(session, with_sets=True),
        "prs": prs,
        "xp_awarded": xp,
        "new_total_xp": new_xp,
        "level_up": level_up,
        "new_level": new_level,
        "duplicate": False,
    }


@router.get("/sessions")
def list_sessions(
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    rows = (
        db.query(WorkoutSession)
        .filter(WorkoutSession.user_id == user.id)
        .order_by(WorkoutSession.finished_at.desc())
        .limit(limit)
        .all()
    )
    today = local_today(user)
    monday = today - timedelta(days=today.weekday())
    week_start, _ = local_day_bounds(user, monday)
    this_week = (
        db.query(func.count(WorkoutSession.id))
        .filter(WorkoutSession.user_id == user.id, WorkoutSession.finished_at >= week_start)
        .scalar()
        or 0
    )
    total = db.query(func.count(WorkoutSession.id)).filter(WorkoutSession.user_id == user.id).scalar() or 0
    return {"sessions": [serialize_session(s) for s in rows], "this_week": this_week, "total": total}


@router.get("/sessions/{session_id}")
def get_session(session_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    s = db.query(WorkoutSession).filter(WorkoutSession.id == session_id, WorkoutSession.user_id == user.id).first()
    if not s:
        raise HTTPException(status_code=404, detail="workout_not_found")
    return {"session": serialize_session(s, with_sets=True)}


@router.delete("/sessions/{session_id}")
def delete_session(session_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    s = db.query(WorkoutSession).filter(WorkoutSession.id == session_id, WorkoutSession.user_id == user.id).first()
    if not s:
        raise HTTPException(status_code=404, detail="workout_not_found")
    db.delete(s)  # XP already earned stays; it was earned for showing up that day
    db.commit()
    return {"deleted": True}


@router.get("/last")
def last_sets(
    ids: str = Query(..., max_length=400, description="Comma separated exercise ids"),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """What the member lifted last time for each exercise, plus their best."""
    try:
        wanted = list(dict.fromkeys(int(x) for x in ids.split(",") if x.strip()))[:40]
    except ValueError:
        raise HTTPException(status_code=422, detail="ids must be numbers")
    out: dict[str, dict] = {}
    if not wanted:
        return {"last": out}
    bests = history_bests(db, user, wanted)
    for ex_id in wanted:
        if ex_id not in bests:
            continue
        last_session = (
            db.query(WorkoutSession)
            .join(WorkoutSet, WorkoutSet.session_id == WorkoutSession.id)
            .filter(WorkoutSession.user_id == user.id, WorkoutSet.exercise_id == ex_id)
            .order_by(WorkoutSession.finished_at.desc())
            .first()
        )
        sets = [{"kg": s.kg, "reps": s.reps} for s in last_session.sets if s.exercise_id == ex_id]
        b = bests[ex_id]
        out[str(ex_id)] = {
            "date": _aware(last_session.finished_at).isoformat(),
            "sets": sets,
            "best_kg": b["kg"],
            "best_e1rm": round(b["e1rm"], 1),
        }
    return {"last": out}
