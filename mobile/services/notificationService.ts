/**
 * Meal reminders.
 *
 * One nudge at each meal time the member switched on (Settings > Meal times),
 * for the next 3 days, and nothing else. Quiet hours are 10 PM to 7 AM: a meal
 * time inside them gets no reminder. Every time the app opens, a meal is logged
 * or the times change, reminders are rebuilt, so a meal already logged today
 * gets no reminder.
 *
 * Uses DATE triggers, which work on Android and iOS.
 * Notifications aren't supported on web.
 */
import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { MealTimes, MealType } from "./api";
import { useMeals } from "../store/useMeals";
import { MEAL_TYPES } from "../utils/meals";
import { DEFAULT_MEAL_TIMES, minutesOf } from "../utils/mealTimes";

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

type Slot = { type: MealType; hour: number; minute: number };

export const QUIET_START = 22 * 60; // 10 PM
export const QUIET_END = 7 * 60; // 7 AM

/** Meal slots the member switched on, outside quiet hours, in time order. */
export function reminderSlots(times: MealTimes | null | undefined): Slot[] {
  const t = times || DEFAULT_MEAL_TIMES;
  return MEAL_TYPES.filter((m) => t[m]?.on)
    .map((m) => {
      const mins = minutesOf(t[m].time);
      return { type: m, hour: Math.floor(mins / 60), minute: mins % 60 };
    })
    .filter((sl) => {
      const mins = sl.hour * 60 + sl.minute;
      return mins >= QUIET_END && mins < QUIET_START;
    })
    .sort((a, b) => a.hour * 60 + a.minute - (b.hour * 60 + b.minute));
}

const COPY: Record<MealType, { title: string; body: string }> = {
  breakfast: { title: "Breakfast logged?", body: "Tap and pick from your recent meals. Takes 5 seconds." },
  lunch: { title: "Lunch time", body: 'Type it like you\'d say it: "2 roti, dal, thoda chawal".' },
  snack: { title: "Snack time", body: "Log it while you remember." },
  dinner: { title: "Log dinner", body: "One quick log keeps today on track." },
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
  mealTimes?: MealTimes | null;
};

/** Which reminders to schedule, as [id, date, slot]. Pure, so it can be tested. */
export function planReminders(state: ReminderState): Array<{ id: string; date: Date; slot: Slot }> {
  const out: Array<{ id: string; date: Date; slot: Slot }> = [];
  const slots = reminderSlots(state.mealTimes);
  for (let d = 0; d < DAYS_AHEAD; d++) {
    for (const slot of slots) {
      const date = new Date(state.now);
      date.setDate(date.getDate() + d);
      date.setHours(slot.hour, slot.minute, 0, 0);
      if (date.getTime() <= state.now.getTime() + 60_000) continue;
      if (d === 0 && state.loggedTypesToday.has(slot.type)) continue;
      out.push({ id: `${ID_PREFIX}-${d}-${slot.type}`, date, slot });
    }
  }
  return out;
}

/** Rebuild reminders from today's meals and the member's meal times. Safe to call often. */
export async function refreshMealReminders(_proteinTarget?: number): Promise<void> {
  if (!Notifications) return;
  try {
    await cancelMealReminders();
    if (!(await getRemindersEnabled()) || !(await hasPermission())) return;

    const { todayMeals } = useMeals.getState();
    const { useProfile } = require("../store/useProfile");
    const plan = planReminders({
      now: new Date(),
      loggedTypesToday: new Set(todayMeals.map((m) => m.meal_type || "").filter(Boolean)),
      mealTimes: useProfile.getState().profile?.meal_times,
    });
    for (const { id, date, slot } of plan) {
      const copy = COPY[slot.type];
      await Notifications.scheduleNotificationAsync({
        identifier: id,
        content: { title: copy.title, body: copy.body, data: { url: "/(tabs)", log: slot.type } },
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
