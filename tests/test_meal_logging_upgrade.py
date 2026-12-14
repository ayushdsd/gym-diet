"""Tests for the December 2026 meal logging upgrade."""
from datetime import datetime, timedelta, timezone

from app.models.models import MealLog, SavedMeal, StreakHistory, User, XPLog
from app.schemas.ai import AIItem, AIResult
from app.services.meal_logging import local_day_bounds, local_today
from tests.test_security_and_meal_fixes import auth, client, db, gym, make_user  # noqa: F401


def post_meal(client, user, **body):
    return client.post("/meals", json=body, headers=auth(user))


# --- Food list -------------------------------------------------------------

def test_food_list_and_search(client, db, gym):
    user = make_user(db, gym)
    r = client.get("/foods", headers=auth(user))
    assert r.status_code == 200
    assert r.json()["count"] > 100
    names = [f["id"] for f in client.get("/foods?q=chawal", headers=auth(user)).json()["foods"]]
    assert "rice" in names


def test_find_food_hinglish():
    from app.services.foods import find_food

    assert find_food("rotiyan")["id"] == "roti"
    assert find_food("chawal")["id"] == "rice"
    assert find_food("Rotis")["id"] == "roti"
    assert find_food("anda")["id"] == "egg_whole"
    assert find_food("chicken biryani")["id"] == "chicken_biryani"
    assert find_food("something unknown xyz") is None


def test_food_calories_match_macros():
    from app.data.indian_foods import FOODS

    for f in FOODS:
        assert f["calories"] == f["protein"] * 4 + f["carbs"] * 4 + f["fats"] * 9
    assert len({f["id"] for f in FOODS}) == len(FOODS)


# --- Logging with items ----------------------------------------------------

def test_log_with_items_uses_food_list(client, db, gym):
    user = make_user(db, gym)
    r = post_meal(client, user, items=[
        {"food_id": "roti", "quantity": 2, "protein": 999},  # client macros ignored for known foods
        {"food_id": "dal", "quantity": 1},
    ])
    assert r.status_code == 201, r.text
    meal = r.json()["meal"]
    assert meal["protein"] == 2 * 3 + 7
    assert meal["description"] == "2 Roti, 1 Dal"
    assert meal["source"] == "food"
    assert len(meal["items"]) == 2


def test_custom_item_keeps_given_macros(client, db, gym):
    user = make_user(db, gym)
    r = post_meal(client, user, items=[{"name": "Mom's special", "quantity": 1, "protein": 20, "carbs": 30, "fats": 5}])
    assert r.status_code == 201
    assert r.json()["meal"]["calories"] == 20 * 4 + 30 * 4 + 5 * 9


def test_empty_meal_rejected(client, db, gym):
    user = make_user(db, gym)
    r = post_meal(client, user, protein=0, carbs=0, fats=0)
    assert r.status_code == 400
    assert r.json()["detail"] == "empty_meal"


def test_macros_or_items_required(client, db, gym):
    user = make_user(db, gym)
    assert post_meal(client, user, protein=10).status_code == 422


def test_meal_xp_daily_limit(client, db, gym):
    user = make_user(db, gym)
    xp = []
    for _ in range(7):
        r = post_meal(client, user, protein=5, carbs=5, fats=1)
        assert r.status_code == 201
        xp.append(r.json()["gamification"]["xp_awarded"])
    assert all(x >= 10 for x in xp[:5])
    assert xp[5] == 0 and xp[6] == 0


def test_meal_type_given_and_guessed(client, db, gym):
    user = make_user(db, gym)
    r = post_meal(client, user, protein=10, carbs=10, fats=1, meal_type="dinner")
    assert r.json()["meal"]["meal_type"] == "dinner"
    r = post_meal(client, user, protein=10, carbs=10, fats=1)
    assert r.json()["meal"]["meal_type"] in ("breakfast", "lunch", "snack", "dinner")


# --- Logging earlier / yesterday -------------------------------------------

def test_log_yesterday_counts_for_yesterday(client, db, gym):
    user = make_user(db, gym)
    y_start, _ = local_day_bounds(user, local_today(user) - timedelta(days=1))
    r = post_meal(client, user, protein=40, carbs=10, fats=5, eaten_at=(y_start + timedelta(hours=20)).isoformat())
    assert r.status_code == 201, r.text
    assert client.get("/meals/totals/daily", headers=auth(user)).json()["totals"]["protein"] == 0


def test_eaten_at_limits(client, db, gym):
    user = make_user(db, gym)
    now = datetime.now(timezone.utc)
    assert post_meal(client, user, protein=10, carbs=0, fats=0, eaten_at=(now + timedelta(hours=2)).isoformat()).status_code == 400
    assert post_meal(client, user, protein=10, carbs=0, fats=0, eaten_at=(now - timedelta(days=3)).isoformat()).status_code == 400


