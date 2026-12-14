import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export const vec = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
export const up = vec(0, 1, 0)
export const TAU = Math.PI * 2
export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
export function smooth(t: number) {
  t = clamp(t)
  return t * t * (3 - 2 * t)
}
export function random(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
export const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: T.DoubleSide })
const unitBox = new T.BoxGeometry(1, 1, 1)
const unitBall = new T.SphereGeometry(1, 10, 7)
const unitRock = new T.DodecahedronGeometry(1, 0)
const yAxis = vec(0, 1, 0)
export type Rot = T.Quaternion | T.Euler
export const euler = (x = 0, y = 0, z = 0) => new T.Euler(x, y, z, 'YXZ')

export class Batch {
  parts: T.BufferGeometry[] = []
  add(g: T.BufferGeometry, color: string, p = vec(), scale = vec(1, 1, 1), rot?: Rot) {
    if (g.index) g = g.toNonIndexed()
    g.deleteAttribute('uv')
    const q = rot instanceof T.Euler ? new T.Quaternion().setFromEuler(rot) : (rot ?? new T.Quaternion())
    g.applyMatrix4(new T.Matrix4().compose(p, q, scale))
    if (!g.attributes.normal) g.computeVertexNormals()
    if (!g.attributes.color) {
      const colors = new T.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3)
      const c = new T.Color(color)
      for (let i = 0; i < colors.count; i++) colors.setXYZ(i, c.r, c.g, c.b)
      g.setAttribute('color', colors)
    }
    this.parts.push(g)
  }
  box(p: T.Vector3, w: number, h: number, d: number, c: string, r?: Rot) {
    this.add(unitBox.clone(), c, p, vec(w, h, d), r)
  }
  ball(p: T.Vector3, w: number, h: number, d: number, c: string, r?: Rot) {
    this.add(unitBall.clone(), c, p, vec(w, h, d), r)
  }
  rock(p: T.Vector3, w: number, h: number, d: number, c: string, r?: Rot) {
    this.add(unitRock.clone(), c, p, vec(w, h, d), r)
  }
  pole(a: T.Vector3, b: T.Vector3, r: number, c: string, rt = r, sides = 10) {
    const dir = b.clone().sub(a)
    this.add(
      new T.CylinderGeometry(rt, r, dir.length(), sides),
      c,
      a.clone().lerp(b, 0.5),
      vec(1, 1, 1),
      new T.Quaternion().setFromUnitVectors(yAxis, dir.normalize()),
    )
  }
  build(material: T.Material = mat) {
    const geometry = mergeGeometries(this.parts)
    this.parts.forEach((p) => p.dispose())
    this.parts = []
    const mesh = new T.Mesh(geometry, material)
    mesh.castShadow = mesh.receiveShadow = true
    return mesh
  }
}
