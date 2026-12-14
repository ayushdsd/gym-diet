import json
import os
import re
from typing import Optional, Tuple
from datetime import datetime, timezone
from openai import OpenAI, APIError, RateLimitError, APIConnectionError
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.core.config import settings
from app.schemas.ai import AIItem, AIResult


RESPONSE_FORMAT = """Respond ONLY with a JSON object:
{"intent": "log_meal" | "suggestion" | "progress" | "question",
 "items": [{"name": string, "quantity": number, "unit": string, "protein": number, "carbs": number, "fats": number}],
 "meal_type": "breakfast" | "lunch" | "snack" | "dinner" | null,
 "reply": string}

Rules:
- intent is "log_meal" ONLY when the user says they ate or drank something, or asks you to log it
  (e.g. "2 roti, dal, thoda chawal", "had 3 eggs", "lunch mein rajma chawal khaya", "log a whey shake").
  Questions like "how much protein in paneer?" are "question", never "log_meal".
- The user may write in English, Hindi or Hinglish. Split the meal into separate foods.
  Use common Indian names in "name" (roti, dal, chawal/rice, paneer bhurji, chole, egg, whey...).
- quantity is a number. "thoda"/"half" = 0.5, "ek" = 1, "do" = 2. Default 1.
- unit is the household unit: roti, katori (bowl), plate, piece, glass, scoop, egg, slice, or "g"/"ml" when the user gives weight.
  Assume Indian home portions: 1 katori = 150 g cooked, 1 roti = 40 g, 1 plate rice = 2 katori.
- protein/carbs/fats are your best estimate in grams for the WHOLE quantity of that item.
- items is [] unless intent is "log_meal".
- meal_type: from the message if stated, else null.
- reply: one or two short, friendly sentences. For log_meal, list what you understood and ask them to check and tap Log.
  Never claim the meal is already saved."""

SYSTEM_PROMPT = "You are a certified Indian fitness diet assistant. Keep replies short. Never give medical diagnosis.\n" + RESPONSE_FORMAT


def _extract_json(text: str) -> Optional[str]:
    m = re.search(r"\{.*\}", text, re.S)
    return m.group(0) if m else None


def parse_ai_result(text: str) -> Optional[AIResult]:
    raw = text
    try:
        data = json.loads(raw)
    except Exception:
        snippet = _extract_json(raw)
        if not snippet:
            return None
        try:
            data = json.loads(snippet)
        except Exception:
            return None
    try:
        return AIResult(**data)
    except Exception:
        return None


def _invoke_chat(client: OpenAI, message: str, model: str, json_mode: bool) -> str:
    if json_mode:
        chat = client.chat.completions.create(
            model=model,
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": message},
            ],
            temperature=0.2,
            response_format={"type": "json_object"},
        )
    else:
        chat = client.chat.completions.create(
            model=model,
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": message},
            ],
            temperature=0.2,
        )
    return chat.choices[0].message.content or ""


def build_enhanced_system_prompt(user, db: Session) -> str:
    """Build personalized system prompt with user context"""
    from app.models.models import MealLog
    from app.services.level_system import calculate_level
    from app.services.meal_logging import get_user_targets, local_day_bounds, local_today

    from zoneinfo import ZoneInfo
    from app.services.timezone_utils import get_user_timezone

    local_now = datetime.now(timezone.utc).astimezone(ZoneInfo(get_user_timezone(user))).strftime("%A %H:%M")
    level = calculate_level(user.total_xp or 0)
    targets = get_user_targets(user)

    # Today's progress in the user's local day
    start, end = local_day_bounds(user, local_today(user))
    meals = db.query(MealLog)\
        .filter(MealLog.user_id == user.id, MealLog.created_at >= start, MealLog.created_at < end)\
        .all()
    
    if meals:
        total_protein = sum(m.protein for m in meals)
        total_carbs = sum(m.carbs for m in meals)
        total_fats = sum(m.fats for m in meals)
        
        protein_pct = total_protein / targets["protein"] * 100
        carbs_pct = total_carbs / targets["carbs"] * 100
        fats_pct = total_fats / targets["fats"] * 100

        progress = f"""TODAY'S PROGRESS:
- Meals logged: {len(meals)}
- Protein: {total_protein}g / {targets["protein"]}g ({protein_pct:.0f}%)
- Carbs: {total_carbs}g / {targets["carbs"]}g ({carbs_pct:.0f}%)
- Fats: {total_fats}g / {targets["fats"]}g ({fats_pct:.0f}%)"""
    else:
        progress = "TODAY'S PROGRESS:\n- No meals logged yet"
    
    return f"""You are a certified Indian fitness diet assistant.

USER PROFILE:
- Goal: {user.goal_type or 'Not set'}
- Daily Targets: {targets["protein"]}g protein, {targets["carbs"]}g carbs, {targets["fats"]}g fats
- Level: {level}
- Current Streak: {user.current_streak} days
- Highest Streak: {user.highest_streak} days

{progress}

Current local time: {local_now}

Keep replies short and motivating. Never give medical diagnosis.
""" + RESPONSE_FORMAT


