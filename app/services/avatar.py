"""
Profile photos.

Render's free disk is wiped on every deploy, so photos live in Postgres. Every upload is
decoded and re-encoded to a small square JPEG: that proves it really is an image, keeps rows
around 20-40 KB, and drops the EXIF block (phones put GPS coordinates in there).

Each photo gets a long random key and is served from /avatars/<key>.jpg. A new upload gets a
new key, so phones can cache a photo forever and still see a change straight away.
"""
from __future__ import annotations

import io
import secrets
from datetime import datetime, timezone

from PIL import Image, ImageOps
from sqlalchemy.orm import Session

from app.models.models import User, UserAvatar

MAX_UPLOAD_BYTES = 6 * 1024 * 1024
MAX_PIXELS = 40_000_000
SIZE = 384
FORMATS = ("JPEG", "PNG", "WEBP")


def make_avatar(raw: bytes) -> bytes:
    """Any phone photo -> a 384 px square JPEG with no metadata. Raises ValueError("bad_image")."""
    try:
        img = Image.open(io.BytesIO(raw), formats=FORMATS)
        if img.width * img.height > MAX_PIXELS or min(img.size) < 32:
            raise ValueError("bad_image")
        # Decode big JPEGs at a reduced size: the free server has little memory
        img.draft("RGB", (SIZE * 2, SIZE * 2))
        img = ImageOps.exif_transpose(img)
        if img.mode in ("RGBA", "LA", "P", "PA"):
            img = img.convert("RGBA")
            flat = Image.new("RGB", img.size, "#FFFFFF")
            flat.paste(img, mask=img.getchannel("A"))
            img = flat
        img = ImageOps.fit(img.convert("RGB"), (SIZE, SIZE), Image.Resampling.LANCZOS)
        # A fresh image, so nothing from the original file's metadata can follow along
        clean = Image.new("RGB", img.size)
        clean.paste(img)
        out = io.BytesIO()
        clean.save(out, "JPEG", quality=82, optimize=True)
        return out.getvalue()
    except ValueError:
        raise ValueError("bad_image")
    except Exception:
        # Pillow raises many types for broken files (OSError, SyntaxError, DecompressionBombError...)
        raise ValueError("bad_image")


def set_avatar(db: Session, user: User, raw: bytes) -> None:
    data = make_avatar(raw)
    key = secrets.token_urlsafe(24)
    row = db.get(UserAvatar, user.id)
    if row:
        row.key, row.data, row.updated_at = key, data, datetime.now(timezone.utc)
    else:
        db.add(UserAvatar(user_id=user.id, key=key, data=data))
    user.avatar_key = key
    db.commit()


def remove_avatar(db: Session, user: User) -> None:
    db.query(UserAvatar).filter(UserAvatar.user_id == user.id).delete()
    user.avatar_key = None
    db.commit()


def avatar_url(user: User) -> str | None:
    """Path on this server; the app adds its API address in front."""
    return f"/avatars/{user.avatar_key}.jpg" if user.avatar_key else None
