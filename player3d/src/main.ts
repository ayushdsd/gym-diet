/**
 * The page inside the app's WebView (or an iframe on the web build). It holds one canvas and talks to
 * the app with small JSON messages:
 *
 * app -> page   window.spotter3d({ type: 'load' | 'play' | 'pause' | 'speed' | 'seek' | 'compare' | 'visible' | 'colors', ... })
 * page -> app   { type: 'ready' | 'loaded' | 'error' | 'perf' | 'touch', ... }
 *
 * The first exercise to load comes in window.SPOTTER_3D, set before this script runs, so loading
 * starts at once without a round trip.
 */
import { ExercisePlayer, type Mistake } from './player'
import type { Sex } from './asset'

type Command =
  | { type: 'load'; clip: string; sex: Sex; opacity?: number[] }
  | { type: 'play' }
  | { type: 'pause' }
  | { type: 'speed'; value: number }
  | { type: 'seek'; frame: number }
  | { type: 'compare'; mistake: Mistake | null; wrong?: boolean }
  | { type: 'visible'; value: boolean }
  | { type: 'colors'; accent: string; background: string | null }

interface Init {
  data: string
  clip?: string
  sex?: Sex
  opacity?: number[]
  accent?: string
  background?: string | null
  speed?: number
  playing?: boolean
}

declare global {
  interface Window {
    SPOTTER_3D?: Init
    spotter3d?: (command: Command) => void
    ReactNativeWebView?: { postMessage(message: string): void }
  }
}

function post(message: Record<string, unknown>) {
  const text = JSON.stringify(message)
  if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(text)
  else if (window.parent !== window) window.parent.postMessage({ spotter3d: text }, '*')
}

const init: Init = window.SPOTTER_3D ?? { data: './data' }
const canvas = document.getElementById('stage') as HTMLCanvasElement

function supported() {
  try {
    const probe = document.createElement('canvas').getContext('webgl2')
    return Boolean(probe)
  } catch {
    return false
  }
}

let player: ExercisePlayer | null = null
let token = 0

async function load(clip: string, sex: Sex, opacity: number[] = []) {
  if (!player) return
  const mine = ++token
  const started = performance.now()
  try {
    const done = await player.load(clip, sex, opacity)
    if (done && mine === token) post({ type: 'loaded', clip, sex, ms: Math.round(performance.now() - started) })
  } catch (error) {
    if (mine === token) post({ type: 'error', during: 'load', message: String((error as Error)?.message ?? error).slice(0, 200) })
  }
}

function run(command: Command) {
  if (!player) return
  switch (command.type) {
    case 'load':
      void load(command.clip, command.sex, command.opacity)
      break
    case 'play':
      player.play()
      break
    case 'pause':
      player.pause()
      break
    case 'speed':
      player.speed = command.value
      break
    case 'seek':
      player.seek(command.frame)
      break
    case 'compare':
      player.compare(command.mistake, command.wrong ?? true)
      break
    case 'visible':
      player.setVisible(command.value)
      break
    case 'colors':
      player.setColors(command.accent, command.background)
      break
  }
}

if (!supported()) {
  post({ type: 'error', during: 'webgl', message: 'WebGL 2 is not available' })
} else {
  try {
    player = new ExercisePlayer(canvas, {
      data: init.data,
      accent: init.accent ?? '#FF5A1F',
      background: init.background ?? null,
      onPerf: (fps, ratio) => post({ type: 'perf', fps, ratio }),
      onTouch: () => post({ type: 'touch' }),
    })
    player.speed = init.speed ?? 1
    if (init.playing === false) player.pause()
    window.spotter3d = run
    window.addEventListener('message', (event) => {
      const data = event.data as { spotter3dCommand?: Command } | null
      if (data && typeof data === 'object' && data.spotter3dCommand) run(data.spotter3dCommand)
    })
    document.addEventListener('visibilitychange', () => player?.setVisible(document.visibilityState === 'visible'))
    canvas.addEventListener('webglcontextlost', (event) => {
      event.preventDefault()
      post({ type: 'error', during: 'context', message: 'The graphics context was lost' })
    })
    post({ type: 'ready' })
    if (init.clip) void load(init.clip, init.sex ?? 'male', init.opacity)
  } catch (error) {
    player = null
    post({ type: 'error', during: 'webgl', message: String((error as Error)?.message ?? error).slice(0, 200) })
  }
}
