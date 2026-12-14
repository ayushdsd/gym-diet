"""Tests for the fixes from the December 2026 code review."""
from datetime import date, datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.api.deps import get_db
from app.core.rate_limit import limiter
from app.core.security import create_access_token
from app.db.base import Base
from app.main import app
from app.models.models import Badge, Gym, MealLog, StreakHistory, User, XPLog
from app.core.security import get_password_hash


@pytest.fixture()
def db():
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(engine)
    Session = sessionmaker(bind=engine, autoflush=False)
    session = Session()
    yield session
    session.close()


@pytest.fixture()
def client(db):
    def override():
        yield db

    app.dependency_overrides[get_db] = override
    limiter.reset()
    yield TestClient(app)
    app.dependency_overrides.clear()
    limiter.reset()


@pytest.fixture()
def gym(db):
    g = Gym(name="Iron Temple", location="Delhi")
    db.add(g)
    db.commit()
    return g


def make_user(db, gym, email="m@example.com", role="member", **kw):
    u = User(
        email=email,
        hashed_password=get_password_hash("password123"),
        gym_id=gym.id,
        role=role,
        onboarding_completed=True,
        target_calories=2000,
        target_protein=150,
        target_carbs=200,
        target_fats=60,
        **kw,
    )
    db.add(u)
    db.commit()
    return u


def auth(user):
    token = create_access_token({"sub": str(user.id), "gym_id": user.gym_id, "role": user.role})
    return {"Authorization": f"Bearer {token}"}


# 1. Role can't be chosen at registration
def test_register_ignores_role_admin(client, db, gym):
    r = client.post("/auth/register", json={"email": "x@example.com", "password": "password123", "gym_id": gym.id, "role": "admin"})
    assert r.status_code == 200, r.text
    assert r.json()["role"] == "member"
    assert db.query(User).filter_by(email="x@example.com").one().role == "member"


def test_register_rejects_short_password(client, gym):
    r = client.post("/auth/register", json={"email": "y@example.com", "password": "123", "gym_id": gym.id})
    assert r.status_code == 422


def test_register_email_case_insensitive(client, db, gym):
    make_user(db, gym, email="dup@example.com")
    r = client.post("/auth/register", json={"email": "DUP@example.com", "password": "password123", "gym_id": gym.id})
    assert r.status_code == 400


# 2. Creating gyms needs an admin
def test_create_gym_requires_login(client):
    r = client.post("/gyms", json={"name": "Spam Gym", "location": "Delhi"})
    assert r.status_code == 401


def test_create_gym_forbidden_for_member(client, db, gym):
    member = make_user(db, gym)
    r = client.post("/gyms", json={"name": "Spam Gym", "location": "Delhi"}, headers=auth(member))
    assert r.status_code == 403


def test_create_gym_allowed_for_admin(client, db, gym):
    admin = make_user(db, gym, email="a@example.com", role="admin")
    r = client.post("/gyms", json={"name": "New Gym", "location": "Noida"}, headers=auth(admin))
    assert r.status_code == 201


# 3. No default JWT secret in production
def test_missing_jwt_secret_fails_in_production(monkeypatch):
    import app.core.config as config

    monkeypatch.setattr(config, "IS_PRODUCTION", True)
    monkeypatch.delenv("JWT_SECRET", raising=False)
    monkeypatch.delenv("SECRET_KEY", raising=False)
    with pytest.raises(RuntimeError):
        config._load_jwt_secret()
    monkeypatch.setenv("JWT_SECRET", "change-this-secret")
    with pytest.raises(RuntimeError):
        config._load_jwt_secret()


def test_invalid_token_is_401(client):
    r = client.get("/meals/today", headers={"Authorization": "Bearer not-a-token"})
    assert r.status_code == 401


def test_expired_token_is_401(client, db, gym):
    user = make_user(db, gym)
    token = create_access_token({"sub": str(user.id)}, timedelta(seconds=-5))
    r = client.get("/meals/today", headers={"Authorization": f"Bearer {token}"})
    assert r.status_code == 401


# 4. The second meal of the day no longer fails
def test_second_meal_in_range_is_saved(client, db, gym):
    user = make_user(db, gym)
    r1 = client.post("/meals", json={"protein": 150, "carbs": 0, "fats": 0}, headers=auth(user))
    assert r1.status_code == 201, r1.text
    assert r1.json()["gamification"]["xp_breakdown"]["macro_goals_completed"] == ["protein"]
    r2 = client.post("/meals", json={"protein": 0, "carbs": 10, "fats": 0}, headers=auth(user))
    assert r2.status_code == 201, r2.text
    assert db.query(MealLog).filter_by(user_id=user.id).count() == 2
    # protein award isn't given twice
    assert "macro_goals_completed" not in r2.json()["gamification"]["xp_breakdown"]
    assert db.query(XPLog).filter(XPLog.action_type == "macro_goal").count() == 1


