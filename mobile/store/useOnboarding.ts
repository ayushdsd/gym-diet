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
    
    // Protein per kg of body weight (higher when cutting), capped at 35% of calories.
    // Fats are 25% of calories and carbs fill the rest.
    const proteinPerKg = goalType === "fat_loss" ? 2.0 : goalType === "muscle_gain" ? 1.8 : 1.6;
    const protein = Math.min(Math.round(weight * proteinPerKg), Math.round((calories * 0.35) / 4));
    const fats = Math.round((calories * 0.25) / 9);
    const carbs = Math.max(0, Math.round((calories - protein * 4 - fats * 9) / 4));

    return {
      calories,
      protein,
      carbs,
      fats,
    };
  },
}));
