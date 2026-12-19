"""Gym hub (Dec 2026): branding, announcements, events and the member's plan on the Gym tab."""
from datetime import date, datetime, timedelta, timezone

from app.models.models import Gym, GymPost
from tests.test_security_and_meal_fixes import auth, client, db, gym, make_user  # noqa: F401


def test_hub_empty_for_new_gym(client, db, gym):
    member = make_user(db, gym)
    r = client.get("/gyms/me/hub", headers=auth(member))
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["gym"]["name"] == "Iron Temple"
    assert body["gym"]["brand_color"] is None
    assert body["announcements"] == [] and body["events"] == [] and body["membership"] is None


def test_admin_sets_brand_and_member_sees_it(client, db, gym):
    admin = make_user(db, gym, email="a@example.com", role="admin")
    member = make_user(db, gym)
    r = client.patch("/gyms/me/brand", json={"brand_color": "#C8102E", "tagline": "Lift heavy, eat clean", "hours": "5 AM - 11 PM"}, headers=auth(admin))
    assert r.status_code == 200, r.text
    hub = client.get("/gyms/me/hub", headers=auth(member)).json()
    assert hub["gym"]["brand_color"] == "#C8102E"
    assert hub["gym"]["tagline"] == "Lift heavy, eat clean"


def test_brand_needs_admin_and_valid_values(client, db, gym):
    admin = make_user(db, gym, email="a@example.com", role="admin")
    member = make_user(db, gym)
    assert client.patch("/gyms/me/brand", json={"tagline": "x"}, headers=auth(member)).status_code == 403
    assert client.patch("/gyms/me/brand", json={"brand_color": "red"}, headers=auth(admin)).status_code == 422
    assert client.patch("/gyms/me/brand", json={"logo_url": "http://insecure.example/logo.png"}, headers=auth(admin)).status_code == 422


def test_posts_order_expiry_and_gym_isolation(client, db, gym):
    admin = make_user(db, gym, email="a@example.com", role="admin")
    member = make_user(db, gym)
    other = Gym(name="Other Gym", location="Noida")
    db.add(other)
    db.commit()
    outsider = make_user(db, other, email="o@example.com")

    h = auth(admin)
    client.post("/gyms/me/posts", json={"kind": "announcement", "title": "New squat racks"}, headers=h)
    client.post("/gyms/me/posts", json={"kind": "announcement", "title": "Closed on 25 Dec", "pinned": True, "tag": "Timings"}, headers=h)
    client.post("/gyms/me/posts", json={"kind": "announcement", "title": "Old news", "expires_on": (date.today() - timedelta(days=2)).isoformat()}, headers=h)
    soon = datetime.now(timezone.utc) + timedelta(days=2)
    later = datetime.now(timezone.utc) + timedelta(days=9)
    client.post("/gyms/me/posts", json={"kind": "event", "title": "Deadlift day", "starts_at": later.isoformat()}, headers=h)
    client.post("/gyms/me/posts", json={"kind": "event", "title": "Zumba", "starts_at": soon.isoformat(), "place": "Studio 2"}, headers=h)
    # an event in the past is hidden
    db.add(GymPost(gym_id=gym.id, kind="event", title="Last month", starts_at=datetime.now(timezone.utc) - timedelta(days=30)))
    db.commit()

    hub = client.get("/gyms/me/hub", headers=auth(member)).json()
    assert [a["title"] for a in hub["announcements"]] == ["Closed on 25 Dec", "New squat racks"]
    assert [e["title"] for e in hub["events"]] == ["Zumba", "Deadlift day"]
    assert hub["events"][0]["place"] == "Studio 2"

    assert client.get("/gyms/me/hub", headers=auth(outsider)).json()["announcements"] == []


def test_event_needs_time_and_members_cannot_post(client, db, gym):
    admin = make_user(db, gym, email="a@example.com", role="admin")
    member = make_user(db, gym)
    assert client.post("/gyms/me/posts", json={"kind": "event", "title": "No time"}, headers=auth(admin)).status_code == 422
    assert client.post("/gyms/me/posts", json={"kind": "announcement", "title": "Hi all"}, headers=auth(member)).status_code == 403


def test_delete_post_only_own_gym(client, db, gym):
    admin = make_user(db, gym, email="a@example.com", role="admin")
    other = Gym(name="Other Gym", location="Noida")
    db.add(other)
    db.commit()
    other_admin = make_user(db, other, email="oa@example.com", role="admin")
    pid = client.post("/gyms/me/posts", json={"kind": "announcement", "title": "Hello"}, headers=auth(admin)).json()["id"]
    assert client.delete(f"/gyms/me/posts/{pid}", headers=auth(other_admin)).status_code == 404
    assert client.delete(f"/gyms/me/posts/{pid}", headers=auth(admin)).status_code == 204


def test_membership_days_left_and_status(client, db, gym):
    admin = make_user(db, gym, email="a@example.com", role="admin")
    member = make_user(db, gym)
    today = date.today()
    r = client.put(
        f"/gyms/me/members/{member.id}/membership",
        json={"plan_name": "Quarterly", "member_code": "IT-0421", "started_on": (today - timedelta(days=60)).isoformat(), "expires_on": (today + timedelta(days=5)).isoformat(), "perks": ["Steam room"]},
        headers=auth(admin),
    )
    assert r.status_code == 200, r.text
    m = client.get("/gyms/me/hub", headers=auth(member)).json()["membership"]
    assert m["plan_name"] == "Quarterly" and m["member_code"] == "IT-0421"
    assert 4 <= m["days_left"] <= 6
    assert m["status"] == "renew_soon"
    assert m["perks"] == ["Steam room"]


def test_membership_rejects_other_gym_and_bad_dates(client, db, gym):
    admin = make_user(db, gym, email="a@example.com", role="admin")
    other = Gym(name="Other Gym", location="Noida")
    db.add(other)
    db.commit()
    outsider = make_user(db, other, email="o@example.com")
    member = make_user(db, gym)
    d = date.today()
    ok = {"plan_name": "Monthly", "started_on": d.isoformat(), "expires_on": (d + timedelta(days=30)).isoformat()}
    assert client.put(f"/gyms/me/members/{outsider.id}/membership", json=ok, headers=auth(admin)).status_code == 404
    bad = {**ok, "expires_on": (d - timedelta(days=1)).isoformat()}
    assert client.put(f"/gyms/me/members/{member.id}/membership", json=bad, headers=auth(admin)).status_code == 422
