/**
 * Moves the skin on the graphics card.
 *
 * Every drawn vertex knows its rest place and normal, and where its joints are listed in two small
 * float textures (weights and joint numbers). Each frame only the joints change: 19 matrices and 19
 * dual quaternions go up as uniforms, so the main thread does almost nothing.
 *
 * The maths is the same as TalktoFit's skin.ts and its Android shader (MIT, Copyright (c) 2026 Mustafa
 * Cihat Aykaş): arm vertices blend dual quaternions, the rest add up matrix × bind. Normals turn with
 * the joints instead of being rebuilt from the triangles every frame.
 */
import * as THREE from 'three'
import type { Skin } from './skin'

const WIDTH = 1024

export interface Paint {
  tint: { value: THREE.Color }
  bias: { value: number }
  gain: { value: number }
  most: { value: number }
}

export interface GpuBody {
  geometry: THREE.BufferGeometry
  material: THREE.MeshStandardMaterial
  /** Sends the joints of the current pose to the graphics card. */
  update(): void
  dispose(): void
}

function dataTexture(data: Float32Array, format: THREE.PixelFormat, rows: number) {
  const texture = new THREE.DataTexture(data, WIDTH, rows, format, THREE.FloatType)
  texture.minFilter = texture.magFilter = THREE.NearestFilter
  texture.generateMipmaps = false
  texture.needsUpdate = true
  return texture
}

export function makeBody(skin: Skin, uv: Uint16Array, map: THREE.Texture, paint: Paint): GpuBody {
  const { weld, spans, bones, bind, arm, rest, restNormals } = skin
  const count = weld.length
  const influences = bones.length
  const rows = Math.max(1, Math.ceil(influences / WIDTH))

  // Where each vertex of the seamless skin starts in the list of joints.
  const starts = new Uint32Array(spans.length)
  for (let i = 1; i < spans.length; i++) starts[i] = starts[i - 1] + spans[i - 1]

  const position = new Float32Array(count * 3)
  const normal = new Float32Array(count * 3)
  const span = new Float32Array(count * 2)
  const arms = new Float32Array(count)
  for (let i = 0; i < count; i++) {
    const v = weld[i]
    for (let c = 0; c < 3; c++) {
      position[3 * i + c] = rest[3 * v + c]
      normal[3 * i + c] = restNormals[3 * v + c]
    }
    span[2 * i] = starts[v]
    span[2 * i + 1] = spans[v]
    arms[i] = arm[v]
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3))
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3))
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2, true))
  geometry.setAttribute('skinSpan', new THREE.BufferAttribute(span, 2))
  geometry.setAttribute('skinArm', new THREE.BufferAttribute(arms, 1))
  geometry.setAttribute('paint', new THREE.BufferAttribute(new Float32Array(count), 1))
  geometry.setIndex(new THREE.BufferAttribute(skin.indices, 1))

  const bindData = new Float32Array(WIDTH * rows * 4)
  bindData.set(bind)
  const boneData = new Float32Array(WIDTH * rows)
  for (let i = 0; i < influences; i++) boneData[i] = bones[i]
  const bindTexture = dataTexture(bindData, THREE.RGBAFormat, rows)
  const boneTexture = dataTexture(boneData, THREE.RedFormat, rows)

  const joints = skin.jointCount
  const uniforms = {
    skinBind: { value: bindTexture },
    skinBones: { value: boneTexture },
    skinRows: { value: skin.rows },
    skinReal: { value: skin.real },
    skinDual: { value: skin.dual },
  }

  const material = new THREE.MeshStandardMaterial({ map, color: 0xcad5e1, roughness: 0.6, side: THREE.DoubleSide })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    for (const [name, uniform] of Object.entries(paint)) shader.uniforms['paint_' + name] = uniform
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
#define SKIN_JOINTS ${joints}
#define SKIN_WIDTH ${WIDTH}
uniform highp sampler2D skinBind;
uniform highp sampler2D skinBones;
uniform vec4 skinRows[SKIN_JOINTS * 3];
uniform vec4 skinReal[SKIN_JOINTS];
uniform vec4 skinDual[SKIN_JOINTS];
attribute vec2 skinSpan;
attribute float skinArm;
attribute float paint;
varying float vPaint;
vec3 skinTurn(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
ivec2 skinAt(int i) { return ivec2(i % SKIN_WIDTH, i / SKIN_WIDTH); }`,
      )
      .replace(
        '#include <beginnormal_vertex>',
        `vec3 skinPoint = vec3(0.0);
vec3 objectNormal = vec3(0.0);
{
  int start = int(skinSpan.x + 0.5);
  int end = start + int(skinSpan.y + 0.5);
  if (skinArm > 0.5) {
    vec4 q = vec4(0.0);
    vec4 d = vec4(0.0);
    for (int i = start; i < end; i++) {
      ivec2 k = skinAt(i);
      int j = int(texelFetch(skinBones, k, 0).r + 0.5);
      float w = texelFetch(skinBind, k, 0).w;
      if (dot(q, skinReal[j]) < 0.0) w = -w;
      q += w * skinReal[j];
      d += w * skinDual[j];
    }
    float s = 1.0 / max(length(q), 1e-12);
    q *= s;
    d *= s;
    skinPoint = skinTurn(q, position) + 2.0 * (q.w * d.xyz - d.w * q.xyz + cross(q.xyz, d.xyz));
    objectNormal = skinTurn(q, normal);
  } else {
    for (int i = start; i < end; i++) {
      ivec2 k = skinAt(i);
      int j = int(texelFetch(skinBones, k, 0).r + 0.5);
      vec4 b = texelFetch(skinBind, k, 0);
      int r = 3 * j;
      skinPoint += vec3(dot(skinRows[r], b), dot(skinRows[r + 1], b), dot(skinRows[r + 2], b));
      objectNormal += b.w * skinTurn(skinReal[j], normal);
    }
    objectNormal = normalize(objectNormal);
  }
}
vPaint = paint;`,
      )
      .replace('#include <begin_vertex>', 'vec3 transformed = skinPoint;')
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying float vPaint;\nuniform vec3 paint_tint;\nuniform float paint_bias, paint_gain, paint_most;',
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
float mark = smoothstep(0.0, 1.0, clamp(paint_bias + vPaint * paint_gain, 0.0, 1.0));
diffuseColor.rgb = mix(diffuseColor.rgb, paint_tint, paint_most * mark);`,
      )
  }
  // Every body has the same shader for the same number of joints, so three.js can reuse the program.
  material.customProgramCacheKey = () => `spotter-skin-${joints}`

  return {
    geometry,
    material,
    update() {
      // The uniforms hold the skin's own arrays, which pose() has just filled in. three.js uploads them on render.
    },
    dispose() {
      geometry.dispose()
      material.dispose()
      bindTexture.dispose()
      boneTexture.dispose()
    },
  }
}
