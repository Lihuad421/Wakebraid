/**
 * Wakeprints are deliberately inputs, not a claimed leaderboard time.
 * Never load a mesh, executable or URL from a challenge. Reconstruct the
 * run using a fixed dictionary of courses and a bounded, quantised tape.
 */
import { tracks, createCourse, Circuit } from './courses.ts'
import { Race, STEP, encodeControls, decodeControls, hulls, paints } from './race.ts'
import type { Ghost, RaceSetup } from './race.ts'
import type { Course } from './courses.ts'
export const MAX_BYTES = 900000
const MAX_TICKS = 60 * 30 * 60
const format = 'wakebraid/1'
export type Relay = { spec: Course; setup: RaceSetup; ghost: Ghost; time: number }
function allowed(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max
}
export function encodeRelay(r: Race) {
  if (r.setup.mode !== 'clock' || !r.me.finish || !r.ended) throw new Error('Finish a time trial first')
  const { assist, laps, hull, paint } = r.setup
  const { code, custom, seed, reverse } = r.circuit.spec
  return JSON.stringify({
    format,
    track: custom ? seed : code,
    reverse: !!reverse,
    laps,
    hull,
    assist,
    paint,
    controls: r.inputs,
  })
}
export function decodeRelay(text: string): Relay {
  if (text.length > MAX_BYTES) throw new Error('Too large')
  const raw = JSON.parse(text)
  if (!raw || raw.format !== format) throw new Error('Unknown format')
  const { track, reverse, laps, hull, assist, paint, controls } = raw
  const course = allowed(track, 1, 99999999) ? createCourse(track) : tracks.find((t) => t.code === track)
  if (
    !course ||
    typeof reverse !== 'boolean' ||
    typeof assist !== 'boolean' ||
    !allowed(laps, 1, 5) ||
    !allowed(hull, 0, hulls.length - 1) ||
    !allowed(paint, 0, paints.length - 1) ||
    !Array.isArray(controls) ||
    controls.length % 2 ||
    controls.length > 2 * MAX_TICKS
  )
    throw new Error('Invalid event')
  const spec = { ...course, reverse }
  const setup: RaceSetup = { mode: 'clock', hull, paint, laps, level: 0, assist }
  const r = new Race(new Circuit(spec), setup)
  for (let i = 0; i < controls.length; i += 2) {
    const n = controls[i],
      bits = controls[i + 1]
    if (!allowed(n, 1, MAX_TICKS - r.tick) || !allowed(bits, 0, 2047)) throw new Error('Invalid tape')
    const ctrl = decodeControls(bits)
    if (encodeControls(ctrl) !== bits) throw new Error('Invalid control')
    for (let j = 0; j < n; j++) {
      if (r.ended) throw new Error('Extra frames')
      r.step(ctrl)
      r.cues.length = 0
    }
  }
  if (!r.ended || r.me.out || !r.me.finish || r.me.finish > r.tick * STEP + 0.001)
    throw new Error('Incomplete run')
  return { spec, setup, ghost: r.tapes[0], time: r.me.finish }
}
export function ghostDelta(g: Ghost, s: number, elapsed: number) {
  // Distance is monotone. Binary search first frame ahead of the player.
  const n = g.frames.length / 6
  let a = 0,
    b = n - 1
  if (g.frames[b * 6] < s) return elapsed - g.time
  while (b - a > 1) {
    const m = (a + b) >>> 1
    if (g.frames[m * 6] < s) a = m
    else b = m
  }
  const f = g.frames[a * 6],
    d = g.frames[b * 6] - f || 1
  return elapsed - (a + Math.min(1, Math.max(0, (s - f) / d))) * g.step
}
