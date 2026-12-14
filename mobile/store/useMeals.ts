import { create } from "zustand";
import { apiService, MacroTotals, Meal } from "../services/api";

export type MealLog = Meal;

type MealsState = {
  todayMeals: MealLog[];
  macroTotals: MacroTotals;
  /** Today's calorie target (set by the Today screen), for the "plate load" after logging */
  calorieTarget: number;
  setCalorieTarget: (kcal: number) => void;
  setTodayMeals: (meals: MealLog[]) => void;
  setMacroTotals: (totals: MacroTotals) => void;
  addMeal: (meal: MealLog) => void;
  deleteMeal: (mealId: number) => void;
  calculateMacroTotals: () => void;
  refreshMeals: (meals: MealLog[]) => void;
  updateMeal: (meal: MealLog) => void;
  /** Reload today's meals from the server (after logging, editing or logging for yesterday). */
  refreshToday: () => Promise<void>;
};

const calculateTotals = (meals: MealLog[]): MacroTotals => {
  return meals.reduce(
    (totals, meal) => ({
      protein: totals.protein + meal.protein,
      carbs: totals.carbs + meal.carbs,
      fats: totals.fats + meal.fats,
      calories: totals.calories + meal.calories,
    }),
    { protein: 0, carbs: 0, fats: 0, calories: 0 }
  );
};

export const useMeals = create<MealsState>((set, get) => ({
  todayMeals: [],
  macroTotals: { protein: 0, carbs: 0, fats: 0, calories: 0 },
  calorieTarget: 0,

  setCalorieTarget: (kcal) => set({ calorieTarget: kcal > 0 ? kcal : 0 }),

  setTodayMeals: (meals) => {
    const totals = calculateTotals(meals);
    set({ todayMeals: meals, macroTotals: totals });
  },

  setMacroTotals: (totals) => {
    set({ macroTotals: totals });
  },

  addMeal: (meal) => {
    const currentMeals = get().todayMeals;
    const currentTotals = get().macroTotals;
    
    // Add meal to the list
    const updatedMeals = [...currentMeals, meal];
    
    // Update totals
    const updatedTotals = {
      protein: currentTotals.protein + meal.protein,
      carbs: currentTotals.carbs + meal.carbs,
      fats: currentTotals.fats + meal.fats,
      calories: currentTotals.calories + meal.calories,
    };
    
    set({ todayMeals: updatedMeals, macroTotals: updatedTotals });
  },

  deleteMeal: (mealId) => {
    const currentMeals = get().todayMeals;
    const updatedMeals = currentMeals.filter((meal) => meal.id !== mealId);
    const totals = calculateTotals(updatedMeals);
    set({ todayMeals: updatedMeals, macroTotals: totals });
  },

  calculateMacroTotals: () => {
    const meals = get().todayMeals;
    const totals = calculateTotals(meals);
    set({ macroTotals: totals });
  },

  refreshMeals: (meals) => {
    const totals = calculateTotals(meals);
    set({ todayMeals: meals, macroTotals: totals });
  },

  updateMeal: (meal) => {
    const updated = get().todayMeals.map((m) => (m.id === meal.id ? meal : m));
    set({ todayMeals: updated, macroTotals: calculateTotals(updated) });
  },

  refreshToday: async () => {
    try {
      const meals = await apiService.getTodayMeals();
      if (Array.isArray(meals)) set({ todayMeals: meals, macroTotals: calculateTotals(meals) });
    } catch {
      // keep what we have
    }
  },
}));
