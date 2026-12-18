import { clamp } from './courses.ts'
import type { Mode, Text } from './courses.ts'
import { validGhost, grade } from './race.ts'
import type { Race, Ghost } from './race.ts'
import { league } from './courses.ts'

export type Language = 0 | 1
export interface Scores {
  time: number
  lap: number
  knots: number
  score: number
  rank: number
}
export interface Logbook {
  lang: Language
  hull: number
  paint: number
  level: number
  quality: number
  camera: number
  assist: boolean
  reduce: boolean
  music: number
  sound: number
  ghost: boolean
  mute: boolean
  stars: number[]
  scores: Record<string, Scores>
  badges: string[]
  races: number
  wins: number
  metres: number
  knots: number
  speed: number
  rings: number
}
export type Badge = { id: string; name: Text; desc: Text; test: (p: Logbook, r: Race) => boolean }
export const badges: Badge[] = [
  {
    id: 'first',
    name: ['试航归来', 'First landing'],
    desc: ['完成首场比赛', 'Finish a race'],
    test: (_, r) => !!r.me.finish,
  },
  {
    id: 'gold',
    name: ['领航者', 'Front runner'],
    desc: ['在舰队竞速或淘汰赛夺冠', 'Win a fleet race or knockout'],
    test: (p) => p.wins > 0,
  },
  {
    id: 'warp',
    name: ['破风', 'Barrier breaker'],
    desc: ['达到 360 公里/时', 'Reach 360 km/h'],
    test: (p) => p.speed >= 360,
  },
  {
    id: 'knot',
    name: ['穿针引线', 'Stitch in time'],
    desc: ['单场在回声带上加速 5 次', 'Surge on your echo five times in a race'],
    test: (_, r) => r.knots >= 5,
  },
  {
    id: 'clean',
    name: ['镜面航行', 'Glass water'],
    desc: ['避开护栏和所有红色障碍完赛', 'Finish without hitting rails or hazards'],
    test: (_, r) => !!r.me.finish && r.contacts === 0,
  },
  {
    id: 'daily',
    name: ['日出之前', 'Daybreak'],
    desc: ['完成每日航线', 'Finish a daily route'],
    test: (_, r) => !!r.me.finish && !!r.setup.daily,
  },
  {
    id: 'century',
    name: ['百里航程', 'Long haul'],
    desc: ['累计航行 100 公里', 'Cover 100 km'],
    test: (p) => p.metres >= 100000,
  },
  {
    id: 'cup',
    name: ['绶带', 'Pennant'],
    desc: ['通过巡回赛的全部 12 站', 'Complete all 12 tour events'],
    test: (p) => p.stars.every((s) => s > 0),
  },
]
const PREFIX = 'wakebraid.v1.'
const integer = (v: unknown, max: number, fallback = 0) =>
  typeof v === 'number' && Number.isFinite(v) ? clamp(Math.floor(v), 0, max) : fallback
export function newLog(): Logbook {
  return {
    lang: 0,
    hull: 0,
    paint: 0,
    level: 0,
    quality: 1,
    camera: 0,
    assist: true,
    reduce: false,
    music: 45,
    sound: 65,
    ghost: true,
    mute: false,
    stars: Array(12).fill(0),
    badges: [],
    scores: {},
    races: 0,
    wins: 0,
    metres: 0,
    knots: 0,
    speed: 0,
    rings: 0,
  }
}
export function normalize(raw: Partial<Logbook>): Logbook {
  const q = newLog()
  if (!raw || typeof raw !== 'object') return q
  q.lang = integer(raw.lang, 1) as Language
  for (const [k, max] of Object.entries({
    hull: 3,
    paint: 7,
    level: 2,
    quality: 2,
    camera: 2,
    music: 100,
    sound: 100,
    races: 1e7,
    wins: 1e7,
    metres: 1e11,
    knots: 1e7,
    speed: 999,
    rings: 1e8,
  })) {
    const key = k as keyof Logbook
    Object.assign(q, { [key]: integer(raw[key], max, Number(q[key])) })
  }
  for (const k of ['assist', 'reduce', 'ghost', 'mute'] as const)
    if (typeof raw[k] === 'boolean') q[k] = raw[k]
  q.badges = badges.filter((b) => Array.isArray(raw.badges) && raw.badges.includes(b.id)).map((b) => b.id)
  q.stars = q.stars.map((_, j) => integer(raw.stars?.[j], 3))
  for (const [key, row] of Object.entries(raw.scores || {}).slice(-240)) {
    if (!/^[a-zA-Z0-9.-]{2,32}$/.test(key) || !row) continue
    if (
      [row.time, row.lap, row.score, row.knots, row.rank].every(
        (n) => Number.isFinite(n) && n >= 0 && n < 1e7,
      )
    ) {
      q.scores[key] = { time: row.time, lap: row.lap, score: row.score, knots: row.knots, rank: row.rank }
    }
  }
  return q
}
export const recordId = (code: string, mode: Mode, laps: number, rev = false) =>
  code + (rev ? 'R' : '') + '.' + mode + '.' + laps
