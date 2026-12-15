import type { FoodStyle, GoalType } from "../services/api";

/** "A day that gets there": everyday foods and roughly how much protein each brings. */
export const DAY_IDEAS: Record<FoodStyle | "default", Array<[string, number]>> = {
  veg: [["2 katori dal", 18], ["150 g paneer", 27], ["1 katori curd", 11], ["Whey", 24], ["Roti, milk, soya", 37]],
  jain: [["2 katori moong dal", 18], ["150 g paneer", 27], ["1 katori curd", 11], ["Whey", 24], ["Roti, milk, peanuts", 30]],
  egg: [["4 eggs", 24], ["2 katori dal", 18], ["150 g paneer", 27], ["Whey", 24], ["Roti, curd, milk", 37]],
  nonveg: [["150 g chicken", 40], ["3 eggs", 18], ["2 katori dal", 18], ["Whey", 24], ["Roti, curd, milk", 37]],
  default: [["4 eggs", 24], ["2 katori dal", 18], ["150 g paneer", 27], ["Whey", 24], ["Roti, curd, milk", 37]],
};

export const GOAL_REASON: Record<GoalType, string> = {
  muscle_gain: "the standard range for building muscle",
  recomp: "high, so you keep muscle while losing fat",
  maintenance: "a solid range for staying fit",
  fat_loss: "high, so you keep muscle while losing fat",
};

export function perKgLine(protein: number, weight: number, goal: GoalType): string {
  const perKg = weight > 0 ? Math.round((protein / weight) * 10) / 10 : 0;
  return `${perKg} g per kg, ${GOAL_REASON[goal]}.`;
}