def test_logging_missed_yesterday_repairs_streak_and_refunds_freeze(client, db, gym):
    user = make_user(db, gym, current_streak=0, highest_streak=3, streak_freeze_count=0)
    today = local_today(user)
    for d in (2, 3, 4):
        db.add(StreakHistory(user_id=user.id, date=today - timedelta(days=d), is_active=True))
    # A freeze was spent on yesterday when the app was opened
    db.add(StreakHistory(user_id=user.id, date=today - timedelta(days=1), is_active=False, freeze_used=True))
    db.commit()

    post_meal(client, user, protein=20, carbs=20, fats=5)  # today
    y_start, _ = local_day_bounds(user, today - timedelta(days=1))
    r = post_meal(client, user, protein=20, carbs=20, fats=5, eaten_at=(y_start + timedelta(hours=21)).isoformat())
    assert r.status_code == 201
    db.expire_all()
    u = db.get(User, user.id)
    assert u.current_streak == 5  # 3 earlier days + yesterday + today
    assert u.streak_freeze_count == 1  # the freeze spent on yesterday came back


# --- Edit ------------------------------------------------------------------

def test_edit_meal_keeps_meal_xp(client, db, gym):
    user = make_user(db, gym)
    meal = post_meal(client, user, protein=20, carbs=20, fats=5).json()["meal"]
    db.expire_all()
    xp_before = db.get(User, user.id).total_xp
    r = client.patch(f"/meals/{meal['id']}", json={"protein": 25, "description": "Paneer wrap"}, headers=auth(user))
    assert r.status_code == 200, r.text
    assert r.json()["meal"]["protein"] == 25
    assert r.json()["meal"]["description"] == "Paneer wrap"
    db.expire_all()
    assert db.get(User, user.id).total_xp == xp_before


def test_edit_meal_rechecks_goal_xp(client, db, gym):
    # targets: 150 protein, 2000 kcal
    user = make_user(db, gym)
    meal = post_meal(client, user, protein=150, carbs=200, fats=66).json()  # 1994 kcal
    assert meal["gamification"]["xp_breakdown"].get("daily_goal_completed")
    r = client.patch(f"/meals/{meal['meal']['id']}", json={"protein": 50}, headers=auth(user))
    assert r.status_code == 200
    assert r.json()["xp_change"] < 0
    assert not db.query(XPLog).filter(XPLog.reason.like("daily_goal:%")).count()


def test_edit_items_rebuilds_description(client, db, gym):
    user = make_user(db, gym)
    meal = post_meal(client, user, items=[{"food_id": "roti", "quantity": 2}]).json()["meal"]
    r = client.patch(f"/meals/{meal['id']}", json={"items": [{"food_id": "roti", "quantity": 3}]}, headers=auth(user))
    assert r.json()["meal"]["description"] == "3 Roti"
    assert r.json()["meal"]["protein"] == 9


def test_cannot_edit_someone_elses_meal(client, db, gym):
    a = make_user(db, gym, email="a@example.com")
    b = make_user(db, gym, email="b@example.com")
    meal = post_meal(client, a, protein=10, carbs=10, fats=1).json()["meal"]
    assert client.patch(f"/meals/{meal['id']}", json={"protein": 1}, headers=auth(b)).status_code == 404


# --- Goals and targets -----------------------------------------------------

def test_daily_goal_is_protein_and_calories(client, db, gym):
    user = make_user(db, gym)  # 150 g protein, 2000 kcal
    # Protein 140 (93%), calories 2004, carbs and fats nowhere near their targets
    r = post_meal(client, user, protein=140, carbs=140, fats=98)
    b = r.json()["gamification"]["xp_breakdown"]
    assert b.get("daily_goal_completed") is True
    month = client.get("/meals/monthly-goals", headers=auth(user)).json()
    assert month["days"][-1]["status"] == "completed"


def test_targets_use_protein_per_kg():
    from app.services.nutrition import calculate_targets

    t = calculate_targets("male", 25, 180, 90, "muscle_gain")
    assert t["protein"] == 162  # 1.8 g/kg
    assert abs(t["calories"] - (t["protein"] * 4 + t["carbs"] * 4 + t["fats"] * 9)) <= 10
    small = calculate_targets("female", 30, 155, 50, "fat_loss")
    assert small["protein"] == 100  # 2.0 g/kg
    assert small["protein"] * 4 <= small["calories"] * 0.35 + 2


# --- Averages --------------------------------------------------------------

def test_weekly_average_divides_by_days_logged(client, db, gym):
    user = make_user(db, gym)
    post_meal(client, user, protein=100, carbs=100, fats=10)
    avg = client.get("/meals/averages/weekly", headers=auth(user)).json()["averages"]
    assert avg["protein"] == 100
    assert avg["days_logged"] == 1


# --- Repeat and favourites -------------------------------------------------

def test_repeat_and_recent(client, db, gym):
    user = make_user(db, gym)
    meal = post_meal(client, user, items=[{"food_id": "egg_whole", "quantity": 3}], meal_type="breakfast").json()["meal"]
    r = client.post(f"/meals/{meal['id']}/repeat", headers=auth(user))
    assert r.status_code == 201, r.text
    assert r.json()["meal"]["source"] == "repeat"
    assert r.json()["meal"]["protein"] == meal["protein"]
    recent = client.get("/meals/recent", headers=auth(user)).json()["recent"]
    assert len(recent) == 1  # same meal twice shows once
    assert recent[0]["times_logged"] == 2


