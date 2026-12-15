"""Tests for the launch design features (Dec 2026)."""
import base64
import json
from datetime import timedelta
from types import SimpleNamespace

import pytest

from app.core.config import settings
from app.models.models import Badge, FistBump, Gym, MealLog, StreakHistory, User, UserBadge
from app.services.meal_logging import local_day_bounds, local_today
from tests.test_security_and_meal_fixes import auth, client, db, gym, make_user  # noqa: F401

JPEG = b"\xff\xd8\xff\xe0" + b"0" * 200


def b64(raw: bytes) -> str:
    return base64.b64encode(raw).decode()


def add_meal(db, user, day, protein=40, carbs=40, fats=10, source="manual"):
    start, _ = local_day_bounds(user, day)
    m = MealLog(
        user_id=user.id, gym_id=user.gym_id, protein=protein, carbs=carbs, fats=fats,
        calories=protein * 4 + carbs * 4 + fats * 9, created_at=start + timedelta(hours=13), source=source,
    )
    db.add(m)
    db.commit()
    return m


class FakeOpenAI:
    """Stands in for the OpenAI client: returns a fixed JSON reply and transcript."""

    def __init__(self, reply: dict, transcript: str = "2 roti aur dal"):
        self.calls = []
        outer = self

        class _Completions:
            def create(self, **kw):
                outer.calls.append(kw)
                msg = SimpleNamespace(content=json.dumps(reply))
                return SimpleNamespace(choices=[SimpleNamespace(message=msg)])

        class _Transcriptions:
            def create(self, **kw):
                outer.calls.append(kw)
                return SimpleNamespace(text=transcript)

        self.chat = SimpleNamespace(completions=_Completions())
        self.audio = SimpleNamespace(transcriptions=_Transcriptions())


MEAL_REPLY = {
    "intent": "log_meal",
    "items": [
        {"name": "roti", "quantity": 2, "unit": "roti", "protein": 6, "carbs": 36, "fats": 2},
        {"name": "Mom's special", "quantity": 1, "unit": "katori", "protein": 4, "carbs": 12, "fats": 6},
    ],
    "meal_type": "lunch",
    "reply": "2 roti and sabzi. Check and log.",
}


@pytest.fixture()
def fake_ai(monkeypatch):
    fake = FakeOpenAI(MEAL_REPLY)
    monkeypatch.setattr("app.services.ai_logging._client", lambda: fake)
    return fake


@pytest.fixture()
def no_ai(monkeypatch):
    monkeypatch.setattr("app.services.ai_logging._client", lambda: None)


# --- Profile, settings and targets ----------------------------------------

def test_register_with_name_and_profile(client, db, gym):
    r = client.post("/auth/register", json={
        "email": "priya.kapoor@example.com", "password": "password123", "gym_id": gym.id, "display_name": "  Priya   Kapoor ",
    })
    assert r.status_code == 200, r.text
    u = db.query(User).filter_by(email="priya.kapoor@example.com").one()
    assert u.display_name == "Priya Kapoor"
    p = client.get("/user/profile", headers=auth(u)).json()
    assert p["display_name"] == "Priya Kapoor"
    assert p["initials"] == "PK"
    assert p["meal_times"]["lunch"] == {"time": "13:30", "on": True}
    assert p["gym"]["name"] == "Iron Temple"


def test_display_name_falls_back_to_email(client, db, gym):
    u = make_user(db, gym, email="rahul_s92@example.com")
    assert client.get("/user/profile", headers=auth(u)).json()["display_name"] == "Rahul S"


def test_onboarding_recomp_food_style_meal_times_and_protein_pick(client, db, gym):
    u = make_user(db, gym)
    body = {
        "gender": "male", "age": 24, "height": 175, "weight": 72, "goal_type": "recomp",
        "food_style": "egg", "display_name": "Ayush",
        "meal_times": {"breakfast": {"time": "08:00", "on": True}, "dinner": {"time": "21:00", "on": False}},
        "protein_target": 500,  # too high: clamped to 3 g/kg
    }
    r = client.post("/user/onboarding", json=body, headers=auth(u))
    assert r.status_code == 200, r.text
    db.refresh(u)
    assert u.goal_type == "recomp" and u.food_style == "egg" and u.display_name == "Ayush"
    assert u.target_protein == 216
    assert u.meal_times["dinner"] == {"time": "21:00", "on": False}
    t = r.json()["targets"]
    assert abs(t["calories"] - (t["protein"] * 4 + t["carbs"] * 4 + t["fats"] * 9)) <= 15


