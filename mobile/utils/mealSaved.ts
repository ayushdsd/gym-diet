import type { Gamification, LogMealResponse } from "../services/api";
import { useGamification } from "../store/useGamification";
import { useMeals } from "../store/useMeals";
import { refreshMealReminders } from "../services/notificationService";
import { apiService } from "../services/api";

/**
 * After a meal is saved: update XP, streak and badges from the server's numbers,
 * reload today's meals (the meal may have been for yesterday) and refresh reminders.
 * Returns a short message for the confirmation.
 */
export async function applyMealSaved(res: LogMealResponse): Promise<string> {
  const g: Gamification | undefined = res.gamification;
  if (g) {
    const level = Math.max(1, Math.floor(Math.sqrt(g.new_total_xp / 100)));
    useGamification.setState((s) => ({
      totalXp: g.new_total_xp,
      currentLevel: level,
      xpToNextLevel: Math.pow(level + 1, 2) * 100 - g.new_total_xp,
      currentStreak: g.current_streak ?? s.currentStreak,
      streakFreezeCount: s.streakFreezeCount + (g.streak_freeze_earned ? 1 : 0),
      previousState: null,
    }));
    for (const b of g.badges_unlocked || []) {
      useGamification.getState().unlockBadge({ ...b, unlocked: true, unlocked_at: new Date().toISOString() });
    }
    useGamification.getState().persistData().catch(() => {});
  }
  await useMeals.getState().refreshToday();
  // The "plate load" after logging needs today's target (normally set by the Today screen)
  if (!useMeals.getState().calorieTarget) {
    try {
      const t = await apiService.getUserTargets();
      useMeals.getState().setCalorieTarget(t.calories);
    } catch {
      // the confirmation just skips the plates
    }
  }
  refreshMealReminders().catch(() => {});

  const forYesterday = isYesterday(res.meal?.created_at);
  const parts: string[] = [];
  if (g?.xp_awarded) parts.push(`+${g.xp_awarded} XP`);
  if (g?.xp_breakdown?.meal_xp_limit_reached) parts.push("XP is for your first 5 meals a day");
  if (g?.xp_breakdown?.daily_goal_completed) parts.push("daily goal hit");
  if (g?.level_up) parts.push(`level ${g.new_level}`);
  if (forYesterday) parts.push("added to yesterday");
  return parts.length ? capitalise(parts.join(" · ")) : "Your totals are updated.";
}

function capitalise(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function isYesterday(iso?: string | null, now: Date = new Date()): boolean {
  if (!iso) return false;
  const d = new Date(iso);
  const y = new Date(now);
  y.setDate(y.getDate() - 1);
  return d.toDateString() === y.toDateString();
}
