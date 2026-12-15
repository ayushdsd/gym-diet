/**
 * The user's theme choice (light, dark, or follow the phone) and a one-shot "open this tab
 * after the reload" flag.
 *
 * The theme tokens in constants/theme.ts are read once when the JS bundle starts, so this
 * storage has to be synchronous: SecureStore's sync API on the phone, localStorage on web.
 * Changing the theme saves the choice and reloads the app (see applyThemePref).
 */
import { Appearance, Platform } from 'react-native';

export type ThemePref = 'system' | 'light' | 'dark';
const KEY = 'theme_pref';
const RETURN_KEY = 'return_to';

function syncGet(key: string): string | null {
  try {
    if (Platform.OS === 'web') return typeof localStorage === 'undefined' ? null : localStorage.getItem(key);
    const SecureStore = require('expo-secure-store');
    return typeof SecureStore.getItem === 'function' ? SecureStore.getItem(key) : null;
  } catch {
    return null;
  }
}

function syncSet(key: string, value: string | null) {
  try {
    if (Platform.OS === 'web') {
      if (typeof localStorage === 'undefined') return;
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
      return;
    }
    const SecureStore = require('expo-secure-store');
    // write an empty value rather than delete: the delete is async, the read at start-up isn't
    SecureStore.setItem?.(key, value ?? '');
  } catch {
    // nothing saved; the app keeps following the phone
  }
}

export function getThemePref(): ThemePref {
  const v = syncGet(KEY);
  return v === 'light' || v === 'dark' ? v : 'system';
}

/** Point the native side (status bar, keyboards, system dialogs) at the chosen scheme. */
export function applyNativeScheme(pref: ThemePref) {
  try {
    const set = (Appearance as any).setColorScheme;
    if (typeof set === 'function') set(pref === 'system' ? null : pref);
  } catch {
    // older platforms: native views keep following the phone
  }
}

/** Decide once, at start-up, whether the app draws dark. */
export function resolveDark(pref: ThemePref = getThemePrefSafe()): boolean {
  if (pref !== 'system') {
    applyNativeScheme(pref);
    return pref === 'dark';
  }
  return Appearance.getColorScheme() === 'dark';
}

function getThemePrefSafe(): ThemePref {
  try {
    return getThemePref();
  } catch {
    return 'system';
  }
}

export function saveThemePref(pref: ThemePref) {
  syncSet(KEY, pref);
}

/** Remember a tab to open once after the reload (used so a theme change lands back on You). */
export function setReturnTo(path: string | null) {
  syncSet(RETURN_KEY, path);
}

export function takeReturnTo(): string | null {
  const v = syncGet(RETURN_KEY);
  if (!v) return null;
  syncSet(RETURN_KEY, null);
  return v;
}

/**
 * Save the choice and restart the JS app so every screen redraws with the new tokens.
 * Returns false if the reload isn't available (the choice is still saved for next launch).
 */
export async function applyThemePref(pref: ThemePref, returnTo = '/(tabs)/you'): Promise<boolean> {
  saveThemePref(pref);
  setReturnTo(returnTo);
  applyNativeScheme(pref);
  try {
    const { reloadAppAsync } = require('expo');
    await reloadAppAsync('Theme changed');
    return true;
  } catch {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.location.reload();
      return true;
    }
    setReturnTo(null);
    return false;
  }
}
