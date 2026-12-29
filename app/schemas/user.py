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
    # Leave out (or send solo=true) to sign up without a gym: the member joins the solo league
    gym_id: Optional[int] = None
    solo: bool = False
    display_name: Optional[str] = Field(default=None, max_length=40)


class UserOut(UserBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    total_xp: int
    current_streak: int
    onboarding_completed: bool


GoalType = Literal["fat_loss", "maintenance", "muscle_gain", "recomp"]
FoodStyle = Literal["veg", "egg", "nonveg", "jain"]
MealKey = Literal["breakfast", "lunch", "snack", "dinner"]


class MealTime(BaseModel):
    time: str = Field(pattern=r"^([01]\d|2[0-3]):[0-5]\d$")
    on: bool = True


class OnboardingData(BaseModel):
    gender: Literal["male", "female"]
    age: int = Field(ge=13, le=120)
    height: int = Field(ge=100, le=250)  # cm
    weight: int = Field(ge=30, le=300)  # kg
    goal_type: GoalType
    food_style: Optional[FoodStyle] = None
    meal_times: Optional[dict[MealKey, MealTime]] = None
    display_name: Optional[str] = Field(default=None, max_length=40)
    # The protein target the user picked on the reveal screen (kept within safe limits)
    protein_target: Optional[int] = Field(default=None, ge=1, le=1000)
    # Targets sent by older app versions are accepted but ignored: the server calculates them.
    target_calories: Optional[int] = None
    target_protein: Optional[int] = None
    target_carbs: Optional[int] = None
    target_fats: Optional[int] = None


class SettingsUpdate(BaseModel):
    display_name: Optional[str] = Field(default=None, max_length=40)
    food_style: Optional[FoodStyle] = None
    meal_times: Optional[dict[MealKey, MealTime]] = None
    track_weight: Optional[bool] = None
    board_opt_out: Optional[bool] = None
    goal_type: Optional[GoalType] = None
    # Festival mode: pause the streak for this many days from today (0 turns it off)
    festival_days: Optional[int] = Field(default=None, ge=0, le=7)


class BodyUpdate(BaseModel):
    gender: Optional[Literal["male", "female"]] = None
    age: Optional[int] = Field(default=None, ge=13, le=120)
    height: Optional[int] = Field(default=None, ge=100, le=250)  # cm
    weight: Optional[int] = Field(default=None, ge=30, le=300)  # kg
    # Work the daily targets out again from the new numbers
    recalculate_targets: bool = False


class AvatarIn(BaseModel):
    image: str = Field(min_length=1, max_length=9_000_000)  # base64, with or without a data: prefix


class PasswordChange(BaseModel):
    current_password: str = Field(max_length=128)
    new_password: str = Field(min_length=8, max_length=128)


class AccountDelete(BaseModel):
    password: str = Field(max_length=128)


class TargetsUpdate(BaseModel):
    protein: Optional[int] = Field(default=None, ge=1, le=1000)
    calories: Optional[int] = Field(default=None, ge=1, le=10000)


class GymChange(BaseModel):
    gym_id: int


class CheckinUpdate(BaseModel):
    water_glasses: Optional[int] = Field(default=None, ge=0, le=30)
    energy: Optional[int] = Field(default=None, ge=1, le=5)
    note: Optional[str] = Field(default=None, max_length=120)


class WeightIn(BaseModel):
    kg: float = Field(ge=25, le=350)


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user_id: int
    gym_id: int
    onboarding_completed: bool


class LoginIn(BaseModel):
    email: EmailStr
    password: str
