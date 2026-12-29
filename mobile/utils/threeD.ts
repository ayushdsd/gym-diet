/**
 * 3D exercise animations (TalktoFit 3D Exercises, MIT).
 *
 * Which exercises have 3D, their form mistakes and the fix for each come from the API's /3d/manifest.
 * The app ships a copy (assets/exercises/three_d.json) for the very first launch, and keeps the last
 * answer from the server. The server can switch 3D off (THREE_D_ENABLED=false on Render): then no
 * exercise shows it and pages go back to photos and videos, with no app update.
 *
 * The 3D files themselves are downloaded by the player only when an exercise page shows 3D, and the
 * phone's web cache keeps them, so nothing is added to the APK.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { API_BASE_URL } from '../config/api';
import bundled from '../assets/exercises/three_d.json';

export type Sex = 'male' | 'female';

export interface Mistake3D {
  /** The form the player shows, e.g. "flare" */
  id: string;
  /** e.g. "Elbows flare out" */
  label: string;
  /** Where the camera looks, e.g. "elbows" */
  region: string;
  /** What to do instead */
  fix: string;
}

export interface Exercise3D {
  /** TalktoFit clip id, e.g. "barbell-bench-press" */
  clip: string;
  /** How hard each muscle group of the clip works, 0 to 1 (colours the body) */
  muscles: number[];
  mistakes: Mistake3D[];
}

export interface Manifest3D {
  enabled: boolean;
  version?: string;
  /** Path of the files on the API, e.g. "/3d/v1/" */
  base?: string;
  exercises: Record<string, Exercise3D>;
}

const MANIFEST_KEY = 'three_d_manifest';
const UNSUPPORTED_KEY = 'three_d_unsupported';

const BUNDLED: Manifest3D = { enabled: true, ...(bundled as Omit<Manifest3D, 'enabled'>) };

export function isManifest(m: unknown): m is Manifest3D {
  if (!m || typeof m !== 'object') return false;
  const x = m as Manifest3D;
  return typeof x.enabled === 'boolean' && !!x.exercises && typeof x.exercises === 'object';
}

type ThreeDState = {
  manifest: Manifest3D;
  /** This phone can't draw 3D (no WebGL 2). Remembered, so we don't try on every page. */
  unsupported: boolean;
  /** Fetches the manifest once per app session (and reads the saved one first). Safe to call often. */
  init: () => Promise<void>;
  markUnsupported: () => void;
};

let started: Promise<void> | null = null;

export const useThreeD = create<ThreeDState>((set) => ({
  manifest: BUNDLED,
  unsupported: false,
  init: () => {
    if (started) return started;
    started = (async () => {
      try {
        const [saved, unsupported] = await Promise.all([AsyncStorage.getItem(MANIFEST_KEY), AsyncStorage.getItem(UNSUPPORTED_KEY)]);
        if (unsupported === '1') set({ unsupported: true });
        if (saved) {
          const m = JSON.parse(saved);
          if (isManifest(m)) set({ manifest: m });
        }
      } catch {
        // Keep the bundled copy
      }
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 15000);
      try {
        const res = await fetch(`${API_BASE_URL}/3d/manifest`, { signal: ctrl.signal });
        if (!res.ok) return;
        const m = await res.json();
        if (!isManifest(m)) return;
        set({ manifest: m });
        AsyncStorage.setItem(MANIFEST_KEY, JSON.stringify(m)).catch(() => {});
      } catch {
        // Offline or the server is waking up: the saved or bundled copy stays
      } finally {
        clearTimeout(timer);
      }
    })();
    return started;
  },
  markUnsupported: () => {
    set({ unsupported: true });
    AsyncStorage.setItem(UNSUPPORTED_KEY, '1').catch(() => {});
  },
}));

/** The 3D for one exercise, or null when it has none, 3D is switched off, or this phone can't draw it. */
export function threeDFor(state: Pick<ThreeDState, 'manifest' | 'unsupported'>, exerciseId: number | undefined): Exercise3D | null {
  if (exerciseId === undefined || state.unsupported || !state.manifest.enabled) return null;
  return state.manifest.exercises[String(exerciseId)] ?? null;
}

export function useExercise3D(exerciseId: number | undefined): Exercise3D | null {
  return useThreeD((s) => threeDFor(s, exerciseId));
}

/** How many exercises show 3D right now (0 when switched off). */
export function useThreeDCount(): number {
  return useThreeD((s) => (s.manifest.enabled && !s.unsupported ? Object.keys(s.manifest.exercises).length : 0));
}

/** Where the player downloads the files from. */
export function dataUrl(m: Manifest3D): string {
  const base = m.base ?? `/3d/${m.version ?? 'v1'}/`;
  return `${API_BASE_URL}${base}`.replace(/\/$/, '');
}

/** For tests */
export function resetThreeDForTests() {
  started = null;
  useThreeD.setState({ manifest: BUNDLED, unsupported: false });
}