def test_onboarding_rejects_bad_meal_time(client, db, gym):
    u = make_user(db, gym)
    body = {"gender": "female", "age": 30, "height": 160, "weight": 55, "goal_type": "maintenance",
            "meal_times": {"lunch": {"time": "25:99", "on": True}}}
    assert client.post("/user/onboarding", json=body, headers=auth(u)).status_code == 422


def test_targets_protein_limits_and_calorie_floor(client, db, gym):
    u = make_user(db, gym, gender="male", age=25, height=175, weight=70, goal_type="muscle_gain")
    h = auth(u)
    r = client.patch("/user/targets", json={"protein": 400}, headers=h)
    assert r.status_code == 400 and r.json()["detail"]["code"] == "protein_out_of_range"
    r = client.patch("/user/targets", json={"calories": 900}, headers=h)
    assert r.status_code == 400 and r.json()["detail"]["code"] == "calories_below_floor"
    r = client.patch("/user/targets", json={"protein": 130, "calories": 2600}, headers=h)
    assert r.status_code == 200, r.text
    assert r.json()["targets"]["protein"] == 130 and r.json()["warning"] is None
    floor = client.get("/user/profile", headers=h).json()["calorie_floor"]
    r = client.patch("/user/targets", json={"calories": floor}, headers=h)
    assert r.status_code == 200 and r.json()["warning"] == "steep_cut"


def test_settings_update(client, db, gym):
    u = make_user(db, gym)
    r = client.patch("/user/settings", json={
        "display_name": "Neha", "food_style": "jain", "track_weight": True, "board_opt_out": True,
        "meal_times": {"snack": {"time": "17:30", "on": True}},
    }, headers=auth(u))
    assert r.status_code == 200, r.text
    p = r.json()
    assert p["display_name"] == "Neha" and p["food_style"] == "jain"
    assert p["track_weight"] is True and p["board_opt_out"] is True
    assert p["meal_times"]["snack"] == {"time": "17:30", "on": True}
    assert client.patch("/user/settings", json={"food_style": "keto"}, headers=auth(u)).status_code == 422


def test_change_gym_only_before_first_meal(client, db, gym):
    other = Gym(name="Muscle Mantra", location="Delhi")
    db.add(other)
    db.commit()
    u = make_user(db, gym, board_opt_out=True)
    r = client.patch("/user/gym", json={"gym_id": other.id}, headers=auth(u))
    assert r.status_code == 200, r.text
    assert r.json()["gym"]["name"] == "Muscle Mantra" and r.json()["access_token"]
    db.refresh(u)
    assert u.gym_id == other.id and u.board_opt_out is False
    add_meal(db, u, local_today(u))
    r = client.patch("/user/gym", json={"gym_id": gym.id}, headers=auth(u))
    assert r.status_code == 400 and r.json()["detail"] == "gym_locked"


# --- Water, notes and weight ----------------------------------------------

def test_checkin_water_energy_note(client, db, gym):
    u = make_user(db, gym)
    h = auth(u)
    assert client.get("/user/checkin", headers=h).json()["water_glasses"] == 0
    r = client.put("/user/checkin", json={"water_glasses": 5, "energy": 4, "note": "Bench 60 x 8"}, headers=h)
    assert r.status_code == 200
    out = r.json()
    assert out["water_glasses"] == 5 and out["water_goal"] == 8
    assert out["week_energy"] == 4 and out["latest_note"] == "Bench 60 x 8"
    assert client.put("/user/checkin", json={"water_glasses": 6}, headers=h).json()["note"] == "Bench 60 x 8"
    assert client.put("/user/checkin", json={"energy": 9}, headers=h).status_code == 422


