// Loopland • 8 bars in D major. Run with node scripts/score.mjs output.wav
import { writeFileSync } from 'node:fs'

const output = process.argv[2]
if (!output) throw Error('Pass a WAV destination')
const rate = 48000
const frames = 16 * rate
const stereo = () => [new Float32Array(frames), new Float32Array(frames)]
const band = stereo(),
  drums = stereo(),
  fx = stereo(),
  room = stereo()
const sin = (phase) => Math.sin(phase * Math.PI * 2)
const note = (midi) => 440 * 2 ** ((midi - 69) / 12)
let seed = 553
function noise() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return seed / 2147483648 - 1
}
const smooth = (x) => (x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x))

function play(bus, start, length, pan, gain, verb, sample) {
  const from = Math.round(start * rate)
  const count = Math.min(Math.round(length * rate), frames - from)
  const l = gain * Math.sqrt(0.5 - pan * 0.5),
    r = gain * Math.sqrt(0.5 + pan * 0.5)
  for (let i = 0; i < count; i++) {
    const x = sample(i / rate) * Math.min(i / 18, 1, (count - i) / 200)
    bus[0][from + i] += x * l
    bus[1][from + i] += x * r
    room[0][from + i] += x * l * verb
    room[1][from + i] += x * r * verb
  }
}

// A plucked bass with a short string knock and a little pitch scoop.
function bass(time, midi, hold, strength = 1) {
  const hz = note(midi)
  play(band, time, hold, 0, 0.64 * strength, 0, (t) => {
    const p = hz * t + 0.033 * (1 - Math.exp(-120 * t))
    const bite = 0.38 + 0.62 * Math.exp(-18 * t)
    return (
      (sin(p) + bite * (0.54 * sin(p * 2) + 0.26 * sin(p * 3) + 0.16 * sin(p * 5))) *
        Math.exp(-1.8 * t) *
        Math.min(1, (hold - t) * 29) +
      0.15 * noise() * Math.exp(-275 * t)
    )
  })
}

// Short upstrokes, alternating sides of the stereo image.
function comp(time, chord, strength, hold = 0.29) {
  const pan = noise() * 0.36
  chord.forEach((midi, j) => {
    const hz = note(midi)
    play(band, time + j * 0.005, hold, pan + (j - 1) * 0.13, 0.105 * strength, 0.4, (t) => {
      const p = hz * t
      const wave = sin(p + 0.15 * sin(p * 2) * Math.exp(-12 * t))
      return (
        (wave + 0.65 * sin(p * 1.004) + 0.26 * sin(p * 3.001)) *
        Math.exp((-2.55 * t) / hold) *
        Math.min(1, t * 450, (hold - t) * 33)
      )
    })
  })
}

// A slightly detuned arcade whistle doubled with a wooden mallet attack.
function whistle(time, midi, hold, gain = 1) {
  const hz = note(midi)
  for (const [delay, pan, level] of [
    [0, 0, 1],
    [0.375, -0.59, 0.16],
    [0.75, 0.65, 0.09],
  ]) {
    play(band, time + delay, hold + 0.14, pan, gain * level * 0.195, 0.44, (t) => {
      const p = hz * t - 0.095 * (1 - Math.exp(-68 * t)) + 0.029 * sin(5.2 * t) * smooth(t * 8)
      const attack = Math.min(1, 255 * t)
      const pulse = sin(p) + 0.44 * sin(p * 1.005) + 0.24 * sin(p * 2) + 0.19 * sin(p * 3)
      const release = Math.exp(-Math.max(0, t - hold) * 30)
      return (
        pulse * (0.56 + 0.44 * Math.exp(-16 * t)) * release * attack +
        0.28 * sin(p * 3.98) * Math.exp(-50 * t)
      )
    })
  }
}

