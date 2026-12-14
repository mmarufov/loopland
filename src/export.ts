const fps = 30
const frames = 12 * fps

export async function encodeLoop(
  canvas: HTMLCanvasElement,
  draw: (t: number) => void,
  onProgress: (fraction: number) => void,
  signal: AbortSignal,
): Promise<Blob> {
  signal.throwIfAborted()
  const { BufferTarget, CanvasSource, Mp4OutputFormat, Output, Quality, canEncodeVideo } =
    await import('mediabunny')
  const quality = new Quality({ bitrate: 16_000_000 })
  const { width, height } = canvas
  const supported = await canEncodeVideo('avc', { width, height, quality })
  signal.throwIfAborted()
  if (!supported) {
    throw new Error('MP4 encoding is unavailable here. Try Chrome over HTTPS or save a PNG.')
  }

  const target = new BufferTarget()
  const output = new Output({ target, format: new Mp4OutputFormat({ fastStart: 'in-memory' }) })
  const video = new CanvasSource(canvas, { codec: 'avc', quality })
  output.addVideoTrack(video, { frameRate: fps })
  try {
    await output.start()
    // Use frame time, independent of rendering speed. The first frame of
    // the next cycle supplies t=1, so the loop never holds a duplicate.
    for (let i = 0; i < frames; i++) {
      signal.throwIfAborted()
      draw(i / frames)
      await video.add(i / fps, 1 / fps)
      onProgress((i + 1) / (frames + 1))
    }
    signal.throwIfAborted()
    await output.finalize()
    signal.throwIfAborted()
    onProgress(1)
    return new Blob([target.buffer!], { type: 'video/mp4' })
  } finally {
    if (output.state !== 'finalized') await output.cancel()
  }
}
