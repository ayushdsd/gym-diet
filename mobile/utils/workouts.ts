/**
 * Workout planning: ready-made plans, the "Build my plan" rules, and the
 * in-progress workout the logger keeps on the phone until Finish.
 *
 * Plans only reference exercise ids from the offline library (utils/exercises).
 * The server stores the chosen plan and finished workouts (/workouts).
 */
import type { PlanDay, PlanExercise, WorkoutPlan, WorkoutPayload, LastSets } from '../services/api';
import { EXERCISES, getExercise, type Equipment, type Exercise } from './exercises';
import storage from './storage';

// ---------------------------------------------------------------------------
// Ready-made plans
// ---------------------------------------------------------------------------

export type Level = 'beginner' | 'intermediate';
export type Where = 'gym' | 'home';

export interface Template {
  key: string;
  name: string;
  short: string;
  blurb: string;
  perWeek: number;
  minutes: number;
  level: Level;
  where: Where;
  days: PlanDay[];
}

const ex = (id: number, sets: number, reps: string): PlanExercise => ({ id, sets, reps });

export const TEMPLATES: Template[] = [
  {
    key: 'full-body-3',
    name: 'Beginner full body',
    short: 'FULL BODY',
    blurb: 'Whole body, 3 days a week. The best start if you are new or coming back.',
    perWeek: 3, minutes: 50, level: 'beginner', where: 'gym',
    days: [
      { name: 'Full body A', exercises: [ex(615, 3, '8-10'), ex(73, 3, '8-10'), ex(1117, 3, '10-12'), ex(567, 2, '10-12'), ex(365, 2, '10-12'), ex(167, 2, '15')] },
      { name: 'Full body B', exercises: [ex(507, 3, '8-10'), ex(355, 3, '10-12'), ex(537, 3, '10-12'), ex(371, 3, '10-12'), ex(348, 2, '12-15'), ex(92, 2, '10-12')] },
      { name: 'Full body C', exercises: [ex(1747, 3, '8-10'), ex(75, 3, '10'), ex(81, 3, '10'), ex(206, 2, '10'), ex(1900, 2, '12'), ex(377, 2, '12')] },
    ],
  },
  {
    key: 'upper-lower-4',
    name: 'Upper / Lower',
    short: 'UPPER LOWER',
    blurb: 'Upper body, then legs, twice a week. Strong and balanced, easy to fit around work.',
    perWeek: 4, minutes: 60, level: 'intermediate', where: 'gym',
    days: [
      { name: 'Upper A', exercises: [ex(73, 4, '6-8'), ex(83, 4, '6-8'), ex(567, 3, '8-10'), ex(355, 3, '10'), ex(92, 2, '12'), ex(1900, 2, '12')] },
      { name: 'Lower A', exercises: [ex(615, 4, '6-8'), ex(507, 3, '8'), ex(371, 3, '10-12'), ex(366, 3, '12'), ex(622, 3, '15')] },
      { name: 'Upper B', exercises: [ex(537, 4, '8-10'), ex(1117, 4, '10'), ex(543, 3, '10'), ex(477, 3, '8-10'), ex(348, 3, '15'), ex(272, 2, '12'), ex(246, 2, '12')] },
      { name: 'Lower B', exercises: [ex(184, 3, '5'), ex(1414, 3, '10'), ex(1706, 3, '10'), ex(365, 3, '12'), ex(590, 3, '15'), ex(167, 3, '15')] },
    ],
  },
  {
    key: 'ppl-6',
    name: 'Push Pull Legs',
    short: 'PPL',
    blurb: 'The classic 6 day split. Each muscle twice a week, for people who love the gym.',
    perWeek: 6, minutes: 60, level: 'intermediate', where: 'gym',
    days: [
      { name: 'Push A', exercises: [ex(73, 4, '6-8'), ex(537, 3, '8-10'), ex(567, 3, '8-10'), ex(348, 3, '12-15'), ex(1900, 3, '10-12'), ex(1513, 2, '12')] },
      { name: 'Pull A', exercises: [ex(184, 3, '5'), ex(355, 3, '8-10'), ex(1117, 3, '10'), ex(222, 3, '15'), ex(92, 3, '10'), ex(272, 2, '12')] },
      { name: 'Legs A', exercises: [ex(615, 4, '6-8'), ex(507, 3, '8-10'), ex(371, 3, '10-12'), ex(366, 3, '12'), ex(622, 4, '12-15'), ex(167, 3, '15')] },
      { name: 'Push B', exercises: [ex(566, 4, '6-8'), ex(1773, 3, '10'), ex(1922, 3, '12'), ex(1744, 3, '15'), ex(246, 3, '10'), ex(194, 2, '8-12')] },
      { name: 'Pull B', exercises: [ex(475, 4, '6-10'), ex(83, 3, '8'), ex(1725, 3, '10'), ex(1775, 3, '15'), ex(91, 3, '10'), ex(95, 2, '12')] },
      { name: 'Legs B', exercises: [ex(257, 3, '6-8'), ex(294, 3, '10'), ex(1706, 3, '10'), ex(365, 3, '12'), ex(590, 4, '15'), ex(377, 3, '12')] },
    ],
  },
  {
    key: 'bro-split-5',
    name: 'Bro split',
    short: 'BRO SPLIT',
    blurb: 'One muscle a day: chest, back, shoulders, legs, arms. Big pump, easy to follow.',
    perWeek: 5, minutes: 55, level: 'intermediate', where: 'gym',
    days: [
      { name: 'Chest', exercises: [ex(73, 4, '6-10'), ex(537, 3, '8-10'), ex(1694, 3, '10'), ex(238, 3, '12'), ex(1922, 2, '15')] },
      { name: 'Back', exercises: [ex(184, 3, '5'), ex(355, 4, '8-10'), ex(83, 3, '8'), ex(1117, 3, '10'), ex(1726, 2, '12')] },
      { name: 'Shoulders', exercises: [ex(567, 4, '8-10'), ex(348, 4, '12-15'), ex(1775, 3, '15'), ex(1731, 2, '12'), ex(572, 3, '12')] },
      { name: 'Legs', exercises: [ex(615, 4, '6-8'), ex(371, 3, '10-12'), ex(507, 3, '8-10'), ex(366, 3, '12'), ex(622, 4, '15')] },
      { name: 'Arms', exercises: [ex(91, 3, '10'), ex(246, 3, '10'), ex(465, 3, '10'), ex(1900, 3, '12'), ex(272, 2, '12'), ex(1513, 2, '12')] },
    ],
  },
  {
    key: 'home-3',
    name: 'Home: dumbbells',
    short: 'HOME',
    blurb: 'A pair of dumbbells and your floor. 3 days, no gym needed.',
    perWeek: 3, minutes: 40, level: 'beginner', where: 'home',
    days: [
      { name: 'Home A', exercises: [ex(1080, 3, '10-15'), ex(567, 3, '10'), ex(1706, 3, '10'), ex(205, 3, '10'), ex(197, 3, '12'), ex(622, 3, '15')] },
      { name: 'Home B', exercises: [ex(2669, 3, '10'), ex(81, 3, '10'), ex(487, 3, '12'), ex(92, 3, '12'), ex(272, 2, '12'), ex(377, 3, '12'), ex(167, 3, '15')] },
      { name: 'Home C', exercises: [ex(206, 3, '12'), ex(1080, 3, '12'), ex(2773, 3, '12'), ex(348, 3, '15'), ex(211, 3, '12'), ex(576, 2, '15')] },
    ],
  },
];

