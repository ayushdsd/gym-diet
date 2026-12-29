from datetime import datetime, date
from sqlalchemy import JSON, Float, Integer, LargeBinary, String, DateTime, Date, ForeignKey, Text, Boolean, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class Gym(Base):
    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    location: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)
    # Optional trainer tip shown on the gym board (set by an admin)
    coach_name: Mapped[str | None] = mapped_column(String(60), nullable=True)
    coach_tip: Mapped[str | None] = mapped_column(Text, nullable=True)
    # Gym branding shown on the Gym tab (set by an admin). brand_color is a #RRGGBB hex.
    brand_color: Mapped[str | None] = mapped_column(String(7), nullable=True)
    tagline: Mapped[str | None] = mapped_column(String(80), nullable=True)
    logo_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    address: Mapped[str | None] = mapped_column(String(255), nullable=True)
    hours: Mapped[str | None] = mapped_column(String(80), nullable=True)
    phone: Mapped[str | None] = mapped_column(String(20), nullable=True)
    whatsapp: Mapped[str | None] = mapped_column(String(20), nullable=True)
    maps_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    users: Mapped[list["User"]] = relationship(back_populates="gym", cascade="all, delete-orphan")


class User(Base):
    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    hashed_password: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[str] = mapped_column(String(20), nullable=False, default="member")
    total_xp: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    current_streak: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    streak_freeze_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    highest_streak: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    gym_id: Mapped[int] = mapped_column(ForeignKey("gym.id", ondelete="CASCADE"), nullable=False, index=True)
    
    # Onboarding fields
    onboarding_completed: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    gender: Mapped[str | None] = mapped_column(String(10), nullable=True)
    age: Mapped[int | None] = mapped_column(Integer, nullable=True)
    height: Mapped[int | None] = mapped_column(Integer, nullable=True)  # in cm
    weight: Mapped[int | None] = mapped_column(Integer, nullable=True)  # in kg
    goal_type: Mapped[str | None] = mapped_column(String(20), nullable=True)  # fat_loss, maintenance, muscle_gain
    target_calories: Mapped[int | None] = mapped_column(Integer, nullable=True)
    target_protein: Mapped[int | None] = mapped_column(Integer, nullable=True)
    target_carbs: Mapped[int | None] = mapped_column(Integer, nullable=True)
    target_fats: Mapped[int | None] = mapped_column(Integer, nullable=True)
    # ISO week ("2026-W51") of the last free weekly streak freeze
    free_freeze_week: Mapped[str | None] = mapped_column(String(10), nullable=True)

    # Launch design (Dec 2026)
    display_name: Mapped[str | None] = mapped_column(String(40), nullable=True)
    # veg | egg | nonveg | jain
    food_style: Mapped[str | None] = mapped_column(String(10), nullable=True)
    # {"breakfast": {"time": "08:30", "on": true}, "lunch": {...}, "snack": {...}, "dinner": {...}}
    meal_times: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    # Weight tracking is opt-in and private
    track_weight: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    # Festival mode: the streak is paused (not broken) up to and including this day
    festival_until: Mapped[date | None] = mapped_column(Date, nullable=True)
    # Hide me from my gym's weekly board ("I train at home")
    board_opt_out: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    # Key of the profile photo in user_avatar (None = show initials)
    avatar_key: Mapped[str | None] = mapped_column(String(40), nullable=True)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)
    gym: Mapped[Gym] = relationship(back_populates="users")
    meal_logs: Mapped[list["MealLog"]] = relationship(back_populates="user", cascade="all, delete-orphan")
    xp_logs: Mapped[list["XPLog"]] = relationship(back_populates="user", cascade="all, delete-orphan")
    chat_messages: Mapped[list["ChatMessage"]] = relationship(back_populates="user", cascade="all, delete-orphan")
    streak_history: Mapped[list["StreakHistory"]] = relationship(back_populates="user", cascade="all, delete-orphan")
    user_badges: Mapped[list["UserBadge"]] = relationship(back_populates="user", cascade="all, delete-orphan")


class UserAvatar(Base):
    """Profile photo bytes, kept apart from User so loading a member never loads the image."""
    __tablename__ = "user_avatar"

    user_id: Mapped[int] = mapped_column(ForeignKey("user.id", ondelete="CASCADE"), primary_key=True)
    key: Mapped[str] = mapped_column(String(40), nullable=False, unique=True, index=True)
    data: Mapped[bytes] = mapped_column(LargeBinary, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)


