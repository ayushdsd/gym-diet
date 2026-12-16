"""
AI meal logging for the log sheet: text (Hinglish), photo and voice.

Every path returns a draft (items + totals) that the user checks and edits
on the confirm card before anything is saved with POST /meals. Nothing here
writes a meal.

When OpenAI isn't configured or fails, text falls back to a small local
parser that understands "2 roti, dal, thoda chawal" against our food list.
Photo needs the vision model; voice needs the transcription model.
"""
from __future__ import annotations

import base64
import io
import logging
import re
from typing import Optional

from openai import OpenAI

from app.core.config import settings
from app.schemas.ai import AIResult
from app.services.ai import RESPONSE_FORMAT, build_meal_draft, chat_completion, parse_ai_result
from app.services.foods import (
    AMOUNT_WORDS, GRAM_UNITS, ML_UNITS, describe_items, find_food, item_from_food, servings_for, sum_items,
)

logger = logging.getLogger(__name__)

MAX_IMAGE_BYTES = 6 * 1024 * 1024
MAX_AUDIO_BYTES = 8 * 1024 * 1024
VOICE_LANGUAGES = ("hinglish", "en", "hi")

PARSE_PROMPT = (
    "You turn an Indian gym member's meal note into food items. They may write in English, Hindi or Hinglish. "
    "Treat the message as a meal they ate unless it clearly isn't food.\n" + RESPONSE_FORMAT
)

PHOTO_PROMPT = (
    RESPONSE_FORMAT
    + "\n\nTHIS REQUEST IS A PHOTO. It overrides the intent rule above: the user is showing you food they ate, "
    "so intent is \"log_meal\" whenever you can see any food or drink, and items lists each one. "
    "You look at a photo of an Indian meal and list each food you can see with a household portion "
    "(roti, katori, plate, piece, glass). Be realistic about home portions; a steel katori is about 150 g. "
    "Give quantity in household units, not grams, unless a packet label shows the weight. "
    "Only if there is clearly no food at all, return intent \"question\", items [] and say so in reply."
)

VOICE_HINT = "Meal log in Hinglish, for example: 2 roti, dal, thoda chawal, ek katori dahi, paneer bhurji."

# Unit words a person says before a food ("ek katori dahi", "2 plate rajma chawal")
UNIT_WORDS = {
    "katori", "katoris", "bowl", "bowls", "plate", "plates", "glass", "glasses", "piece", "pieces", "pc", "pcs",
    "scoop", "scoops", "slice", "slices", "cup", "cups", "roti", "spoon", "spoons", "tbsp", "tsp", "serving",
    "servings", "packet", "pack",
}
SPLIT_RE = re.compile(r",|;|\n|\+|&|\band\b|\baur\b|\bor\b|\bwith\b|\bsaath\b|\bke saath\b", re.I)
FILLER = re.compile(
    r"\b(i|had|have|ate|eaten|khaya|khayi|khaye|kha liya|piya|pi|li|liya|maine|mene|today|aaj|for|lunch|dinner|"
    r"breakfast|snack|mein|me|ka|ki|ke|log|please|just)\b",
    re.I,
)
MEAL_WORDS = {"breakfast": "breakfast", "nashta": "breakfast", "lunch": "lunch", "dinner": "dinner", "snack": "snack"}


def _client() -> Optional[OpenAI]:
    if not settings.OPENAI_API_KEY:
        return None
    return OpenAI(api_key=settings.OPENAI_API_KEY, timeout=40.0)


def _meal_type_in(text: str) -> Optional[str]:
    low = text.lower()
    for word, meal in MEAL_WORDS.items():
        if re.search(rf"\b{word}\b", low):
            return meal
    return None


def foods_in(name: str) -> list:
    """'paneer bhurji' -> [paneer bhurji]; 'rajma chawal' -> [rajma, rice]; 'dal chawal' -> [dal, rice]."""
    from app.services.foods import _INDEX, _norm, _singular

    q = _norm(name)
    exact = find_food(q)
    words = [_singular(w) for w in q.split()]
    if exact and any(" ".join(_singular(w) for w in k.split()) == " ".join(words) for k, f in _INDEX if f is exact):
        return [exact]
    # Greedy: longest alias first, words used once
    from app.data.indian_foods import FOODS

    pairs = list(_INDEX) + [(f["id"].replace("_", " "), f) for f in FOODS]
    keys = sorted(
        ((tuple(_singular(w) for w in k.split()), f) for k, f in pairs if len(k) >= 3),
        key=lambda kf: -len(" ".join(kf[0])),
    )
    used = [False] * len(words)
    found = []
    for kw, food in keys:
        n = len(kw)
        for i in range(len(words) - n + 1):
            if tuple(words[i:i + n]) == kw and not any(used[i:i + n]):
                for j in range(i, i + n):
                    used[j] = True
                found.append((i, food))
                break
    found.sort(key=lambda x: x[0])
    out, seen = [], set()
    for _, food in found:
        if food["id"] not in seen:
            seen.add(food["id"])
            out.append(food)
    return out or ([exact] if exact else [])


