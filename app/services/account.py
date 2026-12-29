"""Deleting an account: everything the app stored about a person goes with it."""
from __future__ import annotations

from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.models.models import (
    ChatMessage,
    DailyCheckin,
    FistBump,
    GymMembership,
    MealLog,
    SavedMeal,
    StreakHistory,
    User,
    UserAvatar,
    UserBadge,
    WeightLog,
    WorkoutPlan,
    WorkoutSession,
    WorkoutSet,
    XPLog,
)

# Children before parents. A test checks that every table pointing at a user is listed.
USER_TABLES = (
    WorkoutSet, WorkoutSession, WorkoutPlan, MealLog, SavedMeal, XPLog, ChatMessage, UserBadge,
    StreakHistory, DailyCheckin, WeightLog, GymMembership, UserAvatar,
)


def delete_account(db: Session, user: User) -> None:
    uid = user.id
    db.query(FistBump).filter(or_(FistBump.from_user_id == uid, FistBump.to_user_id == uid)).delete(
        synchronize_session=False
    )
    for model in USER_TABLES:
        db.query(model).filter(model.user_id == uid).delete(synchronize_session=False)
    db.query(User).filter(User.id == uid).delete(synchronize_session=False)
    db.commit()
