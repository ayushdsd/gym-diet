"""3D exercise animations: the manifest, the files it points to, the /3d routes and the off switch."""
import gzip
import json
import struct
from pathlib import Path

from app.core.config import settings
from tests.test_security_and_meal_fixes import client, db  # noqa: F401

ROOT = Path(__file__).resolve().parent.parent
THREE_D = ROOT / "media" / "3d"
MANIFEST = json.loads((THREE_D / "manifest.json").read_text())
LIB = {str(e["id"]): e for e in json.loads((ROOT / "mobile" / "assets" / "exercises" / "library.json").read_text())["exercises"]}
VERSION = THREE_D / MANIFEST["version"]


def read_clip(name: str) -> dict:
    data = gzip.decompress((VERSION / "clips" / f"{name}.bin.gz").read_bytes())
    assert data[:4] == b"TTF1"
    start = struct.unpack("<I", data[4:8])[0]
    assert start % 16 == 0
    return json.loads(data[8:start])


def test_manifest_covers_real_library_exercises():
    ex = MANIFEST["exercises"]
    assert len(ex) >= 100
    for our_id, entry in ex.items():
        assert our_id in LIB, our_id
        assert entry["muscles"] and all(0 < s <= 1 for s in entry["muscles"])
        for m in entry["mistakes"]:
            assert m["label"] and m["region"] and m["id"]
            assert 10 < len(m["fix"]) <= 80, m


def test_app_ships_the_same_manifest():
    bundled = json.loads((ROOT / "mobile" / "assets" / "exercises" / "three_d.json").read_text())
    assert bundled == MANIFEST


def test_every_clip_and_what_it_needs_is_there():
    for entry in MANIFEST["exercises"].values():
        for sex in ("male", "female"):
            h = read_clip(f"{entry['clip']}-{sex}")
            assert (VERSION / "rigs" / f"{h['rig']}.bin.gz").is_file()
            assert (VERSION / "rigs" / f"{h['rig']}.json.gz").is_file()
            names = [h.get("prop"), h.get("stationary"), *[p[0] for p in h.get("pieces", [])], *h.get("rigid", [])]
            for name in filter(None, names):
                assert (VERSION / "equipment" / f"{name}.bin.gz").is_file(), name
            mistakes = {m["id"] for m in entry["mistakes"]}
            forms = set(h["paths"]) | set(h.get("offsets", [])) | set(h.get("timings", {}))
            assert mistakes <= forms | {"tempo"}, (entry["clip"], mistakes - forms)
    for sex in ("male", "female"):
        assert (VERSION / "skins" / f"{sex}.jpg").stat().st_size < 400_000


def test_downloads_stay_small():
    total = sum(f.stat().st_size for f in VERSION.rglob("*") if f.is_file())
    assert total < 40_000_000
    for f in (VERSION / "clips").iterdir():
        assert f.stat().st_size < 200_000, f.name


def test_licences_ship_with_the_files():
    assert "Mustafa Cihat Aykaş" in (THREE_D / "LICENSE-TalktoFit.txt").read_text()
    assert "MIT" in (THREE_D / "gym3d-LICENSE.txt").read_text()


def test_manifest_route(client):  # noqa: F811
    r = client.get("/3d/manifest")
    assert r.status_code == 200
    body = r.json()
    assert body["enabled"] is True
    assert body["base"] == f"/3d/{MANIFEST['version']}/"
    assert body["exercises"] == MANIFEST["exercises"]
    assert "max-age=900" in r.headers["cache-control"]


def test_files_go_out_gzipped_and_cached(client):  # noqa: F811
    entry = next(iter(MANIFEST["exercises"].values()))
    v = MANIFEST["version"]
    r = client.get(f"/3d/{v}/clips/{entry['clip']}-male.bin")
    assert r.status_code == 200
    assert r.headers["content-encoding"] == "gzip"
    assert "immutable" in r.headers["cache-control"]
    assert r.content[:4] == b"TTF1"  # the test client unzips like a phone does
    r = client.get(f"/3d/{v}/skins/female.jpg")
    assert r.status_code == 200 and r.headers["content-type"] == "image/jpeg"
    assert "content-encoding" not in r.headers


def test_bad_paths_are_404(client):  # noqa: F811
    v = MANIFEST["version"]
    for path in [
        f"/3d/{v}/clips/nope.bin",
        f"/3d/{v}/secrets/x.bin",
        f"/3d/{v}/clips/..%2Fmanifest.json",
        f"/3d/{v}/clips/Upper.bin",
        "/3d/latest/clips/x.bin",
        f"/3d/{v}/clips/x.py",
    ]:
        assert client.get(path).status_code == 404, path


def test_off_switch(client, monkeypatch):  # noqa: F811
    monkeypatch.setattr(settings, "THREE_D_ENABLED", False)
    r = client.get("/3d/manifest")
    assert r.status_code == 200 and r.json() == {"enabled": False, "exercises": {}}
    entry = next(iter(MANIFEST["exercises"].values()))
    assert client.get(f"/3d/{MANIFEST['version']}/clips/{entry['clip']}-male.bin").status_code == 404


def test_3d_files_are_not_reachable_through_media(client):  # noqa: F811
    """/media serves the exercise photos; the 3D files must only go out through /3d (and its off switch)."""
    entry = next(iter(MANIFEST["exercises"].values()))
    for path in [
        "/media/3d/manifest.json",
        f"/media/3d/{MANIFEST['version']}/clips/{entry['clip']}-male.bin.gz",
        "/media/3d/LICENSE-TalktoFit.txt",
        "/media//3d/manifest.json",
    ]:
        assert client.get(path).status_code == 404, path
    # the exercise photos still work
    photo = next(p for p in (Path(__file__).resolve().parents[1] / "media" / "exercises").rglob("*.webp"))
    rel = photo.relative_to(Path(__file__).resolve().parents[1] / "media").as_posix()
    assert client.get(f"/media/{rel}").status_code == 200