function bell(time, midi, gain, pan) {
  const hz = note(midi)
  play(band, time, 0.91, pan, 0.142 * gain, 0.65, (t) => {
    const p = hz * t
    return (
      (sin(p) + 0.21 * sin(p * 2.808) * Math.exp(-19 * t) + 0.26 * sin(p * 2.004) * Math.exp(-7 * t)) *
      Math.exp(-5 * t)
    )
  })
}

function kick(time, gain) {
  play(drums, time, 0.37, 0, 0.91 * gain, 0.016, (t) => {
    const p = 46 * t + 2.11 * (1 - Math.exp(-51 * t)) + 0.19 * (1 - Math.exp(-620 * t))
    return (sin(p) + 0.23 * sin(2 * p)) * Math.exp(-12 * t) + noise() * Math.exp(-750 * t) * 0.17
  })
}

function snare(time, strength) {
  play(
    drums,
    time,
    0.16,
    -0.05,
    strength * 0.44,
    0.22,
    (t) => (sin(187 * t + 0.2 * (1 - Math.exp(-250 * t))) + 0.43 * sin(338 * t)) * Math.exp(-33 * t),
  )
  for (const spread of [0, 0.008, 0.016]) {
    let low = 0
    play(drums, time + spread, 0.17, spread * 45 - 0.36, 0.395 * strength, 0.4, (t) => {
      const white = noise()
      low += 0.3 * (white - low)
      return (white - low) * Math.exp(-(spread === 0.016 ? 25 : 110) * t)
    })
  }
}

function hat(time, gain, open = false) {
  let low = 0
  play(drums, time, open ? 0.24 : 0.084, 0.34, gain * 0.2, 0.15, (t) => {
    const white = noise()
    low += (white - low) * 0.63
    return (white - low + 0.09 * (sin(6413 * t) + sin(8765 * t))) * Math.exp(-(open ? 17 : 72) * t)
  })
}

// Each phrase spans a bar of 16 sixteenths. A few milliseconds of swing
// delay just the off-sixteenths, keeping the cut points on the beat.
const harmony = [
  [38, [54, 57, 59, 64]],
  [31, [54, 57, 59, 62]],
  [33, [55, 59, 61, 66]],
  [35, [54, 57, 61, 62]],
  [28, [56, 59, 62, 66]],
  [31, [54, 57, 59, 62]],
  [33, [55, 59, 61, 66]],
  [38, [54, 57, 59, 64]],
]
const when = (bar, step) => bar * 2 + step / 8 + (step % 2 ? 0.012 : 0)
for (const [bar, [root, chord]] of harmony.entries()) {
  const intro = bar === 0,
    click = bar === 2,
    finale = bar === 7
  const groove = intro ? 0.68 : 1
  const pattern = finale
    ? [
        [0, 0, 2],
        [3, 12, 0.8],
        [5, 7, 0.8],
        [6, 0, 8],
      ]
    : [
        [0, 0, 2.6],
        [3, 7, 0.9],
        [5, 12, 1.6],
        [7, 12, 0.67],
        [8, 0, 2.1],
        [11, 7, 1],
        [12, 12, 1.55],
        [14, bar === 0 ? -5 : 10, 1.25],
      ]
  for (const [step, offset, length] of pattern) {
    if (click && step >= 7) continue
    bass(when(bar, step), root + offset, length / 8, groove * (step === 7 ? 0.55 : 1))
  }
  if (intro || finale) comp(bar * 2, chord, 1.1, finale ? 1.7 : 0.72)
  for (const step of [2, 5, 7, 10, 13, 15]) {
    if ((click || finale || intro) && step >= 7) continue
    comp(when(bar, step), chord, step % 2 ? 0.64 : 0.95, step === 10 ? 0.35 : 0.18)
  }
  for (const step of bar % 2 ? [0, 3, 6, 8, 11, 14] : [0, 3, 8, 10, 13]) {
    if ((click && step >= 7) || (finale && step > 6) || (intro && step === 13)) continue
    kick(when(bar, step), groove * (step % 4 ? 0.66 : 1))
  }
  for (let step = 0; step < 16; step++) {
    if ((click && step >= 7) || (finale && step > 6)) continue
    const t = when(bar, step)
    if (step % 8 === 4) snare(t, groove * 0.93)
    if (step === 15 && !intro) snare(t, 0.21)
    if (step % 2 === 0 || step % 4 === 3) hat(t, groove * (step % 4 === 2 ? 0.95 : 0.44), step === 14)
    if (step % 4 === 2 && !intro) {
      bell(t, chord[(step - 2) / 4] + 12, 0.46, noise() * 0.62)
    }
  }
}

