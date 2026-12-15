/**
 * Level maths, the same as the server (app/services/level_system.py):
 * level = floor(sqrt(xp / 100)), at least 1. Level L starts at L² × 100 XP (level 1 at 0)
 * and the next one at (L + 1)² × 100.
 */
import storage from './storage';

export function levelOf(xp: number): number {
  return Math.max(1, Math.floor(Math.sqrt(Math.max(0, xp) / 100)));
}

export function levelStart(level: number): number {
  return level <= 1 ? 0 : level * level * 100;
}

export function levelEnd(level: number): number {
  return (level + 1) * (level + 1) * 100;
}

/** 0..1 through the current level */
export function levelProgress(xp: number): number {
  const l = levelOf(xp);
  const a = levelStart(l);
  const b = levelEnd(l);
  return Math.max(0, Math.min(1, (xp - a) / (b - a)));
}

export function xpToNext(xp: number): number {
  return Math.max(0, levelEnd(levelOf(xp)) - xp);
}

/** The XP total the user last saw animate, so a level up plays once wherever they see it first. */
const SEEN_KEY = 'xp_seen';
export const xpSeen = {
  async get(): Promise<number | null> {
    try {
      const v = await storage.getItem(SEEN_KEY);
      const n = v === null ? NaN : Number(v);
      return isFinite(n) ? n : null;
    } catch {
      return null;
    }
  },
  async set(xp: number) {
    try {
      await storage.setItem(SEEN_KEY, String(Math.max(0, Math.round(xp))));
    } catch {
      // not critical
    }
  },
};
