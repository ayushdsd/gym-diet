import { useState } from "react";
import { router } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { apiErrorCode, apiService, Meal, MealItem, MealSource, MealType } from "../../services/api";
import { useUI } from "../../store/useUI";
import { useProfile } from "../../store/useProfile";
import { applyMealSaved } from "../../utils/mealSaved";
import { itemsPayload, MEAL_TYPE_LABELS } from "../../utils/meals";
import { haptics } from "../../utils/haptics";
import { shortName } from "./ConfirmCard";

const PAYWALL_SEEN = "paywall:ai3:shown";
const AI = new Set(["ai", "photo", "voice"]);

export function mealTitle(type: MealType | null | undefined, items: MealItem[], description?: string | null): string {
  const names = items.length ? items.map((i) => shortName(i.name).toLowerCase()).join(", ") : (description || "meal").toLowerCase();
  return `${type ? MEAL_TYPE_LABELS[type] : "Meal"}: ${names}`;
}

export function aiError(e: unknown, kind: 'text' | 'photo' | 'voice'): string {
  const code = apiErrorCode(e);
  const msg = e instanceof Error ? e.message : '';
  if (code === 'no_food_found' || /no_food_found/.test(msg))
    return kind === 'photo' ? "Couldn't spot any food in that photo. Try again from above, or type it." : "Couldn't find foods in that. Try names like roti, dal, paneer.";
  if (code === 'ai_unavailable') return kind === 'text' ? 'The AI is busy. Try again in a moment.' : `${kind === 'photo' ? 'Photo' : 'Voice'} logging is offline right now. Type the meal in Chat instead.`;
  if (code === 'rate_limited' || code === 'daily_limit_reached') return 'That was a lot of AI logs. Take a minute, or type it in Chat.';
  if (code === 'pro_required') return 'You have used this week’s free AI logs.';
  if (code === 'file_too_large') return 'That file is too big. Try a shorter clip or a smaller photo.';
  if (/network|fetch/i.test(msg)) return "Couldn't reach the server. Check your connection and try again.";
  return 'Something went wrong. Try again.';
}

export function saveErrorMessage(error: unknown): string {
  const code = apiErrorCode(error);
  const msg = error instanceof Error ? error.message : "";
  if (code === "empty_meal") return "This meal has nothing in it yet. Add an item.";
  if (code === "eaten_at_too_old") return "You can only log meals for today or yesterday.";
  if (/network|fetch|Failed to fetch/i.test(msg)) return "Couldn't reach the server. Check your connection and try again.";
  return "Couldn't save this meal. Please try again.";
}

/** Save (or update) a checked meal, then close the sheet and show the LOGGED toast on Today. */
export function useSaveMeal() {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async (opts: {
    items: MealItem[];
    source: MealSource;
    mealType: MealType;
    eatenAt: string | null;
    editMeal?: Meal;
  }): Promise<boolean> => {
    setSaving(true);
    setError(null);
    try {
      if (opts.editMeal) {
        const res = await apiService.editMeal(opts.editMeal.id, { items: itemsPayload(opts.items), meal_type: opts.mealType });
        haptics.success();
        useUI.getState().setMealSheetOpen(false);
        useUI.getState().bump();
        const { useMeals } = require("../../store/useMeals");
        await useMeals.getState().refreshToday();
        useUI.getState().showToast({
          meal: res.meal,
          title: mealTitle(opts.mealType, opts.items),
          protein: res.meal.protein,
          xp: Math.max(0, res.xp_change || 0),
        });
        return true;
      }
      const res = await apiService.logMeal({
        items: itemsPayload(opts.items),
        source: opts.source,
        meal_type: opts.mealType,
        eaten_at: opts.eatenAt,
      });
      haptics.success();
      await applyMealSaved(res);
      useUI.getState().setMealSheetOpen(false);
      useUI.getState().bump();
      useUI.getState().showToast({
        meal: res.meal,
        title: mealTitle(opts.mealType, opts.items),
        protein: res.meal.protein,
        xp: res.gamification?.xp_awarded || 0,
        gamification: res.gamification,
      });
      // After the third AI log, show the plans once
      if (AI.has(opts.source)) {
        const prof = await useProfile.getState().load();
        if (prof && prof.ai_meals_logged >= 3 && !(await AsyncStorage.getItem(PAYWALL_SEEN))) {
          await AsyncStorage.setItem(PAYWALL_SEEN, "1");
          setTimeout(() => router.push({ pathname: "/paywall", params: { from: "ai" } } as any), 2200);
        }
      }
      return true;
    } catch (e) {
      haptics.error();
      setError(saveErrorMessage(e));
      return false;
    } finally {
      setSaving(false);
    }
  };

  return { save, saving, error, setError };
}
