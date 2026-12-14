import logging
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.core.config import settings
from app.core.rate_limit import limiter
from app.models.models import ChatMessage, MealLog, User
from app.schemas.ai import AIRequest
from app.schemas.meal import MAX_MACRO_GRAMS
from app.services.ai import call_openai_with_context
from app.services.meal_logging import log_meal
from app.services.nutrition import weekly_averages

router = APIRouter()
logger = logging.getLogger(__name__)


@router.get("/history")
def get_chat_history(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    """Get last 50 chat messages for the current user"""
    messages = (
        db.query(ChatMessage)
        .filter(ChatMessage.user_id == user.id)
        .order_by(ChatMessage.created_at.desc(), ChatMessage.id.desc())
        .limit(50)
        .all()
    )
    messages.reverse()
    return {
        "messages": [
            {
                "id": msg.id,
                "sender": msg.sender,
                "message": msg.message,
                "created_at": msg.created_at.isoformat(),
            }
            for msg in messages
        ]
    }


def _macro(value) -> int | None:
    try:
        v = int(round(float(value)))
    except (TypeError, ValueError):
        return None
    return v if 0 <= v <= MAX_MACRO_GRAMS else None


@router.post("/message")
def ai_message(payload: AIRequest, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    # Protect the OpenAI bill: per-user limits per minute and per day
    limiter.check(f"ai-min:{user.id}", settings.AI_RATE_LIMIT_PER_MINUTE, 60, "rate_limited")
    limiter.check(f"ai-day:{user.id}", settings.AI_RATE_LIMIT_PER_DAY, 24 * 3600, "daily_limit_reached")

    # Ask the model first, so the history it sees doesn't contain this message twice
    result, err = call_openai_with_context(payload.message, user, db)

    now = datetime.now(timezone.utc)
    db.add(ChatMessage(user_id=user.id, message=payload.message, sender="user", created_at=now))
    if not result:
        db.commit()
        logger.error("AI request failed for user %s: %s", user.id, err)
        raise HTTPException(status_code=502, detail="ai_unavailable")

    db.add(ChatMessage(user_id=user.id, message=result.reply, sender="ai", created_at=now + timedelta(milliseconds=1)))
    db.commit()

    if result.intent == "log_meal":
        protein, carbs, fats = _macro(result.protein), _macro(result.carbs), _macro(result.fats)
        if protein is None or carbs is None or fats is None:
            return {"reply": result.reply, "intent": result.intent, "status": "need_macros"}
        # Same path as POST /meals: XP, streaks and badges all apply
        logged = log_meal(db, user, protein, carbs, fats, description="Logged via AI coach")
        return {
            "reply": result.reply,
            "intent": result.intent,
            "meal": logged["meal"],
            "gamification": logged["gamification"],
        }

    if result.intent == "progress":
        start = now - timedelta(days=7)
        rows = (
            db.query(MealLog)
            .filter(MealLog.user_id == user.id, MealLog.gym_id == user.gym_id, MealLog.created_at >= start, MealLog.created_at <= now)
            .all()
        )
        return {"reply": result.reply, "intent": result.intent, "averages": weekly_averages(rows, days=7)}

    return {"reply": result.reply, "intent": result.intent}
