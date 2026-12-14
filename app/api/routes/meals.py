import logging
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.models.models import MealLog, User
from app.schemas.meal import MealCreate, MealOut
from app.services.meal_logging import (
    delete_meal_and_xp,
    get_user_targets,
    local_day_bounds,
    local_today,
    log_meal,
    macro_in_range,
    meal_local_date,
)
from app.services.nutrition import sum_macros, weekly_averages

router = APIRouter()
logger = logging.getLogger(__name__)


@router.post("", status_code=201)
def create_meal(payload: MealCreate, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    try:
        return log_meal(db, user, payload.protein, payload.carbs, payload.fats, payload.description)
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


@router.get("/weekly", response_model=list[MealOut])
def get_weekly_meals(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    now = datetime.now(timezone.utc)
    start = now - timedelta(days=7)
    rows = (
        db.query(MealLog)
        .filter(MealLog.user_id == user.id, MealLog.gym_id == user.gym_id, MealLog.created_at >= start, MealLog.created_at <= now)
        .order_by(MealLog.created_at.desc())
        .all()
    )
    return rows


@router.get("/totals/daily")
def get_daily_totals(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    today = local_today(user)
    totals = sum_macros(_today_rows(db, user))
    return {"date": today.isoformat(), "totals": totals}


@router.get("/averages/weekly")
def get_weekly_averages(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    now = datetime.now(timezone.utc)
    start = now - timedelta(days=7)
    rows = (
        db.query(MealLog)
        .filter(MealLog.user_id == user.id, MealLog.gym_id == user.gym_id, MealLog.created_at >= start, MealLog.created_at <= now)
        .all()
    )
    avg = weekly_averages(rows, days=7)
    return {"start": start.date().isoformat(), "end": now.date().isoformat(), "averages": avg}


@router.get("/monthly-goals")
def get_monthly_goals(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    """
    Returns monthly goal completion data for the current month.
    Each day is marked as:
    - completed: macros within ±10% of target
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
            
            # Check if within ±10% of targets
            protein_ok = macro_in_range(totals["protein"], TARGETS["protein"])
            carbs_ok = macro_in_range(totals["carbs"], TARGETS["carbs"])
            fats_ok = macro_in_range(totals["fats"], TARGETS["fats"])
            
            goal_completed = protein_ok and carbs_ok and fats_ok
            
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
