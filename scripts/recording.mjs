import { chromium } from 'playwright'
import { createServer } from 'vite'
import { mkdirSync } from 'node:fs'
import { once } from 'node:events'
import { spawn, execFileSync } from 'node:child_process'

export const fps = 30

export async function record(name, viewport, setup) {
  mkdirSync('.context/tmp', { recursive: true })
  const wav = '.context/tmp/' + name + '.wav'
  execFileSync(process.execPath, ['scripts/score.mjs', wav])
  const server = await createServer({ server: { host: '127.0.0.1', port: 5218, hmr: false } })
  await server.listen()
  const browser = await chromium.launch({
    args:
      process.platform === 'darwin' ? ['--use-angle=metal', '--enable-gpu'] : ['--enable-unsafe-swiftshader'],
  })
  try {
    const page = await browser.newPage(viewport)
    page.on('pageerror', console.error)
    const frame = await setup(page, server.resolvedUrls.local[0])
    const ff = spawn(
      'ffmpeg',
      [
        '-hide_banner',
        '-loglevel',
        'error',
        '-y',
        '-f',
        'image2pipe',
        '-framerate',
        String(fps),
        '-vcodec',
        'mjpeg',
        '-i',
        '-',
        '-i',
        wav,
        '-vf',
        'scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p',
        '-c:v',
        'libx264',
        '-crf',
        '15',
        '-preset',
        'fast',
        '-colorspace',
        'bt709',
        '-color_primaries',
        'bt709',
        '-color_trc',
        'bt709',
        '-c:a',
        'aac',
        '-b:a',
        '224k',
        '-movflags',
        '+faststart',
        '.context/' + name + '.mp4',
      ],
      { stdio: ['pipe', 'ignore', 'inherit'] },
    )
    try {
      for (let i = 0; i < fps * 16; i++) {
        const data = await frame(i)
        if (!ff.stdin.write(data)) await once(ff.stdin, 'drain')
        if (i % fps === 0) console.log(i / fps, 'seconds')
      }
    } finally {
      ff.stdin.end()
    }
    if ((await once(ff, 'close'))[0] !== 0) throw new Error('Encoding failed')
  } finally {
    await browser.close()
    await server.close()
  }
}
