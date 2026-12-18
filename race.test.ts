import test from 'node:test'
import assert from 'node:assert/strict'
import { Circuit, tracks, createCourse, league } from './courses.ts'
import {
  Race,
  neutral,
  playback,
  validGhost,
  grade,
  STEP,
  readLine,
  encodeControls,
  decodeControls,
} from './race.ts'
import type { Controls, RaceSetup } from './race.ts'
import { encodeRelay, decodeRelay, ghostDelta } from './relay.ts'
import { normalize, recordId, newLog } from './logbook.ts'

const basic: RaceSetup = { mode: 'clock', level: 0, laps: 2, assist: true, hull: 0, paint: 0 }
function run(r: Race, control: (g: Race) => Controls) {
  while (!r.ended && r.time < 600) {
    r.step(control(r))
    if (r.tick % 60 === 0) {
      for (const v of r.fleet) {
        assert.ok(Math.abs(v.lane) <= r.circuit.width)
        assert.ok(v.energy >= 0 && v.energy <= 100)
        assert.ok(v.speed >= 0 && v.speed <= 123)
      }
    }
    r.cues.length = 0
  }
  assert.ok(r.ended)
}
test('closed, distance-indexed curves and reversible routes', () => {
  for (const track of [...tracks, ...Array.from({ length: 60 }, (_, i) => createCourse(i * 39 + 1))]) {
    const c = new Circuit(track),
      rev = new Circuit({ ...track, reverse: true })
    assert.ok(Math.abs(c.length - rev.length) < 1e-6)
    for (let s = 0; s < c.length; s += 22) {
      const f = c.frame(s),
        g = rev.frame(-s),
        right = c.frame(s, 6)
      assert.ok(Math.hypot(f.x - g.x, f.z - g.z) < 0.01)
      assert.ok(Math.abs(Math.hypot(f.dx, f.dz) - 1) < 0.01)
      assert.ok(Math.abs(Math.hypot(f.x - right.x, f.z - right.z) - 6) < 0.035)
    }
    for (const p of c.features) {
      assert.ok(p.s > 100 && p.s < c.length)
      assert.ok(Math.abs(p.lane) + p.radius < c.width)
    }
  }
})
test('route codes repeat and gallery inputs cannot inject course names', () => {
  assert.deepEqual(createCourse(7355), createCourse(7355))
  assert.notDeepEqual(createCourse(7355).nodes, createCourse(1719).nodes)
  assert.equal(createCourse(NaN).seed, 1)
})
test('lap one leaves a spatial history, not a timestamped shortcut', () => {
  const c = new Circuit(tracks[0]),
    game = new Race(c, basic)
  while (!game.me.lap) game.step(neutral)
  assert.ok(game.me.echo.some((n) => Math.abs(n) > 2))
  const k = game.me.echo.length >> 1
  assert.ok(
    Math.abs(readLine(game.me.echo, (k * c.length) / game.me.echo.length, c) - game.me.echo[k]) < 0.001,
  )
  while (game.me.linked < 2 && !game.ended) game.step(neutral)
  const n = game.knots
  game.me.energy = 99
  game.me.boost = 0
  game.step({ ...neutral, surge: true })
  assert.equal(game.knots, n + 1)
  assert.ok(game.me.energy < 66)
  for (let i = 0; i < 200; i++) game.step({ ...neutral, surge: true })
  assert.equal(game.knots, n + 1, 'holding the button must not repeatedly spend charge')
})
test('outside a gate hurts, inside a gate pays', () => {
  const c = new Circuit(tracks[0]),
    lock = c.features.find((f) => f.kind === 'lock')!
  for (const through of [false, true]) {
    const g = new Race(c, basic)
    g.me.s = lock.s - 0.2
    g.me.speed = 68
    g.me.lane = through ? lock.lane : 0
    g.step(neutral)
    assert.equal(g.contacts, through ? 0 : 1)
    assert.equal(g.cues.at(-1)?.kind, through ? 'lock' : 'miss')
    assert.equal(g.me.speed > 50, through)
  }
})
test('timing is independent of display cadence, lap splits sum to finish', () => {
  const g = new Race(new Circuit(tracks[2]), basic)
  run(g, (g) => g.pilot(g.me))
  assert.ok(Math.abs(g.me.times.reduce((a, b) => a + b) - g.me.finish) < 1e-9)
  assert.ok(g.time - g.me.finish <= STEP)
  const end = g.tick
  g.step(neutral)
  assert.equal(g.tick, end)
  assert.ok(validGhost(g.tapes[0]))
  assert.equal(playback(g.tapes[0], -10).s, 0)
  assert.ok(Math.abs(playback(g.tapes[0], Infinity).s - g.target) < 0.01)
  assert.ok(Math.abs(ghostDelta(g.tapes[0], g.target, g.time)) < 0.1)
})
test('portable time trial round trip reconstructs a counter-steered analog run', () => {
  const c = new Circuit({ ...createCourse(801220), reverse: true })
  const g = new Race(c, { ...basic, paint: 4, hull: 2 })
  run(g, (g) => ({ ...g.pilot(g.me), steer: Math.sin(g.time * 0.93) * 0.4 }))
  const fromFile = decodeRelay(encodeRelay(g))
  assert.equal(fromFile.time, g.me.finish)
  assert.deepEqual(fromFile.ghost, g.tapes[0])
  assert.deepEqual(fromFile.spec, c.spec)
  for (let bits = 0; bits < 2048; bits++) {
    if ((bits & 255) !== 255) assert.equal(encodeControls(decodeControls(bits)), bits)
  }
})
test('validator rejects truncation, forged durations, trailing frames and unknown keys', () => {
  const g = new Race(new Circuit(tracks[0]), basic)
  run(g, () => neutral)
  const json = JSON.parse(encodeRelay(g))
  for (const patch of [
    { track: '<img>' },
    { laps: 12 },
    { controls: [-1, 0] },
    { controls: [20, 0] },
    { controls: [109000, 0] },
    { controls: [17, 255] },
    { controls: [...json.controls, 1, 0] },
    { hull: 7 },
  ]) {
    assert.throws(() => decodeRelay(JSON.stringify({ ...json, ...patch })))
  }
  assert.equal(decodeRelay(JSON.stringify({ ...json, time: 0.03 })).time, g.me.finish)
  assert.equal(validGhost({ ...g.tapes[0], frames: [NaN] }), false)
})
test('knockout drops exactly the last two and stops an eliminated player', () => {
  const c = new Circuit(tracks[0])
  const g = new Race(c, { ...basic, mode: 'cut', laps: 3 })
  run(g, () => ({ ...neutral, brake: true }))
  assert.equal(g.knockouts, 2)
  assert.equal(g.me.out, true)
  assert.equal(g.rank, 8)
  assert.ok(!g.me.finish)
  assert.equal(grade(g, league[4]), 0)
})
test('all twelve tour entries can be qualified by an ordinary physics client', () => {
  for (const [mission, e] of league.entries()) {
    const c = new Circuit({ ...tracks[e.track], reverse: mission >= 8 })
    const g = new Race(c, { ...basic, mode: e.mode, mission, laps: e.laps })
    run(g, (g) => g.pilot(g.me))
    assert.ok(grade(g, e) > 0, e.name[1])
    if (e.mode === 'cut') assert.equal(g.knockouts, 4)
  }
})
test('profile corruption stays local to affected fields', () => {
  const p = normalize({
    ...newLog(),
    hull: 999,
    paint: 4,
    music: -88,
    badges: ['x', 'first'],
    stars: [3, NaN, 999],
  })
  assert.equal(p.hull, 3)
  assert.equal(p.paint, 4)
  assert.equal(p.music, 0)
  assert.deepEqual(p.badges, ['first'])
  assert.equal(p.stars.length, 12)
  assert.deepEqual(p.stars.slice(0, 4), [3, 0, 3, 0])
  assert.notEqual(recordId('SB-01', 'clock', 2), recordId('SB-01', 'clock', 2, true))
})