def get_conversation_context(user_id: int, db: Session, limit: int = 5) -> list:
    """Get recent conversation history"""
    from app.models.models import ChatMessage
    
    messages = db.query(ChatMessage)\
        .filter(ChatMessage.user_id == user_id)\
        .order_by(ChatMessage.created_at.desc())\
        .limit(limit)\
        .all()
    
    # Reverse to get chronological order
    messages.reverse()
    
    context = []
    for msg in messages:
        role = "user" if msg.sender == "user" else "assistant"
        context.append({"role": role, "content": msg.message})
    
    return context


def call_openai_with_context(
    message: str, 
    user, 
    db: Session, 
    max_retries: int = 2
) -> Tuple[Optional[AIResult], Optional[str]]:
    """Call OpenAI with enhanced context (conversation history + user profile)"""
    
    if not settings.OPENAI_API_KEY:
        return None, "OPENAI_API_KEY is not set"
    client = OpenAI(api_key=settings.OPENAI_API_KEY, timeout=30.0)
    model = settings.OPENAI_MODEL
    
    # Build enhanced system prompt
    system_prompt = build_enhanced_system_prompt(user, db)
    
    # Get conversation history
    conversation_history = get_conversation_context(user.id, db, limit=5)
    
    # Build messages array
    messages = [{"role": "system", "content": system_prompt}]
    messages.extend(conversation_history)
    messages.append({"role": "user", "content": message})
    
    last_error: Optional[str] = None
    
    for _ in range(max_retries + 1):
        try:
            chat = client.chat.completions.create(
                model=model,
                messages=messages,
                temperature=0.2,
                response_format={"type": "json_object"},
                max_tokens=700
            )
            
            content = chat.choices[0].message.content or ""
            result = parse_ai_result(content)
            
            if result:
                return result, None
                
        except (RateLimitError, APIConnectionError, APIError) as e:
            last_error = getattr(e, "message", str(e))
            continue
        except Exception as e:
            last_error = str(e)
            continue
    
    return None, last_error


def build_meal_draft(result: AIResult) -> dict:
    """
    Turn the model's items into a meal draft the user confirms before saving.
    Foods we know use our food list (so "2 roti" is always the same numbers);
    anything else keeps the model's estimate.
    """
    from app.services.foods import (
        describe_items, find_food, item_from_food, normalize_items, parse_quantity, servings_for, sum_items,
    )

    raw = list(result.items)
    if not raw and None not in (result.protein, result.carbs, result.fats):
        raw = [AIItem(name="Meal", quantity=1, unit="serving", protein=result.protein, carbs=result.carbs, fats=result.fats)]

    items = []
    for it in raw[:15]:
        qty = parse_quantity(it.quantity)
        if qty <= 0:
            continue
        food = find_food(it.name)
        if food:
            entry = item_from_food(food, servings_for(food, qty, it.unit))
            entry["matched"] = True
            items.append(entry)
            continue
        if None in (it.protein, it.carbs, it.fats):
            continue
        custom = normalize_items([{
            "food_id": None, "name": it.name.strip().capitalize()[:80], "quantity": qty,
            "unit": it.unit or "serving", "protein": it.protein, "carbs": it.carbs, "fats": it.fats,
        }])
        for c in custom:
            c["matched"] = False
            items.append(c)

    meal_type = result.meal_type if result.meal_type in ("breakfast", "lunch", "snack", "dinner") else None
    return {
        "items": items,
        "totals": sum_items(items),
        "meal_type": meal_type,
        "description": describe_items(items) if items else None,
    }
