"""Fixes for v1.4.1: current OpenAI models, photo logging, and first-meal saves."""
import json
from types import SimpleNamespace

import pytest

from app.core.config import settings
from app.schemas.ai import AIResult
from app.services.ai import build_meal_draft, chat_completion
from tests.test_launch_design import JPEG, b64
from tests.test_security_and_meal_fixes import auth, client, db, gym, make_user  # noqa: F401


class Recorder:
    def __init__(self, replies):
        self.calls = []
        outer = self

        class _C:
            def create(self, **kw):
                outer.calls.append(kw)
                r = replies.pop(0)
                if isinstance(r, Exception):
                    raise r
                return SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(content=r))])

        self.chat = SimpleNamespace(completions=_C())


def test_default_models_are_current():
    assert settings.OPENAI_MODEL == "gpt-5.6-luna"
    assert settings.OPENAI_VISION_MODEL == "gpt-5.6-luna"


def test_reasoning_model_gets_new_parameters():
    rec = Recorder(['{"ok": 1}'])
    assert chat_completion(rec, "gpt-5.6-luna", [{"role": "user", "content": "hi"}]) == '{"ok": 1}'
    kw = rec.calls[0]
    assert "temperature" not in kw and "max_tokens" not in kw
    assert kw["max_completion_tokens"] >= 2000 and kw["reasoning_effort"] == "low"


def test_old_model_keeps_old_parameters():
    rec = Recorder(["{}"])
    chat_completion(rec, "gpt-4o-mini", [{"role": "user", "content": "hi"}])
    assert rec.calls[0]["max_tokens"] == 700 and rec.calls[0]["temperature"] == 0.2


def test_falls_back_when_model_is_refused(monkeypatch):
    monkeypatch.setattr(settings, "OPENAI_FALLBACK_MODEL", "gpt-5.4-mini")
    rec = Recorder([RuntimeError("model_not_found"), '{"x": 2}'])
    assert chat_completion(rec, "gpt-9", [{"role": "user", "content": "hi"}]) == '{"x": 2}'
    assert [c["model"] for c in rec.calls] == ["gpt-9", "gpt-5.4-mini"]


def test_photo_uses_items_even_if_model_says_question(client, db, gym, monkeypatch):
    reply = {
        "intent": "question",
        "items": [{"name": "roti", "quantity": 2, "unit": "roti", "protein": 6, "carbs": 36, "fats": 2}],
        "meal_type": None,
        "reply": "Looks like 2 roti.",
    }
    rec = Recorder([json.dumps(reply)])
    monkeypatch.setattr("app.services.ai_logging._client", lambda: rec)
    u = make_user(db, gym)
    r = client.post("/ai/photo", json={"image": b64(JPEG)}, headers=auth(u))
    assert r.status_code == 200, r.text
    assert r.json()["items"][0]["food_id"] == "roti"
    sent = rec.calls[0]
    assert sent["model"] == settings.OPENAI_VISION_MODEL
    assert sent["messages"][1]["content"][1]["image_url"]["detail"] == "high"


def test_unknown_food_in_grams_becomes_one_serving():
    res = AIResult(intent="log_meal", items=[{"name": "Grandma special bake", "quantity": 150, "unit": "g", "protein": 8, "carbs": 30, "fats": 5}], reply="ok")
    item = build_meal_draft(res)["items"][0]
    assert item["quantity"] == 1 and item["unit"] == "150 g" and item["protein"] == 8


def test_first_meal_with_grams_and_long_unit_saves(client, db, gym):
    u = make_user(db, gym)
    items = [
        {"food_id": None, "name": "x" * 120, "quantity": 150, "unit": "g", "protein": 8, "carbs": 30, "fats": 5},
        {"food_id": None, "name": "Dal", "quantity": 1, "unit": "katori (150 g cooked)", "protein": 7, "carbs": 18, "fats": 4},
    ]
    r = client.post("/meals", json={"items": items, "source": "ai", "meal_type": "lunch", "eaten_at": None}, headers=auth(u))
    assert r.status_code == 201, r.text


def test_missing_quantity_counts_as_one(client, db, gym):
    u = make_user(db, gym)
    items = [{"food_id": "roti", "name": "Roti", "quantity": None, "unit": "roti"}]
    r = client.post("/meals", json={"items": items, "source": "ai", "meal_type": "lunch"}, headers=auth(u))
    assert r.status_code == 201, r.text
    assert r.json()["meal"]["items"][0]["quantity"] == 1


def test_validation_errors_are_logged_without_values(client, db, gym, caplog):
    u = make_user(db, gym)
    with caplog.at_level("WARNING"):
        r = client.post("/meals", json={"items": [{"name": "x", "quantity": 5000}], "meal_type": "brunch"}, headers=auth(u))
    assert r.status_code == 422
    line = next(m for m in caplog.messages if m.startswith("422 on POST /meals"))
    assert "meal_type" in line and "brunch" not in line
