from fastapi import APIRouter, Depends, Query

from app.api.deps import get_current_user
from app.data.indian_foods import FOODS
from app.models.models import User
from app.services.foods import search_foods

router = APIRouter()


@router.get("")
def list_foods(
    q: str | None = Query(default=None, max_length=60),
    limit: int = Query(default=500, ge=1, le=500),
    user: User = Depends(get_current_user),
):
    """The Indian food list. The app downloads it once and searches on the phone;
    pass q to search on the server instead."""
    foods = search_foods(q, limit) if q else FOODS[:limit]
    return {"foods": foods, "count": len(foods)}
