import { create } from "zustand";
import { MacroTotals } from "../services/api";

export type MealLog = {
  id: number;
  description: string | null;
  protein: number;
  carbs: number;
  fats: number;
  calories: number;
  created_at: string;
};

type MealsState = {
  todayMeals: MealLog[];
  macroTotals: MacroTotals;
  setTodayMeals: (meals: MealLog[]) => void;
  setMacroTotals: (totals: MacroTotals) => void;
  addMeal: (meal: MealLog) => void;
  deleteMeal: (mealId: number) => void;
  calculateMacroTotals: () => void;
  refreshMeals: (meals: MealLog[]) => void;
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

  setTodayMeals: (meals) => {
    const totals = calculateTotals(meals);
    set({ todayMeals: meals, macroTotals: totals });
  },

  setMacroTotals: (totals) => {
    console.log("=== SETTING MACRO TOTALS FROM API ===");
    console.log("Totals:", totals);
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
    
    console.log("=== MEAL ADDED TO STORE ===");
    console.log("New meal:", meal);
    console.log("Updated meals count:", updatedMeals.length);
    console.log("Updated totals:", updatedTotals);
    
    set({ todayMeals: updatedMeals, macroTotals: updatedTotals });
  },

  deleteMeal: (mealId) => {
    const currentMeals = get().todayMeals;
    const updatedMeals = currentMeals.filter((meal) => meal.id !== mealId);
    const totals = calculateTotals(updatedMeals);
    console.log("=== MEAL DELETED FROM STORE ===");
    console.log("Deleted meal ID:", mealId);
    console.log("Updated totals:", totals);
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
}));
