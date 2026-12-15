/**
 * Launch design: onboarding maths, meal-time helpers, the typed fix box,
 * Today's protein line, share cards (never weight or calories) and the plans screen.
 */
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import type { Badge, Food, MealItem } from '../services/api';
import { itemFromFood } from '../utils/meals';

jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
const mockBack = jest.fn();
const mockReplace = jest.fn();
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  router: { back: (...a: any[]) => mockBack(...a), replace: (...a: any[]) => mockReplace(...a), push: jest.fn(), canGoBack: () => true },
  useRouter: () => ({ back: mockBack, replace: mockReplace, push: jest.fn(), canGoBack: () => true }),
  useLocalSearchParams: () => mockParams,
}));
jest.mock('expo-linear-gradient', () => ({ LinearGradient: ({ children }: any) => children ?? null }));

const ROTI: Food = { id: 'roti', name: 'Roti / chapati', aliases: ['chapati', 'phulka'], unit: 'roti', grams: 40, protein: 3, carbs: 18, fats: 1, calories: 93, veg: true, category: 'breads' };
const RICE: Food = { id: 'rice', name: 'Steamed rice', aliases: ['chawal'], unit: 'katori', grams: 150, protein: 4, carbs: 42, fats: 0, calories: 184, veg: true, category: 'rice' };
const CURD: Food = { id: 'curd', name: 'Curd / dahi', aliases: ['dahi'], unit: 'katori', grams: 150, protein: 5, carbs: 7, fats: 5, calories: 92, veg: true, category: 'dairy' };
const FOODS = [ROTI, RICE, CURD];

// --- Onboarding maths ---------------------------------------------------------

describe('targetsFor / proteinBounds', () => {
  const { targetsFor, proteinBounds } = require('../store/useOnboarding');

  it('matches the server for the sample member (72 kg, build muscle)', () => {
    const t = targetsFor('male', 24, 175, 72, 'muscle_gain');
    expect(t.protein).toBe(130); // 1.8 g/kg
    expect(t.calories).toBeGreaterThan(2500);
    expect(t.fats).toBe(Math.round((t.calories * 0.25) / 9));
  });

  it('gives cut and recomp more protein per kg than maintenance', () => {
    const cut = targetsFor('female', 30, 160, 60, 'fat_loss');
    const keep = targetsFor('female', 30, 160, 60, 'maintenance');
    expect(cut.protein).toBeGreaterThan(keep.protein);
    expect(cut.calories).toBeLessThan(keep.calories);
    expect(cut.calories).toBeGreaterThanOrEqual(1200);
  });

  it('keeps an edited target within safe limits', () => {
    expect(proteinBounds(72)).toEqual({ min: 58, max: 216 });
    expect(proteinBounds(40).min).toBe(40);
  });
});

describe('perKgLine', () => {
  const { perKgLine } = require('../utils/proteinIdeas');
  it('explains the number in plain words', () => {
    expect(perKgLine(130, 72, 'muscle_gain')).toBe('1.8 g per kg, the standard range for building muscle.');
  });
});

// --- Meal times ----------------------------------------------------------------

describe('meal time helpers', () => {
  const m = require('../utils/mealTimes');
  const TIMES = m.DEFAULT_MEAL_TIMES;

  it('formats 24h times for people', () => {
    expect(m.to12h('13:30')).toBe('1:30 PM');
    expect(m.to12h('00:05')).toBe('12:05 AM');
    expect(m.hhmm(m.minutesOf('08:30') + 90)).toBe('10:00');
    expect(m.hhmm(-15)).toBe('23:45');
  });

  it('picks the meal closest to now', () => {
    expect(m.mealTypeNow(TIMES, new Date(2026, 11, 15, 8, 0))).toBe('breakfast');
    expect(m.mealTypeNow(TIMES, new Date(2026, 11, 15, 13, 40))).toBe('lunch');
    expect(m.mealTypeNow(TIMES, new Date(2026, 11, 15, 21, 0))).toBe('dinner');
  });

  it('describes the reminders the member will get', () => {
    expect(m.reminderLine(TIMES)).toBe('Three reminders a day: 8:30 AM, 1:30 PM and 8:30 PM. Never after 10 PM.');
    const one = { ...TIMES, breakfast: { time: '08:30', on: false }, dinner: { time: '20:30', on: false } };
    expect(m.reminderLine(one)).toBe('One reminder a day: 1:30 PM. Never after 10 PM.');
  });

  it('dates a meal logged for yesterday at that meal time', () => {
    const d = m.yesterdayAt('dinner', TIMES, new Date(2026, 11, 15, 9, 0));
    expect([d.getDate(), d.getHours(), d.getMinutes()]).toEqual([14, 20, 30]);
  });
});

// --- Fix box -------------------------------------------------------------------

