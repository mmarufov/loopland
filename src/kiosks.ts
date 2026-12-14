import * as T from 'three'
import { Batch, euler, vec } from './model'

const cream = '#fff7dd',
  yellow = '#ffbe15',
  ink = '#203751',
  coral = '#ff4633'

// Little vinyl figurines in caps, one queueing and one leaving.
function guest(b: Batch, x: number, z: number, shirt: string, child: boolean) {
  const scale = child ? 0.79 : 1
  const forward = child ? 1 : -1
  const skin = child ? '#ffb982' : '#bc7148'
  const at = (i: number, j: number, k = 0) => vec(x + i * scale, j * scale, z + k * scale * forward)
  b.pole(at(0, 0.43), at(0, 0.95), 0.25 * scale, shirt, 0.18 * scale, 8)
  b.ball(at(0, 1.19), 0.27 * scale, 0.29 * scale, 0.27 * scale, skin)
  b.ball(at(0, 1.33, -0.063), 0.286 * scale, 0.2 * scale, 0.29 * scale, ink)
  b.ball(at(0, 1.427), 0.301 * scale, 0.16 * scale, 0.3 * scale, shirt)
  b.ball(at(0, 1.399, 0.238), 0.22 * scale, 0.045 * scale, 0.191 * scale, shirt)
  for (const s of [-1, 1]) {
    b.pole(at(0.119 * s, 0.1), at(0.112 * s, 0.54), 0.089 * scale, ink, 0.097 * scale, 6)
    b.box(at(0.119 * s, 0.09, 0.04), 0.188 * scale, 0.15 * scale, 0.263 * scale, cream)
    b.pole(at(0.205 * s, 0.86), at(0.31 * s, 0.58), 0.069 * scale, skin, 0.075 * scale, 6)
    b.box(at(0.097 * s, 1.2, 0.254), 0.038 * scale, 0.06 * scale, 0.035 * scale, ink)
  }
}

export function kiosk(batch: Batch, x: number, z: number, yaw: number, kind: number): void {
  const b = new Batch()
  const [paint, accent] = [
    [coral, cream],
    ['#05c2a1', cream],
    ['#117be0', yellow],
  ][kind]

  b.box(vec(0, 0.08, 0), 3.58, 0.19, 2.44, '#ad6842')
  b.box(vec(0, 0.59, 0), 3.43, 0.92, 2.27, paint)
  b.box(vec(0, 1.05, 0.16), 3.66, 0.15, 2.67, cream)
  b.box(vec(0, 1.9, -1.025), 3.31, 1.64, 0.14, '#3d526b')
  for (const side of [-1, 1]) {
    b.box(vec(side * 1.57, 1.84, -0.34), 0.18, 1.76, 1.55, paint)
    b.box(vec(side * 1.56, 1.8, 1.035), 0.15, 1.63, 0.15, cream)
  }
  // Slatted front and striped, sloping awning with a scalloped trim.
  for (let i = -4; i <= 4; i++) {
    const color = i % 2 ? accent : paint
    b.box(vec(i * 0.38, 0.605, 1.139), 0.369, 0.816, 0.032, color)
    b.box(vec(i * 0.42, 2.861, 0.03), 0.42, 0.146, 2.917, color, euler(0.205))
    b.box(vec(i * 0.42, 2.441, 1.437), 0.418, 0.263, 0.082, color)
    b.pole(vec(i * 0.42, 2.336, 1.396), vec(i * 0.42, 2.336, 1.478), 0.209, color)
  }
  b.box(vec(0, 2.933, -1.08), 3.42, 0.432, 0.104, paint)
  b.box(vec(-0.71, 1.326, 0.785), 0.681, 0.38, 0.495, ink)
  b.box(vec(-0.71, 1.375, 1.038), 0.467, 0.139, 0.03, '#9cf6e5')

  if (kind === 0) {
    b.pole(vec(-0.74, 2.83, 0), vec(-0.74, 4.865, 0), 0.058, cream)
    b.ball(vec(-0.74, 4.86, 0), 0.111, 0.111, 0.111, yellow)
    const flag = new T.BufferGeometry().setFromPoints([
      vec(-0.73, 4.748, 0),
      vec(-0.73, 3.759, 0),
      vec(1.16, 4.3, 0.18),
    ])
    b.add(flag, paint)
    for (let i = 0; i < 3; i++)
      b.box(vec(0.73, 1.16 + i * 0.071, 1.004), 0.52, 0.065, 0.4, i === 1 ? cream : yellow)
  } else if (kind === 1) {
    b.pole(vec(0, 2.783, 0), vec(0, 3.947, 0), 0.108, '#da7c32', 0.54)
    b.pole(vec(0, 3.8, 0), vec(0, 3.96, 0), 0.551, yellow, 0.565)
    b.ball(vec(0, 4.1, 0), 0.684, 0.649, 0.684, '#ff84ab')
    b.ball(vec(0.1, 4.73, 0), 0.18, 0.182, 0.18, coral)
    for (let i = 0; i < 3; i++) {
      const v = 0.349 + i * 0.406
      b.pole(vec(v, 1.11, 0.924), vec(v, 1.41, 0.924), 0.09, cream, 0.14, 8)
      b.ball(vec(v, 1.43, 0.924), 0.148, 0.133, 0.148, ['#ff79a3', yellow, paint][i])
    }
  } else {
    b.pole(vec(0, 2.866, 0), vec(0, 4.086, 0), 0.388, coral, 0.56)
    b.pole(vec(0, 3.384, 0), vec(0, 3.695, 0), 0.482, cream, 0.519)
    b.pole(vec(0, 4.086, 0), vec(0, 4.246, 0), 0.631, cream)
    b.pole(vec(0.1, 4.214, 0), vec(0.452, 4.94, 0), 0.077, paint)
    b.pole(vec(-0.37, 4.277, 0), vec(-0.37, 4.277, 0.17), 0.411, yellow)
    b.pole(vec(-0.37, 4.277, 0.17), vec(-0.37, 4.277, 0.19), 0.314, '#ffed7a')
    for (let i = 0; i < 3; i++) {
      const v = 0.356 + i * 0.383
      b.pole(vec(v, 1.12, 0.902), vec(v, 1.536, 0.902), 0.105, [yellow, coral, cream][i], 0.163, 8)
      b.pole(vec(v, 1.526, 0.902), vec(v + 0.081, 1.788, 0.902), 0.025, coral)
    }
  }
  guest(b, -0.49, 2.131, kind === 2 ? coral : yellow, false)
  guest(b, 1.478, 2.568, kind === 1 ? '#6961e5' : '#06bc91', true)
  batch.add(b.build().geometry, cream, vec(x, 0, z), vec(1, 1, 1), euler(0, yaw))
}