def test_yesterday_meals_by_type(client, db, gym):
    user = make_user(db, gym)
    y_start, _ = local_day_bounds(user, local_today(user) - timedelta(days=1))
    post_meal(client, user, protein=20, carbs=40, fats=5, meal_type="breakfast", description="Poha",
              eaten_at=(y_start + timedelta(hours=9)).isoformat())
    y = client.get("/meals/recent", headers=auth(user)).json()["yesterday"]
    assert y["breakfast"]["description"] == "Poha"


def test_favorites_crud_and_log(client, db, gym):
    user = make_user(db, gym)
    meal = post_meal(client, user, items=[{"food_id": "whey", "quantity": 1}]).json()["meal"]
    fav = client.post("/meals/favorites", json={"meal_id": meal["id"], "name": "Post-workout shake"}, headers=auth(user))
    assert fav.status_code == 201, fav.text
    fid = fav.json()["id"]
    favs = client.get("/meals/favorites", headers=auth(user)).json()["favorites"]
    assert favs[0]["name"] == "Post-workout shake"
    r = client.post(f"/meals/favorites/{fid}/log", headers=auth(user))
    assert r.status_code == 201
    assert r.json()["meal"]["source"] == "favorite"
    assert client.delete(f"/meals/favorites/{fid}", headers=auth(user)).status_code == 200
    assert db.query(SavedMeal).count() == 0


def test_favorite_from_items(client, db, gym):
    user = make_user(db, gym)
    r = client.post("/meals/favorites", json={"items": [{"food_id": "roti", "quantity": 2}, {"food_id": "rajma", "quantity": 1}]}, headers=auth(user))
    assert r.status_code == 201
    assert r.json()["name"] == "2 Roti, 1 Rajma"


# --- AI drafts -------------------------------------------------------------

def _fake_ai(monkeypatch, result):
    from app.api.routes import ai as ai_routes

    monkeypatch.setattr(ai_routes, "call_openai_with_context", lambda m, u, d: (result, None))


def test_ai_hinglish_draft_not_saved(client, db, gym, monkeypatch):
    user = make_user(db, gym)
    _fake_ai(monkeypatch, AIResult(
        intent="log_meal",
        meal_type="lunch",
        items=[
            AIItem(name="roti", quantity=2, unit="roti", protein=8, carbs=40, fats=2),
            AIItem(name="dal", quantity=1, unit="katori", protein=9, carbs=20, fats=5),
            AIItem(name="chawal", quantity="thoda", unit="katori", protein=2, carbs=20, fats=0),
            AIItem(name="Nani's achaar", quantity=1, unit="tbsp", protein=0, carbs=2, fats=4),
        ],
        reply="2 roti, dal, thoda chawal and achaar. Check and tap Log.",
    ))
    r = client.post("/ai/message", json={"message": "2 roti, dal, thoda chawal, achaar"}, headers=auth(user))
    assert r.status_code == 200, r.text
    draft = r.json()["draft"]
    ids = [i["food_id"] for i in draft["items"]]
    assert ids[:3] == ["roti", "dal", "rice"]
    assert draft["items"][2]["quantity"] == 0.5
    assert draft["items"][3]["food_id"] is None and draft["items"][3]["matched"] is False
    assert draft["meal_type"] == "lunch"
    assert db.query(MealLog).count() == 0


def test_ai_grams_scale_food(client, db, gym, monkeypatch):
    user = make_user(db, gym)
    _fake_ai(monkeypatch, AIResult(intent="log_meal", items=[AIItem(name="paneer", quantity=200, unit="g")], reply="ok"))
    draft = client.post("/ai/message", json={"message": "200g paneer"}, headers=auth(user)).json()["draft"]
    assert draft["items"][0]["quantity"] == 2.0
    assert draft["totals"]["protein"] == 36


def test_ai_question_logs_nothing(client, db, gym, monkeypatch):
    user = make_user(db, gym)
    _fake_ai(monkeypatch, AIResult(intent="question", reply="About 18 g per 100 g."))
    r = client.post("/ai/message", json={"message": "how much protein in paneer?"}, headers=auth(user)).json()
    assert "draft" not in r
    assert db.query(MealLog).count() == 0


def test_ai_log_without_details(client, db, gym, monkeypatch):
    user = make_user(db, gym)
    _fake_ai(monkeypatch, AIResult(intent="log_meal", reply="What did you eat?"))
    r = client.post("/ai/message", json={"message": "log my lunch"}, headers=auth(user)).json()
    assert r["status"] == "need_details"


# --- Weekly free freeze ----------------------------------------------------

def test_weekly_free_freeze_once_per_week(client, db, gym):
    user = make_user(db, gym)
    for _ in range(3):
        client.get("/gamification/profile", headers=auth(user))
    db.expire_all()
    assert db.get(User, user.id).streak_freeze_count == 1


def test_weekly_free_freeze_capped(db, gym):
    from app.services.streak_tracker import grant_weekly_freeze

    user = make_user(db, gym, streak_freeze_count=2)
    assert grant_weekly_freeze(db, user) is False
    assert user.streak_freeze_count == 2
