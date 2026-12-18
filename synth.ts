import type { RaceCue } from './race.ts'
import type { Logbook } from './logbook.ts'
const pitch = (m: number) => 440 * 2 ** ((m - 69) / 12)
type Sound = RaceCue | 'select' | 'start' | 'go' | 'tick' | 'finish' | 'toggle'
/** A small synthesizer. Notes share the AudioContext clock, including
 * the phase offset between the two arpeggios on an echo lap. */
export class EngineRoom {
  private ctx?: AudioContext
  private master?: GainNode
  private fx?: GainNode
  private music?: GainNode
  private motor?: GainNode
  private wind?: GainNode
  private tones: OscillatorNode[] = []
  private grain?: AudioBuffer
  private step = 0
  private at = 0
  private delay?: DelayNode
  private filter?: BiquadFilterNode
  private config: Logbook
  private active = false
  constructor(cfg: Logbook) {
    this.config = cfg
  }
  arm() {
    if (!window.AudioContext) return
    if (!this.ctx) {
      try {
        const ctx = (this.ctx = new AudioContext())
        const level = (value: number) => {
          const gain = ctx.createGain()
          gain.gain.value = value
          return gain
        }
        this.master = level(0.55)
        this.fx = level(0)
        this.music = level(0)
        const limiter = ctx.createDynamicsCompressor()
        limiter.threshold.value = -15
        limiter.ratio.value = 7
        limiter.attack.value = 0.013
        this.master.connect(limiter).connect(ctx.destination)
        this.fx.connect(this.master)
        this.music.connect(this.master)
        this.motor = level(0)
        this.motor.connect(this.fx)
        this.filter = ctx.createBiquadFilter()
        this.filter.frequency.value = 480
        this.filter.connect(this.motor)
        for (let i = 0; i < 3; i++) {
          const osc = ctx.createOscillator()
          osc.type = i === 0 ? 'triangle' : 'sawtooth'
          osc.frequency.value = 44
          osc.connect(level(i === 0 ? 0.72 : 0.19)).connect(this.filter)
          osc.start()
          this.tones.push(osc)
        }
        this.grain = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
        const wave = this.grain.getChannelData(0)
        for (let i = 0; i < wave.length; i++) wave[i] = Math.random() * 2 - 1
        const whoosh = ctx.createBufferSource()
        whoosh.buffer = this.grain
        whoosh.loop = true
        this.wind = level(0)
        const band = ctx.createBiquadFilter()
        band.type = 'bandpass'
        band.frequency.value = 1750
        band.Q.value = 0.63
        whoosh.connect(band).connect(this.wind).connect(this.fx)
        whoosh.start()
        this.delay = ctx.createDelay()
        this.delay.delayTime.value = 0.34
        this.delay.connect(level(0.16)).connect(this.music)
        this.delay.connect(level(0.21)).connect(this.delay)
        this.at = ctx.currentTime
        this.apply()
      } catch {
        this.ctx = undefined
        return
      }
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {})
  }
  apply() {
    const c = this.ctx,
      log = this.config
    if (!c) return
    this.master!.gain.setTargetAtTime(log.mute ? 0 : 0.58, c.currentTime, 0.04)
    this.music!.gain.setTargetAtTime(log.music / 100, c.currentTime, 0.08)
    this.fx!.gain.setTargetAtTime(log.sound / 100, c.currentTime, 0.03)
  }
  hide() {
    if (this.ctx?.state === 'running') void this.ctx.suspend()
  }
  private note(
    hz: number,
    t: number,
    d: number,
    vol: number,
    type: OscillatorType = 'sine',
    end = hz,
    music = false,
    echo = false,
  ) {
    const ctx = this.ctx!,
      o = ctx.createOscillator(),
      g = ctx.createGain()
    o.type = type
    o.frequency.setValueAtTime(hz, t)
    o.frequency.exponentialRampToValueAtTime(end, t + d)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008)
    g.gain.exponentialRampToValueAtTime(0.0001, t + d)
    o.connect(g)
    g.connect(music ? this.music! : this.fx!)
    if (echo) g.connect(this.delay!)
    o.start(t)
    o.stop(t + d + 0.03)
  }
  private noise(t: number, d: number, v: number, f: number, music = false) {
    const ctx = this.ctx!,
      s = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      g = ctx.createGain()
    s.buffer = this.grain!
    filter.type = 'highpass'
    filter.frequency.value = f
    g.gain.setValueAtTime(v, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + d)
    s.connect(filter)
      .connect(g)
      .connect(music ? this.music! : this.fx!)
    s.start(t, 0.12)
    s.stop(t + d)
  }
  play(id: Sound) {
    if (!this.ctx || this.config.mute) return
    const t = this.ctx.currentTime
    switch (id) {
      case 'miss':
      case 'wall':
      case 'contact':
      case 'buoy':
      case 'out':
        this.noise(t, 0.32, 0.28, 265)
        this.note(145, t, 0.33, 0.4, 'sawtooth', 28)
        break
      case 'pad':
      case 'surge':
      case 'ramp':
        this.note(178, t, 0.7, 0.19, 'triangle', 990)
        this.noise(t, 0.77, 0.18, 840)
        break
      case 'select':
      case 'toggle':
        this.note(510, t, 0.12, 0.19, 'sine', 748)
        this.note(820, t + 0.039, 0.067, 0.086)
        break
      case 'low':
        this.note(143, t, 0.19, 0.24, 'triangle', 88)
        break
      case 'tick':
        this.note(494, t, 0.22, 0.42)
        break
      case 'go':
        this.note(988, t, 0.58, 0.47)
        break
      case 'finish':
      case 'lap':
      case 'start':
      case 'cut':
      case 'knot':
        ;(id === 'finish' ? [55, 62, 67, 71, 74, 79] : [67, 74, 79]).forEach((n, i) =>
          this.note(pitch(n), t + i * 0.088, 0.69, 0.27, 'triangle', pitch(n) * 1.005, false, true),
        )
        break
      default:
        this.note(id === 'draft' ? 441 : 784, t, 0.33, 0.17, 'sine', 1108)
    }
  }
  update(racing: boolean, speed = 0, boost = false, linked = false, echo = false) {
    if (!this.ctx) return
    const c = this.ctx,
      t = c.currentTime,
      rate = speed / 98
    this.motor!.gain.setTargetAtTime(racing ? 0.14 + rate * 0.1 : 0, t, 0.075)
    this.wind!.gain.setTargetAtTime(racing ? rate * rate * (boost ? 0.155 : 0.099) : 0, t, 0.06)
    this.filter!.frequency.setTargetAtTime(280 + rate * 780 + (boost ? 920 : 0), t, 0.11)
    this.tones.forEach((o, i) =>
      o.frequency.setTargetAtTime(
        (43 + rate * 88 + Math.sin(t * 14) * 1.5) * [1, 1.97, 3.07][i],
        t,
        0.06,
      ),
    )
    if (!this.config.music || this.config.mute || document.hidden) return
    if (this.at < t - 0.25 || racing !== this.active) {
      this.at = t + 0.04
      this.active = racing
      this.step = 0
    }
    const beat = 60 / (racing ? 139 : 102) / 4
    while (this.at < t + 0.16) {
      const s = this.step++,
        k = s % 16,
        b = Math.floor(s / 16) % 8
      const root = [38, 34, 41, 36, 38, 34, 36, 33][b]
      const at = Math.max(t, this.at)
      if (racing) {
        if (k % 4 === 0) this.note(158, at, 0.25, 0.81, 'sine', 39, true)
        if (k === 4 || k === 12) {
          this.noise(at, 0.18, 0.26, 1730, true)
          this.note(218, at, 0.12, 0.17, 'triangle', 95, true)
        }
        if (k % 2 === 0 || boost) this.noise(at, 0.074, k % 4 === 2 ? 0.11 : 0.04, 7320, true)
        if (k % 4 === 2 || k === 7 || k === 15)
          this.note(pitch(root + (k === 7 ? 12 : 0)), at, 0.37, 0.39, 'triangle', pitch(root), true)
      }
      if (k === 0 || k === 10) {
        for (const n of [0, b === 0 || b === 4 ? 3 : 4, 7, 14])
          this.note(pitch(root + n + 12), at, 1.99, 0.076, 'triangle', pitch(root + n + 12) * 0.995, true)
      }
      if (k % 2 === 0 && (racing || k % 4 === 0)) {
        const note = [0, 7, 12, 14, 19, 14, 12, 7][(k / 2 + (b % 2) * 3) % 8]
        this.note(
          pitch(root + 12 + note),
          at,
          0.52,
          linked ? 0.18 : 0.114,
          'sine',
          pitch(root + 12 + note),
          true,
          true,
        )
        if (echo && k % 4 === 0)
          this.note(
            pitch(root + 19 + note),
            at + beat,
            0.31,
            0.067,
            'triangle',
            pitch(root + 19 + note),
            true,
          )
      }
      this.at += beat
    }
  }
}
