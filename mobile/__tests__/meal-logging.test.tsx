/**
 * Meal logging upgrade: food search and amounts, AI draft card, log meal
 * screen (search -> add -> log, one-tap repeat, edit) and meal reminders.
 */
import React from 'react';
import { fireEvent, render, waitFor, act } from '@testing-library/react-native';
import type { Food, MealDraft } from '../services/api';
import {
  eatenAtFor,
  guessMealType,
  itemFromFood,
  quantityLabel,
  quantityStep,
  searchFoods,
  sumItems,
  withQuantity,
} from '../utils/meals';

jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn(), getPermissionsAsync: jest.fn(async () => ({ status: 'denied' })), getAllScheduledNotificationsAsync: jest.fn(async () => []), cancelScheduledNotificationAsync: jest.fn() }));

const mockPush = jest.fn();
const mockBack = jest.fn();
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: mockBack, canGoBack: () => true, replace: jest.fn() }),
  useLocalSearchParams: () => mockParams,
}));
jest.mock('@react-navigation/native', () => ({ useIsFocused: () => true }));

const ROTI: Food = { id: 'roti', name: 'Roti / chapati', aliases: ['chapati', 'phulka'], unit: 'roti', grams: 40, protein: 3, carbs: 18, fats: 1, calories: 93, veg: true, category: 'breads' };
const DAL: Food = { id: 'dal', name: 'Dal (toor / moong / masoor)', aliases: ['daal', 'dal tadka'], unit: 'katori', grams: 150, protein: 7, carbs: 18, fats: 4, calories: 136, veg: true, category: 'dals' };
const RICE: Food = { id: 'rice', name: 'Steamed rice', aliases: ['chawal', 'bhaat'], unit: 'katori', grams: 150, protein: 4, carbs: 42, fats: 0, calories: 184, veg: true, category: 'rice' };
const PANEER: Food = { id: 'paneer_raw', name: 'Paneer (100 g)', aliases: ['paneer'], unit: '100 g', grams: 100, protein: 18, carbs: 3, fats: 21, calories: 273, veg: true, category: 'dairy' };
const FOODS = [ROTI, DAL, RICE, PANEER];

const mockApi = {
  setToken: jest.fn(),
  getFoods: jest.fn(async () => ({ foods: FOODS })),
  getRecentMeals: jest.fn(async () => ({ recent: [] as any[], yesterday: {} as any })),
  getFavorites: jest.fn(async () => ({ favorites: [] as any[] })),
  logMeal: jest.fn(async (p: any) => ({
    meal: { id: 99, description: '2 Roti', protein: 6, carbs: 36, fats: 2, calories: 186, created_at: new Date().toISOString(), meal_type: p.meal_type, items: [] },
    gamification: { xp_awarded: 10, xp_breakdown: {}, new_total_xp: 10, level_up: false, old_level: 1, new_level: 1, current_streak: 1, streak_freeze_earned: false, badges_unlocked: [] },
  })),
  repeatMeal: jest.fn(async () => ({
    meal: { id: 100, description: 'Poha', protein: 4, carbs: 40, fats: 7, calories: 239, created_at: new Date().toISOString() },
    gamification: { xp_awarded: 10, xp_breakdown: {}, new_total_xp: 20, level_up: false, old_level: 1, new_level: 1, current_streak: 1, streak_freeze_earned: false, badges_unlocked: [] },
  })),
  logFavorite: jest.fn(),
  addFavorite: jest.fn(async () => ({})),
  editMeal: jest.fn(async (id: number, changes: any) => ({
    meal: { id, description: '3 Roti', protein: 9, carbs: 54, fats: 3, calories: 279, created_at: new Date().toISOString(), items: changes.items },
    xp_change: 0, new_total_xp: 10, old_level: 1, new_level: 1, level_changed: false, current_streak: 1,
  })),
  getTodayMeals: jest.fn(async () => []),
};
jest.mock('../services/api', () => ({
  apiService: mockApi,
  apiErrorCode: () => null,
}));