describe('applyFix', () => {
  const { applyFix } = require('../components/log/ConfirmCard');
  const items: MealItem[] = [itemFromFood(ROTI, 2), itemFromFood(RICE, 1)];

  it('changes an amount', () => {
    const r = applyFix(items, 'change 2 roti to 3', FOODS);
    expect(r.changed).toBe(true);
    expect(r.items[0].quantity).toBe(3);
    expect(r.items[0].protein).toBe(9);
  });

  it('removes an item, by English or Hinglish name', () => {
    expect(applyFix(items, 'remove rice', FOODS).items.map((i: MealItem) => i.food_id)).toEqual(['roti']);
    expect(applyFix(items, 'no chawal', FOODS).items.map((i: MealItem) => i.food_id)).toEqual(['roti']);
  });

  it('adds an item from the food list', () => {
    const r = applyFix(items, 'add 1 katori curd', FOODS);
    expect(r.changed).toBe(true);
    expect(r.items.map((i: MealItem) => i.food_id)).toEqual(['roti', 'rice', 'curd']);
  });

  it('leaves the meal alone when it does not understand', () => {
    const r = applyFix(items, 'make it tastier', FOODS);
    expect(r.changed).toBe(false);
    expect(r.items).toBe(items);
  });
});

// --- Today ---------------------------------------------------------------------

describe('Today protein line', () => {
  jest.doMock('../services/api', () => ({ apiService: {}, apiErrorCode: () => null }));
  const { proteinLine } = require('../app/(tabs)/index');
  it('says how much is left and suggests food from the member’s style', () => {
    expect(proteinLine(130, 130, 'veg')).toBe('Target hit. Anything more is a bonus.');
    expect(proteinLine(60, 130, 'veg')).toMatch(/^70 g to go\. /);
  });
});

// --- Share cards ---------------------------------------------------------------

describe('share cards', () => {
  const { ShareCard, bestBadge } = require('../components/share/ShareCards');
  const data = {
    name: 'Ayush',
    gym: 'Iron Paradise',
    week: { start: '2026-12-07', end: '2026-12-13', days: [true, true, false, true, true, true, true], proteinDays: 6, loggedDays: 7 },
    rank: 5,
    streak: 12,
    bands: 1,
    badge: null,
    level: 8,
    xp: 1500,
  };

  it('shows the week recap without weight or calories', () => {
    render(<ShareCard kind="recap" data={data} photoUri={null} />);
    expect(screen.getByText('6 DAYS')).toBeTruthy();
    expect(screen.getByText('MY WEEK · 7 TO 13 DEC')).toBeTruthy();
    expect(screen.getByText('#5')).toBeTruthy();
    expect(screen.getByText('AYUSH · IRON PARADISE')).toBeTruthy();
    expect(screen.queryByText(/kcal|calorie|kg/i)).toBeNull();
  });

  it('renders the level and streak cards', () => {
    render(<ShareCard kind="level" data={data} photoUri={null} />);
    expect(screen.getByText('LV 8')).toBeTruthy();
    render(<ShareCard kind="streak" data={data} photoUri={null} />);
    expect(screen.getByText('Logged every day for 12 days. One band earned.')).toBeTruthy();
  });

  it('shows off the rarest, newest badge', () => {
    const b = (id: number, tier: Badge['tier'], unlocked: boolean, at: string | null): Badge => ({ id, name: `B${id}`, description: '', tier, icon: '', unlocked, unlocked_at: at });
    expect(bestBadge([b(1, 'bronze', true, '2026-12-10'), b(2, 'gold', false, null), b(3, 'silver', true, '2026-12-01'), b(4, 'silver', true, '2026-12-05')])?.id).toBe(4);
    expect(bestBadge([b(2, 'gold', false, null)])).toBeNull();
  });
});

// --- Plans ---------------------------------------------------------------------

describe('Paywall', () => {
  const Paywall = require('../app/paywall').default;
  beforeEach(() => {
    mockBack.mockClear();
    mockParams = {};
  });

  it('shows the AI chip only after the third AI log', () => {
    mockParams = { from: 'ai' };
    render(<Paywall />);
    expect(screen.getByText('3 AI logs done')).toBeTruthy();
    mockParams = {};
    render(<Paywall />);
    expect(screen.queryByText('3 AI logs done')).toBeNull();
  });

  it('switches plans and updates the terms', () => {
    render(<Paywall />);
    expect(screen.getByText(/you pay ₹999 for a year/)).toBeTruthy();
    fireEvent.press(screen.getByTestId('plan-monthly'));
    expect(screen.getByText(/you pay ₹149 for a month/)).toBeTruthy();
  });

  it('says Pro is coming soon instead of charging, then closes', () => {
    render(<Paywall />);
    fireEvent.press(screen.getByTestId('paywall-start'));
    expect(screen.getByTestId('pro-soon')).toBeTruthy();
    expect(screen.queryByText(/Google Play/)).toBeNull();
    fireEvent.press(screen.getByTestId('paywall-start'));
    expect(mockBack).toHaveBeenCalled();
  });

  it('Stay on Free closes', () => {
    render(<Paywall />);
    fireEvent.press(screen.getByTestId('paywall-free'));
    expect(mockBack).toHaveBeenCalledTimes(1);
  });
});