def test_weight_is_opt_in(client, db, gym):
    u = make_user(db, gym)
    h = auth(u)
    assert client.post("/user/weight", json={"kg": 72.4}, headers=h).json()["detail"] == "weight_tracking_off"
    client.patch("/user/settings", json={"track_weight": True}, headers=h)
    r = client.post("/user/weight", json={"kg": 72.44}, headers=h)
    assert r.status_code == 201 and r.json()["latest"]["kg"] == 72.4
    r = client.post("/user/weight", json={"kg": 72.0}, headers=h)
    assert len(r.json()["entries"]) == 1


# --- Streak screen and festival mode --------------------------------------

def test_streak_summary(client, db, gym):
    u = make_user(db, gym)
    today = local_today(u)
    for i in range(9, 0, -1):
        db.add(StreakHistory(user_id=u.id, date=today - timedelta(days=i), is_active=True, freeze_used=False))
    u.current_streak = 9
    u.highest_streak = 9
    db.commit()
    s = client.get("/gamification/streak", headers=auth(u)).json()
    assert s["current_streak"] == 9 and s["best_streak"] == 9
    assert s["logged_today"] is False
    assert [len(b["days"]) for b in s["bands"]] == [7, 2]
    assert s["milestones"][1] == {"days": 7, "reached": True}
    assert s["next_milestone"] == 30
    assert s["repair"]["available"] is False


def test_festival_mode_pauses_streak_without_freezes(client, db, gym):
    u = make_user(db, gym)
    today = local_today(u)
    for i in range(6, 3, -1):
        db.add(StreakHistory(user_id=u.id, date=today - timedelta(days=i), is_active=True, freeze_used=False))
    u.current_streak = 3
    u.highest_streak = 3
    u.festival_until = today
    u.streak_freeze_count = 0
    u.free_freeze_week = None
    db.commit()
    s = client.get("/gamification/streak", headers=auth(u)).json()
    assert s["current_streak"] == 3  # days 3..1 ago were paused, not broken
    assert s["festival_until"] == today.isoformat()
    paused = db.query(StreakHistory).filter_by(user_id=u.id, paused=True).count()
    assert paused == 3
    # Logging a paused day doesn't hand out a freeze
    before = db.get(User, u.id).streak_freeze_count
    r = client.post("/meals", json={"protein": 30, "carbs": 30, "fats": 5,
                                    "eaten_at": (local_day_bounds(u, today - timedelta(days=1))[0] + timedelta(hours=12)).isoformat()},
                    headers=auth(u))
    assert r.status_code == 201, r.text
    db.expire_all()
    assert db.get(User, u.id).streak_freeze_count == before


def test_festival_days_setting(client, db, gym):
    u = make_user(db, gym)
    r = client.patch("/user/settings", json={"festival_days": 3}, headers=auth(u))
    assert r.json()["festival_until"] == (local_today(u) + timedelta(days=2)).isoformat()
    assert client.patch("/user/settings", json={"festival_days": 9}, headers=auth(u)).status_code == 422
    assert client.patch("/user/settings", json={"festival_days": 0}, headers=auth(u)).json()["festival_until"] is None


# --- Progress calendar ----------------------------------------------------

def test_consistency_calendar_and_last_week(client, db, gym):
    u = make_user(db, gym)  # protein target 150
    today = local_today(u)
    last_monday = today - timedelta(days=today.weekday() + 7)
    add_meal(db, u, last_monday, protein=140)          # hit (>= 135)
    add_meal(db, u, last_monday + timedelta(days=1), protein=60)  # logged only
    db.add(StreakHistory(user_id=u.id, date=last_monday + timedelta(days=2), is_active=False, freeze_used=True))
    db.commit()
    r = client.get(f"/meals/consistency?month={last_monday.strftime('%Y-%m')}", headers=auth(u))
    assert r.status_code == 200, r.text
    data = r.json()
    day = {d["date"]: d for d in data["days"]}
    assert day[last_monday.isoformat()]["protein_hit"] is True
    tue = day[(last_monday + timedelta(days=1)).isoformat()]
    assert tue["logged"] is True and tue["protein_hit"] is False and tue["protein_pct"] == 40
    assert day[(last_monday + timedelta(days=2)).isoformat()]["freeze"] is True
    lw = data["last_week"]
    assert lw["start"] == last_monday.isoformat()
    assert lw["protein_days"] == 1 and lw["logged_days"] == 2
    assert [d["protein_pct"] for d in lw["days"]][:2] == [93, 40]
    assert client.get("/meals/consistency?month=2026-13x", headers=auth(u)).status_code == 422


