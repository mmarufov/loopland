import * as T from 'three'
import { Batch, TAU, random, vec, euler } from './model'

const coast = (a: number) =>
  1 + 0.047 * Math.sin(a * 4 + 0.1) + 0.041 * Math.cos(a * 7) + 0.013 * Math.sin(a * 10)
export const shore = (a: number, r: number, y: number) =>
  vec(47 * Math.cos(a) * r * coast(a), y, 31 * Math.sin(a) * r * coast(a))
export function landRadius(x: number, z: number) {
  return Math.hypot(x / 47, z / 31) / coast(Math.atan2(z / 31, x / 47))
}

function ground() {
  const b = new Batch()
  const rings: [number, number, string][] = [
    [0, 0.02, '#a2d863'],
    [0.6, 0.02, '#93d555'],
    [0.9, 0, '#95d153'],
    [0.958, -0.06, '#aace52'],
    [0.969, -0.2, '#b1ca55'],
    [0.977, -0.24, '#f3cc81'],
    [1, -0.25, '#ffe49b'],
    [1.04, -0.57, '#ffdc92'],
    [1.065, -0.83, '#e9c581'],
    [1.1, -1.55, '#ecce8d'],
  ]
  const verts: number[] = [],
    colors: number[] = []
  const n = 164
  function vertex(i: number, j: number) {
    const [r, y, c] = rings[j]
    verts.push(...shore((i / n) * TAU, r, y).toArray())
    colors.push(...new T.Color(c).toArray())
  }
  for (let i = 0; i < n; i++)
    for (let j = 0; j < rings.length - 1; j++) {
      vertex(i, j)
      vertex(i + 1, j + 1)
      vertex(i, j + 1)
      vertex(i, j)
      vertex(i + 1, j)
      vertex(i + 1, j + 1)
    }
  const geom = new T.BufferGeometry()
  geom.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
  geom.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  b.add(geom, 'white')
  const rng = random(29)
  for (let i = 0; i < 590; i++) {
    const x = rng() * 96 - 48,
      z = rng() * 68 - 34
    if (landRadius(x, z) > 0.942) continue
    const s = 0.075 + rng() * 0.24
    if (i % 4 === 0) {
      for (let j = 0; j < 3; j++)
        b.rock(vec(x + j * 0.33, 0.13, z + rng() * 0.39), 0.11, 0.15, 0.11, i % 8 ? '#ffe65a' : '#ffffed')
    } else {
      b.ball(vec(x, 0.022, z), s * 2, 0.01, s, i % 3 ? '#94ca49' : '#c1e55e')
      if (i % 2) b.ball(vec(x + 0.65, 0.022, z + 0.35), s, 0.01, s * 0.62, '#99cb4e')
    }
  }
  const mesh = b.build()
  mesh.castShadow = false
  return mesh
}

function ocean() {
  const water = new T.ShaderMaterial({
    uniforms: { time: { value: 0 }, aerial: { value: 1 } },
    vertexShader: `varying vec3 world;
    void main(){
      vec4 point=modelMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*viewMatrix*point;
      world=point.xyz;
    }`,
    fragmentShader: `
    varying vec3 world;
    uniform float time;
    uniform float aerial;
    float hash(vec2 p){return fract(sin(dot(p,vec2(47.17,11.93)))*2756.52);}
    void main(){
      vec2 uv=world.xz/vec2(47.,31.);
      float a=atan(uv.y,uv.x);
      float c=1.+.047*sin(a*4.+.1)+.041*cos(a*7.)+.013*sin(a*10.);
      float radius=length(uv)/c;
      vec3 sea=mix(vec3(.38,.925,.846),vec3(.115,.74,.896),smoothstep(1.06,1.67,radius));
      sea=mix(sea,vec3(.05,.555,.829),smoothstep(1.7,3.8,radius));
      float ripples=(radius-.98)*34.+.34*sin(a*32.+time)+.2*sin(a*51.-time*.6);
      float foam=1.-smoothstep(0.,.33,abs(ripples-3.35-.26*sin(time*1.4+a*9.)));
      foam+=.6*(1.-smoothstep(0.,.20,abs(ripples-5.-.45*sin(time*1.1+a*9.))))*max(0.,sin(10.*a-time));
      sea=mix(sea,vec3(.89,1.,.99),foam*.86);
      vec2 p=world.xz*vec2(.34,1.15);
      p.x+=.19*sin(time+p.y*1.1);
      float key=hash(floor(p));
      float sparkle=.5+.5*sin(time*2.+key*99.);
      vec2 d=(fract(p)-.5)*vec2(1.4,5.);
      sea+=smoothstep(.64,.93,key)*sparkle*(1.-smoothstep(.1,.57,length(d)))*.3;
      sea+=.011*sin(world.z*1.5+sin(world.x*.46)+time*.78);
      gl_FragColor=vec4(mix(sea,vec3(.74,.916,.978),(1.-aerial)*smoothstep(98.,340.,length(world.xz-cameraPosition.xz))),1.);
    }`,
  })
  const m = new T.Mesh(new T.PlaneGeometry(1200, 1200), water)
  m.rotation.x = -Math.PI / 2
  m.position.y = -0.83
  return m
}

