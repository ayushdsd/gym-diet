import { create } from "zustand";
import type { Gamification, Meal, MealType } from "../services/api";

export type LogTab = "chat" | "camera" | "voice";
export type LogDay = "today" | "yesterday";

export type LoggedToast = {
  meal: Meal;
  title: string;
  protein: number;
  xp: number;
  gamification?: Gamification;
};

type OpenOptions = { tab?: LogTab; mealType?: MealType; day?: LogDay; text?: string; editMeal?: Meal };

/** Small UI-only state shared across tabs: the log sheet and the LOGGED toast. */
type UIState = {
  mealSheetOpen: boolean;
  sheet: OpenOptions;
  setMealSheetOpen: (open: boolean) => void;
  openLog: (opts?: OpenOptions) => void;
  toast: LoggedToast | null;
  showToast: (t: LoggedToast | null) => void;
  /** Bumped after a meal is logged, edited or removed so screens refetch */
  dataVersion: number;
  bump: () => void;
};

export const useUI = create<UIState>((set) => ({
  mealSheetOpen: false,
  sheet: {},
  setMealSheetOpen: (open) => set(open ? { mealSheetOpen: true } : { mealSheetOpen: false, sheet: {} }),
  openLog: (opts = {}) => set({ mealSheetOpen: true, sheet: opts }),
  toast: null,
  showToast: (toast) => set({ toast }),
  dataVersion: 0,
  bump: () => set((s) => ({ dataVersion: s.dataVersion + 1 })),
}));
