"""Exercise library: the bundled list, its media files and credits, and the /media route."""
import json
from pathlib import Path

from tests.test_security_and_meal_fixes import client, db  # noqa: F401

ROOT = Path(__file__).resolve().parent.parent
LIB = json.loads((ROOT / "mobile" / "assets" / "exercises" / "library.json").read_text())["exercises"]
MEDIA = ROOT / "media"
THUMBS = ROOT / "mobile" / "assets" / "exercises" / "thumbs"


def test_every_exercise_has_credited_media():
    assert len(LIB) >= 120
    for e in LIB:
        assert e["photos"] or e["video"], e["name"]
        kinds = {c["kind"] for c in e["credits"]}
        if e["photos"]:
            assert kinds & {"Photo", "Drawing"}, e["name"]
        if e["video"]:
            assert "Video" in kinds, e["name"]
        for c in e["credits"]:
            assert c["author"].strip() and c["license"].startswith("CC"), (e["name"], c)
            assert c["author"] != "yuhonas/free-exercise-db"


def test_media_files_exist_and_are_small():
    for e in LIB:
        assert (THUMBS / f"{e['id']}.webp").is_file(), e["name"]
        for p in e["photos"]:
            f = MEDIA / p
            assert f.is_file() and f.stat().st_size < 200_000, p
        if e["video"]:
            v = MEDIA / e["video"]["url"]
            assert v.is_file() and v.stat().st_size < 3_000_000, v
            assert (MEDIA / e["video"]["poster"]).is_file()


def test_names_unique_and_clean():
    names = [e["name"].lower() for e in LIB]
    assert len(names) == len(set(names))
    for e in LIB:
        assert not e["name"].endswith(":") and "mit " not in e["name"].lower()


def test_media_route_serves_with_cache_headers(client):  # noqa: F811
    e = next(x for x in LIB if x["photos"])
    r = client.get(f"/media/{e['photos'][0]}")
    assert r.status_code == 200
    assert r.headers["content-type"] == "image/webp"
    assert "max-age" in r.headers["cache-control"]


def test_media_route_blocks_path_escape(client):  # noqa: F811
    assert client.get("/media/../app/main.py").status_code == 404
    assert client.get("/media/%2e%2e/app/main.py").status_code == 404
