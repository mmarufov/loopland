// Wind, switch tones, and rail joints are synthesized in the browser.
export class Sounds {
  enabled = false
  private audio?: AudioContext
  private volume?: GainNode
  private wind?: GainNode
  private filter?: BiquadFilterNode
  private lastTie = 0
  toggle() {
    if (!this.audio) {
      const a = (this.audio = new AudioContext())
      const master = (this.volume = a.createGain())
      master.connect(a.destination)
      const source = a.createBufferSource()
      const noise = (source.buffer = a.createBuffer(1, a.sampleRate * 2, a.sampleRate))
      const data = noise.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
      source.loop = true
      const filter = (this.filter = a.createBiquadFilter())
      this.wind = a.createGain()
      this.wind.gain.value = 0
      source.connect(filter).connect(this.wind).connect(master)
      source.start()
    }
    void this.audio.resume()
    this.enabled = !this.enabled
    this.volume!.gain.setTargetAtTime(this.enabled ? 0.46 : 0, this.audio.currentTime, 0.024)
    if (this.enabled) this.chime()
  }
  private note(pitch: number, gain: number, delay: number, duration: number, kind: OscillatorType = 'sine') {
    const a = this.audio!
    const o = a.createOscillator(),
      v = a.createGain(),
      t = a.currentTime + delay
    o.frequency.value = pitch
    o.type = kind
    v.gain.setValueAtTime(0.001, t)
    v.gain.exponentialRampToValueAtTime(gain, t + 0.004)
    v.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    o.connect(v).connect(this.volume!)
    o.start(t)
    o.stop(t + duration)
  }
  chime() {
    if (!this.enabled) return
    ;[523, 659, 784, 1046].forEach((n, i) => this.note(n, 0.18, i * 0.077, 0.42))
  }
  update(distance: number, speed: number) {
    if (!this.enabled) return
    const time = this.audio!.currentTime
    this.wind!.gain.setTargetAtTime(speed * 0.017, time, 0.1)
    this.filter!.frequency.setTargetAtTime(150 + speed * 37, time, 0.07)
    const tie = Math.floor(distance / 2.2)
    if (speed > 0 && tie !== this.lastTie) {
      this.note(92 + Math.random() * 15, 0.12, 0, 0.085, 'triangle')
      this.note(285, 0.045, 0.035, 0.04, 'triangle')
    }
    this.lastTie = tie
  }
}
