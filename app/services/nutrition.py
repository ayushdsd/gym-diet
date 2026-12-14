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
GOAL_CALORIE_FACTOR = {"fat_loss": 0.8, "maintenance": 1.0, "muscle_gain": 1.1}
# Protein per kg of body weight. Higher when cutting to keep muscle.
PROTEIN_G_PER_KG = {"fat_loss": 2.0, "maintenance": 1.6, "muscle_gain": 1.8}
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
