import * as T from 'three'
import { vec, TAU, up, clamp, Batch } from './model'
export type Point = [number, number]

export function preset(id: number): Point[] {
  return Array.from({ length: 181 }, (_, i) => {
    const t = (i / 180) * TAU
    switch (id) {
      case 1:
        return [
          7 * Math.sin(t) + 29 * Math.sin(t) ** 3,
          -(26 * Math.cos(t) - 10 * Math.cos(t * 2) - 4 * Math.cos(t * 3) - 2 * Math.cos(t * 4) + 4) * 0.77,
        ]
      case 2:
        return [(28 + 10 * Math.cos(5 * t)) * Math.sin(t), -(20 + 7 * Math.cos(5 * t)) * Math.cos(t)]
      case 3:
        return [(30 + 5 * Math.cos(4 * t)) * Math.sin(t), (21 + 4 * Math.cos(4 * t)) * Math.cos(t)]
      default:
        return [-37 * Math.cos(t), 19 * Math.sin(2 * t)]
    }
  })
}

// Resample at fixed distances so a slow finger and a fast pen give the same line.
function resample(points: T.Vector3[], num: number) {
  const lengths = [0]
  for (let i = 1; i < points.length; i++) lengths.push(lengths[i - 1] + points[i - 1].distanceTo(points[i]))
  let k = 1
  return Array.from({ length: num + 1 }, (_, i) => {
    const s = (lengths.at(-1)! * i) / num
    while (k < lengths.length - 1 && lengths[k] < s) k++
    return points[k - 1]
      .clone()
      .lerp(points[k], clamp((s - lengths[k - 1]) / (lengths[k] - lengths[k - 1] || 1)))
  })
}

export function layout(raw: Point[], rounding = 0) {
  const path: T.Vector3[] = []
  raw.forEach(([x, z]) => {
    const p = vec(x, 0, z)
    if (!path.length || p.distanceTo(path.at(-1)!) > 0.38) path.push(p)
  })
  let length = 0
  path.slice(1).forEach((p, i) => (length += p.distanceTo(path[i])))
  if (path.length < 2 || length < 10) throw Error('Draw a longer line to build your ride')
  if (length > 480) throw Error('Too many twists! Try a shorter line')
  const closed = path[0].distanceTo(path.at(-1)!) < Math.min(8, length * 0.16)
  if (closed) path.push(path[0].clone())
  // If a hand-drawn cusp would make the car reverse in place, smooth
  // at a wider distance. Re-sample between passes to remove pinched bends.
  for (let pass = 0; pass < rounding; pass++) {
    const n = Math.max(8, Math.round(length / (1.7 + pass * 0.5)))
    const line = resample(path, n)
    const index = (i: number) => (closed ? (n + i) % n : clamp(i, 0, n))
    path.length = 0
    length = 0
    for (let i = 0; i <= n; i++) {
      const p = line[i].clone().multiplyScalar(6)
      for (const d of [-1, 1]) p.addScaledVector(line[index(i + d)], 4).add(line[index(i + 2 * d)])
      p.multiplyScalar(1 / 16)
      if (!closed && (i === 0 || i === n)) p.copy(line[i])
      if (i) length += p.distanceTo(path[i - 1])
      path.push(p)
    }
  }
  const count = clamp(Math.round(length / 0.72), 20, 700)
  let pts = resample(path, count)
  if (closed) pts.pop()
  const size = pts.length
  const wrap = (i: number) => (closed ? (i + size) % size : clamp(i, 0, size - 1))
  // Smooth the pen polyline in plan, then add the vertical profile.
  for (let pass = 0; pass < 10; pass++)
    pts = pts.map((p, i) =>
      p
        .clone()
        .multiplyScalar(2)
        .add(pts[wrap(i - 1)])
        .add(pts[wrap(i + 1)])
        .multiplyScalar(0.25),
    )
  const flat = pts.map((p) => p.clone())
  const amp = clamp(length / 165, 0.16, 1)
  pts.forEach((p, i) => {
    const t = (i / count) * TAU
    p.y =
      3.1 +
      amp * (7 + 4.9 * Math.cos(2 * t + 1.09) + 3.05 * Math.sin(3 * t - 0.6) + 1.55 * Math.sin(5 * t + 1))
  })
  // Lift one branch of each crossing. Propagate the lift along an envelope
  // to avoid abrupt cliffs. Distant turns can pass underneath the same hill.
  const separation = (i: number, j: number) =>
    closed ? Math.min(Math.abs(i - j), size - Math.abs(i - j)) : Math.abs(i - j)
  const pairs: [number, number][] = []
  for (let i = 0; i < size; i++)
    for (let j = i + 1; j < size; j++) {
      if (separation(i, j) > 10 && flat[i].distanceToSquared(flat[j]) < 5.3) pairs.push([i, j])
    }
  for (let pass = 0; pass < 4; pass++) {
    for (const [i, j] of pairs) {
      let a = i,
        b = j
      if (pts[a].y < pts[b].y) [a, b] = [b, a]
      const lift = pts[b].y + 5.15 - pts[a].y
      if (lift <= 0) continue
      const width = Math.min(21, separation(a, b) - 2)
      for (let k = -width; k <= width; k++) {
        if (!closed && (a + k < 0 || a + k >= size)) continue
        const p = pts[wrap(a + k)]
        p.y = Math.min(26, p.y + lift * (1 + Math.cos((k * Math.PI) / width)) * 0.5)
      }
    }
  }
  for (let pass = 0; pass < 6; pass++) {
    const ys = pts.map((p, i) => (p.y * 2 + pts[wrap(i + 1)].y + pts[wrap(i - 1)].y) * 0.25)
    pts.forEach((p, i) => (p.y = ys[i]))
  }
  const curve = new T.CatmullRomCurve3(pts, closed, 'centripetal')
  curve.arcLengthDivisions = size * 5
  return { curve, closed }
}

