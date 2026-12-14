/**
 * Meal reminders.
 *
 * One-off reminders are scheduled for the next 3 days at breakfast, lunch and
 * dinner time, plus a "save your streak" nudge at 9:30 PM. Every time the app
 * opens or a meal is logged they are rebuilt, so:
 *  - today's breakfast reminder is skipped once breakfast is logged,
 *  - the streak nudge is skipped once anything is logged today,
 *  - a protein nudge at 6 PM only goes out when protein is under 60%.
 *
 * Uses DATE triggers, which work on Android and iOS. (The old version used
 * calendar triggers, which are iOS-only, so Android users never got reminders.)
 *
 * Notifications aren't supported on web.
 */
import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { MealType } from "./api";
import { useMeals } from "../store/useMeals";
import { useGamification } from "../store/useGamification";

let Notifications: any = null;
if (Platform.OS !== "web") {
  Notifications = require("expo-notifications");
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

const ENABLED_KEY = "mealRemindersEnabled";
const ID_PREFIX = "meal-reminder";
const DAYS_AHEAD = 3;
const CHANNEL_ID = "meal-reminders";

type Slot = { type: MealType | "streak" | "protein"; hour: number; minute: number };

export const REMINDER_SLOTS: Slot[] = [
  { type: "breakfast", hour: 9, minute: 0 },
  { type: "lunch", hour: 13, minute: 30 },
  { type: "protein", hour: 18, minute: 0 },
  { type: "dinner", hour: 20, minute: 30 },
  { type: "streak", hour: 21, minute: 30 },
];

const COPY: Record<Slot["type"], { title: string; body: string }> = {
  breakfast: { title: "Breakfast logged?", body: "Tap and pick from your recent meals. Takes 5 seconds." },
  lunch: { title: "Lunch time", body: 'Type it like you\'d say it: "2 roti, dal, thoda chawal".' },
  snack: { title: "Snack time", body: "Log it while you remember." },
  dinner: { title: "Log dinner", body: "One quick log keeps today on track." },
  protein: { title: "Protein check", body: "You're under 60% of today's protein. Paneer, eggs or a shake?" },
  streak: { title: "Keep your streak alive", body: "You haven't logged anything today. One meal keeps it going." },
};

export async function getRemindersEnabled(): Promise<boolean> {
  return (await AsyncStorage.getItem(ENABLED_KEY)) !== "false";
}

export async function setRemindersEnabled(enabled: boolean): Promise<void> {
  await AsyncStorage.setItem(ENABLED_KEY, enabled ? "true" : "false");
  if (enabled) {
    const granted = await requestNotificationPermissions();
    if (!granted) return;
  }
  await refreshMealReminders();
}

/** Ask for permission (once the user is signed in, not on first launch). */
export async function requestNotificationPermissions(): Promise<boolean> {
  if (!Notifications) return false;
  try {
    const { status: existing } = await Notifications.getPermissionsAsync();
    let status = existing;
    if (existing !== "granted") {
      status = (await Notifications.requestPermissionsAsync()).status;
    }
    if (status !== "granted") return false;
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
        name: "Meal reminders",
        importance: Notifications.AndroidImportance.HIGH,
      });
    }
    return true;
  } catch (error) {
    console.error("Notification permission error:", error);
    return false;
  }
}

async function hasPermission(): Promise<boolean> {
  if (!Notifications) return false;
  try {
    return (await Notifications.getPermissionsAsync()).status === "granted";
  } catch {
    return false;
  }
}

// Reminders scheduled by app versions before 1.3
const LEGACY_IDS = ["morning-reminder", "afternoon-reminder", "evening-reminder", "goal-completion-reminder", "protein-boost-reminder"];
let lastProteinTarget = 0;

export async function cancelMealReminders(): Promise<void> {
  if (!Notifications) return;
  const scheduled: any[] = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter((n) => typeof n.identifier === "string" && (n.identifier.startsWith(ID_PREFIX) || LEGACY_IDS.includes(n.identifier)))
      .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier))
  );
}

export type ReminderState = {
  now: Date;
  loggedTypesToday: Set<string>;
  loggedAnythingToday: boolean;
  proteinShareToday: number; // 0..1
};

/** Which reminders to schedule, as [id, date, slot]. Pure, so it can be tested. */
export function planReminders(state: ReminderState): Array<{ id: string; date: Date; slot: Slot }> {
  const out: Array<{ id: string; date: Date; slot: Slot }> = [];
  for (let d = 0; d < DAYS_AHEAD; d++) {
    for (const slot of REMINDER_SLOTS) {
      const date = new Date(state.now);
      date.setDate(date.getDate() + d);
      date.setHours(slot.hour, slot.minute, 0, 0);
      if (date.getTime() <= state.now.getTime() + 60_000) continue;
      if (d === 0) {
        if (slot.type === "streak" && state.loggedAnythingToday) continue;
        if (slot.type === "protein" && (!state.loggedAnythingToday || state.proteinShareToday >= 0.6)) continue;
        if (state.loggedTypesToday.has(slot.type)) continue;
      } else if (slot.type === "protein") {
        continue; // only decided on the day
      }
      out.push({ id: `${ID_PREFIX}-${d}-${slot.type}`, date, slot });
    }
  }
  return out;
}

/** Rebuild reminders from today's meals. Safe to call often. */
export async function refreshMealReminders(proteinTarget?: number): Promise<void> {
  if (!Notifications) return;
  try {
    await cancelMealReminders();
    if (!(await getRemindersEnabled()) || !(await hasPermission())) return;

    const { todayMeals, macroTotals } = useMeals.getState();
    if (proteinTarget) lastProteinTarget = proteinTarget;
    const target = lastProteinTarget;
    const plan = planReminders({
      now: new Date(),
      loggedTypesToday: new Set(todayMeals.map((m) => m.meal_type || "").filter(Boolean)),
      loggedAnythingToday: todayMeals.length > 0,
      proteinShareToday: target > 0 ? macroTotals.protein / target : 1,
    });
    const streak = useGamification.getState().currentStreak;
    for (const { id, date, slot } of plan) {
      const copy = COPY[slot.type];
      const body = slot.type === "streak" && streak > 1 ? `Your ${streak}-day streak ends at midnight. One meal keeps it going.` : copy.body;
      await Notifications.scheduleNotificationAsync({
        identifier: id,
        content: { title: copy.title, body, data: { url: "/(tabs)/log-meal" } },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date,
          ...(Platform.OS === "android" ? { channelId: CHANNEL_ID } : {}),
        },
      });
    }
  } catch (error) {
    console.error("Couldn't schedule meal reminders:", error);
  }
}

/**
 * Called from the home screen once signed in: asks for permission the first
 * time only (not on the login screen), then rebuilds today's reminders.
 */
export async function ensureMealReminders(proteinTarget?: number): Promise<void> {
  if (!Notifications) return;
  try {
    if (!(await AsyncStorage.getItem("mealRemindersAsked"))) {
      await AsyncStorage.setItem("mealRemindersAsked", "1");
      if (await getRemindersEnabled()) await requestNotificationPermissions();
    }
  } catch {
    // ignore
  }
  await refreshMealReminders(proteinTarget);
}

/** Kept for older callers. */
export async function updateSmartReminders(
  _totals: { protein: number; carbs: number; fats: number; calories: number },
  targets: { protein: number }
): Promise<void> {
  await refreshMealReminders(targets?.protein);
}

export async function cancelAllNotifications(): Promise<void> {
  if (!Notifications) return;
  await Notifications.cancelAllScheduledNotificationsAsync();
}