def test_many_meals_in_a_day(client, db, gym):
    user = make_user(db, gym)
    for _ in range(5):
        r = client.post("/meals", json={"protein": 30, "carbs": 40, "fats": 12}, headers=auth(user))
        assert r.status_code == 201, r.text
    assert db.query(MealLog).count() == 5


def test_daily_goal_awarded_once(client, db, gym):
    user = make_user(db, gym)
    h = auth(user)
    assert client.post("/meals", json={"protein": 150, "carbs": 200, "fats": 60}, headers=h).json()["gamification"]["xp_breakdown"].get("daily_goal_completed")
    r = client.post("/meals", json={"protein": 1, "carbs": 1, "fats": 1}, headers=h)
    assert r.status_code == 201
    assert db.query(XPLog).filter(XPLog.action_type == "daily_goal").count() == 1


# 8. Deleting a meal takes back goal XP the day no longer earns
def test_delete_meal_revokes_goal_xp(client, db, gym):
    user = make_user(db, gym)
    h = auth(user)
    r = client.post("/meals", json={"protein": 150, "carbs": 200, "fats": 60}, headers=h)
    meal_id = r.json()["meal"]["id"]
    assert db.get(User, user.id).total_xp > 0
    d = client.delete(f"/meals/{meal_id}", headers=h)
    assert d.status_code == 200
    db.expire_all()
    assert db.get(User, user.id).total_xp == 0
    assert db.query(XPLog).count() == 0


def test_cannot_farm_macro_xp(client, db, gym):
    user = make_user(db, gym)
    h = auth(user)
    for _ in range(3):
        mid = client.post("/meals", json={"protein": 150, "carbs": 0, "fats": 0}, headers=h).json()["meal"]["id"]
        client.delete(f"/meals/{mid}", headers=h)
    db.expire_all()
    assert db.get(User, user.id).total_xp == 0


# 5/limits
def test_meal_input_limits(client, db, gym):
    user = make_user(db, gym)
    r = client.post("/meals", json={"protein": 100000, "carbs": 0, "fats": 0}, headers=auth(user))
    assert r.status_code == 422


# 6. "Today" is the user's local (IST) day
def test_today_uses_ist(client, db, gym):
    user = make_user(db, gym)
    from app.services.meal_logging import local_day_bounds, local_today

    today = local_today(user)
    start, end = local_day_bounds(user, today)
    assert end - start == timedelta(days=1)
    # IST midnight is 18:30 UTC the previous day
    assert (start.hour, start.minute) == (18, 30)

    # A meal at 00:30 IST today (19:00 UTC yesterday) counts for today
    db.add(MealLog(user_id=user.id, gym_id=gym.id, protein=10, carbs=0, fats=0, calories=40, created_at=start + timedelta(minutes=30)))
    # A meal at 23:30 IST yesterday doesn't
    db.add(MealLog(user_id=user.id, gym_id=gym.id, protein=99, carbs=0, fats=0, calories=396, created_at=start - timedelta(minutes=30)))
    db.commit()
    r = client.get("/meals/totals/daily", headers=auth(user))
    assert r.json()["totals"]["protein"] == 10
    assert r.json()["date"] == today.isoformat()


# 7. AI-logged meals earn XP (the AI returns a draft; the app saves it with POST /meals)
def test_ai_logged_meal_earns_xp(client, db, gym, monkeypatch):
    from app.api.routes import ai as ai_routes
    from app.schemas.ai import AIResult

    user = make_user(db, gym)
    monkeypatch.setattr(
        ai_routes, "call_openai_with_context",
        lambda msg, u, d: (AIResult(intent="log_meal", protein=30, carbs=50, fats=10, reply="Got it"), None),
    )
    r = client.post("/ai/message", json={"message": "2 rotis and dal"}, headers=auth(user))
    assert r.status_code == 200, r.text
    draft = r.json()["draft"]
    assert db.query(MealLog).count() == 0  # not saved until confirmed
    r = client.post("/meals", json={"items": draft["items"], "source": "ai"}, headers=auth(user))
    assert r.status_code == 201, r.text
    body = r.json()
    assert body["meal"]["protein"] == 30
    assert body["gamification"]["xp_awarded"] >= 10
    db.expire_all()
    assert db.get(User, user.id).current_streak == 1