class MealLog(Base):
    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("user.id", ondelete="CASCADE"), nullable=False, index=True)
    gym_id: Mapped[int] = mapped_column(ForeignKey("gym.id", ondelete="CASCADE"), nullable=False, index=True)
    description: Mapped[str] = mapped_column(Text, nullable=True)
    protein: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    carbs: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    fats: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    calories: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    # When the meal was eaten (can be earlier today or yesterday). All day totals use this.
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)
    # breakfast | lunch | snack | dinner
    meal_type: Mapped[str | None] = mapped_column(String(20), nullable=True)
    # [{food_id, name, quantity, unit, protein, carbs, fats, calories}]
    items: Mapped[list | None] = mapped_column(JSON, nullable=True)
    # manual | food | ai | repeat | favorite
    source: Mapped[str | None] = mapped_column(String(20), nullable=True)
    # When it was actually logged in the app
    logged_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    user: Mapped[User] = relationship(back_populates="meal_logs")


class SavedMeal(Base):
    """A favourite meal the user can log again in one tap."""
    __tablename__ = "saved_meal"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("user.id", ondelete="CASCADE"), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    meal_type: Mapped[str | None] = mapped_column(String(20), nullable=True)
    items: Mapped[list | None] = mapped_column(JSON, nullable=True)
    protein: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    carbs: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    fats: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    calories: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)


class XPLog(Base):
    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("user.id", ondelete="CASCADE"), nullable=False, index=True)
    gym_id: Mapped[int] = mapped_column(ForeignKey("gym.id", ondelete="CASCADE"), nullable=False, index=True)
    delta: Mapped[int] = mapped_column(Integer, nullable=False)
    reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    action_type: Mapped[str] = mapped_column(String(50), nullable=False, default='meal_logged', index=True)
    source: Mapped[str] = mapped_column(String(50), nullable=False, default='meal_log', index=True)
    reference_id: Mapped[int | None] = mapped_column(Integer, nullable=True, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow, nullable=False, index=True)

    # Mirrors migration 20260304_000004 so tests see the same constraint as Postgres.
    __table_args__ = (
        UniqueConstraint("user_id", "gym_id", "reason", name="uq_xplog_user_gym_reason"),
    )

    user: Mapped[User] = relationship(back_populates="xp_logs")


class ChatMessage(Base):
    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("user.id", ondelete="CASCADE"), nullable=False, index=True)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    sender: Mapped[str] = mapped_column(String(10), nullable=False)  # "user" or "ai"
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)
    user: Mapped["User"] = relationship("User", back_populates="chat_messages")


class Badge(Base):
    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False, unique=True)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    tier: Mapped[str] = mapped_column(String(20), nullable=False)
    icon: Mapped[str] = mapped_column(String(10), nullable=False)
    unlock_condition: Mapped[str] = mapped_column(String(100), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)
    user_badges: Mapped[list["UserBadge"]] = relationship(back_populates="badge", cascade="all, delete-orphan")


class UserBadge(Base):
    __tablename__ = "user_badge"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("user.id", ondelete="CASCADE"), nullable=False, index=True)
    badge_id: Mapped[int] = mapped_column(ForeignKey("badge.id", ondelete="CASCADE"), nullable=False, index=True)
    unlocked_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)
    
    __table_args__ = (
        UniqueConstraint('user_id', 'badge_id', name='uq_user_badge'),
    )
    
    user: Mapped[User] = relationship(back_populates="user_badges")
    badge: Mapped[Badge] = relationship(back_populates="user_badges")


class StreakHistory(Base):
    __tablename__ = "streak_history"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("user.id", ondelete="CASCADE"), nullable=False, index=True)
    date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    freeze_used: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    # Covered by festival mode (the streak was paused this day). Implies freeze_used.
    paused: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)
    
    __table_args__ = (
        UniqueConstraint('user_id', 'date', name='uq_user_date'),
    )
    
    user: Mapped[User] = relationship(back_populates="streak_history")


class DailyCheckin(Base):
    """Water glasses, energy and a short training note for one local day."""
    __tablename__ = "daily_checkin"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("user.id", ondelete="CASCADE"), nullable=False, index=True)
    date: Mapped[date] = mapped_column(Date, nullable=False)
    water_glasses: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    energy: Mapped[int | None] = mapped_column(Integer, nullable=True)  # 1-5
    note: Mapped[str | None] = mapped_column(String(120), nullable=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)

    __table_args__ = (UniqueConstraint("user_id", "date", name="uq_checkin_user_date"),)


class WeightLog(Base):
    """Private body weight entries (only when the user turns weight tracking on)."""
    __tablename__ = "weight_log"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("user.id", ondelete="CASCADE"), nullable=False, index=True)
    date: Mapped[date] = mapped_column(Date, nullable=False)
    kg: Mapped[float] = mapped_column(Float, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)

    __table_args__ = (UniqueConstraint("user_id", "date", name="uq_weight_user_date"),)