const hook = [
  [0, 74, 1.3],
  [2, 78, 1.4],
  [5, 76, 0.85],
  [6, 74, 2.5],
  [10, 71, 1.35],
  [12, 69, 0.7],
  [13, 71, 1.65],
]
const phrases = [
  [
    [0, 74, 1.4],
    [3, 69, 1.1],
    [6, 71, 1.45],
    [10, 76, 1.2],
    [12, 74, 2.1],
  ],
  hook,
  [
    [0, 73, 1.35],
    [2, 71, 0.75],
    [3, 69, 2.85],
  ],
  hook,
  [
    [0, 76, 2.1],
    [3, 74, 1.2],
    [6, 71, 1],
    [8, 68, 1.1],
    [10, 71, 0.7],
    [11, 74, 1.45],
    [14, 76, 1.1],
  ],
  hook,
  [
    [0, 73, 2.1],
    [3, 71, 1.15],
    [5, 69, 2.25],
    [10, 76, 1.1],
    [12, 73, 1.13],
    [14, 69, 1.12],
  ],
  [
    [0, 74, 1.45],
    [3, 78, 1.15],
    [6, 86, 4],
  ],
]
for (const [bar, phrase] of phrases.entries()) {
  for (const [step, midi, length] of phrase) {
    const t = when(bar, step)
    if (bar === 0) bell(t, midi + 12, 1.3, -0.13)
    else whistle(t, midi, length / 8, midi > 80 ? 0.61 : 1)
  }
}
for (const [i, pitch] of [67, 71, 74, 78, 81, 86].entries()) {
  bell(2 + 0.078 * i, pitch, 0.79, -0.62 + i * 0.21)
}
for (const [i, pitch] of [66, 69, 71, 74, 78, 81, 86, 90].entries()) {
  bell(14.75 + 0.048 * i, pitch, 0.8, 0.6 - i * 0.17)
}
for (let i = 0; i < 6; i++) snare(5.5 + i / 12, 0.12 + 0.074 * i)

// Pencil rasp, rising bubbles, and the ride button.
for (let k = 0; k < 12; k++) {
  const pitch = 1300 + 380 * noise()
  let a = 0,
    b = 0
  play(fx, 0.04 + k * 0.152, 0.148, -0.48 + k * 0.084, 0.34, 0.1, (t) => {
    const white = noise()
    a += 0.24 * (white - a)
    b += 0.057 * (white - b)
    return (
      (a - b + 0.08 * white + 0.035 * sin(pitch * t + 0.8 * sin(11 * t))) *
      Math.sin((Math.PI * t) / 0.148) *
      (0.81 + 0.19 * sin(t * 67))
    )
  })
}
for (let i = 0; i < 5; i++) {
  const pitch = 395 + 129 * i
  play(
    fx,
    2 + 0.095 * i,
    0.17,
    -0.4 + 0.2 * i,
    i === 0 ? 0.42 : 0.25,
    0.29,
    (t) => sin(pitch * t - 6 * (1 - Math.exp(-42 * t))) * Math.exp(-20 * t),
  )
}
for (const [time, hz] of [
  [5, 720],
  [5.088, 1060],
  [12.5, 960],
]) {
  play(
    fx,
    time,
    0.09,
    0,
    0.37,
    0.34,
    (t) => (sin(hz * t) + 0.59 * sin(hz * 1.6 * t) + 0.8 * noise()) * Math.exp(-82 * t),
  )
}

