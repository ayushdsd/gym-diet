import type { MealTimes, MealType } from "../services/api";
import { MEAL_TYPES, MEAL_TYPE_LABELS } from "./meals";

export const DEFAULT_MEAL_TIMES: MealTimes = {
  breakfast: { time: "08:30", on: true },
  lunch: { time: "13:30", on: true },
  snack: { time: "17:00", on: false },
  dinner: { time: "20:30", on: true },
};

export function minutesOf(hhmm: string): number {
  const [h, m] = hhmm.split(":").map((x) => parseInt(x, 10));
  return (h || 0) * 60 + (m || 0);
}

export function hhmm(mins: number): string {
  const m = ((mins % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

/** "13:30" -> "1:30 PM" */
export function to12h(value: string, withSuffix = true): string {
  const mins = minutesOf(value);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  const h12 = h % 12 === 0 ? 12 : h % 12;
  const suffix = h < 12 ? "AM" : "PM";
  return `${h12}:${String(m).padStart(2, "0")}${withSuffix ? ` ${suffix}` : ""}`;
}

export function clockLabel(d: Date): string {
  return to12h(`${d.getHours()}:${d.getMinutes()}`);
}

/** The meal whose time is closest to now (meal times the member set, on or off). */
export function mealTypeNow(times: MealTimes | null | undefined, now: Date = new Date()): MealType {
  const t = times || DEFAULT_MEAL_TIMES;
  const cur = now.getHours() * 60 + now.getMinutes();
  let best: MealType = "lunch";
  let bestGap = Infinity;
  for (const k of MEAL_TYPES) {
    const raw = Math.abs(minutesOf(t[k]?.time || DEFAULT_MEAL_TIMES[k].time) - cur);
    const gap = Math.min(raw, 1440 - raw);
    if (gap < bestGap) {
      bestGap = gap;
      best = k;
    }
  }
  return best;
}

/** The next meal reminder after now (today or tomorrow), for the Today "Next" tile. */
export function nextMeal(times: MealTimes | null | undefined, now: Date = new Date()): { type: MealType; time: string } | null {
  const t = times || DEFAULT_MEAL_TIMES;
  const cur = now.getHours() * 60 + now.getMinutes();
  const on = MEAL_TYPES.filter((k) => t[k]?.on).map((k) => ({ type: k, mins: minutesOf(t[k].time) }));
  if (!on.length) return null;
  on.sort((a, b) => a.mins - b.mins);
  const next = on.find((x) => x.mins > cur) || on[0];
  return { type: next.type, time: hhmm(next.mins) };
}

/** "TUE 15 DEC" */
export function dayLabel(d: Date = new Date()): string {
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${days[d.getDay()]} ${d.getDate()} ${months[d.getMonth()]}`;
}

export function shortDate(iso: string): string {
  const [y, m, d] = iso.split("-").map((x) => parseInt(x, 10));
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${d} ${months[(m || 1) - 1]}`;
}

/** When a meal of this type was eaten "yesterday": its meal time yesterday. */
export function yesterdayAt(type: MealType, times: MealTimes | null | undefined, now: Date = new Date()): Date {
  const t = times || DEFAULT_MEAL_TIMES;
  const d = new Date(now);
  d.setDate(d.getDate() - 1);
  const mins = minutesOf(t[type]?.time || DEFAULT_MEAL_TIMES[type].time);
  d.setHours(Math.floor(mins / 60), mins % 60, 0, 0);
  return d;
}

export function mealLabel(type: MealType): string {
  return MEAL_TYPE_LABELS[type];
}

const NUM = ["No", "One", "Two", "Three", "Four"];

function listJoin(xs: string[]): string {
  if (xs.length <= 1) return xs.join("");
  return `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`;
}

/** "Three reminders a day: 8:30 AM, 1:30 PM and 8:30 PM. Never after 10 PM." */
export function reminderLine(times: MealTimes): string {
  const on = MEAL_TYPES.filter((m) => times[m]?.on).map((m) => to12h(times[m].time));
  if (!on.length) return "Pick meal times in Settings and we'll nudge you then. Never after 10 PM.";
  return `${NUM[on.length]} reminder${on.length === 1 ? "" : "s"} a day: ${listJoin(on)}. Never after 10 PM.`;
}

