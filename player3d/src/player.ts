/*
 * Adapted from TalktoFit 3D Exercises (web/src/player/index.ts), MIT License,
 * Copyright (c) 2026 Mustafa Cihat Aykaş. See LICENSE-TalktoFit.txt.
 *
 * Changed for Spotter:
 * - the body is skinned on the graphics card (gpu.ts), not in JavaScript;
 * - nothing is drawn while the player is hidden, paused with nothing moving, or off screen;
 * - the drawing size drops by itself when a phone can't keep up;
 * - turning is limited to the sides (the page scrolls up and down), with a small zoom range;
 * - tapping to pick a muscle is gone.
 */
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { Library, type Asset, type Framing, type Header, type Sex } from './asset'
import { makeBody, type GpuBody } from './gpu'
import { paintMuscles, paintSpot } from './paint'
import { Skin, type Weights } from './skin'

export interface Mistake {
  /** The form to show, for example "tempo". */
  id: string
  /** The part of the body to look at, for example "elbows". */
  region: string
}

export interface PlayerOptions {
  /** Address of the data folder. */
  data: string
  accent?: THREE.ColorRepresentation
  background?: THREE.ColorRepresentation | null
  /** Called about once a second while drawing, with frames per second and the pixel ratio in use. */
  onPerf?: (fps: number, ratio: number) => void
  /** The person started turning the body. */
  onTouch?: () => void
}

const FOV = 6
const GOOD = 0x03d173
const BAD = 0xff2417
const STEEL = [0xd4dcde, 0xbac1c2]
const ease = (t: number) => t * t * (3 - 2 * t)
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches

interface View {
  target: THREE.Vector3
  /** From the target to the camera, one unit long. */
  from: THREE.Vector3
  distance: number
}

interface Loaded {
  skin: Skin
  group: THREE.Group
  body: GpuBody
  props: [joint: number | null, object: THREE.Object3D][]
  parts: THREE.Mesh[]
  rigid: THREE.Mesh[]
}