export function palm(b: Batch, x: number, z: number, h: number, rng: () => number) {
  const t = TAU * rng()
  const pos = (n: number) =>
    vec(x + Math.cos(t) * n * n * h * 0.245, n * h - 0.21, z + Math.sin(t) * n * n * h * 0.245)
  for (let i = 0; i < 6; i++)
    b.pole(pos(i / 6), pos((i + 1) / 6), h * 0.041, h > 6 ? '#a96038' : '#b67549', h * 0.033, 7)
  const hub = pos(1)
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4 + t
    const s = h * (0.38 + rng() * 0.18)
    const p = (n: number, w: number) => {
      return vec(
        n * s * Math.sin(a) + w * Math.cos(a) * s,
        (Math.sin(n * 2.74) * 0.31 - n * (i > 4 ? 0.06 : 0.32) - Math.abs(w) * 0.67) * s,
        n * s * Math.cos(a) - w * Math.sin(a) * s,
      ).add(hub)
    }
    const verts: number[] = []
    for (let j = 0; j < 5; j++) {
      const k = j * 0.2,
        l = k + 0.2
      for (const side of [-1, 1]) {
        const w = side * (0.03 + Math.sin(k * Math.PI) * 0.155)
        const d = side * (0.006 + Math.sin(l * Math.PI) * 0.16)
        const strips = [p(k, 0), p(k, w), p(l, 0), p(k, w), p(l, d), p(l, 0)]
        if (side < 0) strips.reverse()
        for (const v of strips) verts.push(...v.toArray())
      }
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
    b.add(g, ['#008e57', '#24b44f', '#71ca3a', '#32b852'][i % 4])
  }
  for (let i = 0; i < 3; i++)
    b.ball(
      hub.clone().add(vec(0.31 * Math.cos(i * 2), -0.16, 0.31 * Math.sin(i * 2))),
      0.31,
      0.35,
      0.31,
      '#9d521a',
    )
}

export function umbrella(b: Batch, p: T.Vector3, c: string, apex: number) {
  const at = (x: number, y: number, z: number) => p.clone().add(vec(x, y, z))
  b.pole(at(0, -0.25, 0), at(0, apex, 0), 0.055, '#fff4de')
  for (let i = 0; i < 10; i++) {
    const a = (i * TAU) / 10
    const g = new T.CylinderGeometry(0.01, 1.4, 0.62, 2, 1, true, a, TAU / 10)
    b.add(g, i % 2 ? c : '#fff7e5', at(0, apex - 0.31, 0))
  }
  b.ball(at(0, apex, 0), 0.115, 0.13, 0.115, c)
  b.box(at(1.41, 0.015, 0.58), 0.88, 0.05, 2.1, c, euler(0, -0.3))
  b.box(at(1.64, 0.05, -0.2), 0.72, 0.18, 0.48, '#fff7e4', euler(0, -0.3))
}
function lighthouse(b: Batch, x: number, z: number) {
  const p = (y: number) => vec(x, y, z)
  const red = '#f5351e',
    white = '#fffbee',
    blue = '#274658'
  b.pole(p(-0.6), p(0.67), 2.58, '#738381', 2.4)
  for (let i = 0; i < 5; i++)
    b.pole(
      p(0.65 + 2.13 * i),
      p(0.65 + 2.13 * (i + 1)),
      2.1 - i * 0.16,
      i % 2 ? red : white,
      1.94 - i * 0.16,
      20,
    )
  b.pole(p(11.3), p(11.78), 1.94, blue)
  b.pole(p(11.78), p(13.9), 1.08, '#ffbf27')
  b.pole(p(13.9), p(15.32), 1.65, red, 0.17)
  b.pole(p(15.1), p(16.43), 0.085, white)
  b.box(vec(x + 0.73, 16.14, z), 1.52, 0.66, 0.08, red)
  for (let i = 0; i < 14; i++) {
    const a = (i * TAU) / 14
    for (const [r, h] of [
      [1.8, 12.58],
      [1.08, 14],
    ]) {
      b.pole(
        vec(x + Math.cos(a) * r, 11.72, z + Math.sin(a) * r),
        vec(x + Math.cos(a) * r, h, z + Math.sin(a) * r),
        0.05,
        blue,
      )
    }
  }
  b.add(new T.TorusGeometry(1.8, 0.054, 5, 32), blue, p(12.58), vec(1, 1, 1), euler(Math.PI / 2))
  b.box(vec(x, 1.57, z + 1.98), 1.23, 2, 0.22, blue)
  b.ball(vec(x, 5.81, z + 1.72), 0.42, 0.57, 0.22, blue)
  b.ball(vec(x, 9.94, z + 1.38), 0.34, 0.52, 0.18, blue)
}

