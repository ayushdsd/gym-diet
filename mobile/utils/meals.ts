import type { Food, MealItem, MealType } from "../services/api";

export const MEAL_TYPES: MealType[] = ["breakfast", "lunch", "snack", "dinner"];

export const MEAL_TYPE_LABELS: Record<MealType, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  snack: "Snack",
  dinner: "Dinner",
};

/** Usual time for each meal, used when logging "yesterday". */
const TYPICAL_TIME: Record<MealType, [number, number]> = {
  breakfast: [9, 0],
  lunch: [13, 30],
  snack: [17, 0],
  dinner: [21, 0],
};

/** Same rule as the server's guess_meal_type. */
export function guessMealType(date: Date = new Date()): MealType {
  const h = date.getHours();
  if (h >= 4 && h < 11) return "breakfast";
  if (h >= 11 && h < 16) return "lunch";
  if (h >= 16 && h < 19) return "snack";
  return "dinner";
}

export type When = "now" | "yesterday";

/**
 * When the meal was eaten, as an ISO string for the API.
 * "now" -> null (server uses its own clock). "yesterday" -> the meal type's usual time yesterday.
 */
export function eatenAtFor(when: When, mealType: MealType, now: Date = new Date()): string | null {
  if (when === "now") return null;
  const d = new Date(now);
  d.setDate(d.getDate() - 1);
  const [h, m] = TYPICAL_TIME[mealType];
  d.setHours(h, m, 0, 0);
  return d.toISOString();
}

export function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

/** Macros for `servings` of a food, rounded like the server does. */
export function itemFromFood(food: Food, servings: number): MealItem {
  const q = Math.max(0, round1(servings));
  const protein = Math.round(food.protein * q);
  const carbs = Math.round(food.carbs * q);
  const fats = Math.round(food.fats * q);
  return {
    food_id: food.id,
    name: food.name,
    quantity: q,
    unit: food.unit,
    protein,
    carbs,
    fats,
    calories: protein * 4 + carbs * 4 + fats * 9,
  };
}

/** Change an item's quantity. Food-list items are recalculated from the food; custom items scale. */
export function withQuantity(item: MealItem, quantity: number, food?: Food): MealItem {
  const q = Math.max(0, round1(quantity));
  if (food) return { ...itemFromFood(food, q), matched: item.matched };
  const ratio = item.quantity > 0 ? q / item.quantity : 0;
  const protein = Math.round(item.protein * ratio);
  const carbs = Math.round(item.carbs * ratio);
  const fats = Math.round(item.fats * ratio);
  return { ...item, quantity: q, protein, carbs, fats, calories: protein * 4 + carbs * 4 + fats * 9 };
}

export function sumItems(items: MealItem[]) {
  const t = items.reduce(
    (acc, it) => ({ protein: acc.protein + it.protein, carbs: acc.carbs + it.carbs, fats: acc.fats + it.fats }),
    { protein: 0, carbs: 0, fats: 0 }
  );
  return { ...t, calories: t.protein * 4 + t.carbs * 4 + t.fats * 9 };
}

/** Step for the +/- buttons: halves for small counts (½ katori), whole numbers otherwise. */
export function quantityStep(item: MealItem, direction: 1 | -1): number {
  const q = item.quantity;
  const step = q < 2 || (direction === -1 && q <= 2) ? 0.5 : 1;
  return Math.max(0, round1(q + step * direction));
}

export function formatQuantity(q: number): string {
  if (q === 0.5) return "½";
  if (Number.isInteger(q)) return String(q);
  if (q % 1 === 0.5) return `${Math.floor(q)}½`;
  return String(round1(q));
}

/** "2 roti", "½ katori", "1 100 g" -> "100 g" */
export function quantityLabel(item: Pick<MealItem, "quantity" | "unit">): string {
  const unit = item.unit || "serving";
  if (unit === "100 g") return `${Math.round(item.quantity * 100)} g`;
  return `${formatQuantity(item.quantity)} ${unit}`;
}

/** Strip the item list to what the API needs. */
export function itemsPayload(items: MealItem[]) {
  return items
    .filter((i) => i.quantity > 0)
    .map(({ food_id, name, quantity, unit, protein, carbs, fats }) => ({ food_id, name, quantity, unit, protein, carbs, fats }));
}

// --- Local food search (same idea as the server's app/services/foods.py) ---

function norm(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
}

export function searchFoods(foods: Food[], query: string, limit = 25): Food[] {
  const q = norm(query);
  if (!q) return [];
  const starts: Food[] = [];
  const contains: Food[] = [];
  for (const f of foods) {
    const keys = [norm(f.name), ...f.aliases.map(norm)];
    if (keys.some((k) => k.startsWith(q) || k.split(" ").some((w) => w.startsWith(q)))) starts.push(f);
    else if (keys.some((k) => k.includes(q))) contains.push(f);
  }
  return [...starts, ...contains].slice(0, limit);
}
