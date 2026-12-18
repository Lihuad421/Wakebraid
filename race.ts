import { Circuit, clamp, mix, mod, rng } from './courses.ts'
import type { Text, Mode, EventSpec, Feature } from './courses.ts'

export interface Hull {
  name: Text
  class: Text
  top: number
  turn: number
  drive: number
  boost: number
  grip: number
  code: string
}
export const hulls: Hull[] = [
  {
    name: ['游隼', 'Kestrel'],
    class: ['竞速全能型', 'All-rounder'],
    top: 68,
    turn: 33,
    drive: 23,
    boost: 27,
    grip: 1,
    code: 'K–07',
  },
  {
    name: ['电鳐', 'Volt Ray'],
    class: ['宽翼操控型', 'Agility'],
    top: 65,
    turn: 39,
    drive: 26,
    boost: 26,
    grip: 1.19,
    code: 'V–12',
  },
  {
    name: ['长戟', 'Halberd'],
    class: ['长航极速型', 'Top speed'],
    top: 74,
    turn: 29,
    drive: 18,
    boost: 24,
    grip: 0.84,
    code: 'H–51',
  },
  {
    name: ['星火', 'Mica'],
    class: ['短程爆发型', 'Surge'],
    top: 67,
    turn: 35,
    drive: 22,
    boost: 37,
    grip: 0.94,
    code: 'M–28',
  },
]
export const paints = [
  ['#f6f7f3', '#ff3825', '#00f8ff'],
  ['#122239', '#ccff30', '#77fafa'],
  ['#ff8611', '#391840', '#fff45a'],
  ['#20d7e9', '#e4ffff', '#44eeff'],
  ['#8742f7', '#ff82bc', '#ff65ff'],
  ['#242427', '#fc952f', '#ff3d18'],
  ['#ff2864', '#61114f', '#ffb115'],
  ['#d7e4ee', '#025ae6', '#008bff'],
]
export const pilots = ['YOU', 'LYNX', 'RIVA', 'KAI', 'DUNE', 'NOVA', 'ION', 'VEX']
export const STEP = 1 / 60
export interface Controls {
  steer: number
  brake: boolean
  carve: boolean
  surge: boolean
}
export function encodeControls(p: Controls) {
  return (
    Math.round(127 * clamp(p.steer, -1, 1)) +
    127 +
    (p.brake ? 256 : 0) +
    (p.surge ? 512 : 0) +
    (p.carve ? 1024 : 0)
  )
}
export function decodeControls(bits: number): Controls {
  return {
    steer: clamp(((bits & 255) - 127) / 127, -1, 1),
    brake: !!(bits & 256),
    surge: !!(bits & 512),
    carve: !!(bits & 1024),
  }
}
export const neutral: Controls = { steer: 0, brake: false, carve: false, surge: false }
export type RaceSetup = {
  mode: Mode
  laps: number
  hull: number
  paint: number
  level: number
  assist: boolean
  mission?: number
  daily?: boolean
}
export interface Craft {
  id: number
  hull: number
  paint: number
  s: number
  lane: number
  speed: number
  vx: number
  bank: number
  energy: number
  boost: number
  jump: number
  hit: number
  air: number
  slip: number
  lap: number
  out: boolean
  finish: number
  position: number
  score: number
  streak: number
  chain: number
  linked: number
  carve: boolean
  times: number[]
  echo: Float32Array
  record: Float32Array
  elapsed: number
  distanceLinked: number
}
type WakeSample = { s: number; lane: number }
export type RaceCue =
  | 'braid'
  | 'draft'
  | 'ring'
  | 'ramp'
  | 'pad'
  | 'buoy'
  | 'wall'
  | 'surge'
  | 'lap'
  | 'out'
  | 'cut'
  | 'contact'
  | 'low'
  | 'beat'
  | 'knot'
  | 'lock'
  | 'miss'
export type Cue = { kind: RaceCue; value: number }
export type Ghost = { step: number; time: number; hull: number; paint: number; frames: number[] }
export type Pose = { s: number; lane: number; bank: number; air: number; boost: number; speed: number }
export const emptyPose: Pose = { s: 0, lane: 0, bank: 0, air: 0, boost: 0, speed: 0 }
const SAVE_STRIDE = 6
const FRAMES_PER_SAMPLE = 5
const floorN = (n: number) => Math.round(n * 100) / 100

