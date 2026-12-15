import { create } from "zustand";
import type { FoodStyle, GoalType, MealTimes } from "../services/api";
import { DEFAULT_MEAL_TIMES } from "../utils/mealTimes";

type Targets = { calories: number; protein: number; carbs: number; fats: number };

type OnboardingState = {
  goalType: GoalType | null;
  gender: "male" | "female";
  age: number;
  height: number; // cm
  weight: number; // kg
  units: "metric" | "imperial";
  foodStyle: FoodStyle | null;
  mealTimes: MealTimes;
  /** The protein the member picked on the reveal screen (null = suggested) */
  proteinTarget: number | null;
  trainsAtHome: boolean;
  set: (p: Partial<Omit<OnboardingState, "set" | "reset" | "calculateTargets">>) => void;
  /** Kept for older callers */
  setGoalType: (g: GoalType) => void;
  reset: () => void;
  calculateTargets: () => Targets | null;
};

export const PROTEIN_PER_KG: Record<GoalType, number> = { fat_loss: 2.0, maintenance: 1.6, muscle_gain: 1.8, recomp: 2.0 };
const GOAL_FACTOR: Record<GoalType, number> = { fat_loss: 0.8, maintenance: 1.0, muscle_gain: 1.1, recomp: 0.92 };

/** Same maths as calculate_targets() in the backend (app/services/nutrition.py), the source of truth. */
export function targetsFor(gender: "male" | "female", age: number, height: number, weight: number, goal: GoalType): Targets {
  const bmr = 10 * weight + 6.25 * height - 5 * age + (gender === "male" ? 5 : -161);
  const calories = Math.max(1200, Math.round(bmr * 1.45 * GOAL_FACTOR[goal]));
  const protein = Math.min(Math.round(weight * PROTEIN_PER_KG[goal]), Math.round((calories * 0.35) / 4));
  const fats = Math.round((calories * 0.25) / 9);
  const carbs = Math.max(0, Math.round((calories - protein * 4 - fats * 9) / 4));
  return { calories, protein, carbs, fats };
}

export function proteinBounds(weight: number): { min: number; max: number } {
  const min = Math.max(40, Math.round(weight * 0.8));
  const max = Math.min(300, Math.round(weight * 3));
  return { min, max: Math.max(min, max) };
}

const initial = {
  goalType: null as GoalType | null,
  gender: "male" as const,
  age: 24,
  height: 175,
  weight: 72,
  units: "metric" as const,
  foodStyle: null as FoodStyle | null,
  mealTimes: DEFAULT_MEAL_TIMES,
  proteinTarget: null as number | null,
  trainsAtHome: false,
};

export const useOnboarding = create<OnboardingState>((set, get) => ({
  ...initial,
  set: (p) => set(p as any),
  setGoalType: (goalType) => set({ goalType }),
  reset: () => set({ ...initial }),
  calculateTargets: () => {
    const { gender, age, height, weight, goalType } = get();
    if (!goalType) return null;
    return targetsFor(gender, age, height, weight, goalType);
  },
}));
