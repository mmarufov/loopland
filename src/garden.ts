import * as T from 'three'
import { Batch, TAU, random, vec, euler } from './model'
import type { Track } from './track'
import { landRadius, palm, shore } from './island'
import { kiosk } from './kiosks'

export function garden(track: Track) {
  const b = new Batch()
  const rng = random(95)
  // A footpath crosses the park beneath the rails.
  const path = new T.CatmullRomCurve3([
    vec(-30, 0, 19),
    vec(-23, 0, 12),
    vec(-26, 0, 4),
    vec(-24, 0, -7),
    vec(-16, 0, -9),
    vec(-2, 0, 6),
    vec(10, 0, 11),
    vec(23, 0, 6),
    vec(23, 0, -7),
    vec(26, 0, -16),
    vec(34, 0, -19),
  ])
  const pathPoints = path.getSpacedPoints(135)
  const verts: number[] = []
  for (let i = 0; i < 135; i++) {
    const points = [i, i + 1].flatMap((j) => {
      const dir = path.getTangentAt(j / 135)
      return [-1.06, 1.06].map((s) => pathPoints[j].clone().add(vec(dir.z * s, 0.066, -dir.x * s)))
    })
    for (const k of [0, 1, 2, 1, 3, 2]) verts.push(...points[k].toArray())
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
  b.add(g, '#ffe7ae')
  const free = (x: number, z: number, r: number) =>
    !track.samples.some((p) => (x - p.x) ** 2 + (z - p.z) ** 2 < r * r)
  const used: { x: number; z: number; r: number }[] = []
  for (const [x, z, yaw, i] of [
    [-20, 3, -1.5, 0],
    [21, 1, 1.3, 1],
    [-6, 7.7, 2.5, 2],
    [12, 16, 3.12, 1],
    [-11, -10, 0, 0],
    [10, 5, 0, 1],
  ]) {
    if (free(x, z, 3.65) && used.length < 3) {
      kiosk(b, x, z, yaw, i)
      used.push({ x, z, r: 4.1 })
    }
  }
  for (let i = 0; i < 108; i++) {
    const x = rng() * 78 - 39,
      z = rng() * 47 - 23.5,
      r = 0.92 + rng() * 0.92
    if (
      landRadius(x, z) > 0.78 ||
      used.some((p) => (x - p.x) ** 2 + (z - p.z) ** 2 < (p.r + r + 0.32) ** 2) ||
      !free(x, z, r + 2.1)
    )
      continue
    if (pathPoints.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < (r + 1.6) ** 2)) continue
    used.push({ x, z, r })
    const shape = rng()
    const h = r * (1.1 + rng() * 0.72)
    const color = ['#34a64b', '#52bf49', '#118a59', '#76c438', '#399b49'][i % 5]
    if (shape < 0.24) {
      b.ball(vec(x, 0.43, z), r, r * 0.8, r, color)
      b.ball(vec(x + r * 0.6, 0.43, z + 0.45), r * 0.62, r * 0.6, r * 0.65, '#6fca42')
      continue
    }
    b.pole(vec(x, 0, z), vec(x, 2.5, z), 0.19, '#825133', 0.13)
    b.ball(vec(x, 1.45 + h, z), r, h, r, color)
    if (i % 3 === 0) b.ball(vec(x + 0.78 * r, 1 + h * 0.7, z), r * 0.74, h * 0.65, r * 0.7, '#62bf45')
    for (let j = 0; j < 4; j++) {
      const a = (j * TAU) / 4
      b.rock(
        vec(x + Math.cos(a) * r * 0.87, 0.19, z + Math.sin(a) * r * 0.87),
        0.46,
        0.54,
        0.46,
        '#65b438',
        euler(0, a),
      )
    }
  }

  for (let i = 0; i < 36; i++) {
    if (i % 3 === 0 || [2, 4, 7, 10, 14, 17, 25, 28, 31, 32].includes(i)) continue
    const p = shore((i * TAU) / 36, 0.94, 0)
    const h = 3.9 + rng() * 3.8
    if (free(p.x, p.z, h * 0.78 + 1.4)) palm(b, p.x, p.z, h, rng)
  }
  const result = b.build()
  // Soft contact under trees and supports, in addition to cast shadows.
  const uv: number[] = [],
    shades: number[] = []
  const blob = (x: number, z: number, r: number) => {
    for (const [u, v] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      shades.push(x + u * r, 0.087, z + v * r)
      uv.push(u, v)
    }
  }
  for (const p of used) blob(p.x, p.z, p.r * 1.82)
  const total = Math.ceil(track.length / 4.4)
  for (let i = 0; i < total; i++) {
    const p = track.frame((track.length * i) / total).local(0, -0.53)
    blob(p.x, p.z, 1.64)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(shades, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  result.add(new T.Mesh(geo, contact))
  return result
}

const contact = new T.ShaderMaterial({
  transparent: true,
  side: T.DoubleSide,
  depthWrite: false,
  vertexShader:
    'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:
    'varying vec2 v;void main(){gl_FragColor=vec4(.20,.23,.05,.35*pow(max(0.,1.-length(v)),1.38));}',
})