export const getTemplate = (key: string | null | undefined) => TEMPLATES.find((t) => t.key === key);

export function templateToPlan(t: Template): WorkoutPlan {
  return { name: t.name, template: t.key, days: t.days.map((d) => ({ name: d.name, exercises: d.exercises.map((e) => ({ ...e })) })) };
}

// ---------------------------------------------------------------------------
// "Build my plan": simple, explainable rules
// ---------------------------------------------------------------------------

export type Goal = 'muscle' | 'strength' | 'fat_loss' | 'fit';

export interface BuilderInput {
  goal: Goal;
  days: number; // 2..6
  minutes: number; // 30 | 45 | 60 | 75
  where: Where;
  level: Level;
}

type Slot =
  | 'squat' | 'hinge' | 'hpush' | 'ipush' | 'vpush' | 'vpull' | 'hpull'
  | 'lateral' | 'rear' | 'biceps' | 'triceps' | 'quad' | 'hamcurl' | 'calves' | 'core' | 'fly';

const COMPOUND: Slot[] = ['squat', 'hinge', 'hpush', 'ipush', 'vpush', 'vpull', 'hpull'];

/** Candidates in order of preference. Home lists use dumbbells and body weight only. */
const SLOTS: Record<Slot, { gym: number[]; home: number[] }> = {
  squat: { gym: [615, 1747, 1414, 257], home: [1706, 205, 206] },
  hinge: { gym: [507, 184, 294], home: [] },
  hpush: { gym: [73, 75, 1694], home: [1080, 2764] },
  ipush: { gym: [537, 538, 1773, 1660], home: [1080] },
  vpush: { gym: [567, 566, 543], home: [567] },
  vpull: { gym: [355, 475, 477, 2623], home: [] },
  hpull: { gym: [1117, 83, 81, 1725, 380], home: [81, 2669, 2773] },
  lateral: { gym: [348, 1744, 1378], home: [348] },
  rear: { gym: [222, 1775, 822], home: [487, 82] },
  biceps: { gym: [92, 91, 95, 272], home: [92, 272, 1192] },
  triceps: { gym: [1900, 246, 1513, 660], home: [211, 197, 655] },
  quad: { gym: [371, 375, 374], home: [206] },
  hamcurl: { gym: [366, 365, 367], home: [] },
  calves: { gym: [622, 590], home: [622, 1243] },
  core: { gym: [167, 377, 576], home: [167, 377, 576] },
  fly: { gym: [1922, 238, 135], home: [238] },
};