// --- Pure helpers ------------------------------------------------------------

describe('meal helpers', () => {
  it('guesses the meal type from the time of day', () => {
    const at = (h: number) => new Date(2026, 11, 14, h, 0);
    expect(guessMealType(at(8))).toBe('breakfast');
    expect(guessMealType(at(13))).toBe('lunch');
    expect(guessMealType(at(17))).toBe('snack');
    expect(guessMealType(at(21))).toBe('dinner');
    expect(guessMealType(at(2))).toBe('dinner');
  });

  it('logs "yesterday" at the meal type\'s usual time', () => {
    const now = new Date(2026, 11, 14, 10, 0);
    expect(eatenAtFor('now', 'lunch', now)).toBeNull();
    const y = new Date(eatenAtFor('yesterday', 'dinner', now)!);
    expect(y.getDate()).toBe(13);
    expect(y.getHours()).toBe(21);
  });

  it('works out macros from the food list and changes amounts', () => {
    const two = itemFromFood(ROTI, 2);
    expect(two).toMatchObject({ protein: 6, carbs: 36, fats: 2, calories: 186, quantity: 2 });
    expect(withQuantity(two, 3, ROTI).protein).toBe(9);
    const custom = { food_id: null, name: 'Achaar', quantity: 1, unit: 'tbsp', protein: 0, carbs: 2, fats: 4, calories: 44 };
    expect(withQuantity(custom, 2).fats).toBe(8);
    expect(sumItems([two, itemFromFood(DAL, 1)]).protein).toBe(13);
  });

  it('steps in halves for small amounts', () => {
    const half = itemFromFood(RICE, 0.5);
    expect(quantityStep(half, 1)).toBe(1);
    expect(quantityStep(itemFromFood(RICE, 1), -1)).toBe(0.5);
    expect(quantityStep(itemFromFood(ROTI, 3), 1)).toBe(4);
    expect(quantityLabel(half)).toBe('½ katori');
    expect(quantityLabel(itemFromFood(PANEER, 2))).toBe('200 g');
  });

  it('finds foods by Hindi and Hinglish names', () => {
    expect(searchFoods(FOODS, 'chawal')[0].id).toBe('rice');
    expect(searchFoods(FOODS, 'phul')[0].id).toBe('roti');
    expect(searchFoods(FOODS, '')).toEqual([]);
  });
});

// --- Reminders -----------------------------------------------------------------

describe('meal reminders', () => {
  const { planReminders, reminderSlots } = require('../services/notificationService');
  const types = (plan: any[], day = 0) => plan.filter((p) => p.id.includes(`-${day}-`)).map((p) => p.slot.type);
  const TIMES = {
    breakfast: { time: '08:30', on: true },
    lunch: { time: '13:30', on: true },
    snack: { time: '17:00', on: false },
    dinner: { time: '20:30', on: true },
  };

  it('nudges only at the meals the member switched on, and skips meals already logged today', () => {
    const plan = planReminders({ now: new Date(2026, 11, 14, 7, 0), loggedTypesToday: new Set(['breakfast']), mealTimes: TIMES });
    expect(types(plan)).toEqual(['lunch', 'dinner']);
    expect(types(plan, 1)).toEqual(['breakfast', 'lunch', 'dinner']);
    expect(plan.find((p: any) => p.slot.type === 'lunch').date.getHours()).toBe(13);
  });

  it('follows changed times and keeps quiet hours (10 PM to 7 AM)', () => {
    const slots = reminderSlots({ ...TIMES, snack: { time: '17:15', on: true }, dinner: { time: '22:30', on: true }, breakfast: { time: '06:30', on: true } });
    expect(slots.map((s: any) => s.type)).toEqual(['lunch', 'snack']);
    expect(slots[1]).toMatchObject({ hour: 17, minute: 15 });
  });

  it('never schedules in the past', () => {
    const now = new Date(2026, 11, 14, 22, 0);
    const plan = planReminders({ now, loggedTypesToday: new Set(), mealTimes: TIMES });
    expect(plan.every((p: any) => p.date.getTime() > now.getTime())).toBe(true);
    expect(types(plan)).toEqual([]);
  });
});

