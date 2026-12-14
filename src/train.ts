import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

type Point = [number, number, number]
const ink = 0x1b2746,
  butter = 0xffbe0d,
  orange = 0xf24d25,
  milk = 0xfff7d7
const riders = [
  // Skin, hair, shirt
  [0xffbf8f, 0x572922, 0xff5546],
  [0xc1774a, 0x261d36, 0x00b8bc],
  [0xffdbb2, 0xd35d26, 0x4785ff],
  [0xeaa778, 0x342038, 0xf25293],
  [0xae633f, 0x39201d, 0x48dcb4],
  [0xffcca4, 0x5a3333, 0xff842e],
  [0xf5af76, 0x251729, 0x6552da],
  [0xffce9f, 0xff931c, 0xf13452],
]

// +Z faces down the track. Wheel tread is 0.105 above the rail center.
export function makeCar(index: number): THREE.Group {
  const parts: THREE.BufferGeometry[] = []
  const nose = index === 0
  function add(shape: THREE.BufferGeometry, color: number, at: Point) {
    const g = shape.index ? shape.toNonIndexed() : shape
    g.translate(...at)
    g.deleteAttribute('uv')
    const tint = new THREE.Color(color)
    const tints = new Float32Array(g.getAttribute('position').count * 3)
    for (let i = 0; i < tints.length; i += 3) tint.toArray(tints, i)
    g.setAttribute('color', new THREE.BufferAttribute(tints, 3))
    parts.push(g)
  }
  function box(color: number, at: Point, w: number, h: number, d: number, r: number) {
    add(new RoundedBoxGeometry(w, h, d, r > 0.09 ? 2 : 1, r), color, at)
  }
  function ball(color: number, at: Point, w: number, h = w, d = w) {
    const n = w > 0.2 ? 18 : w > 0.07 ? 12 : 8
    add(new THREE.SphereGeometry(1, n, n / 2 + 1).scale(w, h, d), color, at)
  }
  function rod(color: number, from: Point, to: Point, radius: number) {
    const a = new THREE.Vector3(...from),
      b = new THREE.Vector3(...to)
    const g = new THREE.CylinderGeometry(radius, radius, a.distanceTo(b), radius > 0.12 ? 16 : 10)
    g.applyQuaternion(
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize()),
    )
    add(g, color, [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2])
  }

  // Bogies, axle housings and enamel shell.
  box(ink, [0, 0.405, 0], 1.39, 0.19, 1.52, 0.06)
  for (const z of [-0.565, 0.565]) {
    rod(ink, [-0.7, 0.275, z], [0.7, 0.275, z], 0.06)
    for (const side of [-1, 1]) {
      rod(ink, [side * 0.52, 0.275, z], [side * 0.7, 0.275, z], 0.17)
      rod(milk, [side * 0.692, 0.275, z], [side * 0.724, 0.275, z], 0.116)
      rod(orange, [side * 0.72, 0.275, z], [side * 0.74, 0.275, z], 0.068)
    }
  }
  box(orange, [0, 0.56, 0], 1.65, 0.24, 1.79, 0.11)
  box(milk, [0, 0.65, 0], 1.67, 0.16, 1.805, 0.078)
  box(butter, [0, 0.79, 0], 1.685, 0.32, 1.82, 0.145)
  box(ink, [0, 0.935, -0.08], 1.465, 0.1, 1.26, 0.049)
  box(butter, [0, 1.065, -0.758], 1.6, 0.52, 0.24, 0.1)
  for (const side of [-1, 1]) {
    box(butter, [side * 0.754, 0.955, 0], 0.182, 0.31, 1.58, 0.09)
    box(milk, [side * 0.754, 1.103, 0.055], 0.154, 0.052, 1.16, 0.026)
    box(0x203856, [side * 0.346, 1.23, -0.527], 0.646, 0.68, 0.25, 0.114)
  }

  if (nose) {
    box(butter, [0, 0.888, 0.683], 1.645, 0.45, 0.484, 0.18)
    // The stripe follows the curved bonnet around the leading edge.
    for (const [color, halfWidth, offset] of [
      [milk, 0.199, 0.004],
      [orange, 0.132, 0.008],
    ]) {
      const profile = new THREE.Shape()
      profile.moveTo(0.49 - offset, 0.98)
      profile.lineTo(0.49 - offset, 0.7 - offset)
      profile.lineTo(0.924 + offset, 0.7 - offset)
      profile.lineTo(0.924 + offset, 0.933)
      profile.absarc(0.745, 0.933, 0.18 + offset, 0, Math.PI / 2, false)
      profile.lineTo(0.49 - offset, 1.113 + offset)
      const geom = new THREE.ExtrudeGeometry(profile, {
        depth: 2 * halfWidth,
        bevelEnabled: false,
        curveSegments: 5,
      })
      // Rotate XY profile specifications (Z, Y) into the local YZ plane.
      add(geom.rotateY(-Math.PI / 2), color, [halfWidth, 0, 0])
    }
    for (const side of [-1, 1]) {
      ball(ink, [0.515 * side, 0.87, 0.918], 0.124, 0.126, 0.037)
      ball(milk, [0.515 * side, 0.873, 0.938], 0.095, 0.097, 0.022)
    }
    box(orange, [0, 0.698, 0.898], 1.19, 0.079, 0.12, 0.039)
  } else {
    box(butter, [0, 0.951, 0.73], 1.601, 0.235, 0.31, 0.102)
  }

  // Safety bar and two seated toy riders. The inner hands stay on the bar.
  rod(ink, [-0.695, 1.229, 0.303], [0.695, 1.229, 0.303], 0.065)
  for (const side of [-1, 1]) {
    const id = (2 * index + (side > 0 ? 1 : 0)) % riders.length
    const [skin, hair, shirt] = riders[id]
    const x = side * 0.345
    const h = id % 3 === 0 ? 1.64 : 1.7
    rod(ink, [side * 0.658, 0.935, 0.448], [side * 0.658, 1.23, 0.302], 0.045)
    box(shirt, [x, 1.226, -0.153], 0.443, 0.531, 0.384, 0.158)
    ball(skin, [x, h, -0.145], 0.274, 0.282, 0.263)
    for (const dir of [-1, 1]) {
      const raised = dir === side && id % 3 !== 2
      const shoulder: Point = [x + dir * 0.184, 1.329, -0.135]
      const elbow: Point = raised ? [side * 0.729, 1.655, -0.09] : [x + dir * 0.216, 1.235, 0.096]
      const hand: Point = raised ? [side * 0.754, 2.108, -0.23] : [x + dir * 0.158, 1.242, 0.339]
      ball(shirt, shoulder, 0.117)
      rod(shirt, shoulder, elbow, 0.092)
      ball(shirt, elbow, 0.091)
      rod(skin, elbow, hand, 0.061)
      ball(skin, hand, 0.094, 0.107, 0.092)
      ball(skin, [x + dir * 0.258, h - 0.028, -0.136], 0.055, 0.066, 0.059)
      ball(ink, [x + dir * 0.099, h + 0.011, 0.097], 0.025, 0.039, 0.019)
      ball(0xf47864, [x + dir * 0.148, h - 0.05, 0.073], 0.034, 0.016, 0.015)
    }
    const smile = new THREE.SphereGeometry(1, 12, 5, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2)
    add(smile.scale(0.069, 0.062, 0.024), 0x652930, [x, h - 0.037, 0.104])
    ball(0xff766e, [x, h - 0.079, 0.122], 0.031, 0.011, 0.007)
    ball(hair, [x, h + 0.073, -0.229], 0.296, 0.292, 0.271)
    ball(hair, [x, h + 0.19, -0.113], 0.295, 0.166, 0.235)
    if (id % 2 === 0) {
      ball(hair, [x - 0.103, h + 0.157, 0.016], 0.152, 0.089, 0.102)
      ball(hair, [x + 0.078, h + 0.173, 0.016], 0.129, 0.068, 0.104)
      ball(hair, [x + 0.028, h + 0.313, -0.142], 0.153, 0.091, 0.16)
    } else {
      for (const dir of [-1, 1]) {
        ball(hair, [x + 0.165 * dir, h + 0.269, -0.257], 0.158, 0.174, 0.164)
        ball(hair, [x + 0.216 * dir, h + 0.035, -0.239], 0.097, 0.18, 0.161)
      }
    }
  }

  const mesh = new THREE.Mesh(
    mergeGeometries(parts),
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.46,
    }),
  )
  mesh.castShadow = mesh.receiveShadow = true
  const car = new THREE.Group()
  car.add(mesh)
  return car
}