def test_daily_goal_is_protein_only(client, db, gym):
    u = make_user(db, gym)
    # Protein hit, calories far over: still a goal day (never reward eating less)
    r = client.post("/meals", json={"protein": 140, "carbs": 500, "fats": 150}, headers=auth(u))
    assert r.json()["gamification"]["xp_breakdown"].get("daily_goal_completed") is True


# --- Badges ---------------------------------------------------------------

def test_badges_rarity_owned_percent_and_progress(client, db, gym):
    from app.services.achievement_system import BADGE_DEFINITIONS

    for d in BADGE_DEFINITIONS.values():
        db.add(Badge(name=d["name"], description=d["description"], tier=d["tier"], icon=d["icon"], unlock_condition="x"))
    db.commit()
    a = make_user(db, gym, email="a@example.com")
    b = make_user(db, gym, email="b@example.com")
    first = db.query(Badge).filter_by(name="First Steps").one()
    db.add(UserBadge(user_id=a.id, badge_id=first.id))
    db.commit()
    for _ in range(3):
        add_meal(db, b, local_today(b))
    badges = {x["key"]: x for x in client.get("/gamification/badges", headers=auth(b)).json()["badges"]}
    assert badges["first_meal"]["rarity"] == "common" and badges["first_meal"]["owned_percent"] == 50
    assert badges["week_warrior"]["rarity"] == "rare"
    assert badges["century_club"]["rarity"] == "legendary"
    assert badges["consistent_logger"]["progress"] == {"current": 3, "goal": 50}
    mine = {x["key"]: x for x in client.get("/gamification/badges", headers=auth(a)).json()["badges"]}
    assert mine["first_meal"]["unlocked"] is True and mine["first_meal"]["progress"] is None


# --- Gym board ------------------------------------------------------------

def test_gym_board_points_ranks_and_privacy(client, db, gym):
    other_gym = Gym(name="Elsewhere", location="Delhi")
    db.add(other_gym)
    db.commit()
    me = make_user(db, gym, email="me@example.com", display_name="Ayush Sharma", weight=72)
    priya = make_user(db, gym, email="priya@example.com", display_name="Priya Kapoor")
    home = make_user(db, gym, email="home@example.com", board_opt_out=True)
    stranger = make_user(db, other_gym, email="x@example.com")
    today = local_today(me)
    monday = today - timedelta(days=today.weekday())
    add_meal(db, priya, monday, protein=150)  # 15
    add_meal(db, me, today, protein=50)       # 10
    add_meal(db, home, today, protein=150)
    add_meal(db, stranger, today, protein=150)
    add_meal(db, me, monday - timedelta(days=1), protein=150)  # last week: no points
    r = client.get("/board", headers=auth(me))
    assert r.status_code == 200, r.text
    board = r.json()
    names = [row["name"] for row in board["rows"]]
    assert names == ["Priya K.", "Ayush S."] or (monday == today and names[0] == "Priya K.")
    assert board["rows"][0]["points"] == 15
    assert board["me"]["points"] == 10 and board["me"]["rank"] == 2
    assert board["to_next"] == {"rank": 1, "points": 6}
    assert "kg" not in json.dumps(board) and "weight" not in json.dumps(board)
    assert board["coach"]["tip"]
    assert board["points_rule"] == {"logged_day": 10, "protein_day": 5}


def test_fist_bump_toggle_and_rules(client, db, gym):
    other_gym = Gym(name="Elsewhere", location="Delhi")
    db.add(other_gym)
    db.commit()
    me = make_user(db, gym, email="me@example.com")
    friend = make_user(db, gym, email="f@example.com")
    stranger = make_user(db, other_gym, email="s@example.com")
    r = client.post(f"/board/{friend.id}/bump", headers=auth(me))
    assert r.json() == {"user_id": friend.id, "bumped_by_me": True, "bumps": 1}
    row = next(x for x in client.get("/board", headers=auth(me)).json()["rows"] if x["user_id"] == friend.id)
    assert row["bumps"] == 1 and row["bumped_by_me"] is True
    assert client.post(f"/board/{friend.id}/bump", headers=auth(me)).json()["bumps"] == 0
    assert client.post(f"/board/{me.id}/bump", headers=auth(me)).status_code == 400
    assert client.post(f"/board/{stranger.id}/bump", headers=auth(me)).status_code == 404
    assert db.query(FistBump).count() == 0