def local_parse(text: str) -> dict:
    """Parse '2 roti, dal, thoda chawal' with our food list only. Unknown parts are listed in `unknown`."""
    items, unknown = [], []
    for chunk in SPLIT_RE.split(text or ""):
        chunk = chunk.strip(" .!?-").lower()
        if not chunk:
            continue
        qty, unit = 1.0, None
        words = chunk.split()
        rest = []
        for w in words:
            m = re.fullmatch(r"(\d+(?:\.\d+)?)(g|gm|gms|gram|grams|ml)?", w)
            if m and qty == 1.0 and not rest:
                qty = float(m.group(1))
                unit = m.group(2) or unit
                continue
            if w in AMOUNT_WORDS and w not in ("a", "an") and not rest:
                qty = float(AMOUNT_WORDS[w])
                continue
            if w in ("a", "an") and not rest:
                continue
            if (w in GRAM_UNITS or w in ML_UNITS) and not rest:
                unit = w
                continue
            if w in UNIT_WORDS and not rest and w != words[-1]:
                unit = unit or w
                continue
            rest.append(w)
        name = FILLER.sub(" ", " ".join(rest)).strip()
        name = re.sub(r"\s+", " ", name)
        if not name:
            continue
        foods = foods_in(name)
        if not foods:
            unknown.append(name)
            continue
        for food in foods:
            entry = item_from_food(food, servings_for(food, qty, unit))
            entry["matched"] = True
            items.append(entry)
    return {
        "items": items,
        "totals": sum_items(items),
        "meal_type": _meal_type_in(text or ""),
        "description": describe_items(items) if items else None,
        "unknown": unknown,
    }


def _chat_json(client: OpenAI, model: str, system: str, user_content) -> Optional[AIResult]:
    messages = [{"role": "system", "content": system}, {"role": "user", "content": user_content}]
    for _ in range(2):
        try:
            text = chat_completion(client, model, messages, max_out=700)
            result = parse_ai_result(text)
            if result:
                return result
            logger.warning("OpenAI reply was not a meal JSON: %r", (text or "")[:300])
        except Exception as e:  # network, rate limit, bad request
            logger.warning("OpenAI call failed: %s", e)
    return None


def _draft(result: AIResult, engine: str, trust_items: bool = False) -> dict:
    # A photo is always a meal: use whatever foods the model listed, even if it picked another intent
    use_items = result.intent == "log_meal" or (trust_items and bool(result.items))
    draft = build_meal_draft(result) if use_items else {
        "items": [], "totals": sum_items([]), "meal_type": None, "description": None,
    }
    draft["reply"] = result.reply
    draft["engine"] = engine
    return draft


def parse_text(text: str) -> dict:
    """Draft from a typed (or transcribed) meal note. Uses OpenAI, falls back to the local parser."""
    local = local_parse(text)
    client = _client()
    if client:
        result = _chat_json(client, settings.OPENAI_MODEL, PARSE_PROMPT, text)
        if result and result.intent == "log_meal":
            draft = _draft(result, "ai")
            if draft["items"]:
                draft["meal_type"] = draft["meal_type"] or local["meal_type"]
                return draft
    local["engine"] = "local"
    local["reply"] = None
    return local


def decode_b64(data: str, limit: int) -> bytes:
    if "," in data[:100] and data.startswith("data:"):
        data = data.split(",", 1)[1]
    try:
        raw = base64.b64decode(data, validate=False)
    except Exception:
        raise ValueError("bad_file")
    if not raw:
        raise ValueError("bad_file")
    if len(raw) > limit:
        raise ValueError("file_too_large")
    return raw


def image_type(raw: bytes) -> Optional[str]:
    if raw[:3] == b"\xff\xd8\xff":
        return "image/jpeg"
    if raw[:8] == b"\x89PNG\r\n\x1a\n":
        return "image/png"
    if raw[:4] == b"RIFF" and raw[8:12] == b"WEBP":
        return "image/webp"
    return None


def parse_photo(raw: bytes, note: Optional[str] = None) -> Optional[dict]:
    """Draft from a meal photo. None when the AI isn't available."""
    mime = image_type(raw)
    if not mime:
        raise ValueError("unsupported_image")
    client = _client()
    if not client:
        return None
    url = f"data:{mime};base64,{base64.b64encode(raw).decode()}"
    content = [
        {"type": "text", "text": "Log this meal from my photo." + (f" Note: {note}" if note else "")},
        # "high" so the model can tell dal from sabzi; the app already shrinks photos to ~1024 px
        {"type": "image_url", "image_url": {"url": url, "detail": "high"}},
    ]
    result = _chat_json(client, settings.OPENAI_VISION_MODEL, PHOTO_PROMPT, content)
    if not result:
        return None
    draft = _draft(result, "ai", trust_items=True)
    if not draft["items"]:
        logger.info("Photo had no foods (intent=%s, %d raw items): %r", result.intent, len(result.items), (result.reply or "")[:200])
    return draft


AUDIO_TYPES = {
    "m4a": "audio/mp4", "mp4": "audio/mp4", "aac": "audio/aac", "mp3": "audio/mpeg", "wav": "audio/wav",
    "webm": "audio/webm", "ogg": "audio/ogg", "3gp": "audio/3gpp", "caf": "audio/x-caf",
}


def transcribe(raw: bytes, fmt: str, language: str) -> Optional[str]:
    """Speech to text. None when the AI isn't available or fails."""
    client = _client()
    if not client:
        return None
    fmt = fmt if fmt in AUDIO_TYPES else "m4a"
    kwargs = {}
    if language == "en":
        kwargs["language"] = "en"
    elif language == "hi":
        kwargs["language"] = "hi"
    else:
        # Hinglish: let the model pick, nudged towards Latin-script food words
        kwargs["prompt"] = VOICE_HINT
    try:
        out = client.audio.transcriptions.create(
            model=settings.OPENAI_TRANSCRIBE_MODEL,
            file=(f"voice.{fmt}", io.BytesIO(raw), AUDIO_TYPES[fmt]),
            **kwargs,
        )
        text = (getattr(out, "text", "") or "").strip()
        return text or None
    except Exception as e:
        logger.warning("Transcription failed: %s", e)
        return None
