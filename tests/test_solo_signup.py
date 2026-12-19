"""Solo sign-up: individuals without a gym join one shared league."""

from app.models.models import Gym, User
from app.services.meal_logging import local_today
from app.services.solo import SOLO_GYM_LOCATION, SOLO_GYM_NAME
from tests.test_launch_design import add_meal
from tests.test_security_and_meal_fixes import auth, client, db, gym, make_user  # noqa: F401


def register_solo(client, email, **extra):
    body = {"email": email, "password": "password123", "display_name": "Solo Person", **extra}
    r = client.post("/auth/register", json=body)
    assert r.status_code == 200, r.text
    return r.json()


def test_register_without_gym_joins_solo_league(client, db, gym):
    out = register_solo(client, "a@example.com")
    solo = db.query(Gym).filter_by(name=SOLO_GYM_NAME).one()
    assert out["gym_id"] == solo.id
    # Same league for everyone, created once
    out2 = register_solo(client, "b@example.com", solo=True, gym_id=gym.id)
    assert out2["gym_id"] == solo.id
    assert db.query(Gym).filter_by(name=SOLO_GYM_NAME).count() == 1


def test_solo_endpoint_and_hidden_from_gym_lists(client, db, gym):
    s = client.get("/gyms/solo").json()
    assert s["is_solo"] is True and s["name"] == SOLO_GYM_NAME
    assert client.get("/gyms/solo").json()["id"] == s["id"]
    assert [g["name"] for g in client.get("/gyms").json()] == ["Iron Temple"]
    assert SOLO_GYM_LOCATION not in client.get("/gyms/locations").json()
    assert client.get(f"/gyms?location={SOLO_GYM_LOCATION}").json() == []


def test_login_and_profile_mark_solo(client, db, gym):
    register_solo(client, "solo@example.com")
    r = client.post("/auth/login", data={"username": "solo@example.com", "password": "password123"})
    assert r.status_code == 200, r.text
    u = db.query(User).filter_by(email="solo@example.com").one()
    assert r.json()["gym_id"] == u.gym_id
    p = client.get("/user/profile", headers=auth(u)).json()
    assert p["gym"]["is_solo"] is True
    member = make_user(db, gym)
    assert client.get("/user/profile", headers=auth(member)).json()["gym"]["is_solo"] is False


def test_solo_board_ranks_all_individuals_only(client, db, gym):
    register_solo(client, "one@example.com")
    register_solo(client, "two@example.com")
    one = db.query(User).filter_by(email="one@example.com").one()
    two = db.query(User).filter_by(email="two@example.com").one()
    gym_member = make_user(db, gym)
    today = local_today(one)
    add_meal(db, one, today, protein=120)
    add_meal(db, two, today, protein=10)
    add_meal(db, gym_member, today, protein=200)

    b = client.get("/board", headers=auth(two)).json()
    assert b["solo"] is True
    assert sorted(r["user_id"] for r in b["rows"]) == sorted([one.id, two.id])
    assert all(r["points"] >= 10 for r in b["rows"])
    # Gym members never see solo users, and their board is not solo
    gb = client.get("/board", headers=auth(gym_member)).json()
    assert gb["solo"] is False
    assert [r["user_id"] for r in gb["rows"]] == [gym_member.id]
    # Fist bumps work across the solo league
    assert client.post(f"/board/{one.id}/bump", headers=auth(two)).json()["bumped_by_me"] is True


def test_solo_member_can_join_a_real_gym_before_first_meal(client, db, gym):
    register_solo(client, "later@example.com")
    u = db.query(User).filter_by(email="later@example.com").one()
    r = client.patch("/user/gym", json={"gym_id": gym.id}, headers=auth(u))
    assert r.status_code == 200, r.text
    db.refresh(u)
    assert u.gym_id == gym.id


def test_solo_league_has_no_gym_hub(client, db, gym):
    register_solo(client, "nohub@example.com")
    u = db.query(User).filter_by(email="nohub@example.com").one()
    assert client.get("/gyms/me/hub", headers=auth(u)).status_code == 404
    member = make_user(db, gym)
    assert client.get("/gyms/me/hub", headers=auth(member)).status_code == 200