// --- AI draft card ---------------------------------------------------------------

describe('MealDraftCard', () => {
  const { MealDraftCard } = require('../components/MealDraftCard');
  const { useFoods } = require('../store/useFoods');

  const draft: MealDraft = {
    items: [itemFromFood(ROTI, 2), { ...itemFromFood(RICE, 0.5), matched: true }, { food_id: null, name: 'Achaar', quantity: 1, unit: 'tbsp', protein: 0, carbs: 2, fats: 4, calories: 44, matched: false }],
    totals: { protein: 8, carbs: 59, fats: 6, calories: 322 },
    meal_type: 'lunch',
    description: '2 Roti, ½ Steamed rice, 1 Achaar',
  };

  beforeEach(() => useFoods.setState({ foods: FOODS, byId: Object.fromEntries(FOODS.map((f) => [f.id, f])), loaded: true }));

  it('lets the user fix amounts before logging, and flags AI estimates', () => {
    const onLog = jest.fn();
    const { getByTestId, getByText } = render(<MealDraftCard draft={draft} onLog={onLog} onEdit={jest.fn()} onDismiss={jest.fn()} />);
    expect(getByText('AI estimate, not in our food list')).toBeTruthy();
    fireEvent.press(getByTestId('draft-item-0-plus')); // 2 -> 3 roti
    fireEvent.press(getByTestId('draft-item-2-minus')); // achaar 1 -> 0.5
    fireEvent.press(getByTestId('draft-log'));
    const [items, mealType] = onLog.mock.calls[0];
    expect(mealType).toBe('lunch');
    expect(items[0]).toMatchObject({ food_id: 'roti', quantity: 3, protein: 9 });
    expect(items[2]).toMatchObject({ quantity: 0.5, fats: 2 });
  });

  it('removes an item when its amount reaches zero', () => {
    const onLog = jest.fn();
    const { getByTestId } = render(<MealDraftCard draft={draft} onLog={onLog} onEdit={jest.fn()} onDismiss={jest.fn()} />);
    fireEvent.press(getByTestId('draft-item-1-minus')); // ½ rice -> gone
    fireEvent.press(getByTestId('draft-log'));
    expect(onLog.mock.calls[0][0]).toHaveLength(2);
  });
});

// --- Log meal screen ------------------------------------------------------------------

