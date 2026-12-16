from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

MAX_MACRO_GRAMS = 1000
MealType = Literal["breakfast", "lunch", "snack", "dinner"]


class MealItemIn(BaseModel):
    """One food in a meal. With a food_id, macros come from the food list and
    quantity is in that food's unit (e.g. 2 roti). Without one, the macros
    given here are used (custom food or AI estimate)."""
    food_id: Optional[str] = Field(default=None, max_length=60)
    name: str = Field(default="Food", max_length=80)
    # Up to 2000 so AI items in grams or ml ("150 g rice") save instead of failing with 422
    quantity: float = Field(default=1, gt=0, le=2000)
    unit: Optional[str] = Field(default=None, max_length=20)

    @field_validator("quantity", mode="before")
    @classmethod
    def _quantity(cls, v):
        # A missing or broken number from an AI draft means one serving, not a failed save
        try:
            q = float(v)
        except (TypeError, ValueError):
            return 1
        return 1 if q != q else q  # NaN

    @field_validator("name", mode="before")
    @classmethod
    def _name(cls, v):
        # AI names can be long or missing; trim instead of rejecting the whole meal
        return (str(v).strip() or "Food")[:80] if v is not None else "Food"

    @field_validator("unit", mode="before")
    @classmethod
    def _unit(cls, v):
        return str(v).strip()[:20] or None if v is not None else None
    protein: Optional[float] = Field(default=None, ge=0, le=MAX_MACRO_GRAMS)
    carbs: Optional[float] = Field(default=None, ge=0, le=MAX_MACRO_GRAMS)
    fats: Optional[float] = Field(default=None, ge=0, le=MAX_MACRO_GRAMS)


class MealCreate(BaseModel):
    # Required unless items are given
    protein: Optional[int] = Field(default=None, ge=0, le=MAX_MACRO_GRAMS)
    carbs: Optional[int] = Field(default=None, ge=0, le=MAX_MACRO_GRAMS)
    fats: Optional[int] = Field(default=None, ge=0, le=MAX_MACRO_GRAMS)
    # Ignored: calories are always calculated from macros. Kept for older app versions.
    calories: Optional[int] = Field(default=None, ge=0)
    description: Optional[str] = Field(default=None, max_length=500)
    items: Optional[list[MealItemIn]] = Field(default=None, max_length=30)
    meal_type: Optional[MealType] = None
    # When it was eaten: any time from the start of yesterday until now. Defaults to now.
    eaten_at: Optional[datetime] = None
    source: Optional[Literal["manual", "food", "ai", "photo", "voice", "repeat", "favorite"]] = None

    @model_validator(mode="after")
    def _macros_or_items(self):
        if not self.items and any(v is None for v in (self.protein, self.carbs, self.fats)):
            raise ValueError("Give protein, carbs and fats, or a list of items")
        return self


class MealUpdate(BaseModel):
    protein: Optional[int] = Field(default=None, ge=0, le=MAX_MACRO_GRAMS)
    carbs: Optional[int] = Field(default=None, ge=0, le=MAX_MACRO_GRAMS)
    fats: Optional[int] = Field(default=None, ge=0, le=MAX_MACRO_GRAMS)
    description: Optional[str] = Field(default=None, max_length=500)
    items: Optional[list[MealItemIn]] = Field(default=None, max_length=30)
    meal_type: Optional[MealType] = None
    eaten_at: Optional[datetime] = None


class RepeatMeal(BaseModel):
    meal_type: Optional[MealType] = None
    eaten_at: Optional[datetime] = None


class SavedMealCreate(BaseModel):
    """Save a favourite, either from a logged meal or from items/macros."""
    meal_id: Optional[int] = None
    name: Optional[str] = Field(default=None, max_length=120)
    items: Optional[list[MealItemIn]] = Field(default=None, max_length=30)
    protein: Optional[int] = Field(default=None, ge=0, le=MAX_MACRO_GRAMS)
    carbs: Optional[int] = Field(default=None, ge=0, le=MAX_MACRO_GRAMS)
    fats: Optional[int] = Field(default=None, ge=0, le=MAX_MACRO_GRAMS)
    meal_type: Optional[MealType] = None


class MealItemOut(BaseModel):
    food_id: Optional[str] = None
    name: str
    quantity: float
    unit: Optional[str] = None
    protein: int
    carbs: int
    fats: int
    calories: int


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
    meal_type: Optional[str] = None
    items: Optional[list[MealItemOut]] = None
    source: Optional[str] = None
    created_at: datetime
