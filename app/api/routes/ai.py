import logging
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.core.config import settings
from app.core.rate_limit import limiter
from app.models.models import ChatMessage, User
from app.schemas.ai import AIRequest
from app.services.ai import build_meal_draft, call_openai_with_context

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
        # Nothing is saved yet: the app shows the items for the user to check,
        # then saves them with POST /meals (source="ai").
        draft = build_meal_draft(result)
        if not draft["items"]:
            return {"reply": result.reply, "intent": result.intent, "status": "need_details"}
        return {"reply": result.reply, "intent": result.intent, "draft": draft}

    if result.intent == "progress":
        from app.api.routes.meals import get_weekly_averages

        return {"reply": result.reply, "intent": result.intent, "averages": get_weekly_averages(db, user)["averages"]}

    return {"reply": result.reply, "intent": result.intent}
