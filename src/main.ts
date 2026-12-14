import './style.css'
import { Park, mapAngle, mapWidth } from './park'
import { el, icon, mount, presets } from './interface'
import { clamp, smooth } from './model'
import { preset, type Point } from './track'
import { encode, decode, limitToIsland } from './routes'
import { Sounds } from './audio'
import { encodeLoop } from './export'

const canvas = el<HTMLCanvasElement>('world')
const embedded = !!import.meta.env.VITE_EMBEDDED
if (!canvas.getContext('webgl2', { antialias: true, alpha: false, preserveDrawingBuffer: true })) {
  el('app').textContent = 'Loopland needs WebGL 2. Open in a browser with hardware acceleration.'
  throw new Error('WebGL 2 unavailable')
}
const park = new Park(canvas)
const audio = new Sounds()
mount()
const ink = el<HTMLCanvasElement>('ink')
const brush = ink.getContext('2d')!
const dialog = (id: string) => el<HTMLDialogElement>(id)
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
if (embedded || location.protocol === 'file:') el('share').hidden = true
if (embedded) el('save').hidden = true
let toastId = 0
function toast(text: string) {
  const e = el('toast')
  e.textContent = text
  e.classList.add('visible')
  clearTimeout(toastId)
  toastId = window.setTimeout(() => e.classList.remove('visible'), 2150)
}

type Mode = 'park' | 'draw' | 'ride' | 'moving'
let mode: Mode = 'park'
let selected = 0
let points = preset(0)
let paused = false,
  rate = 1
let active: AbortController | null = null
let path: Point[] = []
let pen: number | null = null
let motion: { length: number; elapsed: number; animate: (p: number) => void; done: () => void } | null = null
function setMode(next: Mode) {
  mode = next
  document.body.dataset.mode = next
}
function transition(seconds: number, animate: (t: number) => void, done: () => void) {
  setMode('moving')
  motion = { length: reduced.matches ? 0.03 : seconds, elapsed: 0, animate, done }
}
function select(next: Point[], id: number) {
  park.setTrack(next)
  points = next
  selected = id
  highlight()
  if (!embedded) history.replaceState(null, '', '#' + encode(points, selected))
}
function highlight() {
  presets.forEach((_, i) => el('route' + i).setAttribute('aria-pressed', String(i === selected)))
}
function home() {
  park.angle = 0.19
  park.elevation = 0.66
  park.zoom = 1.13
}
function grow() {
  home()
  park.growth = 0
  audio.chime()
  const map = park.map
  transition(
    map ? 1.3 : 0.74,
    (t) => {
      park.growth = smooth(t * 1.25)
      park.map = map * (1 - smooth(t))
      ink.style.opacity = String(1 - smooth(t * 2.7))
    },
    () => {
      ink.removeAttribute('style')
      path = []
      setMode('park')
    },
  )
}
function enterDraw() {
  if (mode !== 'park') return
  brush.clearRect(0, 0, ink.width, ink.height)
  path = []
  transition(
    0.75,
    (t) => {
      park.map = smooth(t)
      park.growth = 1 - smooth(t * 1.4)
    },
    () => setMode('draw'),
  )
}
function fromMap(x: number, y: number): Point {
  const scale = mapWidth(park.camera.aspect) / innerWidth
  const a = (x - innerWidth / 2) * scale,
    b = (y - innerHeight / 2) * scale
  return limitToIsland(mapAngle(park.camera.aspect) ? [b, -a] : [a, b])
}
function paint() {
  brush.clearRect(0, 0, innerWidth, innerHeight)
  if (!path.length) return
  const scale = innerWidth / mapWidth(park.camera.aspect)
  brush.beginPath()
  brush.lineCap = 'round'
  brush.lineJoin = 'round'
  path.forEach(([x, y]) =>
    mapAngle(park.camera.aspect)
      ? brush.lineTo(innerWidth / 2 - y * scale, innerHeight / 2 + x * scale)
      : brush.lineTo(innerWidth / 2 + x * scale, innerHeight / 2 + y * scale),
  )
  brush.strokeStyle = '#fffdf6'
  brush.lineWidth = Math.max(9, scale * 1.68)
  brush.stroke()
  brush.strokeStyle = '#ff4b20'
  brush.lineWidth = Math.max(5, scale * 1.06)
  brush.stroke()
}
ink.onpointerdown = (e) => {
  if (mode !== 'draw' || pen !== null || e.button !== 0) return
  ink.setPointerCapture(e.pointerId)
  pen = e.pointerId
  path = [fromMap(e.clientX, e.clientY)]
}
ink.onpointermove = (e) => {
  if (e.pointerId !== pen || mode !== 'draw') return
  const [x, y] = fromMap(e.clientX, e.clientY)
  const [a, b] = path.at(-1)!
  if (Math.hypot(x - a, y - b) < 0.74 || path.length >= 600) return
  path.push([x, y])
  paint()
}
ink.onpointerup = (e) => {
  if (pen !== e.pointerId) return
  pen = null
  try {
    select(path, -1)
    ink.style.setProperty('display', 'block', 'important')
    ink.style.pointerEvents = 'none'
    grow()
  } catch (error) {
    toast((error as Error).message)
    path = []
    paint()
  }
}
ink.onpointercancel = () => {
  pen = null
  path = []
  paint()
}
el('draw').onclick = enterDraw
el('cancel').onclick = () => {
  if (mode === 'draw') {
    pen = null
    grow()
  }
}
presets.forEach(
  (_, i) =>
    (el('route' + i).onclick = () => {
      if (mode !== 'park') return
      select(preset(i), i)
      grow()
    }),
)
let drag: { id: number; x: number; y: number; angle: number; pitch: number } | null = null
canvas.onpointerdown = (e) => {
  if (mode !== 'park' || e.button !== 0 || drag) return
  canvas.setPointerCapture(e.pointerId)
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, angle: park.angle, pitch: park.elevation }
}
canvas.onpointermove = (e) => {
  if (!drag || e.pointerId !== drag.id || mode !== 'park') return
  park.angle = drag.angle - (e.clientX - drag.x) * 0.008
  park.elevation = clamp(drag.pitch + (e.clientY - drag.y) * 0.005, 0.21, 1.49)
}
canvas.onlostpointercapture = (e) => {
  if (drag?.id === e.pointerId) drag = null
}
const zoom = (ratio: number) => (park.zoom = clamp(park.zoom * ratio, 0.5, 1.45))
canvas.onwheel = (e) => {
  if (mode === 'park') {
    e.preventDefault()
    zoom(Math.exp(e.deltaY * 0.001))
  }
}
el('plus').onclick = () => zoom(0.865)
el('minus').onclick = () => zoom(1 / 0.865)
el('home').onclick = home

