import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { mkdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { chromium } from 'playwright'
import { createServer } from 'vite'

mkdirSync('.context/tmp', { recursive: true })
const server = await createServer({ server: { host: '127.0.0.1', port: 5200, hmr: false } })
await server.listen()
const browser = await chromium.launch({
  args:
    process.platform === 'darwin' ? ['--use-angle=metal', '--enable-gpu'] : ['--enable-unsafe-swiftshader'],
})
const errors = []
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' })
  page.setDefaultTimeout(10000)
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  const mode = async (name) => page.waitForSelector('body[data-mode="' + name + '"]')
  await page.goto(server.resolvedUrls.local[0])
  await mode('park')
  const stats = await page.evaluate(async () => {
    const { Track, preset } = await import('/src/track.ts')
    const { encode, decode } = await import('/src/routes.ts')
    const paths = [0, 1, 2, 3].map(preset)
    paths.push([
      [-25, -12],
      [-8, 3],
      [0, 7],
      [26, 10],
    ])
    const zigzag = new Track([
      [-38, 20],
      [-25, -22],
      [-14, 21],
      [-3, -20],
      [12, 20],
      [25, -18],
      [38, 20],
    ])
    if (zigzag.length < 140) throw Error('Smoothing lost the zigzag')
    zigzag.mesh.geometry.dispose()
    let rejected = false
    try {
      new Track([
        [-35, -10],
        [30, -10],
        [-30, -9],
        [30, -9],
      ])
    } catch {
      rejected = true
    }
    if (!rejected) throw Error('Unsafe retrace')
    return paths.map((p, i) => {
      const t = new Track(p)
      let maxDelta = 0,
        minY = 100
      for (let s = 0; s < t.length; s += 0.3) {
        const f = t.frame(s)
        if (
          !Number.isFinite(f.p.x + f.p.y + f.p.z + f.bank + f.q.w + t.speed(s)) ||
          Math.abs(f.q.length() - 1) > 0.001
        )
          throw Error('Invalid frame')
        maxDelta = Math.max(maxDelta, f.q.angleTo(t.frame(s + 0.3).q))
        minY = Math.min(minY, f.p.y)
      }
      if (i === 4 && JSON.stringify(decode(encode(p, -1)).points) !== JSON.stringify(p))
        throw Error('Route did not round-trip')
      const seam = t.closed ? t.frame(0).q.angleTo(t.frame(t.length).q) : 0
      t.mesh.geometry.dispose()
      return { index: i, meters: Math.round(t.length), closed: t.closed, maxDelta, minY, seam }
    })
  })
  console.table(stats)
  stats.forEach((s) => {
    assert.equal(s.closed, s.index < 4)
    assert(s.minY > 1.5 && s.maxDelta < 0.52 && s.seam < 0.01)
  })
  await page.click('#draw')
  await mode('draw')
  await page.mouse.click(640, 400)
  assert.match(await page.textContent('#toast'), /longer/)
  await page.mouse.move(340, 405)
  await page.mouse.down()
  for (let i = 1; i <= 75; i++) {
    const a = (i * Math.PI * 2) / 75
    await page.mouse.move(640 - 300 * Math.cos(a), 405 + 151 * Math.sin(a * 2))
  }
  await page.mouse.up()
  await mode('park')
  await page.click('#share')
  const link = await page.inputValue('#url')
  assert.match(link, /#d/)
  await page.keyboard.press('Escape')
  await page.reload()
  await mode('park')
  assert.equal(page.url(), link)
  assert.equal(await page.locator('.presets [aria-pressed=true]').count(), 0)
  await page.click('#ride')
  await mode('ride')
  await page.click('#pause')
  await page.waitForFunction(() => document.querySelector('#velocity').textContent === '0')
  await page.click('#view')
  assert.equal((await page.innerText('#view')).trim(), 'Selfie')
  await page.click('#view')
  assert.equal((await page.innerText('#view')).trim(), 'Chase')
  await page.click('#pause')
  await page.click('#speed')
  assert.equal(await page.textContent('#speed'), '1.5×')
  await page.keyboard.press('Escape')
  await mode('park')
  await page.click('#route1')
  await mode('park')
  assert.equal(new URL(page.url()).hash, '#1')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.click('#draw')
  await mode('draw')
  await page.mouse.move(174, 200)
  await page.mouse.down()
  await page.mouse.move(260, 506, { steps: 16 })
  await page.mouse.up()
  await mode('park')
  assert.match(page.url(), /#d/)
  console.log('Drawing, links, mobile, pause, cameras, speed, and presets passed')
  await page.setViewportSize({ width: 1024, height: 700 })
  for (const path of ['.context/artifacts/loopland/index.html', '.context/Loopland.html']) {
    await page.goto(pathToFileURL(path).href)
    await mode('park')
    await page.click('#route2')
    await mode('park')
    assert.equal(await page.isVisible('#share'), false)
    assert.equal(await page.isVisible('#save'), !path.includes('artifacts'))
    assert.equal(await page.getAttribute('#route2', 'aria-pressed'), 'true')
  }
  await page.click('#save')
  const download = async (id, ext) => {
    const saved = page.waitForEvent('download', { timeout: 180000 })
    await page.click('#' + id)
    const d = await saved
    assert.equal(await d.failure(), null)
    const path = '.context/tmp/ride-test.' + ext
    await d.saveAs(path)
    return JSON.parse(
      execFileSync('ffprobe', [
        '-v',
        'error',
        '-show_entries',
        'stream=codec_name,width,height,nb_frames',
        '-of',
        'json',
        path,
      ]),
    ).streams[0]
  }
  const png = await download('still', 'png')
  assert.equal(png.width, 2400)
  await page.click('#save')
  await page.click('#video')
  await page.waitForFunction(() => document.querySelector('#status').textContent.includes('%'), null, {
    timeout: 30000,
  })
  await page.click('#closeFiles')
  await page.waitForFunction(() => document.querySelector('#world').width === 1024)
  await page.click('#save')
  const mp4 = await download('video', 'mp4')
  assert.deepEqual(mp4, { codec_name: 'h264', width: 1440, height: 1080, nb_frames: '360' })
  console.log('Offline editor and inline builds, PNG, MP4 cancellation and retry passed')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