const DAY_SLOTS: Record<string, Slot[]> = {
  'Full body': ['squat', 'hpush', 'hpull', 'hinge', 'vpush', 'vpull', 'core', 'biceps', 'triceps'],
  Upper: ['hpush', 'hpull', 'vpush', 'vpull', 'lateral', 'biceps', 'triceps', 'rear'],
  Lower: ['squat', 'hinge', 'quad', 'hamcurl', 'calves', 'core', 'core'],
  Push: ['hpush', 'vpush', 'ipush', 'lateral', 'triceps', 'fly', 'triceps'],
  Pull: ['vpull', 'hpull', 'rear', 'biceps', 'hinge', 'hpull', 'biceps'],
  Legs: ['squat', 'hinge', 'quad', 'hamcurl', 'calves', 'core', 'quad'],
};

function splitFor(days: number, level: Level): string[] {
  switch (days) {
    case 2: return ['Full body', 'Full body'];
    case 3: return level === 'beginner' ? ['Full body', 'Full body', 'Full body'] : ['Push', 'Pull', 'Legs'];
    case 4: return ['Upper', 'Lower', 'Upper', 'Lower'];
    case 5: return ['Upper', 'Lower', 'Push', 'Pull', 'Legs'];
    default: return ['Push', 'Pull', 'Legs', 'Push', 'Pull', 'Legs'];
  }
}

export function exerciseCount(minutes: number): number {
  if (minutes <= 30) return 4;
  if (minutes <= 45) return 5;
  if (minutes <= 60) return 6;
  return 7;
}

function repsFor(goal: Goal, compound: boolean): string {
  if (goal === 'strength') return compound ? '4-6' : '8-10';
  if (goal === 'fat_loss') return compound ? '10-12' : '12-15';
  if (goal === 'fit') return compound ? '8-12' : '12-15';
  return compound ? '6-10' : '10-12';
}

function setsFor(level: Level, goal: Goal, compound: boolean, slotIndex: number): number {
  if (level === 'beginner') return compound && slotIndex < 3 ? 3 : 2;
  if (goal === 'strength' && compound) return 4;
  return slotIndex < 2 ? 4 : 3;
}