function pause(flag: boolean) {
  paused = flag
  el('pause').innerHTML = icon(flag ? 'play' : 'pause', 18)
  el('pause').setAttribute('aria-label', flag ? 'Resume' : 'Pause')
}
const seats = ['Front seat', 'Selfie', 'Chase']
function changeView(index: number) {
  park.seat = index
  el('view').querySelector('span')!.textContent = seats[index]
}
function ride() {
  el('ride').blur()
  if (mode !== 'park') return
  if (!park.track.closed) park.distance = 0
  changeView(0)
  pause(false)
  audio.chime()
  transition(
    1.05,
    (t) => (park.onboard = smooth(t)),
    () => setMode('ride'),
  )
}
function exit() {
  if (mode !== 'ride') return
  pause(false)
  transition(
    0.85,
    (t) => (park.onboard = 1 - smooth(t)),
    () => setMode('park'),
  )
}
el('ride').onclick = ride
el('pause').onclick = () => pause(!paused)
el('view').onclick = () => changeView((park.seat + 1) % seats.length)
el('speed').onclick = () => {
  rate = rate === 1 ? 1.5 : rate === 1.5 ? 0.5 : 1
  el('speed').textContent = rate + '×'
}
el('stop').onclick = exit
el('sound').onclick = () => {
  audio.toggle()
  el('sound').innerHTML = icon(audio.enabled ? 'sound' : 'mute')
  el('sound').title = audio.enabled ? 'Mute' : 'Turn on sound'
  el('sound').setAttribute('aria-label', el('sound').title)
}
document.onkeydown = (e) => {
  if (document.querySelector('dialog[open]') || e.altKey || e.ctrlKey || e.metaKey) return
  if (e.key === 'Escape') {
    if (mode === 'draw') el('cancel').click()
    else exit()
  }
  if (e.code === 'Space' && !e.repeat && !(e.target instanceof HTMLButtonElement)) {
    e.preventDefault()
    if (mode === 'ride') pause(!paused)
    else ride()
  }
  if (e.key.toLowerCase() === 'd') enterDraw()
}
el('help').onclick = () => dialog('instructions').showModal()
el('closeHelp').onclick = () => dialog('instructions').close()
el('closeFiles').onclick = () => dialog('files').close()
el('closeShare').onclick = () => dialog('link').close()
document.querySelectorAll('dialog').forEach(
  (d) =>
    (d.onclick = (e) => {
      const rect = d.getBoundingClientRect()
      if (
        e.target === d &&
        (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom)
      )
        d.close()
    }),
)
if (!embedded) {
  el('share').onclick = () => {
    const url = new URL(location.href)
    url.hash = encode(points, selected)
    el<HTMLInputElement>('url').value = url.href
    el('note').textContent = ['localhost', '127.0.0.1'].includes(location.hostname)
      ? 'This link works on this computer. Download a ride video to share anywhere.'
      : 'Share this link for a ride on your very own track.'
    dialog('link').showModal()
  }
  el('copy').onclick = async () => {
    const field = el<HTMLInputElement>('url')
    try {
      await navigator.clipboard.writeText(field.value)
      dialog('link').close()
      toast('Copied your ride link')
    } catch {
      field.select()
    }
  }
  el('save').onclick = () => {
    el('status').textContent = ''
    dialog('files').showModal()
  }
  dialog('files').onclose = () => active?.abort()
  async function save(video: boolean) {
    if (active) return
    const controller = (active = new AbortController())
    const status = el('status')
    const state = { distance: park.distance, onboard: park.onboard, seat: park.seat }
    const disable = (flag: boolean) =>
      document.querySelectorAll<HTMLButtonElement>('.option').forEach((el) => (el.disabled = flag))
    disable(true)
    status.textContent = 'Preparing…'
    try {
      park.resize(video ? 1440 : 2400, video ? 1080 : 1800, 1)
      park.render(clock)
      const draw = (t: number) => {
        const time = t * 12
        park.onboard = smooth((time - 0.75) / 1.2) * (1 - smooth((time - 10.5) / 1.15))
        park.distance = park.track.length * t
        park.seat = 0
        park.render(time)
      }
      const blob = video
        ? await encodeLoop(
            canvas,
            draw,
            (f) => (status.textContent = 'Rendering ' + Math.round(100 * f) + '% · Close to cancel'),
            controller.signal,
          )
        : await new Promise<Blob>((ok, fail) =>
            canvas.toBlob((b) => (b ? ok(b) : fail(new Error('Could not save image')))),
          )
      controller.signal.throwIfAborted()
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = video ? 'Loopland-ride.mp4' : 'Loopland.png'
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 30000)
      dialog('files').close()
    } catch (e) {
      if (!controller.signal.aborted) status.textContent = (e as Error).message
    } finally {
      active = null
      disable(false)
      Object.assign(park, state)
      resize()
    }
  }
  el('still').onclick = () => save(false)
  el('video').onclick = () => save(true)
}

