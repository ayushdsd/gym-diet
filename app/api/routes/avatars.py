from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.models.models import UserAvatar

router = APIRouter()


@router.get("/{key}.jpg")
def get_avatar(key: str, db: Session = Depends(get_db)):
    """A profile photo. No login: the key is long and random, and only people who can see the
    member (themselves and their board) are ever given it."""
    row = db.query(UserAvatar.data).filter(UserAvatar.key == key).first()
    if not row:
        raise HTTPException(status_code=404, detail="not_found")
    return Response(
        content=row[0],
        media_type="image/jpeg",
        headers={"Cache-Control": "private, max-age=2592000, immutable", "X-Content-Type-Options": "nosniff"},
    )