export function buildPlan(input: BuilderInput): WorkoutPlan {
  const days = Math.max(2, Math.min(6, Math.round(input.days)));
  const split = splitFor(days, input.level);
  const count = exerciseCount(input.minutes);
  const seen: Record<string, number> = {};
  const letters = 'ABC';

  const planDays: PlanDay[] = split.map((type) => {
    const variant = seen[type] ?? 0;
    seen[type] = variant + 1;
    const used = new Set<number>();
    const out: PlanExercise[] = [];
    for (const slot of DAY_SLOTS[type]) {
      if (out.length >= count) break;
      const list = SLOTS[slot][input.where];
      if (!list.length) continue;
      // Second and third days of the same type rotate to the next choice
      const order = list.map((_, i) => list[(i + variant) % list.length]);
      const id = order.find((x) => !used.has(x) && getExercise(x));
      if (!id) continue;
      used.add(id);
      const compound = COMPOUND.includes(slot);
      out.push({ id, sets: setsFor(input.level, input.goal, compound, out.length), reps: repsFor(input.goal, compound) });
    }
    const repeats = split.filter((s) => s === type).length;
    return { name: repeats > 1 ? `${type} ${letters[variant] ?? variant + 1}` : type, exercises: out };
  });

  const goalName: Record<Goal, string> = { muscle: 'Muscle', strength: 'Strength', fat_loss: 'Lean', fit: 'Fit' };
  return {
    name: `My ${days} day ${goalName[input.goal].toLowerCase()} plan`,
    template: `built:${input.goal}:${days}:${input.minutes}:${input.where}:${input.level}`,
    days: planDays,
  };
}

/** Profile goal -> builder goal. */
export function goalFromProfile(goalType: string | null | undefined): Goal {
  if (goalType === 'fat_loss') return 'fat_loss';
  if (goalType === 'muscle_gain') return 'muscle';
  if (goalType === 'recomp') return 'muscle';
  return 'fit';
}

const MOVES = ['squat', 'deadlift', 'lunge', 'press', 'row', 'pulldown', 'pull-up', 'curl', 'extension', 'pushdown', 'fly', 'raise', 'dip', 'crunch', 'shrug', 'thrust', 'kickback', 'leg press'];
const moveOf = (name: string) => MOVES.filter((m) => name.toLowerCase().includes(m));

/** Exercises a member can swap in for one plan slot: same movement first, then same muscles. */
export function swapChoices(e: Exercise, where: Where | null, n = 8): Exercise[] {
  const main = e.map.primary.map((m) => m.split(':')[0]);
  const moves = moveOf(e.name);
  const homeOK = (x: Exercise) => x.equipment.every((q: Equipment) => ['bodyweight', 'dumbbell', 'band', 'trx'].includes(q));
  const score = (x: Exercise) =>
    (moveOf(x.name).some((m) => moves.includes(m)) ? 4 : 0) + (x.group === e.group ? 2 : 0) + (x.video ? 1 : 0);
  return EXERCISES.filter((x) => x.id !== e.id && x.type === e.type)
    .filter((x) => (main.length ? main.some((m) => x.map.primary.some((p) => p.startsWith(m + ':'))) : x.group === e.group))
    .filter((x) => (where === 'home' ? homeOK(x) : true))
    .sort((a, b) => score(b) - score(a) || a.name.localeCompare(b.name))
    .slice(0, n);
}

export function planWhere(plan: WorkoutPlan | null | undefined): Where | null {
  if (!plan) return null;
  const t = getTemplate(plan.template);
  if (t) return t.where;
  if (plan.template?.startsWith('built:')) return plan.template.split(':')[4] === 'home' ? 'home' : 'gym';
  return null;
}

export function dayMinutes(day: PlanDay): number {
  // About 2.5 minutes per set including rest, plus a 5 minute warm up
  const sets = day.exercises.reduce((n, e) => n + e.sets, 0);
  return Math.round((sets * 2.5 + 5) / 5) * 5;
}

export function dayMuscles(day: PlanDay): string[] {
  const groups: string[] = [];
  for (const e of day.exercises) {
    const x = getExercise(e.id);
    if (x && !groups.includes(x.group)) groups.push(x.group);
  }
  return groups;
}

// ---------------------------------------------------------------------------
// The workout in progress (kept on the phone until Finish)
// ---------------------------------------------------------------------------

export interface LiveSet { kg: string; reps: string; done: boolean }
export interface LiveExercise { id: number; target: string; sets: LiveSet[] }
export interface LiveWorkout {
  clientId: string;
  name: string;
  planDay: number | null;
  startedAt: string;
  exercises: LiveExercise[];
  restSeconds: number;
}

