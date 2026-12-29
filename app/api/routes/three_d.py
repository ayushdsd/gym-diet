"""3D exercise animations for the exercise pages.

GET /3d/manifest              which exercises have 3D, their form mistakes and the fix for each
GET /3d/{version}/{kind}/{f}  the files the app's 3D player downloads (clips, rigs, equipment, skins)

The files are built by scripts/build_3d_data.py into media/3d and are stored gzipped: they go out as is
with Content-Encoding: gzip, and phones may keep them for a year because a new build uses a new version
folder. THREE_D_ENABLED=false switches all of it off: the manifest lists nothing and files are 404, and
the app falls back to photos and videos.
"""

import json
import re
from functools import lru_cache
from pathlib import Path

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse, JSONResponse

from app.core.config import settings

router = APIRouter()

THREE_D_DIR = Path(__file__).resolve().parents[3] / "media" / "3d"
KINDS = {"clips", "rigs", "equipment", "skins"}
NAME = re.compile(r"^[a-z0-9][a-z0-9-]{0,80}\.(bin|json|jpg)$")
VERSION = re.compile(r"^v[0-9]{1,3}$")
TYPES = {"bin": "application/octet-stream", "json": "application/json", "jpg": "image/jpeg"}
FOREVER = "public, max-age=31536000, immutable"


@lru_cache(maxsize=1)
def _manifest() -> dict:
    path = THREE_D_DIR / "manifest.json"
    if not path.is_file():
        return {}
    return json.loads(path.read_text())


@router.get("/manifest")
def manifest():
    data = _manifest()
    if not settings.THREE_D_ENABLED or not data:
        body = {"enabled": False, "exercises": {}}
    else:
        body = {"enabled": True, "base": f"/3d/{data['version']}/", **data}
    # Short cache, so switching 3D off reaches phones within the hour
    return JSONResponse(body, headers={"Cache-Control": "public, max-age=900"})


@router.get("/{version}/{kind}/{name}")
def asset(version: str, kind: str, name: str):
    if not settings.THREE_D_ENABLED or not VERSION.match(version) or kind not in KINDS or not NAME.match(name):
        raise HTTPException(status_code=404, detail="not_found")
    path = THREE_D_DIR / version / kind / name
    media_type = TYPES[name.rsplit(".", 1)[1]]
    packed = path.with_name(name + ".gz")
    if packed.is_file():
        return FileResponse(
            packed,
            media_type=media_type,
            headers={"Content-Encoding": "gzip", "Cache-Control": FOREVER, "Vary": "Accept-Encoding"},
        )
    if path.is_file():
        return FileResponse(path, media_type=media_type, headers={"Cache-Control": FOREVER})
    raise HTTPException(status_code=404, detail="not_found")