def test_ai_error_is_generic(client, db, gym, monkeypatch):
    from app.api.routes import ai as ai_routes

    user = make_user(db, gym)
    monkeypatch.setattr(ai_routes, "call_openai_with_context", lambda m, u, d: (None, "sk-secret leaked detail"))
    r = client.post("/ai/message", json={"message": "hi"}, headers=auth(user))
    assert r.status_code == 502
    assert "sk-secret" not in r.text


def test_ai_message_length_limit(client, db, gym):
    user = make_user(db, gym)
    r = client.post("/ai/message", json={"message": "x" * 5000}, headers=auth(user))
    assert r.status_code == 422


# Rate limiting
def test_login_rate_limited(client, db, gym):
    make_user(db, gym, email="rl@example.com")
    codes = [client.post("/auth/login", data={"username": "rl@example.com", "password": "wrong"}).status_code for _ in range(15)]
    assert 429 in codes


# 9. Streaks break when the user stops logging
def test_streak_resets_after_missed_days(client, db, gym):
    from app.services.meal_logging import local_today

    user = make_user(db, gym, current_streak=5, highest_streak=5)
    db.add(StreakHistory(user_id=user.id, date=local_today(user) - timedelta(days=3), is_active=True))
    db.commit()
    r = client.get("/gamification/profile", headers=auth(user))
    assert r.json()["current_streak"] == 0


def test_streak_freeze_covers_missed_day(client, db, gym):
    from app.services.meal_logging import local_today

    user = make_user(db, gym, current_streak=5, highest_streak=5, streak_freeze_count=1)
    db.add(StreakHistory(user_id=user.id, date=local_today(user) - timedelta(days=2), is_active=True))
    db.commit()
    r = client.get("/gamification/profile", headers=auth(user)).json()
    assert r["current_streak"] == 5
    assert r["streak_freeze_count"] == 1  # had 1, got the free weekly one, used 1


def test_streak_kept_when_active_yesterday(client, db, gym):
    from app.services.meal_logging import local_today

    user = make_user(db, gym, current_streak=5, highest_streak=5)
    db.add(StreakHistory(user_id=user.id, date=local_today(user) - timedelta(days=1), is_active=True))
    db.commit()
    assert client.get("/gamification/profile", headers=auth(user)).json()["current_streak"] == 5


# Level progress is never negative
def test_new_user_level_progress_not_negative(client, db, gym):
    user = make_user(db, gym)
    r = client.get("/gamification/profile", headers=auth(user)).json()
    assert r["current_level"] == 1
    assert 0 <= r["level_progress_percentage"] <= 100


# Targets are calculated and validated on the server
def test_onboarding_calculates_targets_server_side(client, db, gym):
    user = make_user(db, gym)
    payload = {"gender": "male", "age": 25, "height": 175, "weight": 75, "goal_type": "fat_loss",
               "target_calories": 99999, "target_protein": 1, "target_carbs": 1, "target_fats": 1}
    r = client.post("/user/onboarding", json=payload, headers=auth(user))
    assert r.status_code == 200, r.text
    t = r.json()["targets"]
    # BMR 1724 x 1.45 x 0.8 = 2000
    assert 1950 <= t["calories"] <= 2050
    assert t["protein"] > 100


def test_onboarding_rejects_bad_values(client, db, gym):
    user = make_user(db, gym)
    payload = {"gender": "male", "age": 5, "height": 175, "weight": 75, "goal_type": "fat_loss"}
    assert client.post("/user/onboarding", json=payload, headers=auth(user)).status_code == 422


def test_progress_uses_personal_targets(client, db, gym):
    user = make_user(db, gym)
    client.post("/meals", json={"protein": 75, "carbs": 100, "fats": 30}, headers=auth(user))
    r = client.get("/user/progress", headers=auth(user)).json()
    assert round(r["macro_completion_percentage"]) == 50


def test_meal_kept_when_gamification_fails(client, db, gym, monkeypatch):
    from app.services import meal_logging

    def boom(*a, **k):
        raise RuntimeError("boom")

    monkeypatch.setattr(meal_logging, "mark_day_active", boom)
    user = make_user(db, gym)
    r = client.post("/meals", json={"protein": 20, "carbs": 20, "fats": 5}, headers=auth(user))
    assert r.status_code == 201, r.text
    assert r.json()["gamification"]["xp_awarded"] == 0
    assert db.query(MealLog).count() == 1
    assert db.query(XPLog).count() == 0  # partial gamification rolled back


def test_targets_endpoint(client, db, gym):
    user = make_user(db, gym)
    r = client.get("/user/targets", headers=auth(user))
    assert r.status_code == 200
    assert r.json()["protein"] == 150 and r.json()["has_custom_targets"] is True
