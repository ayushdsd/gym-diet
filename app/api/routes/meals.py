import logging
from datetime import timedelta

from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.models.models import MealLog, SavedMeal, StreakHistory, User
from app.schemas.meal import MealCreate, MealOut, MealUpdate, RepeatMeal, SavedMealCreate
from app.services.meal_logging import (
    build_meal_fields,
    completed_goals,
    delete_meal_and_xp,
    get_user_targets,
    local_day_bounds,
    local_today,
    log_meal,
    meal_local_date,
    update_meal,
)
from app.services.meal_logging import GOALS, PROTEIN_MIN_SHARE, serialize_meal
from app.services.nutrition import sum_macros, weekly_averages

router = APIRouter()
logger = logging.getLogger(__name__)


@router.post("", status_code=201)
def create_meal(payload: MealCreate, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    try:
        return log_meal(
            db, user, payload.protein, payload.carbs, payload.fats, payload.description,
            items=[i.model_dump() for i in payload.items] if payload.items else None,
            meal_type=payload.meal_type,
            eaten_at=payload.eaten_at,
            source=payload.source,
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception:
        db.rollback()
        logger.exception("Failed to save meal for user %s", user.id)
        raise HTTPException(status_code=500, detail="could_not_save_meal")


def _today_rows(db: Session, user: User):
    start, end = local_day_bounds(user, local_today(user))
    rows = (
        db.query(MealLog)
        .filter(MealLog.user_id == user.id, MealLog.gym_id == user.gym_id, MealLog.created_at >= start, MealLog.created_at < end)
        .order_by(MealLog.created_at.desc())
        .all()
    )
    return rows


@router.get("/today", response_model=list[MealOut])
def get_today_meals(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    """Meals logged today in the user's local timezone (IST for Indian gyms)."""
    return _today_rows(db, user)


def _last_7_days_rows(db: Session, user: User):
    """Meals from the last 7 local days, today included."""
    today = local_today(user)
    start, _ = local_day_bounds(user, today - timedelta(days=6))
    _, end = local_day_bounds(user, today)
    rows = (
        db.query(MealLog)
        .filter(MealLog.user_id == user.id, MealLog.gym_id == user.gym_id, MealLog.created_at >= start, MealLog.created_at < end)
        .order_by(MealLog.created_at.desc())
        .all()
    )
    return today, rows


@router.get("/weekly", response_model=list[MealOut])
def get_weekly_meals(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return _last_7_days_rows(db, user)[1]


@router.get("/totals/daily")
def get_daily_totals(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    today = local_today(user)
    totals = sum_macros(_today_rows(db, user))
    return {"date": today.isoformat(), "totals": totals}


@router.get("/averages/weekly")
def get_weekly_averages(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    """Average per day over the days in the last week that have meals logged,
    so a new user (or a missed day) doesn't drag the average down."""
    today, rows = _last_7_days_rows(db, user)
    days_logged = len({meal_local_date(user, m) for m in rows})
    avg = weekly_averages(rows, days=max(days_logged, 1))
    avg["days_logged"] = days_logged
    return {"start": (today - timedelta(days=6)).isoformat(), "end": today.isoformat(), "averages": avg}


@router.get("/monthly-goals")
def get_monthly_goals(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    """
    Returns monthly goal completion data for the current month.
    Each day is marked as:
    - completed: protein >= 90% of target (the daily goal)
    - missed: has data but didn't meet goals
    - no_data: no meals logged
    """
    today = local_today(user)
    first_day = today.replace(day=1)
    next_month = (first_day.replace(year=first_day.year + 1, month=1) if first_day.month == 12
                  else first_day.replace(month=first_day.month + 1))
    start_of_month, _ = local_day_bounds(user, first_day)
    end_of_month, _ = local_day_bounds(user, next_month)
    TARGETS = get_user_targets(user)

    # Query all meals for the month
    meals = (
        db.query(MealLog)
        .filter(
            MealLog.user_id == user.id,
            MealLog.gym_id == user.gym_id,
            MealLog.created_at >= start_of_month,
            MealLog.created_at < end_of_month
        )
        .all()
    )
    
    # Group meals by day
    daily_totals = {}
    for meal in meals:
        day_key = meal_local_date(user, meal).isoformat()
        if day_key not in daily_totals:
            daily_totals[day_key] = {"protein": 0, "carbs": 0, "fats": 0, "calories": 0}
        daily_totals[day_key]["protein"] += meal.protein
        daily_totals[day_key]["carbs"] += meal.carbs
        daily_totals[day_key]["fats"] += meal.fats
        daily_totals[day_key]["calories"] += meal.calories
    
    # Build response for each day of the month
    days_data = []
    completed_count = 0
    total_days_with_data = 0
    
    current_day = first_day
    while current_day < next_month and current_day <= today:
        day_str = current_day.isoformat()
        
        if day_str in daily_totals:
            totals = daily_totals[day_str]
            total_days_with_data += 1
            
            goal_completed = len(completed_goals(totals, TARGETS)) == len(GOALS)
            
            if goal_completed:
                completed_count += 1
            
            days_data.append({
                "date": day_str,
                "status": "completed" if goal_completed else "missed",
                "totals": totals
            })
        else:
            days_data.append({
                "date": day_str,
                "status": "no_data",
                "totals": None
            })
        
        current_day += timedelta(days=1)
    
    # Calculate completion rate
    completion_rate = (completed_count / total_days_with_data * 100) if total_days_with_data > 0 else 0
    
    return {
        "month": first_day.strftime("%B %Y"),
        "days": days_data,
        "completed_count": completed_count,
        "total_days": len(days_data),
        "completion_rate": round(completion_rate, 1)
    }


def _month_start(month: str | None, today: date) -> date:
    if not month:
        return today.replace(day=1)
    try:
        y, m = (int(x) for x in month.split("-", 1))
        return date(y, m, 1)
    except (ValueError, TypeError):
        raise HTTPException(status_code=400, detail="bad_month")


def _next_month(d: date) -> date:
    return d.replace(year=d.year + 1, month=1) if d.month == 12 else d.replace(month=d.month + 1)


def _protein_by_day(db: Session, user: User, start: date, end: date) -> tuple[dict, dict]:
    """Protein and meal count per local day, for days start..end-1."""
    s, _ = local_day_bounds(user, start)
    e, _ = local_day_bounds(user, end)
    rows = (
        db.query(MealLog)
        .filter(MealLog.user_id == user.id, MealLog.gym_id == user.gym_id, MealLog.created_at >= s, MealLog.created_at < e)
        .all()
    )
    protein, meals = {}, {}
    for m in rows:
        d = meal_local_date(user, m)
        protein[d] = protein.get(d, 0) + (m.protein or 0)
        meals[d] = meals.get(d, 0) + 1
    return protein, meals


@router.get("/consistency")
def get_consistency(
    month: str | None = Query(default=None, pattern=r"^\d{4}-\d{2}$"),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """
    The Progress screen: a month calendar (logged / protein hit / freeze /
    festival pause per day) and last week's protein bars (Monday to Sunday).
    Rewards logging and protein; calories eaten are never graded here.
    """
    today = local_today(user)
    first = _month_start(month, today)
    nxt = _next_month(first)
    last_monday = today - timedelta(days=today.weekday() + 7)
    span_start = min(first, last_monday)
    span_end = max(nxt, last_monday + timedelta(days=7))
    protein, meals = _protein_by_day(db, user, span_start, span_end)
    target = get_user_targets(user)["protein"] or 1
    history = {
        r.date: r
        for r in db.query(StreakHistory)
        .filter(StreakHistory.user_id == user.id, StreakHistory.date >= first, StreakHistory.date < nxt)
        .all()
    }

    def pct(d: date) -> int:
        return round(protein.get(d, 0) / target * 100)

    days = []
    d = first
    logged = hit = 0
    while d < nxt:
        h = history.get(d)
        is_logged = meals.get(d, 0) > 0
        is_hit = is_logged and protein.get(d, 0) >= target * PROTEIN_MIN_SHARE
        logged += is_logged
        hit += is_hit
        days.append({
            "date": d.isoformat(),
            "future": d > today,
            "today": d == today,
            "logged": is_logged,
            "protein_hit": is_hit,
            "freeze": bool(h and h.freeze_used and not h.paused and not is_logged),
            "paused": bool(h and h.paused and not is_logged),
            "protein": protein.get(d, 0),
            "protein_pct": pct(d),
        })
        d += timedelta(days=1)

    week = []
    for i in range(7):
        wd = last_monday + timedelta(days=i)
        week.append({
            "date": wd.isoformat(),
            "logged": meals.get(wd, 0) > 0,
            "protein": protein.get(wd, 0),
            "protein_pct": pct(wd),
            "protein_hit": meals.get(wd, 0) > 0 and protein.get(wd, 0) >= target * PROTEIN_MIN_SHARE,
        })
    return {
        "month": first.strftime("%Y-%m"),
        "month_label": first.strftime("%B %Y"),
        "protein_target": target,
        "days": days,
        "logged_days": logged,
        "protein_days": hit,
        "last_week": {
            "start": last_monday.isoformat(),
            "end": (last_monday + timedelta(days=6)).isoformat(),
            "days": week,
            "protein_days": sum(1 for w in week if w["protein_hit"]),
            "logged_days": sum(1 for w in week if w["logged"]),
        },
    }


# ---------------------------------------------------------------------------
# Repeat and favourites
# ---------------------------------------------------------------------------

def _meal_key(m: MealLog) -> tuple:
    return ((m.description or "").strip().lower(), m.protein, m.carbs, m.fats)


@router.get("/recent")
def get_recent_meals(
    limit: int = 8,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """Distinct meals from the last 30 days, most recent first, for one-tap repeat.
    Also returns yesterday's meals by type ("same as yesterday's breakfast")."""
    today = local_today(user)
    start, _ = local_day_bounds(user, today - timedelta(days=30))
    rows = (
        db.query(MealLog)
        .filter(MealLog.user_id == user.id, MealLog.gym_id == user.gym_id, MealLog.created_at >= start)
        .order_by(MealLog.created_at.desc())
        .limit(300)
        .all()
    )
    seen, recent, counts = set(), [], {}
    for m in rows:
        counts[_meal_key(m)] = counts.get(_meal_key(m), 0) + 1
    for m in rows:
        key = _meal_key(m)
        if key in seen:
            continue
        seen.add(key)
        recent.append({**serialize_meal(m), "times_logged": counts[key]})
        if len(recent) >= max(1, min(limit, 20)):
            break
    yesterday = today - timedelta(days=1)
    yesterday_meals = {}
    for m in rows:
        if meal_local_date(user, m) == yesterday and m.meal_type and m.meal_type not in yesterday_meals:
            yesterday_meals[m.meal_type] = serialize_meal(m)
    return {"recent": recent, "yesterday": yesterday_meals}


def _own_meal(db: Session, user: User, meal_id: int) -> MealLog:
    meal = db.query(MealLog).filter(
        MealLog.id == meal_id, MealLog.user_id == user.id, MealLog.gym_id == user.gym_id
    ).first()
    if not meal:
        raise HTTPException(status_code=404, detail="Meal not found")
    return meal


@router.post("/{meal_id}/repeat", status_code=201)
def repeat_meal(
    meal_id: int,
    payload: RepeatMeal | None = None,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """Log a copy of an earlier meal, now (or at eaten_at)."""
    src = _own_meal(db, user, meal_id)
    payload = payload or RepeatMeal()
    try:
        return log_meal(
            db, user, src.protein, src.carbs, src.fats, src.description,
            items=src.items or None,
            meal_type=payload.meal_type or src.meal_type,
            eaten_at=payload.eaten_at,
            source="repeat",
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


def _serialize_saved(s: SavedMeal) -> dict:
    return {
        "id": s.id,
        "name": s.name,
        "meal_type": s.meal_type,
        "items": s.items or [],
        "protein": s.protein,
        "carbs": s.carbs,
        "fats": s.fats,
        "calories": s.calories,
    }


@router.get("/favorites")
def list_favorites(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    rows = db.query(SavedMeal).filter(SavedMeal.user_id == user.id).order_by(SavedMeal.created_at.desc()).all()
    return {"favorites": [_serialize_saved(s) for s in rows]}


@router.post("/favorites", status_code=201)
def create_favorite(payload: SavedMealCreate, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    if db.query(SavedMeal).filter(SavedMeal.user_id == user.id).count() >= 50:
        raise HTTPException(status_code=400, detail="too_many_favorites")
    if payload.meal_id is not None:
        src = _own_meal(db, user, payload.meal_id)
        items, p, c, f = src.items, src.protein, src.carbs, src.fats
        name = payload.name or src.description or "My meal"
        meal_type = payload.meal_type or src.meal_type
    else:
        try:
            fields = build_meal_fields(
                payload.protein, payload.carbs, payload.fats, payload.name,
                [i.model_dump() for i in payload.items] if payload.items else None,
            )
        except ValueError as e:
            raise HTTPException(status_code=400, detail=str(e))
        items, p, c, f = fields["items"], fields["protein"], fields["carbs"], fields["fats"]
        name = payload.name or fields["description"] or "My meal"
        meal_type = payload.meal_type
    saved = SavedMeal(
        user_id=user.id, name=name[:120], meal_type=meal_type, items=items,
        protein=p, carbs=c, fats=f, calories=p * 4 + c * 4 + f * 9,
    )
    db.add(saved)
    db.commit()
    db.refresh(saved)
    return _serialize_saved(saved)


@router.delete("/favorites/{fav_id}", status_code=200)
def delete_favorite(fav_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    saved = db.query(SavedMeal).filter(SavedMeal.id == fav_id, SavedMeal.user_id == user.id).first()
    if not saved:
        raise HTTPException(status_code=404, detail="Favourite not found")
    db.delete(saved)
    db.commit()
    return {"success": True}


@router.post("/favorites/{fav_id}/log", status_code=201)
def log_favorite(
    fav_id: int,
    payload: RepeatMeal | None = None,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    saved = db.query(SavedMeal).filter(SavedMeal.id == fav_id, SavedMeal.user_id == user.id).first()
    if not saved:
        raise HTTPException(status_code=404, detail="Favourite not found")
    payload = payload or RepeatMeal()
    try:
        return log_meal(
            db, user, saved.protein, saved.carbs, saved.fats, saved.name,
            items=saved.items or None,
            meal_type=payload.meal_type or saved.meal_type,
            eaten_at=payload.eaten_at,
            source="favorite",
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


# ---------------------------------------------------------------------------
# Edit and delete
# ---------------------------------------------------------------------------

@router.patch("/{meal_id}")
def edit_meal(meal_id: int, payload: MealUpdate, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    """Edit a meal without losing its XP. Goal XP is rechecked for the day."""
    meal = _own_meal(db, user, meal_id)
    changes = payload.model_dump(exclude_unset=True)
    if "items" in changes and changes["items"] is not None:
        changes["items"] = [i.model_dump() for i in payload.items]
    try:
        return update_meal(db, user, meal, changes)
    except ValueError as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(e))


@router.delete("/{meal_id}", status_code=200)
def delete_meal(meal_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    """Delete a meal and take back the XP it earned (meal XP and any goal XP the day no longer earns)."""
    meal = db.query(MealLog).filter(
        MealLog.id == meal_id,
        MealLog.user_id == user.id,
        MealLog.gym_id == user.gym_id
    ).first()
    if not meal:
        raise HTTPException(status_code=404, detail="Meal not found")
    return delete_meal_and_xp(db, user, meal)
