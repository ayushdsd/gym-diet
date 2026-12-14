import { create } from "zustand";

/** Small UI-only state shared across tabs (e.g. the "log a meal" sheet). */
type UIState = {
  mealSheetOpen: boolean;
  setMealSheetOpen: (open: boolean) => void;
};

export const useUI = create<UIState>((set) => ({
  mealSheetOpen: false,
  setMealSheetOpen: (open) => set({ mealSheetOpen: open }),
}));
