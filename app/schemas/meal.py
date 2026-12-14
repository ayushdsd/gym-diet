from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field

MAX_MACRO_GRAMS = 1000


class MealCreate(BaseModel):
    protein: int = Field(ge=0, le=MAX_MACRO_GRAMS)
    carbs: int = Field(ge=0, le=MAX_MACRO_GRAMS)
    fats: int = Field(ge=0, le=MAX_MACRO_GRAMS)
    # Ignored: calories are always calculated from macros. Kept for older app versions.
    calories: Optional[int] = Field(default=None, ge=0)
    description: Optional[str] = Field(default=None, max_length=500)


class MealOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    gym_id: int
    protein: int
    carbs: int
    fats: int
    calories: int
    description: Optional[str] = None
    created_at: datetime
