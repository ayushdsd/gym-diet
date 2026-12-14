from datetime import datetime, timezone
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_db, get_current_user
from app.models.models import User
from app.schemas.user import OnboardingData
from app.services.gamification import progress_snapshot
from app.services.meal_logging import get_user_targets as resolve_user_targets
from app.services.nutrition import calculate_targets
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
    # Targets are calculated on the server; values sent by the client are ignored.
    targets = calculate_targets(payload.gender, payload.age, payload.height, payload.weight, payload.goal_type)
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
    """
    Get user profile information including email, gym, and goal.
    """
    goal_labels = {
        "fat_loss": "Fat Loss",
        "maintenance": "Maintenance",
        "muscle_gain": "Muscle Gain"
    }
    
    return {
        "id": user.id,
        "email": user.email,
        "goal": goal_labels.get(user.goal_type, user.goal_type or "Not set"),
        "gym": {
            "id": user.gym.id,
            "name": user.gym.name,
            "location": user.gym.location
        } if user.gym else None
    }
