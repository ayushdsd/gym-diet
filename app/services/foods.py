"""
Food lookup and meal item maths.

Matching is deliberately simple: normalise the text (lower case, drop
plurals and punctuation) and compare it with each food's name and aliases.
Good enough for "2 roti", "dal", "thoda chawal", "paneer bhurji".
"""
from __future__ import annotations

import re
from typing import Iterable, Optional

from app.data.indian_foods import FOODS, FOODS_BY_ID, Food

GRAM_UNITS = {"g", "gm", "gms", "gram", "grams", "gr"}
ML_UNITS = {"ml", "millilitre", "milliliter"}

# Hinglish amount words the model might pass through as a quantity
AMOUNT_WORDS = {
    "thoda": 0.5, "thodi": 0.5, "thora": 0.5, "half": 0.5, "aadha": 0.5, "adha": 0.5,
    "ek": 1, "one": 1, "a": 1, "an": 1, "do": 2, "two": 2, "teen": 3, "three": 3,
    "char": 4, "four": 4, "paanch": 5, "five": 5, "zyada": 1.5, "jyada": 1.5,
}


def _norm(text: str) -> str:
    text = text.lower().strip()
    text = re.sub(r"[^a-z0-9 ]+", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def _singular(word: str) -> str:
    for suffix in ("iyan", "es", "s"):
        if word.endswith(suffix) and len(word) > len(suffix) + 2:
            return word[: -len(suffix)]
    return word


def _keys(food: Food) -> list[str]:
    return [_norm(food["name"])] + [_norm(a) for a in food["aliases"]]


_INDEX: list[tuple[str, Food]] = [(k, f) for f in FOODS for k in _keys(f)]


def find_food(name: str) -> Optional[Food]:
    """Best match for a food name, or None."""
    q = _norm(name)
    if not q:
        return None
    if q in FOODS_BY_ID:
        return FOODS_BY_ID[q]
    q_singular = " ".join(_singular(w) for w in q.split())
    for candidate in (q, q_singular):
        for key, food in _INDEX:
            if key == candidate:
                return food
    # Longest alias contained in the text ("2 plate chicken biryani" -> chicken biryani)
    best: tuple[int, Optional[Food]] = (0, None)
    padded = f" {q_singular} "
    for key, food in _INDEX:
        k = " ".join(_singular(w) for w in key.split())
        if len(k) >= 3 and f" {k} " in padded and len(k) > best[0]:
            best = (len(k), food)
    return best[1]


def search_foods(query: str, limit: int = 20) -> list[Food]:
    q = _norm(query)
    if not q:
        return FOODS[:limit]
    starts, contains = [], []
    seen = set()
    for key, food in _INDEX:
        if food["id"] in seen:
            continue
        if key.startswith(q) or any(w.startswith(q) for w in key.split()):
            starts.append(food)
            seen.add(food["id"])
    for key, food in _INDEX:
        if food["id"] not in seen and q in key:
            contains.append(food)
            seen.add(food["id"])
    return (starts + contains)[:limit]


def servings_for(food: Food, quantity: float, unit: Optional[str]) -> float:
    """How many of the food's servings a quantity is. "200 g paneer" -> 2.0."""
    u = _norm(unit or "")
    if u in GRAM_UNITS or u in ML_UNITS:
        return quantity / food["grams"] if food["grams"] else quantity
    return quantity


def parse_quantity(value) -> float:
    if value is None:
        return 1.0
    if isinstance(value, (int, float)):
        return float(value)
    s = _norm(str(value))
    if s in AMOUNT_WORDS:
        return float(AMOUNT_WORDS[s])
    m = re.match(r"^(\d+(?:\.\d+)?)", s)
    if m:
        return float(m.group(1))
    if "/" in str(value):
        try:
            a, b = str(value).split("/", 1)
            return float(a) / float(b)
        except (ValueError, ZeroDivisionError):
            pass
    return 1.0


def item_from_food(food: Food, servings: float) -> dict:
    servings = max(0.0, round(servings, 2))
    p = round(food["protein"] * servings)
    c = round(food["carbs"] * servings)
    f = round(food["fats"] * servings)
    return {
        "food_id": food["id"],
        "name": food["name"],
        "quantity": servings,
        "unit": food["unit"],
        "protein": p,
        "carbs": c,
        "fats": f,
        "calories": p * 4 + c * 4 + f * 9,
    }


def normalize_items(items: Iterable[dict]) -> list[dict]:
    """
    Clean meal items. Items with a known food_id get their macros from the
    food list (quantity is in that food's servings); custom items keep the
    macros they were given.
    """
    out = []
    for it in items:
        food = FOODS_BY_ID.get(it.get("food_id") or "")
        qty = float(it.get("quantity") or 0)
        if qty <= 0:
            continue
        if food:
            item = item_from_food(food, qty)
        else:
            p, c, f = (max(0, int(round(float(it.get(k) or 0)))) for k in ("protein", "carbs", "fats"))
            item = {
                "food_id": None,
                "name": (it.get("name") or "Food")[:80],
                "quantity": round(qty, 2),
                "unit": (it.get("unit") or "serving")[:20],
                "protein": p,
                "carbs": c,
                "fats": f,
                "calories": p * 4 + c * 4 + f * 9,
            }
        out.append(item)
    return out


def sum_items(items: Iterable[dict]) -> dict:
    t = {"protein": 0, "carbs": 0, "fats": 0}
    for it in items:
        for k in t:
            t[k] += int(it.get(k) or 0)
    t["calories"] = t["protein"] * 4 + t["carbs"] * 4 + t["fats"] * 9
    return t


def _fmt_qty(q: float) -> str:
    if q == 0.5:
        return "½"
    return str(int(q)) if float(q).is_integer() else f"{q:g}"


def short_name(name: str) -> str:
    """'Chai with milk and sugar' -> 'Chai', 'Dal (toor / moong)' -> 'Dal', 'Roti / chapati' -> 'Roti'."""
    return name.split(" (")[0].split(" / ")[0].split(" with ")[0].strip()


def describe_items(items: Iterable[dict]) -> str:
    """'2 Roti, Dal, ½ Steamed rice' -> short text for the meal list."""
    parts = []
    for it in items:
        name = short_name(it["name"])
        q = it["quantity"]
        parts.append(name if q == 1 else f"{_fmt_qty(q)} {name}")
    text = ", ".join(parts)
    return text[:500]
