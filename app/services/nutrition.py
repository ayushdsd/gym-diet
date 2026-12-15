from typing import Optional, Iterable, Dict
from math import floor


def compute_calories(protein: int, carbs: int, fats: int) -> int:
    return protein * 4 + carbs * 4 + fats * 9


def sanitize_meal_input(protein: int, carbs: int, fats: int, calories: Optional[int] = None) -> Dict[str, int]:
    if any(x is None for x in [protein, carbs, fats]):
        raise ValueError("macros_required")
    if protein < 0 or carbs < 0 or fats < 0:
        raise ValueError("macros_non_negative")
    calc = compute_calories(protein, carbs, fats)
    final_cal = calc if calories is None else calc
    return {"protein": protein, "carbs": carbs, "fats": fats, "calories": final_cal}


def sum_macros(rows: Iterable) -> Dict[str, int]:
    p = c = f = cal = 0
    for r in rows:
        p += int(getattr(r, "protein", 0) or 0)
        c += int(getattr(r, "carbs", 0) or 0)
        f += int(getattr(r, "fats", 0) or 0)
        cal += int(getattr(r, "calories", 0) or 0)
    return {"protein": p, "carbs": c, "fats": f, "calories": cal}


def weekly_averages(rows: Iterable, days: int = 7) -> Dict[str, float]:
    totals = sum_macros(rows)
    d = max(days, 1)
    return {
        "protein": totals["protein"] / d,
        "carbs": totals["carbs"] / d,
        "fats": totals["fats"] / d,
        "calories": totals["calories"] / d,
        "days": d,
    }



# Activity factor for regular gym-goers (lightly-to-moderately active).
ACTIVITY_FACTOR = 1.45
GOAL_CALORIE_FACTOR = {"fat_loss": 0.8, "maintenance": 1.0, "muscle_gain": 1.1, "recomp": 0.92}
# Protein per kg of body weight. Higher when cutting (or recomping) to keep muscle.
PROTEIN_G_PER_KG = {"fat_loss": 2.0, "maintenance": 1.6, "muscle_gain": 1.8, "recomp": 2.0}
# Limits for a protein target the user sets by hand (g per kg of body weight)
PROTEIN_MIN_G_PER_KG = 0.8
PROTEIN_MAX_G_PER_KG = 3.0
PROTEIN_ABS_MIN, PROTEIN_ABS_MAX = 40, 300
FAT_SHARE = 0.25  # 25% of calories from fat; carbs get the rest


def calculate_targets(gender: str, age: int, height_cm: int, weight_kg: int, goal_type: str) -> Dict[str, int]:
    """Daily calorie and macro targets.

    Mifflin-St Jeor BMR x activity factor = TDEE, then -20% for fat loss or
    +10% for muscle gain. Protein is set per kg of body weight (1.6-2.0 g/kg,
    capped at 35% of calories), fats are 25% of calories, carbs fill the rest.
    Keep in sync with mobile/store/useOnboarding.ts and the 000016 migration.
    """
    if gender == "male":
        bmr = 10 * weight_kg + 6.25 * height_cm - 5 * age + 5
    else:
        bmr = 10 * weight_kg + 6.25 * height_cm - 5 * age - 161
    tdee = bmr * ACTIVITY_FACTOR
    calories = round(tdee * GOAL_CALORIE_FACTOR.get(goal_type, 1.0))
    calories = max(1200, calories)
    protein = round(weight_kg * PROTEIN_G_PER_KG.get(goal_type, 1.6))
    protein = min(protein, round(calories * 0.35 / 4))
    fats = round(calories * FAT_SHARE / 9)
    carbs = max(0, round((calories - protein * 4 - fats * 9) / 4))
    return {"calories": calories, "protein": protein, "carbs": carbs, "fats": fats}


def bmr(gender: str, age: int, height_cm: int, weight_kg: int) -> float:
    base = 10 * weight_kg + 6.25 * height_cm - 5 * age
    return base + 5 if gender == "male" else base - 161


def protein_bounds(weight_kg: int | None) -> tuple[int, int]:
    """The range a user may set their own protein target in."""
    if not weight_kg:
        return PROTEIN_ABS_MIN, PROTEIN_ABS_MAX
    lo = max(PROTEIN_ABS_MIN, round(weight_kg * PROTEIN_MIN_G_PER_KG))
    hi = min(PROTEIN_ABS_MAX, round(weight_kg * PROTEIN_MAX_G_PER_KG))
    return lo, max(lo, hi)


def calorie_floor(gender: str | None, age: int | None, height_cm: int | None, weight_kg: int | None) -> int:
    """Lowest calorie guide we allow: never below 1,200 or the user's resting needs (BMR)."""
    if gender and age and height_cm and weight_kg:
        return max(1200, round(bmr(gender, age, height_cm, weight_kg) / 10) * 10)
    return 1200


def split_macros(calories: int, protein: int) -> dict:
    """Fats 25% of calories, carbs fill the rest."""
    fats = round(calories * FAT_SHARE / 9)
    carbs = max(0, round((calories - protein * 4 - fats * 9) / 4))
    return {"calories": calories, "protein": protein, "carbs": carbs, "fats": fats}
