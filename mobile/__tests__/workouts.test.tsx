/**
 * Workout planning: ready-made plans, the plan builder rules, the logger and the summary.
 */
import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';

jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
const mockPush = jest.fn();
const mockReplace = jest.fn();
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => {
  const R = require('react');
  return {
    router: { back: jest.fn(), replace: (...a: any[]) => mockReplace(...a), push: (...a: any[]) => mockPush(...a), canGoBack: () => true },
    useRouter: () => ({ back: jest.fn(), replace: mockReplace, push: mockPush, setParams: jest.fn(), canGoBack: () => true }),
    useLocalSearchParams: () => mockParams,
    useFocusEffect: (cb: () => void) => R.useEffect(cb, [cb]),
  };
});
jest.mock('expo-image', () => ({ Image: () => null }));
jest.mock('expo-video', () => ({ useVideoPlayer: () => ({ play: jest.fn() }), VideoView: () => null }));
jest.mock('../services/api', () => {
  const actual = jest.requireActual('../services/api');
  return {
    ...actual,
    apiService: {
      getWorkoutPlan: jest.fn(),
      getWorkouts: jest.fn(),
      saveWorkoutPlan: jest.fn(),
      deleteWorkoutPlan: jest.fn(),
      saveWorkout: jest.fn(),
      getLastSets: jest.fn(),
    },
  };
});

import { apiService } from '../services/api';
import { useWorkout } from '../store/useWorkout';
import { EXERCISES, getExercise } from '../utils/exercises';
import {
  buildPlan,
  liveExercise,
  LiveWorkout,
  startWorkout,
  swapChoices,
  TEMPLATES,
  templateToPlan,
  toPayload,
} from '../utils/workouts';

const api = apiService as jest.Mocked<typeof apiService>;
const { SafeAreaProvider } = require('react-native-safe-area-context');
const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const show = (el: React.ReactElement) => render(<SafeAreaProvider initialMetrics={metrics}>{el}</SafeAreaProvider>);
const HOME_OK = ['bodyweight', 'dumbbell', 'band', 'trx'];

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = {};
  useWorkout.getState().reset();
  api.getWorkoutPlan.mockResolvedValue({ plan: null });
  api.getWorkouts.mockResolvedValue({ sessions: [], this_week: 0, total: 0 });
  api.getLastSets.mockResolvedValue({ last: {} });
});

describe('ready-made plans', () => {
  it('only use exercises from the library, with no repeats in a day', () => {
    for (const t of TEMPLATES) {
      expect(t.days.length).toBe(t.perWeek);
      for (const d of t.days) {
        const ids = d.exercises.map((e) => e.id);
        expect(new Set(ids).size).toBe(ids.length);
        for (const id of ids) expect(getExercise(id)).toBeTruthy();
      }
    }
  });

  it('home plan needs no gym equipment', () => {
    const home = TEMPLATES.find((t) => t.where === 'home')!;
    for (const d of home.days) for (const e of d.exercises) {
      expect(getExercise(e.id)!.equipment.every((q) => HOME_OK.includes(q))).toBe(true);
    }
  });
});

describe('Build my plan', () => {
  it('makes a sensible plan for every choice', () => {
    for (const days of [2, 3, 4, 5, 6]) for (const where of ['gym', 'home'] as const) for (const level of ['beginner', 'intermediate'] as const) for (const minutes of [30, 45, 60, 75]) {
      const p = buildPlan({ goal: 'muscle', days, minutes, where, level });
      expect(p.days.length).toBe(days);
      for (const d of p.days) {
        const ids = d.exercises.map((e) => e.id);
        expect(ids.length).toBeGreaterThanOrEqual(where === 'home' ? 3 : 4);
        expect(new Set(ids).size).toBe(ids.length);
        if (where === 'home') for (const id of ids) expect(getExercise(id)!.equipment.every((q) => HOME_OK.includes(q))).toBe(true);
      }
    }
  });

  it('follows the goal and the time', () => {
    const strength = buildPlan({ goal: 'strength', days: 4, minutes: 30, where: 'gym', level: 'intermediate' });
    expect(strength.days.map((d) => d.name)).toEqual(['Upper A', 'Lower A', 'Upper B', 'Lower B']);
    expect(strength.days[0].exercises).toHaveLength(4);
    expect(strength.days[0].exercises[0].reps).toBe('4-6');
    const lean = buildPlan({ goal: 'fat_loss', days: 3, minutes: 75, where: 'gym', level: 'beginner' });
    expect(lean.days[0].exercises.length).toBe(7);
    expect(lean.days[0].exercises[0].reps).toBe('10-12');
    // Day B is not a copy of day A
    expect(lean.days[0].exercises[0].id).not.toBe(lean.days[1].exercises[0].id);
  });

  it('swaps stay on the same muscle, and home swaps need no machines', () => {
    const curl = getExercise(92)!;
    const swaps = swapChoices(curl, 'home');
    expect(swaps.length).toBeGreaterThan(0);
    expect(swaps.every((s) => s.equipment.every((q) => HOME_OK.includes(q)))).toBe(true);
  });
});

