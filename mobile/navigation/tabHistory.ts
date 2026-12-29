/**
 * Where "back" goes inside the app.
 *
 * Every signed-in page lives in one tab navigator. Out of the box that navigator only knows
 * one way back: Today. These rules keep a real history instead, so the on-screen back button
 * and Android's back gesture always return to the page (and the exercise, plan, section...)
 * you were on before:
 *
 * - Opening a page adds it to the history, with its params.
 * - The same page with other params (exercise -> "Machine busy? Try") is a new step.
 * - `router.replace` swaps the current page out, so finished flows (a saved plan, a finished
 *   workout) can't be reopened with back.
 * - Tapping the tab you're already inside pops back to that tab's first page.
 * - Today is home: going there starts fresh, and back from Today leaves the app.
 * - Opening a page directly (deep link, theme change) puts its parent tab underneath it.
 */

export const HOME = 'index';

/** The four tabs in the bar. */
export const ROOTS = new Set([HOME, 'coach', 'gym', 'you']);

/** Which tab each other page belongs to: lights that tab, and is its fallback for back. */
export const PARENT: Record<string, string> = {
  progress: 'you',
  streak: 'you',
  trophies: 'you',
  settings: 'you',
  'edit-profile': 'you',
  'change-password': 'you',
  'delete-account': 'you',
  'ai-coach': 'you',
  exercise: 'coach',
  credits: 'coach',
  'ai-chat': 'coach',
  plans: 'coach',
  plan: 'coach',
  'plan-builder': 'coach',
  workout: 'coach',
  'workout-done': 'coach',
  'log-meal': HOME,
};

const MAX_STEPS = 40;

type Params = Record<string, unknown> | undefined;
type Step = { type: 'route'; key: string; params?: Params };
type Route = { key: string; name: string; params?: Params };

function sameParams(a: Params, b: Params): boolean {
  const ka = Object.keys(a ?? {});
  const kb = Object.keys(b ?? {});
  return ka.length === kb.length && ka.every((k) => (a as any)[k] === (b as any)?.[k]);
}

/** The history after moving from one page to another. */
export function nextHistory(history: Step[], from: Route, to: Route, replace: boolean, routes: Route[]): Step[] {
  const step: Step = { type: 'route', key: to.key, params: to.params };
  if (to.name === HOME) return [step];

  // Remember the page being left exactly as it is now (its params may have changed since)
  const past = history.slice(0, -1);
  if (!replace) past.push({ type: 'route', key: from.key, params: from.params });

  if (ROOTS.has(to.name)) {
    const rootKeys = new Set(routes.filter((r) => ROOTS.has(r.name)).map((r) => r.key));
    const at = past.map((h) => h.key).lastIndexOf(to.key);
    const onlyItsPagesSince = at >= 0 && past.slice(at + 1).every((h) => !rootKeys.has(h.key));
    if (at >= 0 && (replace || onlyItsPagesSince)) return [...past.slice(0, at), step];
    return [...past.filter((h) => h.key !== to.key), step];
  }

  const last = past[past.length - 1];
  if (last && last.key === to.key && sameParams(last.params, to.params)) past.pop();
  const all = [...past, step];
  // Keep home at the bottom when trimming a very long session
  return all.length > MAX_STEPS ? [all[0], ...all.slice(all.length - MAX_STEPS + 1)] : all;
}

/** Put home (and the page's own tab) under a page that was opened directly. */
function withParents<S extends { index: number; routes: Route[]; history: any[] }>(state: S): S {
  if (state.history.length > 1) return state;
  const current = state.routes[state.index];
  const under = [HOME, PARENT[current.name]]
    .filter((name, i, all) => name && name !== current.name && all.indexOf(name) === i)
    .map((name) => state.routes.find((r) => r.name === name))
    .filter((r): r is Route => !!r)
    .map((r) => ({ type: 'route', key: r.key, params: r.params }));
  return { ...state, history: [...under, { type: 'route', key: current.key, params: current.params }] };
}

/** Router override for the tab navigator. Needs `backBehavior="fullHistory"`, whose GO_BACK restores params. */
export function tabHistoryRouter(original: any): any {
  return {
    getInitialState: (options: any) => withParents(original.getInitialState(options)),
    getRehydratedState: (partial: any, options: any) => {
      const state = original.getRehydratedState(partial, options);
      return partial.stale === false ? state : withParents(state);
    },
    getStateForAction: (state: any, action: any, options: any) => {
      if (action.target && action.target !== state.key) return null;
      const replace = action.type === 'REPLACE';
      if (!replace && action.type !== 'NAVIGATE' && action.type !== 'JUMP_TO') {
        return original.getStateForAction(state, action, options);
      }
      const next = original.getStateForAction(state, replace ? { ...action, type: 'JUMP_TO' } : action, options);
      if (!next) return next;
      const from = state.routes[state.index];
      const to = next.routes[next.index];
      if (!replace && from.key === to.key && sameParams(from.params, to.params)) return state;
      return { ...next, history: nextHistory(state.history, from, to, replace, next.routes) };
    },
  };
}