function resize() {
  if (active) return
  park.resize(innerWidth, innerHeight)
  ink.width = innerWidth * devicePixelRatio
  ink.height = innerHeight * devicePixelRatio
  brush.scale(devicePixelRatio, devicePixelRatio)
  paint()
}
let previous = performance.now(),
  clock = 0
function tick(now: number) {
  const dt = clamp((now - previous) / 1000, 0, 0.067)
  previous = now
  requestAnimationFrame(tick)
  if (active || document.hidden) return
  if (motion) {
    motion.elapsed += dt
    const t = clamp(motion.elapsed / motion.length)
    motion.animate(t)
    if (t === 1) {
      const done = motion.done
      motion = null
      done()
    }
  }
  if (!paused) {
    clock += dt
    if (mode === 'park' || mode === 'ride') {
      const end = park.advance(dt, mode === 'ride' ? rate : 0.77)
      if (mode === 'ride' && end && !park.track.closed) {
        park.distance = park.track.length - 0.2
        exit()
      }
    }
  }
  if (mode === 'ride') el('velocity').textContent = String(paused ? 0 : Math.round(park.speed * 3.6))
  audio.update(park.distance, mode === 'ride' && !paused ? park.speed : 0)
  park.render(clock)
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) audio.update(park.distance, 0)
})

function load() {
  const route = decode(location.hash.slice(1))
  try {
    select(route.points, route.selected)
  } catch {
    toast('Could not open that track')
  }
}
if (location.hash && !embedded) load()
if (!embedded)
  window.onhashchange = () => {
    if (mode === 'park') load()
  }
window.onresize = resize
highlight()
setMode('park')
resize()
requestAnimationFrame(tick)
