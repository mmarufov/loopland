// Drive the real drawing, speed and camera controls with a fixed browser clock.
import { record, fps } from './recording.mjs'
const portrait = process.argv.includes('--portrait')
const view = portrait
  ? { viewport: { width: 432, height: 768 }, deviceScaleFactor: 2.5 }
  : { viewport: { width: 960, height: 720 }, deviceScaleFactor: 1.5 }
await record(portrait ? 'Loopland-vertical' : 'Loopland-demo', view, async (page, url) => {
  await page.clock.install({ time: new Date(2026, 10, 10, 0, 0, 0) })
  await page.clock.pauseAt(new Date(2026, 10, 10, 0, 0, 5))
  await page.goto(url, { waitUntil: 'networkidle' })
  await page.clock.runFor(64)
  await page.locator('#draw').dispatchEvent('click')
  await page.clock.runFor(850)
  await page.evaluate(() => {
    const cursor = document.createElement('div')
    cursor.id = 'cursor'
    cursor.style.cssText =
      'position:fixed;left:0;top:0;pointer-events:none;filter:drop-shadow(0 2px 2px #0005);transform-origin:0 0'
    cursor.innerHTML =
      '<svg width="22" height="29" viewBox="0 0 23 31"><path fill="#142541" stroke="white" stroke-width="1.6" stroke-linejoin="round" d="M1 1v25l6.8-6.6L13 30l4.5-2-5-10.5H22Z"/></svg>'
    document.body.appendChild(cursor)
  })
  const center = async (id) => {
    const rect = await page.locator('#' + id).boundingBox()
    if (!rect) throw Error('Expected visible ' + id)
    return [rect.x + rect.width / 2, rect.y + rect.height / 2]
  }
  const path = (t) => {
    const a = t * Math.PI * 2
    const x = -313 * Math.cos(a) + 11 * Math.sin(5 * a),
      y = 158 * Math.sin(a * 2) + 7 * Math.cos(3 * a) + 4 * Math.sin(8 * a)
    return portrait ? [216 - 0.68 * y, 384 + 0.68 * x] : [480 + x, 360 + y]
  }
  let pos = path(0),
    start = pos,
    target = pos
  const moves = [
    [66, portrait ? [98, 552] : [272, 474]],
    [108, 'ride'],
    [188, 'speed'],
    [298, 'view'],
    [351, 'stop'],
    [412, 'draw'],
    [458, path(0)],
  ]
  const clicks = [150, 213, 321, 375, 449]
  let since = 0
  return async (frame) => {
    if (frame < 60) {
      const u = frame / 59
      const t = u - (0.35 * Math.sin(u * 2 * Math.PI)) / (2 * Math.PI)
      pos = path(t)
      if (frame === 0) {
        await page.mouse.move(...pos)
        await page.mouse.down()
      }
    }
    const next = moves.find(([f]) => f === frame)
    if (next) {
      start = pos
      target = typeof next[1] === 'string' ? await center(next[1]) : next[1]
      since = frame
    }
    if (frame >= 66) {
      const s = Math.min(1, (frame - since) / 19)
      pos = start.map((x, i) => x + (target[i] - x) * s * s * (3 - 2 * s))
    }
    await page.mouse.move(...pos)
    if (frame === 60) await page.mouse.up()
    if (clicks.includes(frame)) await page.mouse.click(...pos)
    await page.clock.runFor(Math.round((1000 * (frame + 1)) / fps) - Math.round((1000 * frame) / fps))
    await page.evaluate(
      ([x, y, down]) => {
        document.querySelector('#cursor').style.transform =
          'translate(' + x + 'px,' + y + 'px) scale(' + (down ? 0.78 : 1) + ')'
      },
      [...pos, clicks.includes(frame) || clicks.includes(frame - 1)],
    )
    return page.screenshot({ type: 'jpeg', quality: 97 })
  }
})