class FistBump(Base):
    """A fist bump from one gym member to another, once per member per board week."""
    __tablename__ = "fist_bump"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    from_user_id: Mapped[int] = mapped_column(ForeignKey("user.id", ondelete="CASCADE"), nullable=False, index=True)
    to_user_id: Mapped[int] = mapped_column(ForeignKey("user.id", ondelete="CASCADE"), nullable=False, index=True)
    week: Mapped[str] = mapped_column(String(10), nullable=False, index=True)  # ISO week, e.g. 2026-W51
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)

    __table_args__ = (UniqueConstraint("from_user_id", "to_user_id", "week", name="uq_fist_bump"),)


class WorkoutPlan(Base):
    """A member's current training plan. One per member; saving a new plan replaces it.

    days: [{"name": "Push", "exercises": [{"id": 73, "sets": 3, "reps": "8-12"}]}]
    Exercise ids are the app's exercise library ids (wger ids).
    """
    __tablename__ = "workout_plan"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("user.id", ondelete="CASCADE"), nullable=False, unique=True)
    name: Mapped[str] = mapped_column(String(60), nullable=False)
    template: Mapped[str | None] = mapped_column(String(40), nullable=True)
    days: Mapped[list] = mapped_column(JSON, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)


class WorkoutSession(Base):
    """A finished workout. client_id makes saving safe to retry from a flaky connection."""
    __tablename__ = "workout_session"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("user.id", ondelete="CASCADE"), nullable=False, index=True)
    gym_id: Mapped[int | None] = mapped_column(ForeignKey("gym.id", ondelete="SET NULL"), nullable=True, index=True)
    client_id: Mapped[str] = mapped_column(String(40), nullable=False)
    name: Mapped[str] = mapped_column(String(60), nullable=False)
    plan_day: Mapped[int | None] = mapped_column(Integer, nullable=True)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    finished_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)
    duration_s: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    volume_kg: Mapped[float] = mapped_column(Float, nullable=False, default=0)
    set_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    prs: Mapped[list | None] = mapped_column(JSON, nullable=True)
    xp_awarded: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)

    __table_args__ = (UniqueConstraint("user_id", "client_id", name="uq_workout_session_client"),)

    sets: Mapped[list["WorkoutSet"]] = relationship(
        back_populates="session", cascade="all, delete-orphan", order_by="WorkoutSet.id"
    )


class WorkoutSet(Base):
    __tablename__ = "workout_set"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    session_id: Mapped[int] = mapped_column(ForeignKey("workout_session.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("user.id", ondelete="CASCADE"), nullable=False, index=True)
    exercise_id: Mapped[int] = mapped_column(Integer, nullable=False, index=True)
    position: Mapped[int] = mapped_column(Integer, nullable=False, default=0)  # exercise order in the workout
    set_no: Mapped[int] = mapped_column(Integer, nullable=False)
    kg: Mapped[float] = mapped_column(Float, nullable=False, default=0)
    reps: Mapped[int] = mapped_column(Integer, nullable=False)

    session: Mapped[WorkoutSession] = relationship(back_populates="sets")


class GymPost(Base):
    """An announcement or event a gym admin posts for their members (Gym tab)."""
    __tablename__ = "gym_post"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    gym_id: Mapped[int] = mapped_column(ForeignKey("gym.id", ondelete="CASCADE"), nullable=False, index=True)
    kind: Mapped[str] = mapped_column(String(12), nullable=False)  # announcement | event
    title: Mapped[str] = mapped_column(String(80), nullable=False)
    body: Mapped[str | None] = mapped_column(Text, nullable=True)
    tag: Mapped[str | None] = mapped_column(String(20), nullable=True)  # e.g. "Timings", "Offer", "Challenge"
    pinned: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    starts_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)  # events
    place: Mapped[str | None] = mapped_column(String(80), nullable=True)  # events, e.g. "Studio 2"
    expires_on: Mapped[date | None] = mapped_column(Date, nullable=True)  # hide after this day
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)


class GymMembership(Base):
    """A member's plan at their gym, entered by the gym admin. One per member."""
    __tablename__ = "gym_membership"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("user.id", ondelete="CASCADE"), nullable=False, unique=True)
    gym_id: Mapped[int] = mapped_column(ForeignKey("gym.id", ondelete="CASCADE"), nullable=False, index=True)
    plan_name: Mapped[str] = mapped_column(String(40), nullable=False)
    member_code: Mapped[str | None] = mapped_column(String(20), nullable=True)
    started_on: Mapped[date] = mapped_column(Date, nullable=False)
    expires_on: Mapped[date] = mapped_column(Date, nullable=False)
    perks: Mapped[list | None] = mapped_column(JSON, nullable=True)  # ["Personal trainer: 4 sessions", ...]
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)
