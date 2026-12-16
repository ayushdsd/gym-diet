import { create } from 'zustand';
import { apiService, SaveWorkoutResponse, WorkoutPlan, WorkoutSummary } from '../services/api';
import { LiveWorkout, loadLive, saveLive } from '../utils/workouts';

type WorkoutState = {
  plan: WorkoutPlan | null;
  planLoaded: boolean;
  recent: WorkoutSummary[];
  thisWeek: number;
  total: number;
  error: boolean;
  /** The workout being logged right now (also kept on the phone). */
  live: LiveWorkout | null;
  liveLoaded: boolean;
  /** A plan from "Build my plan" waiting for "Use this plan". */
  draft: WorkoutPlan | null;
  /** The last finished workout, for the summary screen. */
  result: SaveWorkoutResponse | null;

  load: () => Promise<void>;
  loadLive: () => Promise<LiveWorkout | null>;
  setLive: (w: LiveWorkout | null) => void;
  setDraft: (p: WorkoutPlan | null) => void;
  savePlan: (p: WorkoutPlan) => Promise<WorkoutPlan>;
  removePlan: () => Promise<void>;
  finish: (r: SaveWorkoutResponse) => void;
  /** keepOnPhone: a session that expired mid-workout keeps the workout for after login. */
  reset: (keepOnPhone?: boolean) => void;
};

export const useWorkout = create<WorkoutState>((set, get) => ({
  plan: null,
  planLoaded: false,
  recent: [],
  thisWeek: 0,
  total: 0,
  error: false,
  live: null,
  liveLoaded: false,
  draft: null,
  result: null,

  load: async () => {
    try {
      const [{ plan }, hist] = await Promise.all([apiService.getWorkoutPlan(), apiService.getWorkouts(10)]);
      set({ plan, planLoaded: true, recent: hist.sessions, thisWeek: hist.this_week, total: hist.total, error: false });
    } catch {
      set({ planLoaded: true, error: true });
    }
  },

  loadLive: async () => {
    if (get().liveLoaded) return get().live;
    const live = await loadLive();
    set({ live, liveLoaded: true });
    return live;
  },

  setLive: (live) => {
    set({ live, liveLoaded: true });
    saveLive(live);
  },

  setDraft: (draft) => set({ draft }),

  savePlan: async (p) => {
    const { plan } = await apiService.saveWorkoutPlan(p);
    set({ plan, draft: null });
    return plan;
  },

  removePlan: async () => {
    await apiService.deleteWorkoutPlan();
    set({ plan: null });
  },

  finish: (result) => {
    const recent = [result.session, ...get().recent.filter((s) => s.id !== result.session.id)].slice(0, 10);
    const plan = get().plan;
    const nextPlan =
      plan && result.session.plan_day != null && !result.duplicate
        ? { ...plan, next_day: (result.session.plan_day + 1) % Math.max(1, plan.days.length) }
        : plan;
    set({
      result,
      recent,
      plan: nextPlan,
      thisWeek: get().thisWeek + (result.duplicate ? 0 : 1),
      total: get().total + (result.duplicate ? 0 : 1),
      live: null,
    });
    saveLive(null);
  },

  reset: (keepOnPhone = false) => {
    set({ plan: null, planLoaded: false, recent: [], thisWeek: 0, total: 0, error: false, live: null, liveLoaded: false, draft: null, result: null });
    if (!keepOnPhone) saveLive(null);
  },
}));
