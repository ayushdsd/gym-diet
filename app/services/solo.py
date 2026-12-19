"""
Solo sign-up: people who don't train at a partner gym.

Every solo member belongs to one shared, hidden "gym" row. That keeps meals,
XP and the weekly board working unchanged (they are all keyed by gym), and the
board for that row is simply the leaderboard of all individual users.
The row is created on first use, so no migration or seed is needed.
"""
from __future__ import annotations

from sqlalchemy import exc as sa_exc
from sqlalchemy.orm import Session

from app.models.models import Gym

SOLO_GYM_NAME = "Solo league"
# Never shown in the app. Marks the row so gym lists can hide it.
SOLO_GYM_LOCATION = "__solo__"


def is_solo_gym(gym: Gym | None) -> bool:
    return bool(gym) and gym.location == SOLO_GYM_LOCATION and gym.name == SOLO_GYM_NAME


def get_solo_gym(db: Session) -> Gym:
    gym = db.query(Gym).filter(Gym.name == SOLO_GYM_NAME, Gym.location == SOLO_GYM_LOCATION).first()
    if gym:
        return gym
    gym = Gym(name=SOLO_GYM_NAME, location=SOLO_GYM_LOCATION)
    db.add(gym)
    try:
        db.commit()
    except sa_exc.IntegrityError:
        # Two sign-ups raced to create it
        db.rollback()
        return db.query(Gym).filter(Gym.name == SOLO_GYM_NAME, Gym.location == SOLO_GYM_LOCATION).one()
    db.refresh(gym)
    return gym
