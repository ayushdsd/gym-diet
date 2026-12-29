"""Profile photo, body details, password change and account deletion."""
import base64
import io

from PIL import Image

from app.db.base import Base
from app.models.models import FistBump, User, UserAvatar
from app.services.account import USER_TABLES
from app.services.avatar import SIZE, make_avatar
from app.services.meal_logging import local_today
from tests.test_launch_design import add_meal
from tests.test_security_and_meal_fixes import auth, client, db, gym, make_user  # noqa: F401


def photo(w=900, h=600, fmt="JPEG", color="#FF5A1F", mode="RGB", **kw):
    out = io.BytesIO()
    Image.new(mode, (w, h), color).save(out, fmt, **kw)
    return out.getvalue()


def b64(raw):
    return base64.b64encode(raw).decode()


def test_profile_has_email_photo_and_join_date(client, db, gym):
    u = make_user(db, gym)
    p = client.get("/user/profile", headers=auth(u)).json()
    assert p["email"] == "m@example.com"
    assert p["avatar_url"] is None
    assert len(p["member_since"]) == 10


def test_upload_serve_replace_and_remove(client, db, gym):
    u = make_user(db, gym)
    p = client.put("/user/avatar", json={"image": b64(photo())}, headers=auth(u)).json()
    first = p["avatar_url"]
    r = client.get(first)  # an <Image> sends no login header
    assert r.status_code == 200
    assert r.headers["content-type"] == "image/jpeg"
    assert Image.open(io.BytesIO(r.content)).size == (SIZE, SIZE)

    second = client.put("/user/avatar", json={"image": "data:image/png;base64," + b64(photo(fmt="PNG"))}, headers=auth(u)).json()["avatar_url"]
    assert second != first  # new address, so cached copies don't stick
    assert client.get(first).status_code == 404
    assert db.query(UserAvatar).count() == 1

    assert client.delete("/user/avatar", headers=auth(u)).json()["avatar_url"] is None
    assert client.get(second).status_code == 404
    assert db.query(UserAvatar).count() == 0


