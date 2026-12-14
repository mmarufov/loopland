import { clamp } from './model'
import { type Point, preset } from './track'
import { landRadius } from './island'

export function limitToIsland([x, z]: Point): Point {
  const factor = Math.max(1, landRadius(x, z) / 0.825)
  return [Math.round((x / factor) * 10) / 10, Math.round((z / factor) * 10) / 10]
}

// Ten bits per axis. URL fragments keep sketches local to the browser.
export function encode(points: Point[], selected: number) {
  if (selected >= 0) return String(selected)
  let bytes = ''
  for (const [x, z] of points) {
    const n = (Math.round(x * 10 + 512) << 10) | Math.round(z * 10 + 512)
    bytes += String.fromCharCode(n >> 16, (n >> 8) & 255, n & 255)
  }
  return 'd' + btoa(bytes).replaceAll('/', '_').replaceAll('+', '-')
}

export function decode(hash: string): { points: Point[]; selected: number } {
  if (/^d[\w-]{8,2400}$/.test(hash) && hash.length % 4 === 1) {
    const s = atob(hash.slice(1).replaceAll('_', '/').replaceAll('-', '+'))
    const points: Point[] = []
    for (let i = 0; i < s.length; i += 3) {
      const n = (s.charCodeAt(i) << 16) | (s.charCodeAt(i + 1) << 8) | s.charCodeAt(i + 2)
      points.push(limitToIsland([((n >> 10) - 512) / 10, ((n & 1023) - 512) / 10]))
    }
    return { selected: -1, points }
  }
  const selected = clamp(Number(hash) | 0, 0, 3)
  return { points: preset(selected), selected }
}