# --- AI logging: text, photo, voice ----------------------------------------

def test_parse_text_local_fallback(client, db, gym, no_ai):
    u = make_user(db, gym)
    r = client.post("/ai/parse", json={"text": "lunch mein 2 roti, dal aur thoda chawal"}, headers=auth(u))
    assert r.status_code == 200, r.text
    d = r.json()
    assert [i["food_id"] for i in d["items"]] == ["roti", "dal", "rice"]
    assert d["items"][2]["quantity"] == 0.5
    assert d["meal_type"] == "lunch" and d["engine"] == "local" and d["source"] == "ai"
    assert d["totals"]["protein"] == sum(i["protein"] for i in d["items"])
    nothing = client.post("/ai/parse", json={"text": "qwerty zzz"}, headers=auth(u))
    assert nothing.status_code == 422 and nothing.json()["detail"] == "no_food_found"


def test_parse_text_with_ai(client, db, gym, fake_ai):
    u = make_user(db, gym)
    d = client.post("/ai/parse", json={"text": "2 roti and mom's sabzi"}, headers=auth(u)).json()
    assert d["engine"] == "ai"
    assert d["items"][0]["food_id"] == "roti" and d["items"][0]["protein"] == 6
    assert d["items"][1]["matched"] is False and d["items"][1]["name"] == "Mom's special"
    assert fake_ai.calls[0]["response_format"] == {"type": "json_object"}


def test_photo_draft_and_save_as_photo(client, db, gym, fake_ai):
    u = make_user(db, gym)
    r = client.post("/ai/photo", json={"image": b64(JPEG)}, headers=auth(u))
    assert r.status_code == 200, r.text
    d = r.json()
    assert d["source"] == "photo" and len(d["items"]) == 2
    content = fake_ai.calls[0]["messages"][1]["content"]
    assert content[1]["image_url"]["url"].startswith("data:image/jpeg;base64,")
    # Nothing saved until the user confirms
    assert db.query(MealLog).count() == 0
    saved = client.post("/meals", json={"items": d["items"], "source": "photo", "meal_type": d["meal_type"]}, headers=auth(u))
    assert saved.status_code == 201 and saved.json()["meal"]["source"] == "photo"
    assert client.get("/user/profile", headers=auth(u)).json()["ai_meals_logged"] == 1


def test_photo_rejects_non_images_and_needs_ai(client, db, gym, no_ai):
    u = make_user(db, gym)
    assert client.post("/ai/photo", json={"image": b64(b"GIF89a" + b"0" * 50)}, headers=auth(u)).json()["detail"] == "unsupported_image"
    assert client.post("/ai/photo", json={"image": b64(JPEG)}, headers=auth(u)).status_code == 503


def test_voice_transcribes_then_parses(client, db, gym, fake_ai):
    u = make_user(db, gym)
    r = client.post("/ai/voice", json={"audio": b64(b"\x00" * 300), "format": "m4a", "language": "hinglish"}, headers=auth(u))
    assert r.status_code == 200, r.text
    d = r.json()
    assert d["text"] == "2 roti aur dal" and d["source"] == "voice"
    tx = fake_ai.calls[0]
    assert tx["model"] == settings.OPENAI_TRANSCRIBE_MODEL and "language" not in tx and tx["file"][0] == "voice.m4a"
    client.post("/ai/voice", json={"audio": b64(b"\x00" * 300), "language": "hi"}, headers=auth(u))
    assert fake_ai.calls[2]["language"] == "hi"


def test_voice_without_ai_is_503(client, db, gym, no_ai):
    u = make_user(db, gym)
    assert client.post("/ai/voice", json={"audio": b64(b"\x00" * 300)}, headers=auth(u)).status_code == 503


