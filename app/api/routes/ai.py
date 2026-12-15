import logging
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.core.config import settings
from app.core.rate_limit import limiter
from app.models.models import ChatMessage, MealLog, User
from app.schemas.ai import AIRequest, ParseRequest, PhotoRequest, VoiceRequest
from app.services.ai import build_meal_draft, call_openai_with_context
from app.services.ai_logging import MAX_AUDIO_BYTES, MAX_IMAGE_BYTES, decode_b64, parse_photo, parse_text, transcribe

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



# ---------------------------------------------------------------------------
# Log sheet: text, photo and voice drafts (nothing is saved until POST /meals)
# ---------------------------------------------------------------------------

def ai_quota(db: Session, user: User) -> dict:
    """AI logs used this week. Only enforced when the Pro plan is switched on."""
    from app.services.meal_logging import local_day_bounds, local_today
    from app.services.profile import AI_SOURCES

    today = local_today(user)
    start, _ = local_day_bounds(user, today - timedelta(days=today.weekday()))
    used = (
        db.query(MealLog)
        .filter(MealLog.user_id == user.id, MealLog.source.in_(AI_SOURCES), MealLog.created_at >= start)
        .count()
    )
    limit = settings.FREE_AI_LOGS_PER_WEEK
    return {
        "paywall": settings.PAYWALL_ENABLED,
        "used_this_week": used,
        "limit": limit if settings.PAYWALL_ENABLED else None,
        "remaining": max(0, limit - used) if settings.PAYWALL_ENABLED else None,
    }


def _guard(db: Session, user: User, kind: str) -> dict:
    limiter.check(f"ai-min:{user.id}", settings.AI_RATE_LIMIT_PER_MINUTE, 60, "rate_limited")
    limiter.check(f"ai-day:{user.id}", settings.AI_RATE_LIMIT_PER_DAY, 24 * 3600, "daily_limit_reached")
    quota = ai_quota(db, user)
    if kind != "text" and quota["paywall"] and quota["remaining"] == 0:
        raise HTTPException(status_code=402, detail="pro_required")
    return quota


@router.get("/quota")
def get_quota(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return ai_quota(db, user)


@router.post("/parse")
def parse_meal_text(payload: ParseRequest, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    """'2 roti, dal, thoda chawal' -> a draft for the confirm card."""
    quota = _guard(db, user, "text")
    draft = parse_text(payload.text)
    if not draft["items"]:
        raise HTTPException(status_code=422, detail="no_food_found")
    return {**draft, "text": payload.text, "source": "ai", "quota": quota}


@router.post("/photo")
def parse_meal_photo(payload: PhotoRequest, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    quota = _guard(db, user, "photo")
    try:
        raw = decode_b64(payload.image, MAX_IMAGE_BYTES)
        draft = parse_photo(raw, payload.note)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    if draft is None:
        raise HTTPException(status_code=503, detail="ai_unavailable")
    if not draft["items"]:
        raise HTTPException(status_code=422, detail="no_food_found")
    return {**draft, "source": "photo", "quota": quota}


@router.post("/voice")
def parse_meal_voice(payload: VoiceRequest, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    quota = _guard(db, user, "voice")
    try:
        raw = decode_b64(payload.audio, MAX_AUDIO_BYTES)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    text = transcribe(raw, payload.format.lower().strip("."), payload.language)
    if text is None:
        raise HTTPException(status_code=503, detail="ai_unavailable")
    draft = parse_text(text)
    if not draft["items"]:
        raise HTTPException(status_code=422, detail={"code": "no_food_found", "text": text})
    return {**draft, "text": text, "source": "voice", "quota": quota}
