/**
 * Exercise library for the Coach tab.
 *
 * The list (names, muscles, steps, credits) ships inside the app in assets/exercises/library.json,
 * built from wger.de by scripts/build_exercise_library.py. Thumbnails are bundled too; full
 * photos and videos are hosted by our API under /media and cached on the phone after first view.
 */
import { API_BASE_URL } from '../config/api';
import data from '../assets/exercises/library.json';

export type Group = 'chest' | 'back' | 'shoulders' | 'arms' | 'legs' | 'core' | 'full';
export type ExType = 'strength' | 'mobility' | 'cardio';
export type Equipment = 'bodyweight' | 'dumbbell' | 'barbell' | 'cable' | 'machine' | 'kettlebell' | 'band' | 'trx' | 'other';

export interface Credit {
  kind: 'Photo' | 'Drawing' | 'Video' | 'Text' | 'Tips';
  author: string;
  license: string;
  licenseUrl: string;
  source: string;
}

export interface Exercise {
  id: number;
  name: string;
  aliases: string[];
  group: Group;
  type: ExType;
  equipment: Equipment[];
  muscles: string[];
  secondary: string[];
  /** Body map regions as "slug:side", e.g. "chest:front" */
  map: { primary: string[]; secondary: string[] };
  steps: string[];
  /** Where the steps text comes from: wger (credited) or free-exercise-db (public domain) */
  stepsFrom: 'wger' | 'free-exercise-db';
  tips: string[];
  photos: string[];
  video: { url: string; poster: string; seconds: number } | null;
  credits: Credit[];
}

export const EXERCISES: Exercise[] = (data as { exercises: Exercise[] }).exercises;
const BY_ID = new Map(EXERCISES.map((e) => [e.id, e]));

export function getExercise(id: number | string | undefined): Exercise | undefined {
  const n = typeof id === 'string' ? parseInt(id, 10) : id;
  return n === undefined || Number.isNaN(n) ? undefined : BY_ID.get(n);
}

/** Public URL of a hosted photo, poster or video. */
export function mediaUrl(path: string): string {
  return `${API_BASE_URL}/media/${path}`;
}

export const GROUPS: { key: Group; label: string; hindi: string }[] = [
  { key: 'chest', label: 'Chest', hindi: 'chhati' },
  { key: 'back', label: 'Back', hindi: 'peeth kamar' },
  { key: 'shoulders', label: 'Shoulders', hindi: 'kandhe' },
  { key: 'arms', label: 'Arms', hindi: 'baazu dole' },
  { key: 'legs', label: 'Legs', hindi: 'pair jaangh' },
  { key: 'core', label: 'Core', hindi: 'pet abs' },
];

export const EQUIPMENT: { key: Equipment; label: string }[] = [
  { key: 'bodyweight', label: 'Bodyweight' },
  { key: 'dumbbell', label: 'Dumbbell' },
  { key: 'barbell', label: 'Barbell' },
  { key: 'cable', label: 'Cable' },
  { key: 'machine', label: 'Machine' },
  { key: 'kettlebell', label: 'Kettlebell' },
  { key: 'band', label: 'Band' },
  { key: 'trx', label: 'TRX' },
];

export const TYPES: { key: ExType; label: string }[] = [
  { key: 'strength', label: 'Strength' },
  { key: 'mobility', label: 'Stretch & mobility' },
  { key: 'cardio', label: 'Cardio' },
];

/** Body map regions people can tap, with the words we show for them. */
export const MUSCLE_REGIONS: Record<string, string> = {
  chest: 'Chest',
  deltoids: 'Shoulders',
  biceps: 'Biceps',
  triceps: 'Triceps',
  abs: 'Abs',
  obliques: 'Obliques',
  quadriceps: 'Quads',
  hamstring: 'Hamstrings',
  gluteal: 'Glutes',
  calves: 'Calves',
  'upper-back': 'Lats & upper back',
  trapezius: 'Traps',
};

