from typing import Literal, Optional, Union

from pydantic import BaseModel, Field


class AIRequest(BaseModel):
    message: str = Field(min_length=1, max_length=1000)


class AIItem(BaseModel):
    name: str = "Food"
    quantity: Union[float, str, None] = 1
    unit: Optional[str] = None
    # The model's estimate for the whole quantity; used when the food isn't in our list
    protein: Optional[float] = None
    carbs: Optional[float] = None
    fats: Optional[float] = None


class AIResult(BaseModel):
    intent: Literal["log_meal", "suggestion", "progress", "question"]
    items: list[AIItem] = Field(default_factory=list)
    meal_type: Optional[str] = None
    # Older single-number format, still accepted
    protein: Optional[int] = None
    carbs: Optional[int] = None
    fats: Optional[int] = None
    reply: str


class ParseRequest(BaseModel):
    text: str = Field(min_length=1, max_length=500)


class PhotoRequest(BaseModel):
    # Base64 JPEG/PNG/WebP (the app resizes to ~1024 px first)
    image: str = Field(min_length=16, max_length=9_000_000)
    note: Optional[str] = Field(default=None, max_length=200)


class VoiceRequest(BaseModel):
    # Base64 audio recorded by the app (m4a on Android and iOS, webm on web)
    audio: str = Field(min_length=16, max_length=11_000_000)
    format: str = Field(default="m4a", max_length=8)
    language: Literal["hinglish", "en", "hi"] = "hinglish"