function sailboat(b: Batch, x: number, z: number, angle: number, s: number, c: string) {
  const p = vec(x, -0.78, z)
  const loc = (a: number, y: number) => vec(Math.cos(angle) * a * s, y * s, -Math.sin(angle) * a * s).add(p)
  b.ball(p, 2.1 * s, 0.59 * s, 0.85 * s, '#f2fdff', euler(0, angle))
  b.ball(loc(0, 0.36), 1.52 * s, 0.31 * s, 0.61 * s, '#995640', euler(0, angle))
  b.pole(p, loc(0, 4.94), 0.055 * s, '#734637')
  for (const side of [-1, 1]) {
    const verts = [loc(0.06 * side, 4.8), loc(1.86 * side, 1.1), loc(0.06 * side, 0.8)]
    b.add(new T.BufferGeometry().setFromPoints(verts), side === 1 ? c : '#fffefa')
  }
}
export function scenery(scene: T.Scene) {
  const rng = random(341)
  const b = new Batch()
  const sky = new T.Mesh(
    new T.SphereGeometry(550, 32, 20),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 v;void main(){gl_FragColor=vec4(mix(vec3(.88,.98,1.),vec3(.12,.61,1.),smoothstep(-.2,.7,normalize(v).y)),1.);}`,
    }),
  )
  sky.renderOrder = -1
  scene.add(sky)
  const water = ocean()
  scene.add(ground(), water)
  const ridge = new Batch()
  // The distant keys are visible from the front seat.
  for (let i = 0; i < 27; i++) {
    const a = (i / 27) * TAU
    const r = 145 + rng() * 115
    const x = r * Math.sin(a),
      z = r * Math.cos(a)
    ridge.ball(vec(x, -1, z), 29, 4, 22, '#ffdb88')
    for (let j = 0; j < 5; j++)
      ridge.rock(
        vec(x + rng() * 30 - 15, 0, z + rng() * 15 - 8),
        10 + rng() * 11,
        7 + rng() * 30,
        9 + rng() * 10,
        j % 2 ? '#73b583' : '#41a1a1',
      )
  }
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * TAU,
      r = 112 + rng() * 80
    const p = vec(r * Math.cos(a), 21 + rng() * 36, r * Math.sin(a))
    for (let j = 0; j < 5; j++) ridge.ball(p.clone().add(vec(6 * j, 0, 0)), 11, 2.7 + rng() * 7, 9, '#ffffff')
  }
  const background = ridge.build()
  background.castShadow = false
  scene.add(background)
  lighthouse(b, 34.5, -20)
  for (let i = 0; i < 36; i++) {
    const a = (i * TAU) / 36
    if (i === 4 || i === 14 || i === 25 || i === 28 || i === 31) continue
    const p = shore(a, 0.91 - rng() * 0.06, 0)
    if (i >= 30 && i <= 33) continue
    if (i === 2 || i === 7 || i === 10 || i === 15 || i === 17 || i === 21) {
      umbrella(b, p, ['#fb5253', '#2288ed', '#ff9217'][i % 3], 2.35)
      continue
    }

    for (let k = 0; k < 4; k++) {
      const v = shore(a + rng() * 0.14 - 0.07, 0.89 + rng() * 0.06, 0.2)
      const s = 0.65 + rng() * 0.95
      b.ball(v, s, s * (0.85 + rng()), s, ['#42ac45', '#7ccf32', '#18a25b'][k % 3])
    }
  }
  for (let i = 0; i < 85; i++) {
    const p = shore(rng() * TAU, 1.035 + rng() * 0.11, -0.8)
    const r = 0.44 + rng() * 0.94
    b.rock(p, r, r * (0.5 + rng()), r * 0.78, i % 2 ? '#a1aab0' : '#808e94', euler(0, i * 0.78))
  }
  for (let i = 0; i < 17; i++) {
    const a = (i / 17) * TAU + 0.02
    const p = shore(a, 1.25 + rng() * 0.56, -0.83)
    sailboat(b, p.x, p.z, rng() * 2 - 1, 0.75 + rng() * 0.7, ['#ff3e25', '#ffb218', '#3798ff'][i % 3])
  }
  scene.add(b.build())
  return { ...water.material.uniforms, background } as {
    time: T.IUniform<number>
    aerial: T.IUniform<number>
    background: T.Mesh
  }
}
