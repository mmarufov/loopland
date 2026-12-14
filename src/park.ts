import * as T from 'three'
import { clamp, vec, up, smooth } from './model'
import { scenery } from './island'
import { garden } from './garden'
import { makeCar } from './train'
import { Track, preset, type Point } from './track'

export class Park {
  renderer: T.WebGLRenderer
  scene = new T.Scene()
  camera = new T.PerspectiveCamera(30, 1, 0.065, 2400)
  track = new Track(preset(0))
  decor = garden(this.track)
  cars = Array.from({ length: 4 }, (_, i) => makeCar(i))
  distance = 33
  angle = 0.19
  elevation = 0.66
  zoom = 1.13
  onboard = 0
  seat = 0
  map = 0
  growth = 1
  speed = 0
  water: ReturnType<typeof scenery>
  constructor(canvas: HTMLCanvasElement) {
    const r = (this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    }))
    r.shadowMap.enabled = true
    r.shadowMap.type = T.PCFSoftShadowMap
    this.scene.fog = new T.FogExp2(0xc6ebff, 0.006)
    this.scene.background = new T.Color(0x89dafa)
    const sun = new T.DirectionalLight('#fff0d9', 2.14)
    sun.position.set(-47, 83, 38)
    sun.castShadow = true
    sun.shadow.mapSize.set(2048, 2048)
    Object.assign(sun.shadow.camera, { left: -55, right: 55, top: 48, bottom: -48, near: 2, far: 180 })
    sun.shadow.normalBias = 0.03
    sun.shadow.bias = -0.00025
    this.scene.add(sun, new T.HemisphereLight(0xfffcff, 0xcad4ef, 1.79))
    this.water = scenery(this.scene)
    this.scene.add(this.track.mesh, this.decor, ...this.cars)
    this.resize(innerWidth, innerHeight)
  }
  resize(w: number, h: number, dpr = Math.min(devicePixelRatio, 2, 2400 / w)) {
    this.renderer.setSize(Math.round(w * dpr), Math.round(h * dpr), false)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
  }
  setTrack(points: Point[]) {
    const next = new Track(points)
    this.track.mesh.geometry.dispose()
    this.scene.remove(this.track.mesh)
    this.decor.traverse((m) => {
      if (m instanceof T.Mesh) m.geometry.dispose()
    })
    this.scene.remove(this.decor)
    this.decor = garden(next)
    this.scene.add(this.decor, next.mesh)
    this.track = next
    this.distance = 0
  }
  advance(dt: number, multiplier = 1) {
    const t = this.track
    this.speed = t.speed(this.distance) * multiplier
    this.distance += this.speed * dt
    if (this.distance >= t.length) {
      this.distance = this.distance % t.length
      return true
    }
    return false
  }
  render(time: number) {
    const c = this.camera
    this.water.time.value = time
    const t = this.track
    t.mesh.scale.y = Math.max(0.001, this.growth)
    t.mesh.visible = this.growth > 0.07
    this.cars.forEach((car, i) => {
      const s = this.distance - i * 2.13
      car.visible = this.growth > 0.75 && (t.closed || s >= 0)
      if (!car.visible) return
      const f = t.frame(s)
      car.position.copy(f.p)
      car.position.y *= this.growth
      car.quaternion.copy(f.q)
      car.scale.setScalar(smooth((this.growth - 0.75) * 4))
    })
    const h = this.onboard,
      m = this.map
    this.decor.visible = this.growth > 0.06
    this.decor.scale.y = Math.max(0.001, this.growth)
    const portrait = clamp((1 - c.aspect) * 2.5)
    const width = Math.max(94 - 25 * portrait, 51 * c.aspect) * this.zoom * (1 - m) + mapWidth(c.aspect) * m
    this.water.aerial.value = (1 - h) ** 0.45
    this.water.background.visible = h > 0.18 || this.elevation < 0.43
    const fov = 30 - 14 * m
    const distance = width / (2 * c.aspect * Math.tan(T.MathUtils.degToRad(fov / 2)))
    ;(this.scene.fog as T.FogExp2).density = (0.13 / distance) * (1 - m) + 0.007 * h ** 8
    const pitch = Math.min(1.53, this.elevation + 0.24 * portrait) * (1 - m) + Math.PI * 0.5 * m
    const yaw = (this.angle + portrait * 1.1) * (1 - m) + mapAngle(c.aspect) * m
    const center = vec(0, 3.65 * (1 - m), 2.3 * (1 - m))
    const pos = vec(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
      .multiplyScalar(distance)
      .add(center)
    c.position.copy(pos)
    c.rotation.set(-pitch, yaw, 0, 'YXZ')
    c.fov = fov
    if (h > 0) {
      const frame = t.frame(this.distance)
      const front = this.seat === 0
      const eye = front
        ? frame.local(0, 1.5, 0.135)
        : this.seat === 1
          ? frame.local(0, 2.55, 4.45)
          : t.frame(this.distance - 12).local(0, 5, 0)
      const q = front
        ? frame.q.multiply(new T.Quaternion().setFromAxisAngle(up, Math.PI))
        : new T.Quaternion().setFromRotationMatrix(
            new T.Matrix4().lookAt(eye, frame.local(0, 1, 0), frame.normal),
          )
      // Fly around a moving focal point so the train stays in frame as
      // the camera swings from the island view to the selected seat.
      const focus = front ? 2.45 : eye.distanceTo(frame.local(0, 1, 0))
      const target = eye.clone().addScaledVector(vec(0, 0, -1).applyQuaternion(q), focus)
      const direction = vec(0, 0, 1).applyQuaternion(q)
      const bearing = Math.atan2(direction.x, direction.z)
      const yawChange = Math.atan2(Math.sin(bearing - yaw), Math.cos(bearing - yaw))
      const arrive = smooth((h - 0.64) / 0.36)
      c.rotation.set(-(pitch * (1 - h) + 0.46 * h), yaw + yawChange * smooth(h * 1.3), 0, 'YXZ')
      c.quaternion.slerp(q, arrive)
      const range = focus + (distance - focus) * Math.pow(1 - h, 2.3)
      c.position
        .copy(center)
        .lerp(target, smooth(h * 1.32))
        .addScaledVector(vec(0, 0, 1).applyQuaternion(c.quaternion), range)
      if (front)
        c.position.addScaledVector(
          frame.normal,
          2.4 * smooth((h - 0.48) / 0.28) * (1 - smooth((h - 0.84) / 0.16)),
        )
      c.fov += ((front ? 78 : this.seat === 1 ? 44 + 10 * portrait : 64) - fov) * h
    }
    c.near = 0.062 + Math.pow(1 - h, 2) * 2
    c.updateProjectionMatrix()
    this.renderer.render(this.scene, c)
  }
}

export function mapAngle(aspect: number) {
  return aspect < 0.9 ? Math.PI / 2 : 0
}
export function mapWidth(aspect: number) {
  return aspect < 0.9 ? Math.max(73, 114 * aspect) : Math.max(108, 75 * aspect)
}
