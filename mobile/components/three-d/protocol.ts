/**
 * Messages between the app and the 3D player page (player3d/src/main.ts).
 */
import type { Sex } from '../../utils/threeD';
import { PLAYER_HTML } from './playerHtml';

export interface PlayerInit {
  /** Where the player downloads clips, bodies and equipment from */
  data: string;
  clip: string;
  sex: Sex;
  /** How hard each muscle works, 0 to 1 */
  opacity: number[];
  accent: string;
  background: string | null;
  speed: number;
  playing: boolean;
}

export type PlayerCommand =
  | { type: 'load'; clip: string; sex: Sex; opacity: number[] }
  | { type: 'play' }
  | { type: 'pause' }
  | { type: 'speed'; value: number }
  | { type: 'compare'; mistake: { id: string; region: string } | null; wrong?: boolean }
  | { type: 'visible'; value: boolean }
  | { type: 'colors'; accent: string; background: string | null };

export type PlayerEvent =
  | { type: 'ready' }
  | { type: 'loaded'; clip: string; sex: Sex; ms: number }
  /** during: webgl = this phone can't draw 3D; load = a download failed; context/crash = the graphics stopped */
  | { type: 'error'; during: 'webgl' | 'load' | 'context' | 'crash'; message: string }
  | { type: 'perf'; fps: number; ratio: number }
  | { type: 'touch' };

export interface PlayerViewProps {
  init: PlayerInit;
  onEvent: (e: PlayerEvent) => void;
  testID?: string;
}

export interface PlayerHandle {
  send: (command: PlayerCommand) => void;
}

/** The player page with the first exercise to load written in, so it starts without a round trip. */
export function playerPage(init: PlayerInit): string {
  const json = JSON.stringify(init).replace(/</g, '\\u003c');
  // A function as the replacement, so a "$" in the data is never read as a replacement pattern
  return PLAYER_HTML.replace('<!--SPOTTER_3D_INIT-->', () => `<script>window.SPOTTER_3D=${json};</script>`);
}

export function parseEvent(raw: unknown): PlayerEvent | null {
  if (typeof raw !== 'string') return null;
  try {
    const e = JSON.parse(raw);
    return e && typeof e.type === 'string' ? (e as PlayerEvent) : null;
  } catch {
    return null;
  }
}
