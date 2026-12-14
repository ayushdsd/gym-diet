import { create } from "zustand";

type OnboardingState = {
  gender: "male" | "female" | null;
  age: number | null;
  height: number | null; // cm
  weight: number | null; // kg
  goalType: "fat_loss" | "maintenance" | "muscle_gain" | null;
  
  setGender: (gender: "male" | "female") => void;
  setAge: (age: number) => void;
  setHeight: (height: number) => void;
  setWeight: (weight: number) => void;
  setGoalType: (goalType: "fat_loss" | "maintenance" | "muscle_gain") => void;
  reset: () => void;
  
  // Calculated targets
  calculateTargets: () => {
    calories: number;
    protein: number;
    carbs: number;
    fats: number;
  } | null;
};

export const useOnboarding = create<OnboardingState>((set, get) => ({
  gender: null,
  age: null,
  height: null,
  weight: null,
  goalType: null,
  
  setGender: (gender) => set({ gender }),
  setAge: (age) => set({ age }),
  setHeight: (height) => set({ height }),
  setWeight: (weight) => set({ weight }),
  setGoalType: (goalType) => set({ goalType }),
  
  reset: () => set({
    gender: null,
    age: null,
    height: null,
    weight: null,
    goalType: null,
  }),
  
  calculateTargets: () => {
    const state = get();
    const { gender, age, height, weight, goalType } = state;
    
    if (!gender || !age || !height || !weight || !goalType) {
      return null;
    }
    
    // Mifflin-St Jeor formula for BMR
    let bmr: number;
    if (gender === "male") {
      bmr = 10 * weight + 6.25 * height - 5 * age + 5;
    } else {
      bmr = 10 * weight + 6.25 * height - 5 * age - 161;
    }
    
    // TDEE = BMR x activity factor for regular gym-goers, then adjust for the goal.
    // Must match calculate_targets() in the backend (app/services/nutrition.py),
    // which is the source of truth.
    const tdee = bmr * 1.45;
    const goalFactor = goalType === "fat_loss" ? 0.8 : goalType === "muscle_gain" ? 1.1 : 1.0;
    const calories = Math.max(1200, Math.round(tdee * goalFactor));
    
    // Calculate macros (30% protein, 40% carbs, 30% fats)
    const proteinCalories = calories * 0.3;
    const carbsCalories = calories * 0.4;
    const fatsCalories = calories * 0.3;
    
    // Convert to grams (protein: 4 cal/g, carbs: 4 cal/g, fats: 9 cal/g)
    const protein = Math.round(proteinCalories / 4);
    const carbs = Math.round(carbsCalories / 4);
    const fats = Math.round(fatsCalories / 9);
    
    return {
      calories,
      protein,
      carbs,
      fats,
    };
  },
}));