def test_photo_metadata_is_dropped_and_rotation_applied():
    exif = Image.Exif()
    exif[0x0112] = 6  # rotated 90 degrees
    exif[0x010F] = "SecretPhone"
    img = Image.new("RGB", (400, 400), "red")
    img.paste("blue", (0, 0, 400, 200))
    src = io.BytesIO()
    img.save(src, "JPEG", exif=exif)
    out = make_avatar(src.getvalue())
    assert b"SecretPhone" not in out
    done = Image.open(io.BytesIO(out))
    assert not done.getexif()
    r, _, b = done.getpixel((SIZE - 20, SIZE // 2))
    assert b > 200 and r < 60  # the blue top half is now on the right


def test_transparent_png_gets_a_white_background():
    out = Image.open(io.BytesIO(make_avatar(photo(200, 200, "PNG", (0, 0, 0, 0), "RGBA"))))
    assert out.getpixel((10, 10)) == (255, 255, 255)


def test_bad_uploads_are_refused(client, db, gym):
    u = make_user(db, gym)
    half = photo()[:300]
    for raw in (b"hello", b"<svg xmlns='http://www.w3.org/2000/svg'/>", photo(fmt="GIF"), photo(10, 10), half):
        r = client.put("/user/avatar", json={"image": b64(raw)}, headers=auth(u))
        assert (r.status_code, r.json()["detail"]) == (400, "bad_image")
    r = client.put("/user/avatar", json={"image": b64(b"x" * (6 * 1024 * 1024 + 1))}, headers=auth(u))
    assert (r.status_code, r.json()["detail"]) == (400, "file_too_large")
    assert client.put("/user/avatar", json={"image": b64(photo())}).status_code == 401
    assert client.get("/avatars/nope.jpg").status_code == 404


def test_board_shows_photos(client, db, gym):
    a, b = make_user(db, gym), make_user(db, gym, "b@example.com")
    add_meal(db, a, local_today(a), protein=100)
    url = client.put("/user/avatar", json={"image": b64(photo())}, headers=auth(a)).json()["avatar_url"]
    board = client.get("/board", headers=auth(b)).json()
    urls = {r["user_id"]: r["avatar_url"] for r in board["rows"]}
    assert urls == {a.id: url, b.id: None}
    assert board["podium"][0]["avatar_url"] == url


def test_body_update_keeps_or_recalculates_targets(client, db, gym):
    u = make_user(db, gym, gender="male", age=25, height=175, weight=70, goal_type="muscle_gain")
    p = client.patch("/user/body", json={"weight": 80}, headers=auth(u)).json()
    assert (p["weight"], p["height"], p["targets"]["protein"]) == (80, 175, 150)  # own target kept
    p = client.patch("/user/body", json={"weight": 80, "recalculate_targets": True}, headers=auth(u)).json()
    assert p["targets"]["protein"] == 144  # 1.8 g x 80 kg
    assert client.patch("/user/body", json={"age": 5}, headers=auth(u)).status_code == 422


def test_change_password(client, db, gym):
    u = make_user(db, gym)
    body = {"current_password": "nope", "new_password": "brand-new-1"}
    r = client.post("/user/password", json=body, headers=auth(u))
    # Must not be 401: the app would sign the member out
    assert (r.status_code, r.json()["detail"]) == (400, "wrong_password")
    assert client.post("/user/password", json={"current_password": "password123", "new_password": "short"}, headers=auth(u)).status_code == 422
    assert client.post("/user/password", json={**body, "current_password": "password123"}, headers=auth(u)).status_code == 200
    login = lambda pw: client.post("/auth/login", data={"username": u.email, "password": pw}).status_code  # noqa: E731
    assert login("password123") == 401
    assert login("brand-new-1") == 200


def test_password_guessing_is_limited(client, db, gym):
    u = make_user(db, gym)
    codes = [client.post("/user/delete-account", json={"password": "x"}, headers=auth(u)).status_code for _ in range(12)]
    assert codes[0] == 400 and codes[-1] == 429


def test_delete_account_removes_everything_and_only_theirs(client, db, gym):
    a, b = make_user(db, gym), make_user(db, gym, "b@example.com")
    ha, hb, aid = auth(a), auth(b), a.id
    for u, h in ((a, ha), (b, hb)):
        assert client.post("/meals", json={"description": "Dal", "protein": 20, "carbs": 30, "fats": 5}, headers=h).status_code in (200, 201)
        client.put("/user/avatar", json={"image": b64(photo())}, headers=h)
        client.put("/user/checkin", json={"water_glasses": 2}, headers=h)
    client.post(f"/board/{b.id}/bump", headers=ha)
    client.post(f"/board/{a.id}/bump", headers=hb)

    assert client.post("/user/delete-account", json={"password": "wrong"}, headers=ha).status_code == 400
    assert client.get("/user/profile", headers=ha).status_code == 200
    assert client.post("/user/delete-account", json={"password": "password123"}, headers=ha).json() == {"deleted": True}

    assert client.get("/user/profile", headers=ha).status_code == 401
    assert client.post("/auth/login", data={"username": "m@example.com", "password": "password123"}).status_code == 401
    db.expire_all()
    assert [u.email for u in db.query(User).all()] == ["b@example.com"]
    assert db.query(FistBump).count() == 0
    for model in USER_TABLES:
        assert db.query(model).filter(model.user_id == aid).count() == 0, model.__name__
    assert len(client.get("/meals/today", headers=hb).json()) == 1


def test_every_table_that_points_at_a_user_is_covered_by_deletion():
    listed = {m.__tablename__ for m in USER_TABLES} | {"fist_bump"}
    pointing = {t.name for t in Base.metadata.tables.values() for fk in t.foreign_keys if fk.column.table.name == "user"}
    assert pointing == listed