describe('logging helpers', () => {
  it('pre-fills from last time and only saves ticked sets', () => {
    const ex = liveExercise(73, 3, '8-12', { '73': { date: '', sets: [{ kg: 50, reps: 8 }, { kg: 52.5, reps: 6 }], best_kg: 52.5, best_e1rm: 60 } });
    expect(ex.sets.map((s) => [s.kg, s.reps])).toEqual([['50', '8'], ['52.5', '6'], ['52.5', '6']]);
    const w: LiveWorkout = { ...startWorkout('Push', 0, []), exercises: [ex] };
    expect(toPayload(w)).toBeNull();
    w.exercises[0].sets[0].done = true;
    w.exercises[0].sets[1] = { kg: '55', reps: '5', done: true };
    const p = toPayload(w)!;
    expect(p.exercises).toEqual([{ id: 73, sets: [{ kg: 50, reps: 8 }, { kg: 55, reps: 5 }] }]);
    expect(p.plan_day).toBe(0);
    expect(p.client_id).toMatch(/^w-/);
  });
});

describe('Plans and plan screens', () => {
  const Plans = require('../app/(tabs)/plans').default;
  const PlanScreen = require('../app/(tabs)/plan').default;

  it('lists the ready-made plans and opens one', () => {
    show(<Plans />);
    for (const t of TEMPLATES) expect(screen.getByTestId(`template-${t.key}`)).toBeTruthy();
    fireEvent.press(screen.getByTestId('template-ppl-6'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/(tabs)/plan', params: { template: 'ppl-6' } });
  });

  it('swaps an exercise and saves the plan', async () => {
    mockParams = { template: 'full-body-3' };
    api.saveWorkoutPlan.mockImplementation(async (p) => ({ plan: { ...p, id: 1, next_day: 0 } }));
    show(<PlanScreen />);
    expect(screen.getByText('Beginner full body')).toBeTruthy();
    fireEvent.press(screen.getByTestId('plan-ex-0-0-swap'));
    const swaps = swapChoices(getExercise(615)!, 'gym');
    fireEvent.press(screen.getByTestId(`pick-${swaps[0].id}`));
    fireEvent.press(screen.getByTestId('use-plan'));
    await waitFor(() => expect(api.saveWorkoutPlan).toHaveBeenCalled());
    const saved = api.saveWorkoutPlan.mock.calls[0][0];
    expect(saved.template).toBe('full-body-3');
    expect(saved.days[0].exercises[0].id).toBe(swaps[0].id);
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/(tabs)/coach'));
    expect(useWorkout.getState().plan?.name).toBe('Beginner full body');
  });

  it('builder makes a draft plan', () => {
    const Builder = require('../app/(tabs)/plan-builder').default;
    show(<Builder />);
    fireEvent.press(screen.getByTestId('days-4'));
    fireEvent.press(screen.getByTestId('where-home'));
    expect(screen.getByTestId('builder-preview').props.children).toBe('Upper, Lower, Upper, Lower');
    fireEvent.press(screen.getByTestId('build-plan'));
    expect(useWorkout.getState().draft?.days).toHaveLength(4);
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/(tabs)/plan', params: { source: 'draft' } });
  });
});

describe('Workout logger', () => {
  const Workout = require('../app/(tabs)/workout').default;
  const Done = require('../app/(tabs)/workout-done').default;

  it('logs sets with last-time numbers, runs the rest timer and saves', async () => {
    const plan = { ...templateToPlan(TEMPLATES[0]), id: 1, next_day: 0 };
    api.getWorkoutPlan.mockResolvedValue({ plan });
    api.getLastSets.mockResolvedValue({ last: { '615': { date: '2026-12-14T10:00:00Z', sets: [{ kg: 60, reps: 8 }], best_kg: 60, best_e1rm: 76 } } });
    api.saveWorkout.mockImplementation(async (p) => ({
      session: { id: 9, name: p.name, plan_day: 0, started_at: p.started_at, finished_at: p.finished_at, duration_s: 600, volume_kg: 480, set_count: 1, exercise_count: 1, exercise_ids: [615], prs: [], xp_awarded: 30, exercises: p.exercises },
      prs: [{ exercise_id: 615, kind: 'weight', value: 62.5, previous: 60 }],
      xp_awarded: 30, new_total_xp: 130, level_up: false, duplicate: false,
    }));
    mockParams = { day: '0' };
    show(<Workout />);
    await waitFor(() => expect(screen.getByTestId('set-0-0-kg')).toBeTruthy());
    expect(screen.getByTestId('set-0-0-kg').props.value).toBe('60');
    expect(screen.getAllByText('60 × 8').length).toBeGreaterThan(0);

    fireEvent.changeText(screen.getByTestId('set-0-0-kg'), '62.5');
    fireEvent.press(screen.getByTestId('set-0-0-tick'));
    expect(screen.getByTestId('rest-timer')).toBeTruthy();
    fireEvent.press(screen.getByTestId('rest-skip'));
    expect(screen.queryByTestId('rest-timer')).toBeNull();
    // Kept on the phone while lifting
    expect(useWorkout.getState().live?.exercises[0].sets[0]).toEqual({ kg: '62.5', reps: '8', done: true });

    fireEvent.press(screen.getByTestId('finish-workout'));
    await act(async () => {
      fireEvent.press(screen.getByText('Finish & save'));
    });
    await waitFor(() => expect(api.saveWorkout).toHaveBeenCalled());
    const payload = api.saveWorkout.mock.calls[0][0];
    expect(payload.exercises).toEqual([{ id: 615, sets: [{ kg: 62.5, reps: 8 }] }]);
    expect(payload.plan_day).toBe(0);
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/(tabs)/workout-done'));
    expect(useWorkout.getState().live).toBeNull();
    expect(useWorkout.getState().plan?.next_day).toBe(1);

    show(<Done />);
    expect(screen.getByText('1 new record')).toBeTruthy();
    expect(screen.getByText(/Heaviest ever: 62.5 kg/)).toBeTruthy();
  });

  it('keeps the workout when saving fails', async () => {
    api.saveWorkout.mockRejectedValue(new Error('offline'));
    const w = startWorkout('Workout', null, [{ id: 92, sets: 2, reps: '10' }]);
    w.exercises[0].sets[0] = { kg: '12', reps: '10', done: true };
    useWorkout.getState().setLive(w);
    show(<Workout />);
    await waitFor(() => expect(screen.getByTestId('finish-workout')).toBeTruthy());
    fireEvent.press(screen.getByTestId('finish-workout'));
    await act(async () => {
      fireEvent.press(screen.getByText('Finish & save'));
    });
    await waitFor(() => expect(screen.getByText(/Your workout is safe on this phone/)).toBeTruthy());
    expect(useWorkout.getState().live?.clientId).toBe(w.clientId);
  });

  it('adds an exercise to an empty workout', async () => {
    mockParams = { blank: '1' };
    show(<Workout />);
    await waitFor(() => expect(screen.getByText('Empty workout')).toBeTruthy());
    fireEvent.press(screen.getByTestId('add-exercise'));
    fireEvent.changeText(screen.getByTestId('sheet-search'), 'dand');
    await act(async () => {
      fireEvent.press(screen.getByTestId('pick-1080'));
    });
    await waitFor(() => expect(useWorkout.getState().live?.exercises.map((e) => e.id)).toEqual([1080]));
  });
});

describe('Coach card', () => {
  const { TodayWorkout } = require('../components/coach/TodayWorkout');

  it('nudges to pick a plan, then shows the next day', async () => {
    show(<TodayWorkout />);
    await waitFor(() => expect(screen.getByTestId('pick-plan')).toBeTruthy());
    fireEvent.press(screen.getByTestId('pick-plan'));
    expect(mockPush).toHaveBeenCalledWith('/(tabs)/plans');

    api.getWorkoutPlan.mockResolvedValue({ plan: { ...templateToPlan(TEMPLATES[1]), id: 2, next_day: 1 } });
    useWorkout.setState({ planLoaded: false });
    show(<TodayWorkout />);
    await waitFor(() => expect(screen.getByText('Lower A')).toBeTruthy());
    fireEvent.press(screen.getByTestId('start-workout'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/(tabs)/workout', params: { day: '1', blank: '' } });
  });
});

it('library still has the exercises the plans need', () => {
  expect(EXERCISES.length).toBeGreaterThan(120);
});