export const groupLabel = (g: Group) => GROUPS.find((x) => x.key === g)?.label ?? 'Full body';
export const equipmentLabel = (e: Equipment) => EQUIPMENT.find((x) => x.key === e)?.label ?? 'Other';

export interface Filters {
  query: string;
  group: Group | null;
  equipment: Equipment | null;
  type: ExType | null;
  /** body map slug, e.g. "chest" */
  muscle: string | null;
}

export const EMPTY_FILTERS: Filters = { query: '', group: null, equipment: null, type: null, muscle: null };

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

function haystack(e: Exercise): string {
  const g = GROUPS.find((x) => x.key === e.group);
  return norm([e.name, ...e.aliases, ...e.muscles, ...e.secondary, g?.label ?? '', g?.hindi ?? '', ...e.equipment].join(' '));
}
const HAY = new Map(EXERCISES.map((e) => [e.id, haystack(e)]));

export function hitsMuscle(e: Exercise, slug: string, primaryOnly = false): boolean {
  const has = (list: string[]) => list.some((m) => m.split(':')[0] === slug);
  return has(e.map.primary) || (!primaryOnly && has(e.map.secondary));
}

/** Filter, then rank: name matches first, then exercises with a video, then A to Z. */
export function filterExercises(f: Filters, list: Exercise[] = EXERCISES): Exercise[] {
  const words = norm(f.query).split(' ').filter(Boolean);
  const out = list.filter((e) => {
    if (f.group && e.group !== f.group) return false;
    if (f.type && e.type !== f.type) return false;
    if (f.equipment && !e.equipment.includes(f.equipment)) return false;
    if (f.muscle && !hitsMuscle(e, f.muscle, true)) return false;
    if (words.length) {
      const hay = HAY.get(e.id) ?? '';
      if (!words.every((w) => hay.includes(w))) return false;
    }
    return true;
  });
  const q = norm(f.query);
  return out.sort((a, b) => {
    if (q) {
      const an = norm(a.name).startsWith(q) ? 0 : norm(a.name).includes(q) ? 1 : 2;
      const bn = norm(b.name).startsWith(q) ? 0 : norm(b.name).includes(q) ? 1 : 2;
      if (an !== bn) return an - bn;
    }
    if (!!a.video !== !!b.video) return a.video ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
}

/** Other exercises for the same main muscle: the "Machine busy? Try" row. */
export function similarExercises(e: Exercise, n = 6): Exercise[] {
  const main = e.map.primary.map((m) => m.split(':')[0]);
  if (!main.length) return EXERCISES.filter((x) => x.id !== e.id && x.group === e.group).slice(0, n);
  return EXERCISES.filter((x) => x.id !== e.id && x.type === e.type && main.some((m) => hitsMuscle(x, m, true)))
    .sort((a, b) => {
      const sa = a.equipment.some((q) => e.equipment.includes(q)) ? 1 : 0;
      const sb = b.equipment.some((q) => e.equipment.includes(q)) ? 1 : 0;
      if (sa !== sb) return sa - sb; // different equipment first: that's the point of a swap
      if (!!a.video !== !!b.video) return a.video ? -1 : 1;
      return a.name.localeCompare(b.name);
    })
    .slice(0, n);
}

/** Group credits by author + licence so the footer stays short. */
export function creditLines(e: Exercise): { kinds: string; author: string; license: string; licenseUrl: string; source: string }[] {
  const map = new Map<string, { kinds: string[]; author: string; license: string; licenseUrl: string; source: string }>();
  for (const c of e.credits) {
    const k = `${c.author}|${c.license}`;
    const cur = map.get(k);
    if (cur) {
      if (!cur.kinds.includes(c.kind)) cur.kinds.push(c.kind);
    } else map.set(k, { kinds: [c.kind], author: c.author, license: c.license, licenseUrl: c.licenseUrl, source: c.source });
  }
  return [...map.values()].map((v) => ({ ...v, kinds: v.kinds.join(', ') }));
}