/** Samples are in simulation time, never in display frames. */
export function playback(g: Ghost, seconds: number): Pose {
  const f = clamp(seconds / g.step, 0, g.frames.length / SAVE_STRIDE - 1)
  const a = Math.floor(f) * SAVE_STRIDE,
    b = Math.min(g.frames.length - SAVE_STRIDE, a + SAVE_STRIDE)
  const v = (i: number) => mix(g.frames[a + i], g.frames[b + i], f - Math.floor(f))
  return { s: v(0), lane: v(1), bank: v(2), air: v(3), boost: v(4), speed: v(5) }
}
export function validGhost(g: unknown): g is Ghost {
  const o = g as Ghost
  return (
    !!o &&
    o.step === STEP * FRAMES_PER_SAMPLE &&
    o.time > 0 &&
    o.time < 1800 &&
    Number.isInteger(o.hull) &&
    !!hulls[o.hull] &&
    Number.isInteger(o.paint) &&
    !!paints[o.paint] &&
    Array.isArray(o.frames) &&
    o.frames.length >= 12 &&
    o.frames.length <= 135000 &&
    o.frames.length % 6 === 0 &&
    o.frames.every((v) => Number.isFinite(v) && Math.abs(v) < 50000)
  )
}
const lineLength = (c: Circuit) => Math.ceil(c.length / 2)
export function readLine(line: Float32Array, s: number, c: Circuit) {
  const f = (mod(s, c.length) / c.length) * line.length,
    i = Math.floor(f)
  return mix(line[i % line.length], line[(i + 1) % line.length], f - i)
}
function writeLine(v: Craft, a: number, b: number, old: number, c: Circuit) {
  const n = v.record.length,
    d = c.length / n
  for (let i = Math.max(0, Math.ceil(a / d)); i <= Math.floor(b / d + 1e-8); i++) {
    if (i >= n * (v.lap + 1)) break
    v.record[i % n] = mix(old, v.lane, clamp((i * d - a) / (b - a || 1), 0, 1))
  }
}
export class Race {
  circuit: Circuit
  setup: RaceSetup
  fleet: Craft[] = []
  traces: WakeSample[][] = []
  time = 0
  tick = 0
  ended = false
  cues: Cue[] = []
  tapes: Ghost[] = []
  inputs: number[] = []
  knockouts = 0
  knots = 0
  peak = 0
  pickups = 0
  braids = 0
  contacts = 0
  bestChain = 0
  surgeCount = 0
  private lastCut = 0
  private rand: () => number
  private wasBoost = false
  constructor(c: Circuit, setup: RaceSetup) {
    this.circuit = c
    this.setup = setup
    this.rand = rng(c.spec.seed + 219 * setup.level)
    const count = setup.mode === 'clock' ? 1 : setup.mode === 'weave' ? 5 : 8
    // Everyone travels the same number of laps. The player starts in the middle row.
    const order = [3, 0, 1, 2, 4, 5, 6, 7]
    for (let i = 0; i < count; i++) {
      const k = order[i],
        n = lineLength(c)
      const racer: Craft = {
        id: i,
        hull: i ? (i - 1) % 4 : setup.hull,
        paint: i ? (setup.paint + i) % 8 : setup.paint,
        s: count === 1 ? 0 : (1 - Math.floor(k / 2)) * 12,
        lane: count === 1 ? 0 : (k % 2 ? 1 : -1) * 5.5,
        speed: 0,
        vx: 0,
        bank: 0,
        energy: i ? 10 + this.rand() * 42 : 43,
        boost: 0,
        jump: 0,
        hit: 0,
        air: 0,
        slip: 0,
        lap: 0,
        out: false,
        finish: 0,
        position: 0,
        score: 0,
        streak: 0,
        chain: 0,
        linked: 0,
        carve: false,
        times: [],
        echo: new Float32Array(n),
        record: new Float32Array(n),
        elapsed: 0,
        distanceLinked: 0,
      }
      racer.record.fill(racer.lane)
      this.fleet.push(racer)
      this.traces.push([{ s: racer.s, lane: racer.lane }])
      this.tapes.push({
        hull: racer.hull,
        paint: racer.paint,
        frames: [],
        time: 0,
        step: STEP * FRAMES_PER_SAMPLE,
      })
    }
    this.capture()
  }
  get me() {
    return this.fleet[0]
  }
  get target() {
    return this.setup.laps * this.circuit.length
  }
  get rank() {
    return this.me.position || this.ordered().indexOf(this.me) + 1
  }
  ordered() {
    return this.fleet.slice().sort((a, b) => {
      if (a.out || b.out) return (a.position || 0) - (b.position || 0)
      if (a.finish || b.finish) return (a.finish || Infinity) - (b.finish || Infinity)
      return b.s - a.s
    })
  }
  private capture() {
    for (const v of this.fleet) {
      const g = this.tapes[v.id]
      g.frames.push(
        floorN(v.s),
        floorN(v.lane),
        floorN(v.bank),
        floorN(v.air),
        floorN(v.boost),
        floorN(v.speed),
      )
      g.time = this.time
    }
  }
  private feedback(v: Craft, kind: RaceCue, value = 0) {
    if (!v.id) this.cues.push({ kind, value })
  }
  /** AI aims for a changing line through the next bend, then adjusts for
   * the nearest collectible, marker, or boat. It has the same collisions,
   * acceleration, energy budget, and knock-out rules as the player. */
  pilot(v: Craft): Controls {
    const c = this.circuit,
      k = v.id,
      top = hulls[v.hull].top
    const bend = c.frame(v.s + 38).curve
    let goal = clamp(bend * 640, -9, 9) + 4.8 * Math.sin(0.011 * v.s + 2.3 * k) + ((k % 3) - 1) * 3.4
    for (const p of c.features) {
      const d = mod(p.s - v.s, c.length)
      if (d > 97) continue
      if (p.kind === 'buoy') {
        if (Math.abs(goal - p.lane) < 7) goal = p.lane + (goal > p.lane ? 8 : -8)
      } else if (p.kind === 'lock' || (p.index * 19 + k * 17) % 7 < 3 + this.setup.level) {
        goal = mix(goal, p.lane, clamp(1.55 - d / 62, 0, 1))
      }
    }
    for (const other of this.fleet) {
      const d = other.s - v.s
      if (other.id === k || other.out || d < 0 || d > 18 || Math.abs(other.lane - goal) > 4.9) continue
      goal = other.lane + (v.lane > other.lane ? 6 : -6)
    }
    goal = clamp(goal, 4 - c.width, c.width - 4)
    const steer = clamp(
      (goal - v.lane) * 0.13 - v.vx * 0.018 + c.frame(v.s).curve * v.speed * 0.36,
      -1,
      1,
    )
    return {
      steer,
      brake: false,
      carve: Math.abs(bend) > 0.013 && Math.abs(steer) > 0.17,
      surge:
        v.energy >= 48 + (k % 3) * 6 && v.boost <= 0 && v.speed > top * 0.81 && Math.abs(bend) < 0.009,
    }
  }
  private collect(v: Craft, p: Feature) {
    if (p.kind === 'lock') {
      if (Math.abs(v.lane - p.lane) > p.radius) {
        v.speed *= 0.49
        v.hit = 0.52
        v.boost = 0
        v.energy = Math.max(0, v.energy - 22)
        v.chain = 0
        if (!v.id) this.contacts++
        this.feedback(v, 'miss')
      } else {
        v.energy += 16
        v.score += 100
        this.feedback(v, 'lock', 100)
      }
      return
    }
    if (Math.abs(v.lane - p.lane) > p.radius) return
    switch (p.kind) {
      case 'buoy':
        if (v.air > 1.35 || v.boost > 0) {
          v.score += 40
          this.feedback(v, 'beat', 40)
          return
        }
        v.speed *= 0.57
        v.hit = 0.46
        v.vx = v.lane > p.lane ? 14 : -14
        v.chain = 0
        if (!v.id) this.contacts++
        this.feedback(v, 'buoy')
        return
      case 'pad':
        v.boost = Math.max(0.96, v.boost + 0.52)
        v.score += 30
        break
      case 'ramp':
        v.jump = 1.44
        v.score += 50
        v.energy += 11
        break
      case 'ring':
        v.score += 85
        v.energy += 26
        break
    }
    if (!v.id) this.pickups++
    this.feedback(v, p.kind, p.kind === 'pad' ? 30 : p.kind === 'ramp' ? 50 : 85)
  }
  private drive(v: Craft, action: Controls) {
    const c = this.circuit,
      spec = hulls[v.hull],
      dt = STEP
    const pre = v.s,
      oldLane = v.lane
    const curve = c.frame(v.s + 5).curve
    const steering = clamp(action.steer, -1, 1)
    v.elapsed += dt
    v.hit = Math.max(0, v.hit - dt)
    v.boost = Math.max(0, v.boost - dt)
    v.jump = Math.max(0, v.jump - dt)
    v.air = 4.8 * Math.sin((v.jump * Math.PI) / 1.44)
    if (action.surge && !v.boost && (v.id || !this.wasBoost)) {
      if (v.energy >= 35) {
        v.energy -= 35
        v.boost = 1.94
        this.feedback(v, 'surge')
        if (!v.id) this.surgeCount++
        if (v.linked > 1) {
          const bonus = v.linked === 3 ? 240 : 155
          v.score += bonus
          this.feedback(v, 'knot', bonus)
          if (!v.id) this.knots++
        }
      } else this.feedback(v, 'low')
    }
    if (!v.id) this.wasBoost = action.surge
    const carving = action.carve && Math.abs(steering) > 0.1 && v.speed > 28 && !v.air
    v.carve = carving
    const drift = (curve * v.speed * v.speed * (v.id || this.setup.assist ? 0.25 : 0.33)) / spec.grip
    const yaw = steering * spec.turn * (carving ? 1.28 : 1) * clamp(v.speed / 32, 0, 1)
    const guide = !v.id && this.setup.assist && !steering ? 0.34 : 0
    const wanted = yaw - drift * (1 - guide) - guide * v.lane * 0.7
    v.vx = mix(v.vx, clamp(wanted, -49, 49), dt * (v.air ? 2.8 : carving ? 4.4 : 6.1) * spec.grip)
    v.lane += v.vx * dt
    v.bank = mix(
      v.bank,
      clamp(-steering * 0.36 - curve * v.speed * 0.18, -0.56, 0.56) * (carving ? 1.22 : 1),
      dt * 6,
    )
    if (Math.abs(v.lane) > c.width - 1.85) {
      const dir = Math.sign(v.lane)
      v.lane = dir * (c.width - 1.88)
      v.vx = -dir * 11
      if (!v.hit && v.air < 0.1) {
        v.speed *= v.boost ? 0.89 : 0.74
        v.boost *= 0.4
        v.hit = 0.54
        v.chain = 0
        if (!v.id) this.contacts++
        this.feedback(v, 'wall')
      }
    }
    const laneDist = v.lap ? Math.abs(readLine(v.echo, v.s, c) - v.lane) : 1e4
    const riding = laneDist < 3.1 && v.speed > 20 && v.air < 0.9
    let drafting = false
    for (let j = 0; j < this.traces.length; j++) {
      if (j === v.id || this.fleet[j].out) continue
      const t = this.traces[j],
        gap = t[t.length - 1].s - v.s
      if (gap < 4 || gap > 78) continue
      for (let k = t.length - 1; k >= 0; k--) {
        if (t[k].s <= v.s) {
          drafting = Math.abs(t[k].lane - v.lane) < 3.9
          break
        }
      }
      if (drafting) break
    }
    const link = riding ? (drafting ? 3 : 2) : drafting ? 1 : 0
    if (link && v.speed > 20) {
      v.streak += dt
      v.slip = 0.25
      v.chain += dt
      v.distanceLinked += dt * v.speed
      v.energy += dt * (link === 3 ? 33 : riding ? 20 : 10)
      v.score += (link === 3 ? 24 : riding ? 11 : 5) * dt * Math.min(2, 1 + v.chain / 8)
      if (!v.id) this.bestChain = Math.max(this.bestChain, v.chain)
      if (v.linked < 2 && link > 1) {
        this.feedback(v, 'braid')
        if (!v.id) this.braids++
      } else if (!v.linked && link === 1 && this.time > 3) this.feedback(v, 'draft')
    } else {
      v.slip = Math.max(0, v.slip - dt)
      if (!v.slip) {
        v.chain = 0
        v.streak = 0
      }
    }
    v.linked = link
    v.energy += dt * (2 + (carving ? 9 : 0))
    const factor = v.id ? [0.79, 0.892, 0.966][this.setup.level] * (1.032 - 0.009 * v.id) : 1
    const top =
      spec.top * factor +
      (v.boost ? spec.boost * (v.id ? factor : 1) : 0) +
      (riding ? 8 : 0) +
      (drafting ? 4 : 0)
    const target = action.brake ? 21 : top - (carving ? 5 : 0)
    const drive = v.boost ? 53 : spec.drive
    v.speed += clamp((target - v.speed) * 1.55, -(action.brake ? 53 : 25), drive) * dt
    const radiusFactor = clamp(1 - curve * v.lane, 0.83, 1.24)
    v.s += (dt * v.speed * (1 - 0.07 * Math.abs(steering) ** 2)) / radiusFactor
    for (const p of c.features) {
      const d = mod(p.s - pre, c.length)
      if (d > 0 && d <= v.s - pre + 1e-9) this.collect(v, p)
    }
    v.energy = clamp(v.energy, 0, 100)
    const t = this.traces[v.id]
    if (this.tick % 2 === 0) {
      t.push({ s: v.s, lane: v.lane })
      if (t.length > 64) t.shift()
    }
    writeLine(v, pre, v.s, oldLane, c)
    const next = (v.lap + 1) * c.length
    if (v.s >= next) {
      const cross = this.time - (dt * (v.s - next)) / Math.max(1e-6, v.s - pre)
      v.times.push(cross - v.times.reduce((a, b) => a + b, 0))
      const line = v.echo
      v.echo = v.record
      v.record = line
      v.record.fill(v.lane)
      v.lap++
      writeLine(v, next, v.s, v.lane, c)
      if (v.lap === this.setup.laps) {
        v.finish = cross
        v.s = next
      } else this.feedback(v, 'lap', v.lap + 1)
    }
  }
  private separate() {
    for (let i = 0; i < this.fleet.length - 1; i++)
      for (let j = i + 1; j < this.fleet.length; j++) {
        const a = this.fleet[i],
          b = this.fleet[j]
        if (
          a.out ||
          b.out ||
          a.finish ||
          b.finish ||
          Math.abs(a.s - b.s) > 5 ||
          Math.abs(a.air - b.air) > 1.75
        )
          continue
        const dx = a.lane - b.lane
        if (Math.abs(dx) > 4.3) continue
        const normal = Math.sign(dx) || 1
        const shift = (4.3 - Math.abs(dx)) * 0.5
        const limit = this.circuit.width - 1.86
        a.lane = clamp(a.lane + normal * shift, -limit, limit)
        b.lane = clamp(b.lane - normal * shift, -limit, limit)
        if ((a.vx - b.vx) * normal < 0) {
          const impulse = clamp(Math.abs(a.vx - b.vx) * 0.65, 2, 16)
          a.vx += normal * impulse
          b.vx -= normal * impulse
          if (!a.id && impulse > 8 && a.hit === 0) {
            a.hit = 0.22
            this.feedback(a, 'contact')
          }
        }
      }
  }
  step(input: Controls) {
    if (this.ended) return
    if (this.setup.mode === 'clock') {
      const bits = encodeControls(input),
        i = this.inputs.length
      if (i && this.inputs[i - 1] === bits) this.inputs[i - 2]++
      else this.inputs.push(1, bits)
      input = decodeControls(bits)
    }
    this.tick++
    this.time = this.tick * STEP
    for (const v of this.fleet) {
      if (v.out || v.finish) continue
      this.drive(v, v.id ? this.pilot(v) : input)
    }
    this.separate()
    if (this.setup.mode === 'cut') {
      // Two are dropped only after the *last safe* pilot clears each lap.
      // A first-place sprint cannot eliminate everyone behind it at the line.
      const live = this.ordered().filter((v) => !v.out)
      if (
        this.lastCut < this.setup.laps - 1 &&
        live.length >= 4 &&
        live[live.length - 3].lap > this.lastCut
      ) {
        this.lastCut++
        for (let i = 1; i <= 2; i++) {
          const v = live[live.length - i]
          v.position = live.length - i + 1
          v.out = true
          this.knockouts++
        }
        this.feedback(this.me, this.me.out ? 'out' : 'cut', live.length - 2)
      }
    }
    this.peak = Math.max(this.peak, this.me.speed)
    if (this.me.finish || this.me.out) {
      this.me.position = this.rank
      this.ended = true
    }
    if (this.tick % FRAMES_PER_SAMPLE === 0 || this.ended) this.capture()
  }
}
export function grade(r: Race, ev: EventSpec) {
  const v = r.me
  if (v.out || !v.finish) return 0
  const cap = r.contacts <= 2 ? 3 : r.contacts <= 5 ? 2 : 1
  if (ev.mode === 'clock')
    return Math.min(
      cap,
      v.finish <= ev.target * 0.86 ? 3 : v.finish <= ev.target * 0.94 ? 2 : v.finish <= ev.target ? 1 : 0,
    )
  if (ev.mode === 'weave')
    return Math.min(
      cap,
      r.knots >= ev.target + 4 ? 3 : r.knots >= ev.target + 2 ? 2 : r.knots >= ev.target ? 1 : 0,
    )
  if (r.rank > ev.target) return 0
  return Math.min(cap, r.rank === 1 ? 3 : r.rank === 2 ? 2 : 1)
}