export const LIVE_KEY = 'live_workout_v1';
export const REST_DEFAULT = 90;

export function newClientId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `w-${Date.now().toString(36)}-${rand}`;
}

/** Ghost numbers come from last time; the first set starts filled so one tap logs it. */
export function startWorkout(name: string, planDay: number | null, exercises: PlanExercise[], last: LastSets = {}): LiveWorkout {
  return {
    clientId: newClientId(),
    name,
    planDay,
    startedAt: new Date().toISOString(),
    restSeconds: REST_DEFAULT,
    exercises: exercises.map((e) => liveExercise(e.id, e.sets, e.reps, last)),
  };
}

export function liveExercise(id: number, sets: number, target: string, last: LastSets = {}): LiveExercise {
  const prev = last[String(id)]?.sets ?? [];
  return {
    id,
    target,
    sets: Array.from({ length: sets }, (_, i) => {
      const p = prev[i] ?? prev[prev.length - 1];
      return { kg: p ? fmtKg(p.kg) : '', reps: p ? String(p.reps) : '', done: false };
    }),
  };
}

export function fmtKg(kg: number): string {
  return Number.isInteger(kg) ? String(kg) : kg.toFixed(1).replace(/\.0$/, '');
}

export function parseKg(s: string): number | null {
  const v = parseFloat(s.replace(',', '.'));
  return Number.isFinite(v) && v >= 0 && v <= 1000 ? Math.round(v * 4) / 4 : null;
}

export function parseReps(s: string): number | null {
  const v = parseInt(s, 10);
  return Number.isFinite(v) && v >= 1 && v <= 200 ? v : null;
}

/** Lower end of a target like "8-12" (used as the reps hint). */
export function targetReps(target: string): number | null {
  const m = target.match(/\d+/);
  return m ? parseInt(m[0], 10) : null;
}

export function liveStats(w: LiveWorkout): { done: number; total: number; volume: number } {
  let done = 0, total = 0, volume = 0;
  for (const e of w.exercises) {
    for (const s of e.sets) {
      total += 1;
      if (s.done) {
        done += 1;
        volume += (parseKg(s.kg) ?? 0) * (parseReps(s.reps) ?? 0);
      }
    }
  }
  return { done, total, volume: Math.round(volume) };
}

/** Only ticked sets with valid numbers are saved. */
export function toPayload(w: LiveWorkout, finishedAt = new Date()): WorkoutPayload | null {
  const exercises = w.exercises
    .map((e) => ({
      id: e.id,
      sets: e.sets
        .filter((s) => s.done)
        .map((s) => ({ kg: parseKg(s.kg) ?? 0, reps: parseReps(s.reps) ?? 0 }))
        .filter((s) => s.reps > 0),
    }))
    .filter((e) => e.sets.length > 0);
  if (!exercises.length) return null;
  return {
    client_id: w.clientId,
    name: w.name.slice(0, 60),
    plan_day: w.planDay,
    started_at: w.startedAt,
    finished_at: finishedAt.toISOString(),
    exercises,
  };
}

export async function loadLive(): Promise<LiveWorkout | null> {
  try {
    const raw = await storage.getItem(LIVE_KEY);
    return raw ? (JSON.parse(raw) as LiveWorkout) : null;
  } catch {
    return null;
  }
}

export async function saveLive(w: LiveWorkout | null): Promise<void> {
  try {
    if (w) await storage.setItem(LIVE_KEY, JSON.stringify(w));
    else await storage.removeItem(LIVE_KEY);
  } catch {
    // storage full or unavailable: the workout still lives in memory
  }
}

export function fmtDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h) return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  return `${m}:${String(sec).padStart(2, '0')}`;
}

export function fmtVolume(kg: number): string {
  if (kg >= 10000) return `${(kg / 1000).toFixed(1)} t`;
  return `${Math.round(kg).toLocaleString('en-IN')} kg`;
}

export function prLabel(kind: string): string {
  return kind === 'weight' ? 'Heaviest ever' : kind === 'e1rm' ? 'Strongest set ever' : 'Most reps ever';
}