/** Plays one exercise at a time in a canvas. */
export class ExercisePlayer {
  readonly library: Library
  private readonly renderer: THREE.WebGLRenderer
  private readonly scene = new THREE.Scene()
  private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 200)
  private readonly controls: OrbitControls
  private readonly size: ResizeObserver
  private readonly paint = {
    tint: { value: new THREE.Color() },
    bias: { value: 0 },
    gain: { value: 0 },
    most: { value: 0 },
  }
  private readonly accent = new THREE.Color()
  private readonly skins = new Map<Sex, Promise<THREE.Texture>>()
  private loaded: Loaded | null = null
  private request: AbortController | null = null
  private raf = 0
  private last = 0
  private clock = 0
  private running = true
  private shown = true
  private weights: Weights = { good: 1 }
  private change: { from: Weights; to: string; time: number } | null = null
  private move: { from: View; to: View; time: number } | null = null
  private home: View | null = null
  private opacity: number[] = []
  private mistake: Mistake | null = null
  private wrong = false
  /** Pixel ratio in use, and the most the screen asks for. */
  private ratio: number
  private readonly maxRatio: number
  private slow = 0
  private perf = { frames: 0, since: 0, worst: 0 }
  speed = 1

  constructor(
    readonly canvas: HTMLCanvasElement,
    private readonly options: PlayerOptions,
  ) {
    this.library = new Library(options.data.replace(/\/$/, ''))
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' })
    this.maxRatio = this.ratio = Math.min(2, devicePixelRatio || 1)
    this.renderer.setPixelRatio(this.ratio)
    this.setColors(options.accent ?? 0xff5a1f, options.background ?? null)
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0xb9c3cf, 1.5))
    for (const [strength, ...at] of [[2.1, -2.5, 5, 3.5], [0.9, 2, 2, -3], [0.5, 1, 0, 2]]) {
      const light = new THREE.DirectionalLight(0xffffff, strength)
      light.position.set(at[0], at[1], at[2])
      this.scene.add(light)
    }
    this.controls = new OrbitControls(this.camera, canvas)
    this.controls.enablePan = false
    this.controls.autoRotateSpeed = 1
    this.controls.rotateSpeed = 0.8
    this.controls.addEventListener('start', () => {
      this.move = null
      this.controls.autoRotate = false
      this.options.onTouch?.()
    })
    this.controls.addEventListener('change', () => this.wake())
    this.size = new ResizeObserver(() => this.resize())
    this.size.observe(canvas)
  }

  get playing() {
    return this.running
  }

  get frame() {
    return Math.floor(this.clock)
  }

  get frames() {
    return this.loaded?.skin.frames ?? 0
  }

  get fps() {
    return this.loaded?.skin.clip.header.fps ?? 30
  }

  /** `opacity` is the strength of each muscle of the clip, from 0 to 1. */
  async load(id: string, sex: Sex, opacity: number[] = []) {
    this.request?.abort()
    const request = (this.request = new AbortController())
    const clip = await this.library.clip(id, sex, request.signal)
    const { rig, prop, stationary, pieces = [], rigid = [] } = clip.header
    const [bones, moving, fixed, texture, ...machine] = await Promise.all([
      this.library.rig(rig),
      prop ? this.library.equipment(prop) : null,
      stationary ? this.library.equipment(stationary) : null,
      this.texture(sex),
      ...[...pieces.map(([name]) => name), ...rigid].map((name) => this.library.equipment(name)),
    ])
    if (request.signal.aborted) return false
    const skin = new Skin(clip, bones)
    this.clear()

    const group = new THREE.Group()
    const body = makeBody(skin, bones.array('uv', Uint16Array), texture, this.paint)
    const figure = new THREE.Mesh(body.geometry, body.material)
    figure.frustumCulled = false
    group.add(figure)

    if (fixed) group.add(equipment(fixed))
    const props: Loaded['props'] = []
    if (moving) {
      const mesh = equipment(moving)
      const joints = skin.propJoints.length ? skin.propJoints : [null]
      joints.forEach((joint, i) => props.push([joint, i ? mesh.clone() : mesh]))
      group.add(...props.map(([, object]) => object))
    }
    const parts: THREE.Mesh[] = []
    for (const part of clip.header.parts ?? []) {
      const mesh = primitive(part)
      group.add(mesh)
      if (part.length === 4) parts.push(mesh)
      else stretch(mesh, part, 4)
    }
    machine.forEach((asset, i) => {
      const mesh = equipment(asset)
      if (i < pieces.length) place(mesh, pieces[i].slice(1) as number[], 0)
      group.add(mesh)
    })
    const turning = rigid.length ? (group.children.slice(-rigid.length) as THREE.Mesh[]) : []
    if (clip.header.water) group.add(surface(clip.header.water))
    if (clip.header.shadows && !clip.header.water) group.add(floor(clip.header.shadows))
    this.scene.add(group)
    this.loaded = { skin, group, body, props, parts, rigid: turning }

    this.clock = 0
    this.last = 0
    this.weights = { good: 1 }
    this.change = this.move = this.mistake = null
    this.wrong = false
    this.opacity = opacity.map((o) => 0.8 * o)
    this.home = this.view(clip.header.camera)
    this.controls.autoRotate = !still()
    this.limit()
    this.look(this.home)
    this.draw()
    this.repaint()
    // Compile the shaders now, so the first frame does not stutter.
    this.renderer.compile(this.scene, this.camera)
    this.wake()
    return true
  }

  play() {
    this.running = true
    this.wake()
  }

  pause() {
    this.running = false
    this.wake()
  }

  /** Hidden players draw nothing at all, not even a still frame. */
  setVisible(shown: boolean) {
    if (this.shown === shown) return
    this.shown = shown
    if (shown) {
      this.last = 0
      this.wake()
    } else if (this.raf) {
      cancelAnimationFrame(this.raf)
      this.raf = 0
    }
  }

  seek(frame: number) {
    if (!this.frames) return
    this.clock = ((Math.round(frame) % this.frames) + this.frames) % this.frames
    this.draw()
    this.wake()
  }

  /** Move to a mistake and mark its place. `wrong` picks the mistake or the good form. */
  compare(mistake: Mistake | null, wrong = true) {
    if (!this.loaded) return
    const place = mistake?.id !== this.mistake?.id
    this.mistake = mistake
    this.wrong = Boolean(mistake) && wrong
    const to = this.wrong ? mistake!.id : 'good'
    if (still()) {
      this.change = null
      this.weights = { [to]: 1 }
      this.draw()
    } else if (this.weights[to] !== 1) {
      this.change = { from: { ...this.weights }, to, time: 0 }
    } else {
      this.change = null
    }
    if (place) {
      const guide = mistake && this.loaded.skin.clip.header.guides?.[mistake.id]
      const view = guide ? this.view(guide) : this.home
      if (view) this.go(view)
      // Turning stops while a mistake is shown, so the marked spot stays in view.
      this.controls.autoRotate = !mistake && !still()
    }
    this.repaint()
    this.wake()
  }

  setColors(accent: THREE.ColorRepresentation, background: THREE.ColorRepresentation | null) {
    this.accent.set(accent)
    this.scene.background = background === null ? null : new THREE.Color(background)
    this.repaint()
    this.wake()
  }

  dispose() {
    this.request?.abort()
    cancelAnimationFrame(this.raf)
    this.size.disconnect()
    this.controls.dispose()
    this.clear()
    for (const skin of this.skins.values()) void skin.then((t) => t.dispose())
    this.renderer.dispose()
  }

  private clear() {
    if (!this.loaded) return
    this.scene.remove(this.loaded.group)
    this.loaded.group.traverse((object) => {
      if (!(object instanceof THREE.Mesh) || object.material === this.loaded!.body.material) return
      object.geometry.dispose()
      for (const material of [object.material].flat() as THREE.Material[]) {
        if (material instanceof THREE.MeshBasicMaterial) material.map?.dispose()
        material.dispose()
      }
    })
    this.loaded.body.dispose()
    this.loaded = null
  }

  private texture(sex: Sex) {
    let skin = this.skins.get(sex)
    if (!skin) {
      skin = new THREE.TextureLoader().loadAsync(this.library.skin(sex)).then((texture) => {
        texture.colorSpace = THREE.SRGBColorSpace
        // The rigs count v from the top of the picture.
        texture.flipY = false
        texture.needsUpdate = true
        texture.anisotropy = 4
        return texture
      })
      skin.catch(() => this.skins.delete(sex))
      this.skins.set(sex, skin)
    }
    return skin
  }

  private repaint() {
    if (!this.loaded) return
    const { skin, body } = this.loaded
    const radius = this.mistake && skin.clip.header.guides?.[this.mistake.id]?.radius
    // Measured along the skin in its rest pose: the distances along the skin barely change as it moves.
    const spot = this.mistake && radius ? paintSpot(this.surface(skin), this.mistake.region, radius) : null
    const weights = spot ?? paintMuscles(this.surface(skin), this.opacity, 0)
    const { tint, bias, gain, most } = this.paint
    if (spot) {
      tint.value.set(this.wrong ? BAD : GOOD)
      most.value = 0.9
      bias.value = 0
      gain.value = 1.2
    } else {
      tint.value.copy(this.accent)
      most.value = 0.8
      bias.value = 0
      gain.value = 1
    }
    const paint = body.geometry.getAttribute('paint') as THREE.BufferAttribute
    skin.weld.forEach((id, i) => paint.setX(i, weights[id]))
    paint.needsUpdate = true
  }

  private surface(skin: Skin) {
    return { points: skin.rest, triangles: skin.triangles, clip: skin.clip }
  }

  private draw() {
    if (!this.loaded) return
    const { skin, props, parts, rigid } = this.loaded
    skin.pose(this.clock, this.weights)
    for (const [joint, object] of props) {
      if (joint === null) object.position.copy(skin.bar)
      else skin.hold(joint, object.position, object.quaternion)
    }
    parts.forEach((part, i) => stretch(part, skin.ends, 6 * i))
    rigid.forEach((part, i) => place(part, skin.places, 7 * i))
  }

  private wake() {
    if (!this.shown) return
    this.raf ||= requestAnimationFrame((time) => this.tick(time))
  }

  private tick(time: number) {
    this.raf = 0
    // A tab in the background must not jump ahead when it comes back.
    const dt = Math.min(1 / 12, this.last ? (time - this.last) / 1000 : 0)
    if (this.last) this.measure(time - this.last, time)
    this.last = time
    let stale = false
    if (this.loaded) {
      if (this.change) {
        const change = this.change
        change.time += dt
        const t = Math.min(1, change.time / 0.6)
        this.weights = Object.fromEntries(Object.entries(change.from).map(([k, w]) => [k, w * (1 - ease(t))]))
        this.weights[change.to] = (this.weights[change.to] ?? 0) + ease(t)
        if (t === 1) {
          this.weights = { [change.to]: 1 }
          this.change = null
        }
        stale = true
      }
      if (this.move) {
        const move = this.move
        move.time += dt
        const t = ease(Math.min(1, move.time / 0.44))
        this.look({
          target: move.from.target.clone().lerp(move.to.target, t),
          from: move.from.from.clone().lerp(move.to.from, t).normalize(),
          distance: move.from.distance + (move.to.distance - move.from.distance) * t,
        })
        if (t === 1) this.move = null
      }
      if (this.running) {
        const before = this.clock
        const rush = this.loaded.skin.rushes ? (this.weights.tempo ?? 0) : 0
        this.clock = (this.clock + dt * this.fps * this.speed * (1 + rush)) % this.frames
        stale ||= before !== this.clock
      }
      if (stale) this.draw()
      if (this.running && !this.mistake && !this.move) this.controls.update(dt)
    }
    this.renderer.render(this.scene, this.camera)
    if (this.loaded && (this.running || this.change || this.move)) this.wake()
    else this.last = 0
  }

  /**
   * Keeps an eye on the frame rate. When a phone can't keep up for a couple of seconds, draw fewer
   * pixels (down to 1 per CSS pixel). It never goes back up within one page, so it doesn't flicker.
   */
  private measure(ms: number, now: number) {
    const p = this.perf
    if (!p.since) p.since = now
    p.frames++
    p.worst = Math.max(p.worst, ms)
    if (ms > 26) this.slow++
    else this.slow = Math.max(0, this.slow - 1)
    if (this.slow > 40 && this.ratio > 1) {
      this.slow = 0
      this.ratio = Math.max(1, this.ratio - 0.5)
      this.renderer.setPixelRatio(this.ratio)
      this.resize()
    }
    if (now - p.since >= 1000) {
      this.options.onPerf?.(Math.round((p.frames * 1000) / (now - p.since)), this.ratio)
      p.frames = 0
      p.worst = 0
      p.since = now
    }
  }

  private view({ center, from, height, width }: Framing): View {
    const tall = Math.max(height, width / this.camera.aspect)
    return {
      target: new THREE.Vector3(...center),
      from: new THREE.Vector3(...from).normalize(),
      distance: tall / (2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2))),
    }
  }

  /** Turn around the sides only, and zoom a little. Up and down belongs to the page's scrolling. */
  private limit() {
    if (!this.home) return
    const polar = Math.acos(THREE.MathUtils.clamp(this.home.from.y, -1, 1))
    this.controls.minPolarAngle = Math.max(0.05, polar - 0.35)
    this.controls.maxPolarAngle = Math.min(Math.PI - 0.05, polar + 0.35)
    this.controls.minDistance = this.home.distance * 0.45
    this.controls.maxDistance = this.home.distance * 1.25
  }

  private look({ target, from, distance }: View) {
    this.controls.target.copy(target)
    this.camera.position.copy(target).addScaledVector(from, distance)
    this.camera.lookAt(target)
  }

  private go(to: View) {
    if (still()) return this.look(to)
    const from = this.camera.position.clone().sub(this.controls.target)
    const distance = from.length()
    this.move = { from: { target: this.controls.target.clone(), from: from.normalize(), distance }, to, time: 0 }
  }

  private resize() {
    const { clientWidth, clientHeight } = this.canvas
    if (!clientWidth || !clientHeight) return
    this.renderer.setSize(clientWidth, clientHeight, false)
    this.camera.aspect = clientWidth / clientHeight
    this.camera.updateProjectionMatrix()
    const header = this.loaded?.skin.clip.header
    if (header) {
      this.home = this.view(header.camera)
      this.limit()
      const guide = this.mistake && header.guides?.[this.mistake.id]
      this.move = null
      this.look(guide ? this.view(guide) : this.home)
    }
    this.wake()
  }
}