// Air rushes past both ears. The wheel rhythm accelerates on each descent.
const speed = (t) =>
  0.23 + 0.58 * Math.exp(-((t - 8.23) ** 2) / 0.36) + 0.74 * Math.exp(-((t - 11.36) ** 2) / 0.62)
for (const side of [-1, 1]) {
  let lp = 0,
    hp = 0
  play(fx, 5.65, 7.48, side * 0.86, 0.235, 0.03, (t) => {
    const white = noise(),
      v = speed(5.65 + t)
    lp += (0.016 + 0.13 * v) * (white - lp)
    hp += 0.004 * (white - hp)
    return (lp - hp) * (0.47 + v) * smooth(t * 2) * smooth((7.48 - t) * 1.8)
  })
}
for (let s = 6; s < 12.51; s += 0.267 - 0.126 * speed(s)) {
  for (const delay of [0, 0.037]) {
    const pitch = 131 + noise() * 20 + delay * 1400
    play(
      fx,
      s + delay,
      0.12,
      delay ? 0.37 : -0.37,
      delay ? 0.089 : 0.158,
      0.12,
      (t) => (sin(pitch * t) + 0.37 * sin(4.42 * pitch * t) + 0.51 * noise()) * Math.exp(-56 * t),
    )
  }
}
for (const [start, duration] of [
  [1.41, 0.98],
  [5.12, 1.1],
  [7.45, 1.06],
  [10.55, 1.1],
  [12.52, 1.26],
]) {
  for (const side of [-1, 1]) {
    let high = 0,
      low = 0
    play(fx, start + (side + 1) * 0.035, duration, side * 0.67, 0.37, 0.21, (t) => {
      const f = t / duration,
        amp = Math.sin(f * Math.PI) ** 2
      const white = noise()
      high += 0.022 * (white - high)
      low += (0.06 + 0.32 * f) * (white - low)
      return (low - high) * amp
    })
  }
}

// Diffuse short stereo ambience and a gentle kick pocket.
const network = [1381, 1693, 2347, 2947].map((n) => new Float32Array(n))
const tap = new Float32Array(4)
const pcm = Buffer.alloc(44 + frames * 4)
pcm.write('RIFF', 0)
pcm.writeUInt32LE(pcm.length - 8, 4)
pcm.write('WAVEfmt ', 8)
pcm.writeUInt32LE(16, 16)
pcm.writeUInt16LE(1, 20)
pcm.writeUInt16LE(2, 22)
pcm.writeUInt32LE(rate, 24)
pcm.writeUInt32LE(rate * 4, 28)
pcm.writeUInt16LE(4, 32)
pcm.writeUInt16LE(16, 34)
pcm.write('data', 36)
pcm.writeUInt32LE(frames * 4, 40)
for (let i = 0; i < frames; i++) {
  let sum = 0
  for (let j = 0; j < 4; j++) {
    const line = network[j]
    tap[j] += 0.56 * (line[i % line.length] - tap[j])
    sum += tap[j]
  }
  for (let j = 0; j < 4; j++) {
    const line = network[j]
    line[i % line.length] = 0.72 * (0.5 * sum - tap[j]) + room[j % 2][i] * (j < 2 ? 1 : -1)
  }
  const pocket = 1 - 0.38 * Math.exp(-19 * ((i / rate) % 0.5))
  for (const c of [0, 1]) {
    const mix = band[c][i] * pocket + drums[c][i] + fx[c][i] + 0.22 * (tap[c] + tap[3 - c])
    pcm.writeInt16LE(
      Math.round(28000 * Math.tanh(1.1 * mix) * smooth((frames - i) / 14000)),
      44 + i * 4 + 2 * c,
    )
  }
}
writeFileSync(output, pcm)
