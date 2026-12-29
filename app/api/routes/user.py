from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.deps import get_db, get_current_user
from app.core.config import settings
from app.core.rate_limit import limiter
from app.core.security import create_access_token, get_password_hash, verify_password
from app.models.models import DailyCheckin, Gym, MealLog, User, WeightLog
from app.schemas.user import (
    AccountDelete,
    AvatarIn,
    BodyUpdate,
    CheckinUpdate,
    GymChange,
    OnboardingData,
    PasswordChange,
    SettingsUpdate,
    TargetsUpdate,
    WeightIn,
)
from app.services.account import delete_account
from app.services.ai_logging import decode_b64
from app.services.avatar import MAX_UPLOAD_BYTES, remove_avatar, set_avatar
from app.services.gamification import progress_snapshot
from app.services.meal_logging import get_user_targets as resolve_user_targets, local_today
from app.services.nutrition import calculate_targets, calorie_floor, protein_bounds, split_macros
from app.services.profile import clean_name, festival_until_from_days, full_profile
from app.services.streak_tracker import reconcile_streak

router = APIRouter()


@router.get("/progress")
def get_progress(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    reconcile_streak(db, user)
    db.commit()
    return progress_snapshot(db, user, datetime.now(timezone.utc))


@router.get("/targets")
def get_user_targets(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    """
    Get user's personalized macro targets.
    Returns default values if onboarding not completed.
    """
    targets = resolve_user_targets(user)
    return {**targets, "has_custom_targets": bool(user.onboarding_completed and user.target_protein)}


@router.post("/onboarding")
def complete_onboarding(payload: OnboardingData, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    """
    Save user onboarding data and mark onboarding as completed.
    """
    user.gender = payload.gender
    user.age = payload.age
    user.height = payload.height
    user.weight = payload.weight
    user.goal_type = payload.goal_type
    if payload.food_style:
        user.food_style = payload.food_style
    if payload.meal_times:
        user.meal_times = {k: v.model_dump() for k, v in payload.meal_times.items()}
    if payload.display_name is not None:
        user.display_name = clean_name(payload.display_name)
    # Targets are calculated on the server; macro values sent by the client are ignored.
    targets = calculate_targets(payload.gender, payload.age, payload.height, payload.weight, payload.goal_type)
    if payload.protein_target:
        # The protein the user picked on the reveal screen, kept within safe limits
        lo, hi = protein_bounds(payload.weight)
        targets = split_macros(targets["calories"], max(lo, min(hi, payload.protein_target)))
    user.target_calories = targets["calories"]
    user.target_protein = targets["protein"]
    user.target_carbs = targets["carbs"]
    user.target_fats = targets["fats"]
    user.onboarding_completed = True
    
    db.commit()
    db.refresh(user)
    
    return {
        "success": True,
        "message": "Onboarding completed successfully",
        "targets": {
            "calories": user.target_calories,
            "protein": user.target_protein,
            "carbs": user.target_carbs,
            "fats": user.target_fats
        }
    }


@router.get("/profile")
def get_user_profile(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    """Everything the app shows about the user: name, goal, body stats, settings, targets and gym."""
    return full_profile(db, user)


@router.patch("/settings")
def update_settings(payload: SettingsUpdate, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    changes = payload.model_dump(exclude_unset=True)
    if "display_name" in changes:
        user.display_name = clean_name(changes["display_name"])
    if changes.get("food_style"):
        user.food_style = changes["food_style"]
    if payload.meal_times is not None:
        user.meal_times = {k: v.model_dump() for k, v in payload.meal_times.items()}
    if changes.get("track_weight") is not None:
        user.track_weight = bool(changes["track_weight"])
    if changes.get("board_opt_out") is not None:
        user.board_opt_out = bool(changes["board_opt_out"])
    if changes.get("festival_days") is not None:
        user.festival_until = festival_until_from_days(user, changes["festival_days"])
    if changes.get("goal_type") and changes["goal_type"] != user.goal_type:
        user.goal_type = changes["goal_type"]
        if user.gender and user.age and user.height and user.weight:
            t = calculate_targets(user.gender, user.age, user.height, user.weight, user.goal_type)
            user.target_calories, user.target_protein = t["calories"], t["protein"]
            user.target_carbs, user.target_fats = t["carbs"], t["fats"]
    db.commit()
    db.refresh(user)
    return full_profile(db, user)


@router.patch("/body")
def update_body(payload: BodyUpdate, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    """Change the numbers given at sign-up. Targets stay as they are unless asked to recalculate."""
    changes = payload.model_dump(exclude_unset=True, exclude={"recalculate_targets"})
    for field, value in changes.items():
        if value is not None:
            setattr(user, field, value)
    if payload.recalculate_targets and user.gender and user.age and user.height and user.weight and user.goal_type:
        t = calculate_targets(user.gender, user.age, user.height, user.weight, user.goal_type)
        user.target_calories, user.target_protein = t["calories"], t["protein"]
        user.target_carbs, user.target_fats = t["carbs"], t["fats"]
    db.commit()
    db.refresh(user)
    return full_profile(db, user)


# ---------------------------------------------------------------------------
# Profile photo, password and account
# ---------------------------------------------------------------------------

@router.put("/avatar")
def upload_avatar(payload: AvatarIn, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    limiter.check(f"avatar:{user.id}", 20, 3600)
    try:
        set_avatar(db, user, decode_b64(payload.image, MAX_UPLOAD_BYTES))
    except ValueError as e:
        raise HTTPException(status_code=400, detail="file_too_large" if str(e) == "file_too_large" else "bad_image")
    db.refresh(user)
    return full_profile(db, user)


@router.delete("/avatar")
def delete_avatar(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    remove_avatar(db, user)
    db.refresh(user)
    return full_profile(db, user)


def _check_password(user: User, password: str) -> None:
    limiter.check(f"password:{user.id}", settings.LOGIN_RATE_LIMIT_PER_MINUTE, 60, "too_many_attempts")
    # 400, not 401: the app treats 401 as "session expired" and signs the member out
    if not verify_password(password, user.hashed_password):
        raise HTTPException(status_code=400, detail="wrong_password")


@router.post("/password")
def change_password(payload: PasswordChange, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    _check_password(user, payload.current_password)
    user.hashed_password = get_password_hash(payload.new_password)
    db.commit()
    return {"success": True}


@router.post("/delete-account")
def remove_account(payload: AccountDelete, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    """Permanently delete the member and everything stored about them. Asks for the password again."""
    _check_password(user, payload.password)
    delete_account(db, user)
    return {"deleted": True}


@router.patch("/targets")
def update_targets(payload: TargetsUpdate, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    """Set protein and the calorie guide by hand, within safe limits.
    Returns a gentle warning when the calorie guide is a steep cut."""
    current = resolve_user_targets(user)
    protein = current["protein"]
    calories = current["calories"]
    warning = None
    if payload.protein is not None:
        lo, hi = protein_bounds(user.weight)
        if not lo <= payload.protein <= hi:
            raise HTTPException(status_code=400, detail={"code": "protein_out_of_range", "min": lo, "max": hi})
        protein = payload.protein
    if payload.calories is not None:
        floor = calorie_floor(user.gender, user.age, user.height, user.weight)
        if payload.calories < floor:
            raise HTTPException(status_code=400, detail={"code": "calories_below_floor", "min": floor})
        calories = payload.calories
        if user.gender and user.age and user.height and user.weight:
            maintenance = calculate_targets(user.gender, user.age, user.height, user.weight, "maintenance")["calories"]
            if calories < maintenance * 0.8:
                warning = "steep_cut"
    t = split_macros(calories, protein)
    user.target_calories, user.target_protein, user.target_carbs, user.target_fats = (
        t["calories"], t["protein"], t["carbs"], t["fats"]
    )
    user.onboarding_completed = user.onboarding_completed or bool(user.weight)
    db.commit()
    return {"targets": resolve_user_targets(user), "warning": warning}


@router.patch("/gym")
def change_gym(payload: GymChange, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    """Switch gym. Only before the first meal is logged (meals and points belong to a gym).
    Returns a fresh token for the new gym."""
    gym = db.get(Gym, payload.gym_id)
    if not gym:
        raise HTTPException(status_code=404, detail="gym_not_found")
    if gym.id != user.gym_id:
        has_meals = db.query(MealLog.id).filter(MealLog.user_id == user.id).first() is not None
        if has_meals:
            raise HTTPException(status_code=400, detail="gym_locked")
        user.gym_id = gym.id
    user.board_opt_out = False
    db.commit()
    db.refresh(user)
    token = create_access_token(
        {"sub": str(user.id), "gym_id": user.gym_id, "role": user.role},
        timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES),
    )
    return {"access_token": token, "gym_id": user.gym_id, "gym": {"id": gym.id, "name": gym.name, "location": gym.location}}


# ---------------------------------------------------------------------------
# Daily check-in: water, energy and a training note
# ---------------------------------------------------------------------------

def _checkin_out(c: DailyCheckin | None, day) -> dict:
    return {
        "date": day.isoformat(),
        "water_glasses": c.water_glasses if c else 0,
        "water_goal": 8,
        "energy": c.energy if c else None,
        "note": c.note if c else None,
    }


@router.get("/checkin")
def get_checkin(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    today = local_today(user)
    c = db.query(DailyCheckin).filter(DailyCheckin.user_id == user.id, DailyCheckin.date == today).first()
    out = _checkin_out(c, today)
    # Latest note and the week's average energy, for the Progress notes tile
    week = (
        db.query(DailyCheckin)
        .filter(DailyCheckin.user_id == user.id, DailyCheckin.date > today - timedelta(days=7))
        .all()
    )
    energies = [w.energy for w in week if w.energy]
    out["week_energy"] = round(sum(energies) / len(energies), 1) if energies else None
    latest = (
        db.query(DailyCheckin)
        .filter(DailyCheckin.user_id == user.id, DailyCheckin.note.isnot(None), DailyCheckin.note != "")
        .order_by(DailyCheckin.date.desc())
        .first()
    )
    out["latest_note"] = latest.note if latest else None
    return out


@router.put("/checkin")
def update_checkin(payload: CheckinUpdate, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    today = local_today(user)
    c = db.query(DailyCheckin).filter(DailyCheckin.user_id == user.id, DailyCheckin.date == today).first()
    if not c:
        c = DailyCheckin(user_id=user.id, date=today, water_glasses=0)
        db.add(c)
    changes = payload.model_dump(exclude_unset=True)
    if changes.get("water_glasses") is not None:
        c.water_glasses = changes["water_glasses"]
    if "energy" in changes:
        c.energy = changes["energy"]
    if "note" in changes:
        c.note = (changes["note"] or "").strip()[:120] or None
    c.updated_at = datetime.now(timezone.utc)
    db.commit()
    return get_checkin(db, user)


# ---------------------------------------------------------------------------
# Weight: optional and private (never on boards or share cards)
# ---------------------------------------------------------------------------

@router.get("/weight")
def get_weight(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    rows = (
        db.query(WeightLog).filter(WeightLog.user_id == user.id).order_by(WeightLog.date.desc()).limit(30).all()
    )
    entries = [{"date": r.date.isoformat(), "kg": r.kg} for r in rows]
    return {"track_weight": bool(user.track_weight), "latest": entries[0] if entries else None, "entries": entries}


@router.post("/weight", status_code=201)
def log_weight(payload: WeightIn, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    if not user.track_weight:
        raise HTTPException(status_code=400, detail="weight_tracking_off")
    today = local_today(user)
    row = db.query(WeightLog).filter(WeightLog.user_id == user.id, WeightLog.date == today).first()
    if row:
        row.kg = round(payload.kg, 1)
    else:
        db.add(WeightLog(user_id=user.id, date=today, kg=round(payload.kg, 1)))
    db.commit()
    return get_weight(db, user)