export class Track {
  curve: T.CatmullRomCurve3
  closed: boolean
  length: number
  height: number
  mesh: T.Mesh
  samples: T.Vector3[]
  constructor(points: Point[]) {
    let rounding = 0
    while (true) {
      const { curve, closed } = layout(points, rounding)
      this.curve = curve
      this.closed = closed
      this.length = curve.getLength()
      if (this.length < 9 || this.length > 660) throw Error('Try a smoother line')
      this.samples = curve.getSpacedPoints(Math.ceil(this.length / 0.65))
      const error = this.validate()
      if (!error) break
      if (rounding >= 3) throw Error(error)
      rounding++
    }
    this.height = Math.max(...this.samples.map((p) => p.y))
    this.mesh = this.construct()
  }
  private validate() {
    // A sharp retrace can reverse a car over a fraction of its length.
    // Reject it before allocating the rails or replacing a working track.
    for (let s = 0; s < this.length; s += 0.3) {
      if (this.frame(s).q.angleTo(this.frame(s + 0.3).q) > 0.52) return 'Turn too tight. Try a wider curve'
    }
    for (let i = 0; i < this.samples.length; i++) {
      for (let j = i + 13; j < this.samples.length; j++) {
        if (this.closed && this.samples.length - j + i < 13) continue
        if (this.samples[i].distanceToSquared(this.samples[j]) < 2.4 ** 2)
          return 'Tracks overlap. Space the turns out'
      }
    }
    return null
  }
  at(s: number) {
    if (this.closed)
      return this.curve.getPointAt((((s % this.length) + this.length) % this.length) / this.length)
    if (s < 0 || s > this.length) {
      const end = s < 0 ? 0 : 1
      return this.curve.getPointAt(end).addScaledVector(this.curve.getTangentAt(end), s - end * this.length)
    }
    return this.curve.getPointAt(s / this.length)
  }
  frame(s: number) {
    const p = this.at(s)
    const forward = this.at(s + 0.55)
      .sub(this.at(s - 0.55))
      .normalize()
    const right = up.clone().cross(forward).normalize()
    const turn = this.at(s + 2.25)
      .add(this.at(s - 2.25))
      .addScaledVector(p, -2)
      .dot(right)
    const bank = clamp(-turn * 0.71, -0.62, 0.62)
    right.applyAxisAngle(forward, bank)
    const normal = forward.clone().cross(right).normalize()
    const q = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(right, normal, forward))
    const local = (x: number, y: number, z = 0) =>
      p.clone().addScaledVector(right, x).addScaledVector(normal, y).addScaledVector(forward, z)
    return { p, q, forward, right, normal, bank, local }
  }
  private construct() {
    const b = new Batch()
    const n = Math.ceil(this.length / 0.34)
    const frames = Array.from({ length: n + 1 }, (_, i) => this.frame((this.length * i) / n))
    function pipe(x: number, y: number, r: number, c: string) {
      const points = frames.map((f) => f.local(x, y))
      const tube = new T.TubeGeometry(new T.CatmullRomCurve3(points), n, r, 9, false)
      b.add(tube, c)
    }
    pipe(-0.61, 0, 0.11, '#ff4418')
    pipe(0.61, 0, 0.11, '#ff4418')
    pipe(0, -0.5, 0.21, '#d93519')
    const ties = Math.round(this.length / 0.88)
    for (let i = 0; i < ties; i++) {
      const f = this.frame((i * this.length) / ties)
      b.box(f.local(0, -0.13), 1.55, 0.14, 0.22, '#ff5c21', f.q)
      b.pole(f.local(-0.55, -0.12), f.local(0, -0.52), 0.07, '#fc461b', 0.08, 6)
      b.pole(f.local(0.55, -0.12), f.local(0, -0.52), 0.07, '#fc461b', 0.08, 6)
    }
    const supports = Math.ceil(this.length / 4.4)
    for (let i = 0; i <= supports; i++) {
      if (this.closed && i === supports) break
      const f = this.frame((this.length * i) / supports)
      const pin = f.local(0, -0.53)
      if (this.samples.some((p) => p.y < pin.y - 1.5 && (p.x - pin.x) ** 2 + (p.z - pin.z) ** 2 < 2.3))
        continue
      const pos = (y: number) => vec(pin.x, y, pin.z)
      b.pole(pos(-1), pin, 0.27, '#fff8dc', 0.225)
      b.pole(pos(-1), pos(0.54), 0.59, '#93a6a4', 0.5)
      b.pole(pos(0.54), pos(0.72), 0.36, '#405964')
      b.pole(pos(pin.y - 0.42), pin, 0.29, '#de4920')
      b.pole(pos(pin.y - 1.5), f.local(-0.58, -0.17), 0.11, '#fff3d2')
      b.pole(pos(pin.y - 1.5), f.local(0.58, -0.17), 0.11, '#fff3d2')
    }
    if (!this.closed) {
      for (const end of [0, this.length]) {
        const f = this.frame(end)
        b.box(f.local(0, -0.42), 3, 0.22, 1.55, '#524e4c', f.q)
        b.box(f.local(0, -0.23), 2.98, 0.2, 1.53, '#ffb111', f.q)
        b.box(f.local(0, 0.16), 1.86, 0.31, 0.3, '#243843', f.q)
      }
    }
    return b.build()
  }
  speed(s: number) {
    const f = this.frame(s)
    const speed = Math.sqrt(12 ** 2 + 2 * 9.81 * Math.max(0, this.height - f.p.y))
    return speed * (1 - 0.34 * Math.abs(f.bank))
  }
}
