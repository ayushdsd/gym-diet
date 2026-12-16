"""Workout plans, finished workouts, PRs and workout XP."""
from datetime import datetime, timedelta, timezone

from app.models.models import WorkoutSession, WorkoutSet, XPLog
from tests.test_security_and_meal_fixes import auth, client, db, gym, make_user  # noqa: F401

PLAN = {
    "name": "Push Pull Legs",
    "template": "ppl",
    "days": [
        {"name": "Push", "exercises": [{"id": 73, "sets": 3, "reps": "8-12"}]},
        {"name": "Pull", "exercises": [{"id": 1080, "sets": 3, "reps": "8-12"}]},
        {"name": "Legs", "exercises": [{"id": 615, "sets": 4, "reps": "6-10"}]},
    ],
}


def workout(client_id="abc123", minutes_ago=50, sets=None, ex_id=73, plan_day=None):
    end = datetime.now(timezone.utc) - timedelta(minutes=1)
    return {
        "client_id": client_id,
        "name": "Push",
        "plan_day": plan_day,
        "started_at": (end - timedelta(minutes=minutes_ago)).isoformat(),
        "finished_at": end.isoformat(),
        "exercises": [{"id": ex_id, "sets": sets or [{"kg": 40, "reps": 10}, {"kg": 45, "reps": 8}]}],
    }


def test_plan_roundtrip(client, db, gym):
    h = auth(make_user(db, gym))
    assert client.get("/workouts/plan", headers=h).json() == {"plan": None}
    r = client.put("/workouts/plan", json=PLAN, headers=h)
    assert r.status_code == 200
    plan = client.get("/workouts/plan", headers=h).json()["plan"]
    assert plan["name"] == "Push Pull Legs" and len(plan["days"]) == 3 and plan["next_day"] == 0
    # Saving again replaces, never duplicates
    client.put("/workouts/plan", json={**PLAN, "name": "Mine"}, headers=h)
    assert client.get("/workouts/plan", headers=h).json()["plan"]["name"] == "Mine"
    assert client.delete("/workouts/plan", headers=h).json() == {"plan": None}
    assert client.get("/workouts/plan", headers=h).json() == {"plan": None}


def test_plan_validation(client, db, gym):
    h = auth(make_user(db, gym))
    assert client.put("/workouts/plan", json={**PLAN, "days": []}, headers=h).status_code == 422
    bad = {**PLAN, "days": [{"name": "X", "exercises": [{"id": 73, "sets": 50, "reps": "8"}]}]}
    assert client.put("/workouts/plan", json=bad, headers=h).status_code == 422
    assert client.put("/workouts/plan", json={**PLAN, "days": PLAN["days"] * 3}, headers=h).status_code == 422


def test_next_day_follows_last_trained_day(client, db, gym):
    h = auth(make_user(db, gym))
    client.put("/workouts/plan", json=PLAN, headers=h)
    client.post("/workouts/sessions", json=workout("s-one-1", plan_day=0), headers=h)
    assert client.get("/workouts/plan", headers=h).json()["plan"]["next_day"] == 1
    client.post("/workouts/sessions", json=workout("s-two-2", plan_day=2), headers=h)
    assert client.get("/workouts/plan", headers=h).json()["plan"]["next_day"] == 0


def test_save_workout_volume_and_xp_once_a_day(client, db, gym):
    user = make_user(db, gym)
    h = auth(user)
    r = client.post("/workouts/sessions", json=workout(), headers=h)
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["session"]["volume_kg"] == 40 * 10 + 45 * 8
    assert body["session"]["set_count"] == 2
    assert body["session"]["duration_s"] == 50 * 60
    assert body["xp_awarded"] == 30 and body["prs"] == []
    # Second workout the same day: saved, but no more XP
    r2 = client.post("/workouts/sessions", json=workout("second1"), headers=h).json()
    assert r2["xp_awarded"] == 0
    assert db.query(XPLog).filter(XPLog.user_id == user.id).count() == 1
    assert client.get("/workouts/sessions", headers=h).json()["total"] == 2


