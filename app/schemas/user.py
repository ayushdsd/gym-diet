from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class UserBase(BaseModel):
    email: EmailStr
    gym_id: int
    role: str = "member"


class UserCreate(BaseModel):
    """Public registration. Role is NOT accepted here: every new account is a member."""
    model_config = ConfigDict(extra="ignore")

    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    gym_id: int


class UserOut(UserBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    total_xp: int
    current_streak: int
    onboarding_completed: bool


class OnboardingData(BaseModel):
    gender: Literal["male", "female"]
    age: int = Field(ge=13, le=120)
    height: int = Field(ge=100, le=250)  # cm
    weight: int = Field(ge=30, le=300)  # kg
    goal_type: Literal["fat_loss", "maintenance", "muscle_gain"]
    # Targets sent by older app versions are accepted but ignored: the server calculates them.
    target_calories: Optional[int] = None
    target_protein: Optional[int] = None
    target_carbs: Optional[int] = None
    target_fats: Optional[int] = None


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user_id: int
    gym_id: int
    onboarding_completed: bool


class LoginIn(BaseModel):
    email: EmailStr
    password: str