def test_ai_quota_only_enforced_with_paywall(client, db, gym, fake_ai, monkeypatch):
    u = make_user(db, gym)
    for _ in range(3):
        add_meal(db, u, local_today(u), source="photo")
    q = client.get("/ai/quota", headers=auth(u)).json()
    assert q["paywall"] is False and q["used_this_week"] == 3
    assert client.post("/ai/photo", json={"image": b64(JPEG)}, headers=auth(u)).status_code == 200
    monkeypatch.setattr(settings, "PAYWALL_ENABLED", True)
    assert client.post("/ai/photo", json={"image": b64(JPEG)}, headers=auth(u)).status_code == 402
    # Typing a meal is always free
    assert client.post("/ai/parse", json={"text": "2 roti"}, headers=auth(u)).status_code == 200


def test_local_parser_cases():
    from app.services.ai_logging import local_parse

    ids = lambda t: [(i["food_id"], i["quantity"]) for i in local_parse(t)["items"]]  # noqa: E731
    assert ids("rajma chawal") == [("rajma", 1.0), ("rice", 1.0)]
    assert ids("ek katori dahi aur 2 anda") == [("curd", 1.0), ("egg_whole", 2.0)]
    assert ids("whey shake") == [("whey", 1.0)]
    assert ids("200g paneer bhurji")[0][0] == "paneer_bhurji"


def test_single_alembic_head():
    from alembic.config import Config
    from alembic.script import ScriptDirectory

    heads = ScriptDirectory.from_config(Config("alembic.ini")).get_heads()
    assert heads == ["20261215_000017"]


def _seed_badges(db):
    from app.services.achievement_system import BADGE_DEFINITIONS

    for d in BADGE_DEFINITIONS.values():
        db.add(Badge(name=d["name"], description=d["description"], tier=d["tier"], icon=d["icon"], unlock_condition="x"))
    db.commit()


def test_photo_and_voice_badges_unlock(client, db, gym):
    _seed_badges(db)
    u = make_user(db, gym)
    r = client.post("/meals", json={"protein": 20, "carbs": 20, "fats": 5, "source": "photo"}, headers=auth(u))
    names = [b["name"] for b in r.json()["gamification"]["badges_unlocked"]]
    assert "Photo Finish" in names and "Say It" not in names
    r = client.post("/meals", json={"protein": 20, "carbs": 20, "fats": 5, "source": "voice"}, headers=auth(u))
    assert "Say It" in [b["name"] for b in r.json()["gamification"]["badges_unlocked"]]
    badges = {x["key"]: x for x in client.get("/gamification/badges", headers=auth(u)).json()["badges"]}
    assert len(badges) == 14
    assert badges["protein_30"]["progress"]["goal"] == 30 and badges["iron_week"]["progress"] is None


def test_iron_week_for_last_weeks_leader(client, db, gym):
    _seed_badges(db)
    me = make_user(db, gym, email="me@example.com")
    other = make_user(db, gym, email="o@example.com")
    today = local_today(me)
    last_monday = today - timedelta(days=today.weekday() + 7)
    add_meal(db, me, last_monday, protein=150)
    add_meal(db, me, last_monday + timedelta(days=1), protein=150)
    add_meal(db, other, last_monday, protein=10)
    r = client.post("/meals", json={"protein": 20, "carbs": 20, "fats": 5}, headers=auth(me))
    assert "Iron Week" in [b["name"] for b in r.json()["gamification"]["badges_unlocked"]]
    r = client.post("/meals", json={"protein": 20, "carbs": 20, "fats": 5}, headers=auth(other))
    assert "Iron Week" not in [b["name"] for b in r.json()["gamification"]["badges_unlocked"]]


def test_desi_protein_counts_veg_days(db, gym):
    from app.services.achievement_system import _count_veg_protein_days
    from app.models.models import XPLog

    u = make_user(db, gym)
    today = local_today(u)
    for i in range(12):
        d = today - timedelta(days=i + 1)
        food = "chicken_curry" if i < 2 else "paneer_bhurji"
        m = add_meal(db, u, d, protein=150)
        m.items = [{"food_id": food, "quantity": 1}]
        db.add(XPLog(user_id=u.id, gym_id=gym.id, delta=50, action_type="daily_goal", reason=f"daily_goal:{d.isoformat()}"))
    db.commit()
    assert _count_veg_protein_days(db, u) == 10