function equipment(asset: Asset<Header>) {
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(asset.floats('positions'), 3))
  geometry.setAttribute('normal', new THREE.BufferAttribute(asset.floats('normals'), 3))
  geometry.setIndex(new THREE.BufferAttribute(asset.array('indices', Uint16Array), 1))
  let start = 0
  const materials = asset.header.colors.map((color, i) => {
    geometry.addGroup(start, asset.header.counts[i], i)
    start += asset.header.counts[i]
    return new THREE.MeshStandardMaterial({ color, roughness: 0.6, side: THREE.DoubleSide })
  })
  return new THREE.Mesh(geometry, materials)
}

/** Benches, bands and machines are made of cylinders, boxes and balls. */
function primitive([shape, width, depth, color]: number[]) {
  const geometry =
    shape === 0 ? new THREE.CylinderGeometry(0.5, 0.5, 1, 24) : shape === 1 ? new THREE.BoxGeometry() : new THREE.SphereGeometry(0.5, 24, 16)
  const roughness = STEEL.includes(color) ? 0.35 : 0.72
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color, roughness }))
  mesh.scale.set(width, 1, depth)
  return mesh
}

const up = new THREE.Vector3(0, 1, 0)
const head = new THREE.Vector3()
const tail = new THREE.Vector3()