def test_retry_with_same_client_id_is_not_saved_twice(client, db, gym):
    h = auth(make_user(db, gym))
    a = client.post("/workouts/sessions", json=workout("retry-1"), headers=h).json()
    b = client.post("/workouts/sessions", json=workout("retry-1"), headers=h).json()
    assert b["duplicate"] is True and a["session"]["id"] == b["session"]["id"]
    assert db.query(WorkoutSession).count() == 1 and db.query(WorkoutSet).count() == 2


def test_prs_weight_e1rm_and_reps(client, db, gym):
    h = auth(make_user(db, gym))
    client.post("/workouts/sessions", json=workout("pr-0001"), headers=h)
    heavier = client.post("/workouts/sessions", json=workout("pr-0002", sets=[{"kg": 50, "reps": 5}]), headers=h).json()
    assert heavier["prs"] == [{"exercise_id": 73, "kind": "weight", "value": 50, "previous": 45}]
    more_reps = client.post("/workouts/sessions", json=workout("pr-0003", sets=[{"kg": 50, "reps": 8}]), headers=h).json()
    assert more_reps["prs"][0]["kind"] == "e1rm"
    same = client.post("/workouts/sessions", json=workout("pr-0004", sets=[{"kg": 40, "reps": 5}]), headers=h).json()
    assert same["prs"] == []
    client.post("/workouts/sessions", json=workout("pr-0005", ex_id=1080, sets=[{"kg": 0, "reps": 15}]), headers=h)
    bw = client.post("/workouts/sessions", json=workout("pr-0006", ex_id=1080, sets=[{"kg": 0, "reps": 20}]), headers=h).json()
    assert bw["prs"] == [{"exercise_id": 1080, "kind": "reps", "value": 20, "previous": 15}]


def test_last_sets_and_bests(client, db, gym):
    h = auth(make_user(db, gym))
    client.post("/workouts/sessions", json=workout("last-001", sets=[{"kg": 60, "reps": 5}]), headers=h)
    client.post("/workouts/sessions", json=workout("last-002", sets=[{"kg": 50, "reps": 10}, {"kg": 50, "reps": 9}]), headers=h)
    last = client.get("/workouts/last?ids=73,615", headers=h).json()["last"]
    assert list(last) == ["73"]
    assert last["73"]["sets"] == [{"kg": 50, "reps": 10}, {"kg": 50, "reps": 9}]
    assert last["73"]["best_kg"] == 60
    assert client.get("/workouts/last?ids=abc", headers=h).status_code == 422


def test_workouts_are_private(client, db, gym):
    a = make_user(db, gym, email="a@example.com")
    b = make_user(db, gym, email="b@example.com")
    sid = client.post("/workouts/sessions", json=workout("priv-01"), headers=auth(a)).json()["session"]["id"]
    assert client.get(f"/workouts/sessions/{sid}", headers=auth(b)).status_code == 404
    assert client.delete(f"/workouts/sessions/{sid}", headers=auth(b)).status_code == 404
    assert client.get("/workouts/sessions", headers=auth(b)).json()["sessions"] == []
    assert client.get("/workouts/last?ids=73", headers=auth(b)).json()["last"] == {}
    assert client.get(f"/workouts/sessions/{sid}", headers=auth(a)).json()["session"]["exercises"][0]["id"] == 73
    assert client.delete(f"/workouts/sessions/{sid}", headers=auth(a)).json() == {"deleted": True}
    assert db.query(WorkoutSet).count() == 0


def test_workout_time_checks(client, db, gym):
    h = auth(make_user(db, gym))
    w = workout("time-01")
    w["started_at"], w["finished_at"] = w["finished_at"], w["started_at"]
    assert client.post("/workouts/sessions", json=w, headers=h).status_code == 422
    old = workout("time-02")
    old["finished_at"] = (datetime.now(timezone.utc) - timedelta(days=5)).isoformat()
    old["started_at"] = (datetime.now(timezone.utc) - timedelta(days=5, hours=1)).isoformat()
    assert client.post("/workouts/sessions", json=old, headers=h).status_code == 422
    assert client.post("/workouts/sessions", json={**workout("time-03"), "exercises": []}, headers=h).status_code == 422


def test_requires_login(client):
    assert client.get("/workouts/plan").status_code == 401
