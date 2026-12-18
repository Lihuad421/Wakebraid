/** Course geometry lives in metres. x points east, z points south.
 * Curves are resampled at equal arc lengths. Art, AI, gates, wakes, minimap
 * and collision code all query the same frame, including across the seam.
 */
export type Pair = [number, number]
export type Text = [string, string]
export type Climate = 'bay' | 'ember' | 'aurora' | 'lagoon'
export type Mode = 'race' | 'clock' | 'weave' | 'cut'
export interface Course {
  name: Text
  climate: Climate
  code: string
  width: number
  seed: number
  nodes: Pair[]
  reverse?: boolean
  custom?: boolean
}
export interface EventSpec {
  track: number
  mode: Mode
  laps: number
  target: number
  name: Text
  reward: number
}
export const modes: Record<Mode, Text> = {
  race: ['舰队竞速', 'Fleet race'],
  clock: ['计时挑战', 'Time trial'],
  weave: ['织流挑战', 'Wake hunt'],
  cut: ['逐圈淘汰', 'Last afloat'],
}
export const climates: Record<Climate, Text> = {
  bay: ['晴海港', 'Solar Bay'],
  ember: ['赤岩湾', 'Cinder Sound'],
  aurora: ['极光港', 'Northlight'],
  lagoon: ['翡翠群岛', 'Emerald Keys'],
}
export const tracks: Course[] = [
  {
    name: ['白帆大道', 'Sailfin Mile'],
    climate: 'bay',
    code: 'SB-01',
    width: 25,
    seed: 4208,
    nodes: [
      [0, 85],
      [0, -220],
      [135, -385],
      [385, -415],
      [652, -290],
      [716, -75],
      [618, 95],
      [390, 145],
      [285, 332],
      [78, 335],
      [-20, 238],
    ],
  },
  {
    name: ['热风岬', 'Thermal Cape'],
    climate: 'ember',
    code: 'CS-02',
    width: 24,
    seed: 846,
    nodes: [
      [0, 0],
      [40, -320],
      [232, -462],
      [413, -422],
      [491, -218],
      [710, -146],
      [803, 61],
      [683, 261],
      [466, 276],
      [288, 174],
      [86, 215],
      [-40, 120],
    ],
  },
  {
    name: ['星藻浅滩', 'Stargrass Shoals'],
    climate: 'lagoon',
    code: 'EK-03',
    width: 23,
    seed: 7229,
    nodes: [
      [0, 90],
      [32, -225],
      [239, -354],
      [400, -209],
      [582, -236],
      [729, -425],
      [910, -351],
      [934, -91],
      [710, 25],
      [620, 197],
      [357, 369],
      [136, 300],
    ],
  },
  {
    name: ['极夜航站', 'Polar Terminal'],
    climate: 'aurora',
    code: 'NL-04',
    width: 23,
    seed: 2590,
    nodes: [
      [0, 10],
      [-92, -334],
      [2, -541],
      [242, -513],
      [407, -305],
      [606, -420],
      [830, -336],
      [790, -128],
      [632, 40],
      [660, 275],
      [460, 337],
      [325, 118],
      [129, 156],
    ],
  },
  {
    name: ['螺旋港桥', 'Helix Viaduct'],
    climate: 'bay',
    code: 'SB-05',
    width: 22,
    seed: 6654,
    nodes: [
      [0, 0],
      [0, -390],
      [135, -621],
      [438, -600],
      [628, -472],
      [510, -296],
      [270, -327],
      [198, -162],
      [348, -43],
      [662, -169],
      [848, -57],
      [821, 246],
      [633, 341],
      [416, 182],
      [189, 299],
      [9, 215],
    ],
  },
  {
    name: ['裂谷回环', 'Faultline Run'],
    climate: 'ember',
    code: 'CS-06',
    width: 22,
    seed: 2239,
    nodes: [
      [0, 0],
      [70, -255],
      [-90, -425],
      [24, -613],
      [302, -594],
      [424, -378],
      [650, -519],
      [802, -350],
      [800, -129],
      [936, 55],
      [724, 220],
      [587, 74],
      [413, 17],
      [309, 233],
      [142, 376],
      [-34, 298],
    ],
  },
  {
    name: ['鹦鹉螺水道', 'Nautilus Passage'],
    climate: 'lagoon',
    code: 'EK-07',
    width: 22,
    seed: 7751,
    nodes: [
      [0, 0],
      [-232, -157],
      [-253, -368],
      [-32, -469],
      [224, -370],
      [322, -620],
      [578, -665],
      [687, -464],
      [553, -266],
      [801, -92],
      [781, 148],
      [516, 174],
      [351, 394],
      [178, 263],
      [178, 78],
    ],
  },
  {
    name: ['天幕之巅', 'Crown of Winter'],
    climate: 'aurora',
    code: 'NL-08',
    width: 21,
    seed: 3456,
    nodes: [
      [0, 0],
      [33, -333],
      [225, -519],
      [421, -398],
      [623, -595],
      [868, -550],
      [927, -290],
      [722, -226],
      [476, -115],
      [611, 47],
      [838, 124],
      [879, 331],
      [625, 457],
      [322, 369],
      [267, 146],
      [97, 196],
    ],
  },
]
export const league: EventSpec[] = [
  { track: 0, mode: 'race', laps: 2, target: 3, name: ['初露锋芒', 'Sea legs'], reward: 1 },
  { track: 1, mode: 'clock', laps: 2, target: 87, name: ['抢在日落前', 'Beat the sundown'], reward: 2 },
  { track: 2, mode: 'weave', laps: 2, target: 2, name: ['追光水手', 'Follow the light'], reward: 3 },
  { track: 3, mode: 'race', laps: 2, target: 3, name: ['北境来客', 'Northern visitors'], reward: 4 },
  { track: 4, mode: 'cut', laps: 3, target: 3, name: ['钢索之间', 'Through the cables'], reward: 5 },
  { track: 5, mode: 'race', laps: 2, target: 2, name: ['余烬之争', 'The spillway'], reward: 6 },
  { track: 6, mode: 'clock', laps: 2, target: 117, name: ['长日漫游', 'Island time'], reward: 7 },
  { track: 7, mode: 'weave', laps: 3, target: 7, name: ['天幕织手', 'Sky weaver'], reward: 8 },
  { track: 1, mode: 'cut', laps: 3, target: 2, name: ['赤色终点线', 'Redline'], reward: 9 },
  { track: 4, mode: 'weave', laps: 3, target: 10, name: ['风暴寄存处', 'Storm vault'], reward: 10 },
  { track: 6, mode: 'race', laps: 3, target: 1, name: ['越过风眼', 'Into the eye'], reward: 11 },
  { track: 7, mode: 'cut', laps: 3, target: 1, name: ['折潮冠军杯', 'Wakebraid Cup'], reward: 12 },
]
export const TAU = 2 * Math.PI
export const clamp = (x: number, min: number, max: number) => Math.min(max, Math.max(min, x))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const mod = (x: number, n: number) => ((x % n) + n) % n
export function rng(seed: number) {
  let s = seed | 0
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) | 0
    return (s >>> 0) / 4294967296
  }
}
export function dateKey() {
  return Number(new Date().toISOString().slice(0, 10).replaceAll('-', ''))
}
export function createCourse(input: number): Course {
  const seed = clamp(Math.trunc(input) || 1, 1, 99999999),
    r = rng(seed)
  const climate = (['bay', 'lagoon', 'ember', 'aurora'] as Climate[])[Math.floor(r() * 4)]
  const count = 10 + Math.floor(r() * 6),
    nodes: Pair[] = []
  const radius = 410 + (count - 10) * 29,
    stretch = 0.8 + r() * 0.4
  for (let i = 0; i < count; i++) {
    const a = ((i + 0.05 * (r() - 0.5)) / count) * TAU
    const d = i === 0 || i === count - 1 || i === 1 ? radius : radius * (0.76 + 0.44 * r())
    nodes.push([Math.round(-Math.cos(a) * d * stretch), Math.round(-Math.sin(a) * d)])
  }
  return {
    name: ['自由海域 ' + seed, 'Open water ' + seed],
    width: 22 + r() * 3,
    seed,
    nodes,
    climate,
    custom: true,
    code: 'X' + seed,
  }
}
export interface Frame {
  x: number
  z: number
  dx: number
  dz: number
  curve: number
  heading: number
}
export interface Feature {
  kind: 'pad' | 'ramp' | 'buoy' | 'ring' | 'lock'
  s: number
  lane: number
  radius: number
  index: number
}
export class Circuit {
  spec: Course
  length: number
  step: number
  grid: Frame[] = []
  features: Feature[] = []
  sectors: number
  width: number
  constructor(spec: Course) {
    this.spec = spec
    this.width = spec.width
    const nodes = spec.reverse ? [spec.nodes[0], ...spec.nodes.slice(1).reverse()] : spec.nodes
    const n = nodes.length,
      at = (i: number) => nodes[mod(i, n)]
    const xs: number[] = [],
      zs: number[] = [],
      ds: number[] = []
    let dist = 0
    for (let i = 0; i <= n * 120; i++) {
      const k = Math.floor(i / 120),
        t = i / 120 - k
      const spline = (axis: number) => {
        const a = at(k - 1)[axis],
          b = at(k)[axis],
          c = at(k + 1)[axis],
          d = at(k + 2)[axis]
        return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
      }
      const x = spline(0),
        z = spline(1)
      if (i) dist += Math.hypot(x - xs[i - 1], z - zs[i - 1])
      xs.push(x)
      zs.push(z)
      ds.push(dist)
    }
    this.length = dist
    const m = Math.ceil(dist / 1.6)
    this.step = dist / m
    for (let i = 0, j = 1; i < m; i++) {
      const d = i * this.step
      while (ds[j] < d) j++
      const u = (d - ds[j - 1]) / (ds[j] - ds[j - 1])
      this.grid.push({
        x: mix(xs[j - 1], xs[j], u),
        z: mix(zs[j - 1], zs[j], u),
        dx: 0,
        dz: 0,
        curve: 0,
        heading: 0,
      })
    }
    const g = (i: number) => this.grid[mod(i, m)]
    for (let i = 0; i < m; i++) {
      const dx = g(i + 2).x - g(i - 2).x,
        dz = g(i + 2).z - g(i - 2).z,
        h = Math.atan2(dx, -dz)
      Object.assign(g(i), { dx: Math.sin(h), dz: -Math.cos(h), heading: h })
    }
    for (let i = 0; i < m; i++) {
      const da = g(i + 4).heading - g(i - 4).heading
      g(i).curve = Math.atan2(Math.sin(da), Math.cos(da)) / (8 * this.step)
    }
    this.sectors = Math.round(dist / 355)
    const r = rng(spec.seed + 151),
      lanes = [-0.6, -0.31, 0, 0.31, 0.6],
      num = Math.floor((dist - 260) / 132)
    for (let i = 0; i < num; i++) {
      const s = 185 + (i * (dist - 245)) / num
      const lane = lanes[Math.floor(r() * 5)] * this.width
      const lock = i % 6 === 5 && (spec.seed !== 4208 || i === 11)
      const kind: Feature['kind'] = lock
        ? 'lock'
        : i === 0
          ? 'pad'
          : i % 6 === 3
            ? 'ramp'
            : i % 6 === 4 || i % 6 === 1
              ? 'ring'
              : i % 6 === 2 || i % 6 === 5
                ? 'buoy'
                : 'pad'
      this.features.push({
        kind,
        lane: lock ? (i % 12 === 5 ? -1 : 1) * this.width * 0.48 : i === 0 ? 0 : lane,
        s,
        radius: lock ? this.width * 0.32 : kind === 'buoy' ? 3.6 : kind === 'ring' ? 5.4 : 5,
        index: i,
      })
    }
  }
  frame(s: number, lane = 0): Frame {
    const f = mod(s, this.length) / this.step,
      i = Math.floor(f) % this.grid.length,
      u = f - Math.floor(f)
    const a = this.grid[i],
      b = this.grid[(i + 1) % this.grid.length]
    const dx = mix(a.dx, b.dx, u),
      dz = mix(a.dz, b.dz, u)
    return {
      x: mix(a.x, b.x, u) - dz * lane,
      z: mix(a.z, b.z, u) + dx * lane,
      dx,
      dz,
      curve: mix(a.curve, b.curve, u),
      heading: Math.atan2(dx, -dz),
    }
  }
  /** Never put scenery on another branch of the course. */
  clearance(x: number, z: number) {
    let d = Infinity
    for (let i = 0; i < this.grid.length; i += 6) {
      const p = this.grid[i]
      d = Math.min(d, (p.x - x) ** 2 + (p.z - z) ** 2)
    }
    return Math.sqrt(d) - this.width
  }
  svg(w = 180, h = 112, pad = 10) {
    const x = this.grid.map((p) => p.x),
      z = this.grid.map((p) => p.z)
    const minX = Math.min(...x),
      minZ = Math.min(...z),
      dx = Math.max(...x) - minX,
      dz = Math.max(...z) - minZ
    const k = Math.min((w - pad * 2) / dx, (h - pad * 2) / dz)
    const map = (f: Frame) => [(w - dx * k) / 2 + k * (f.x - minX), (h - dz * k) / 2 + k * (f.z - minZ)]
    return {
      map,
      path:
        'M' +
        this.grid
          .filter((_, i) => i % 10 === 0)
          .map((p) =>
            map(p)
              .map((v) => v.toFixed(1))
              .join(','),
          )
          .join('L') +
        'Z',
    }
  }
}