describe('Log meal screen', () => {
  const Screen = require('../app/(tabs)/log-meal').default;
  const { SafeAreaProvider } = require('react-native-safe-area-context');
  const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
  const LogMealScreen = () => (
    <SafeAreaProvider initialMetrics={metrics}>
      <Screen />
    </SafeAreaProvider>
  );
  const { useAuth } = require('../store/useAuth');
  const { useMeals } = require('../store/useMeals');
  const { useFoods } = require('../store/useFoods');

  beforeEach(() => {
    jest.clearAllMocks();
    mockParams = {};
    useAuth.setState({ token: 'test-token' });
    useFoods.setState({ foods: [], byId: {}, loaded: false });
    useMeals.setState({ todayMeals: [] });
  });

  it('search -> tap to add -> log sends the items', async () => {
    const screen = render(<LogMealScreen />);
    await waitFor(() => expect(mockApi.getFoods).toHaveBeenCalled());
    await act(async () => {});
    fireEvent.changeText(screen.getByTestId('food-search'), 'roti');
    fireEvent.press(await screen.findByTestId('food-roti'));
    fireEvent.press(screen.getByTestId('item-0-plus')); // 1 -> 1.5
    fireEvent.press(screen.getByTestId('item-0-plus')); // 1.5 -> 2
    fireEvent.press(screen.getByTestId('meal-type-dinner'));
    await act(async () => {
      fireEvent.press(screen.getByTestId('log-meal-submit'));
    });
    expect(mockApi.logMeal).toHaveBeenCalledTimes(1);
    const payload = mockApi.logMeal.mock.calls[0][0];
    expect(payload.items).toEqual([{ food_id: 'roti', name: 'Roti / chapati', quantity: 2, unit: 'roti', protein: 6, carbs: 36, fats: 2 }]);
    expect(payload.meal_type).toBe('dinner');
    expect(payload.eaten_at).toBeNull();
    expect(await screen.findByText('Meal logged')).toBeTruthy();
  });

  it('logs for yesterday when Yesterday is picked', async () => {
    const screen = render(<LogMealScreen />);
    await act(async () => {});
    fireEvent.changeText(screen.getByTestId('food-search'), 'dal');
    fireEvent.press(await screen.findByTestId('food-dal'));
    fireEvent.press(screen.getByTestId('when-yesterday'));
    await act(async () => {
      fireEvent.press(screen.getByTestId('log-meal-submit'));
    });
    const payload = mockApi.logMeal.mock.calls[0][0];
    const eaten = new Date(payload.eaten_at);
    const y = new Date();
    y.setDate(y.getDate() - 1);
    expect(eaten.toDateString()).toBe(y.toDateString());
  });

  it("repeats yesterday's meal in one tap", async () => {
    const yMeal = { id: 7, description: 'Poha', protein: 4, carbs: 40, fats: 7, calories: 239, created_at: '', meal_type: 'breakfast' };
    mockApi.getRecentMeals.mockResolvedValueOnce({ recent: [], yesterday: { breakfast: yMeal, lunch: yMeal, snack: yMeal, dinner: yMeal } });
    const screen = render(<LogMealScreen />);
    const quick = await screen.findByTestId('quick-yesterday');
    await act(async () => {
      fireEvent.press(quick);
    });
    expect(mockApi.repeatMeal).toHaveBeenCalledWith(7, expect.objectContaining({ eaten_at: null }));
  });

  it('typed macros still work', async () => {
    const screen = render(<LogMealScreen />);
    await act(async () => {});
    fireEvent.press(screen.getByTestId('toggle-manual'));
    fireEvent.changeText(screen.getByLabelText('Protein in grams'), '30');
    fireEvent.changeText(screen.getByLabelText('Carbs in grams'), '50');
    fireEvent.changeText(screen.getByLabelText('Fats in grams'), '10');
    await act(async () => {
      fireEvent.press(screen.getByTestId('log-meal-submit'));
    });
    expect(mockApi.logMeal.mock.calls[0][0]).toMatchObject({ protein: 30, carbs: 50, fats: 10, source: 'manual' });
  });

  it('edits a meal from today', async () => {
    const meal = { id: 5, description: '2 Roti', protein: 6, carbs: 36, fats: 2, calories: 186, created_at: new Date().toISOString(), meal_type: 'lunch', items: [itemFromFood(ROTI, 2)] };
    useMeals.setState({ todayMeals: [meal] });
    mockParams = { mealId: '5' };
    const screen = render(<LogMealScreen />);
    await act(async () => {});
    expect(screen.getByText('Edit meal')).toBeTruthy();
    fireEvent.press(screen.getByTestId('item-0-plus'));
    await act(async () => {
      fireEvent.press(screen.getByTestId('log-meal-submit'));
    });
    expect(mockApi.editMeal).toHaveBeenCalledWith(5, expect.objectContaining({ meal_type: 'lunch' }));
    expect(mockApi.editMeal.mock.calls[0][1].items[0]).toMatchObject({ food_id: 'roti', quantity: 3 });
    expect(mockApi.logMeal).not.toHaveBeenCalled();
  });
});