function stretch(mesh: THREE.Mesh, ends: ArrayLike<number>, at: number) {
  tail.set(ends[at], ends[at + 1], ends[at + 2])
  head.set(ends[at + 3], ends[at + 4], ends[at + 5])
  const length = tail.distanceTo(head)
  mesh.visible = length > 0.0001
  if (!mesh.visible) return
  mesh.position.lerpVectors(tail, head, 0.5)
  mesh.scale.y = length
  mesh.quaternion.setFromUnitVectors(up, head.sub(tail).divideScalar(length))
}

function place(mesh: THREE.Mesh, at: ArrayLike<number>, i: number) {
  mesh.position.set(at[i], at[i + 1], at[i + 2])
  mesh.quaternion.set(at[i + 3], at[i + 4], at[i + 5], at[i + 6]).normalize()
}

/** The surface of a pool: see-through, so the body stays visible above and below it. */
function surface(height: number) {
  const water = new THREE.MeshStandardMaterial({ color: 0x4aa3d8, roughness: 0.15, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide })
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 3.3), water)
  mesh.rotation.x = -Math.PI / 2
  mesh.position.y = height
  mesh.renderOrder = 5
  return mesh
}

function floor(spots: [number, number, number, number][]) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')!
  for (const [x, z, radius, opacity] of spots) {
    const [cx, cy, r] = [(x + 1.25) * 102.4, (z + 1.25) * 102.4, radius * 102.4]
    const fade = ctx.createRadialGradient(cx, cy, 0, cx, cy, r)
    fade.addColorStop(0, `rgba(0, 0, 0, ${opacity})`)
    fade.addColorStop(1, 'rgba(0, 0, 0, 0)')
    ctx.fillStyle = fade
    ctx.fillRect(0, 0, 256, 256)
  }
  const map = new THREE.CanvasTexture(canvas)
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2.5, 2.5),
    new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
  )
  mesh.rotation.x = -Math.PI / 2
  return mesh
}