export function loadLog() {
  try {
    const s = localStorage.getItem(PREFIX + 'log')
    if (s) return normalize(JSON.parse(s))
  } catch {
    /* Storage may be disabled on file URLs. */
  }
  const l = newLog()
  l.lang = /^zh/i.test(navigator.language) ? 0 : 1
  l.reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  return l
}
export function saveLog(log: Logbook) {
  try {
    localStorage.setItem(PREFIX + 'log', JSON.stringify(log))
    return true
  } catch {
    return false
  }
}
export function getGhost(id: string): Ghost | undefined {
  try {
    const raw = JSON.parse(localStorage.getItem(PREFIX + 'chrono.' + id) || 'null')
    if (validGhost(raw)) return raw
  } catch {
    /* A corrupt ghost must not block the event. */
  }
}
function storeGhost(key: string, tape: Ghost) {
  const k = PREFIX + 'chrono.' + key,
    idx = PREFIX + 'routes'
  try {
    const seen = JSON.parse(localStorage.getItem(idx) || '[]').filter(
      (v: string) => v !== k && typeof v === 'string' && v.startsWith(PREFIX + 'chrono.'),
    )
    seen.push(k)
    while (seen.length > 9) localStorage.removeItem(seen.shift())
    localStorage.setItem(idx, JSON.stringify(seen))
    localStorage.setItem(k, JSON.stringify(tape))
  } catch {
    /* Keep the numerical personal best even if the tape did not fit. */
  }
}
export function settle(log: Logbook, r: Race, id: string) {
  const completed = !!r.me.finish
  const entry = r.setup.mission,
    mode = r.setup.mode
  const stars = entry === undefined ? 0 : grade(r, league[entry])
  log.races++
  log.metres += Math.round(r.me.s)
  log.knots += r.knots
  log.speed = Math.max(log.speed, Math.round(r.peak * 3.6))
  log.rings += r.pickups
  if (completed && r.rank === 1 && (mode === 'race' || mode === 'cut')) log.wins++
  if (entry !== undefined && stars > log.stars[entry]) log.stars[entry] = stars
  const old = log.scores[id]
  let personal = false
  if (completed) {
    const t = r.me.finish
    personal = !old || (mode === 'weave' ? old.knots < r.knots : t < old.time)
    log.scores[id] = {
      time: Math.min(old?.time ?? Infinity, t),
      lap: Math.min(old?.lap ?? Infinity, ...r.me.times),
      rank: Math.min(old?.rank ?? Infinity, r.rank),
      knots: Math.max(old?.knots ?? 0, r.knots),
      score: Math.max(old?.score ?? 0, Math.floor(r.me.score)),
    }
    if (mode === 'clock' && personal) storeGhost(id, r.tapes[0])
  }
  const earned = badges.filter((b) => !log.badges.includes(b.id) && b.test(log, r))
  log.badges.push(...earned.map((b) => b.id))
  const ok = saveLog(log)
  return { personal, earned, stars, ok }
}
