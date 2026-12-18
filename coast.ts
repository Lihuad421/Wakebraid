import * as T from 'three'
import { landmarks } from './landmarks.ts'
import { Circuit, TAU, rng } from './courses.ts'
import type { Frame, Feature } from './courses.ts'
import { architecture } from './surfaces.ts'
import { palettes } from './ocean.ts'
import { Forge, blend, texture } from './forge.ts'
import type { Tint, V } from './forge.ts'

const navy = '#142b40',
  pearl = '#eaf9ff',
  aqua = '#54ffff',
  yellow = '#dcff55'
const place = (p: Frame, y: number, x = 0, z = 0): V => [
  p.x - p.dz * x + p.dx * z,
  y,
  p.z + p.dx * x + p.dz * z,
]
const panel = (
  m: Forge,
  p: Frame,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  color: Tint,
  top: Tint = color,
) => m.box(place(p, y, x, z), w, h, d, color, -p.heading, top)
function labelSheet() {
  return texture(2048, 512, (ctx) => {
    ctx.textAlign = 'center'
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = [navy, '#f54833', yellow, '#0e3f54'][i]
      ctx.fillRect(0, i * 128, 2048, 128)
      ctx.fillStyle = i === 2 ? navy : pearl
      ctx.font = 'italic 1000 92px Arial'
      ctx.fillText(
        [
          'W A K E B R A I D     / /     F I N I S H',
          'HYDROFOIL   •   RACING   SERIES',
          '»    W A K E   //   B R A I D    »',
          'Nº 07      ·      F L I G H T   L I N E',
        ][i],
        1024,
        i * 128 + 98,
        1840,
      )
      for (const side of [-1, 1])
        for (let j = 0; j < 5; j++) {
          const x = 1024 + side * (850 + 34 * j)
          ctx.beginPath()
          ctx.moveTo(x, 128 * i + 10)
          ctx.lineTo(x + 21, 128 * i + 10)
          ctx.lineTo(x - 12, 128 * i + 118)
          ctx.lineTo(x - 33, 128 * i + 118)
          ctx.fill()
        }
    }
  })
}
class Boards {
  p: number[] = []
  uv: number[] = []
  add(a: V, b: V, c: V, d: V, k: number) {
    this.p.push(...a, ...b, ...c, ...a, ...c, ...d)
    const v = 1 - (k + 1) * 0.25,
      u = v + 0.25
    this.uv.push(0, v, 1, v, 1, u, 0, v, 1, u, 0, u)
  }
  done() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    const map = labelSheet()
    map.anisotropy = 4
    return new T.Mesh(g, new T.MeshBasicMaterial({ map, side: T.DoubleSide }))
  }
}
function marker(post: Forge, lit: Forge, p: Frame, w: number, k: number, color: string) {
  const x = k * w
  panel(post, p, x, 0.3, 0, 2.1, 1.2, 2.7, navy)
  panel(post, p, x, 1, 0, 1.85, 0.27, 2.3, pearl)
  const q = (u: number, v: number, z: number) => place(p, v, x + u * k, z)
  post.loft(
    [-0.74, 0.74].map((z) => [
      q(-1, 1, z),
      q(1.12, 1, z),
      q(2.6, 11, z),
      q(1.64, 14.5, z),
      q(0.83, 14.2, z),
      q(-0.54, 6, z),
    ]),
    color,
  )
  post.loft(
    [-0.76, 0.76].map((z) => [q(-0.36, 2, z), q(0.5, 2, z), q(1.6, 9, z), q(0.99, 10, z), q(0.22, 6, z)]),
    navy,
  )
  lit.rod(q(-0.94, 1.65, -0.81), q(0.75, 12.3, -0.81), 0.11, color === '#ff4932' ? yellow : aqua, 0.13, 5)
  for (const h of [2.7, 3.4, 4.1]) panel(lit, p, x + 0.2 * k, h, -0.8, 1.34, 0.19, 0.12, pearl)
}
function hoop(m: Forge, l: Forge, p: Frame, r: number) {
  for (let i = 0; i < 18; i++) {
    const a = (i * Math.PI) / 18,
      b = ((i + 1) * Math.PI) / 18
    const q = (t: number, d: number) => place(p, 0.1 + d * Math.sin(t), Math.cos(t) * d)
    m.rod(q(a, r + 0.2), q(b, r + 0.2), 0.32, i % 3 === 1 ? pearl : navy, 0.32, 6, false)
    l.rod(q(a, r - 0.12), q(b, r - 0.12), 0.158, '#ffce36', 0.158, 6, false)
    if (i % 3 === 0) l.rod(q(a, r + 0.2), q(a, r + 0.87), 0.096, yellow, 0.076, 4)
  }
}
function feature(m: Forge, l: Forge, c: Circuit, f: Feature) {
  const p = c.frame(f.s, f.lane)
  const q = (x: number, y: number, z: number) => place(p, y, x, z)
  if (f.kind === 'lock') {
    const r = f.radius
    for (const k of [-1, 1]) {
      const stop = c.width * k - f.lane
      const x = (stop + k * r) * 0.5
      const w = Math.abs(stop - k * r)
      // The low breakers are slatted so that the road ahead stays visible.
      for (const y of [0.39, 1.03, 1.67]) {
        panel(m, p, x, y, 0, w, 0.43, 0.65, '#aa242a')
        panel(l, p, x, y, -0.34, w, 0.14, 0.056, '#ff3525')
      }
      for (let j = 1; j < w - 1; j += 3.26) {
        const x = k * (r + j)
        l.rod(q(x, 0.08, -0.45), q(x + k * 1.2, 1.86, -0.45), 0.164, '#ffd6a8', 0.164, 4)
      }
      panel(m, p, k * r, 3, 0, 0.63, 6.28, 1.8, navy)
      panel(l, p, k * r, 3.28, -0.99, 0.49, 6.4, 0.23, yellow)
      for (const y of [1.88, 4.21]) {
        l.rod(q(k * (r + 2), y - 1.02, -1.1), q(k * (r + 0.85), y, -1.1), 0.22, yellow)
        l.rod(q(k * (r + 2), y + 1.02, -1.1), q(k * (r + 0.85), y, -1.1), 0.22, yellow)
      }
    }
    panel(m, p, 0, 6.4, 0, r * 2 + 0.6, 0.8, 1.59, navy)
    panel(l, p, 0, 6.4, -1, r * 2, 0.38, 0.17, yellow)
  }
  if (f.kind === 'ring') hoop(m, l, p, f.radius)
  if (f.kind === 'buoy') {
    m.rod(q(0, -0.1, 0), q(0, 1.77, 0), 2.26, '#f03628', 1.94, 10)
    m.rod(q(0, 0.48, 0), q(0, 0.87, 0), 2.29, pearl, 2.22, 10)
    m.rod(q(0, 1.8, 0), q(0, 3.56, 0), 0.9, navy, 0.68)
    m.rod(q(0, 2.3, 0), q(0, 2.7, 0), 0.97, '#ff3a25', 0.9)
    l.rod(q(0, 3.55, 0), q(0, 3.85, 0), 0.76, '#ff4b34', 0.74)
    for (const sign of [-1, 1]) {
      l.rod(q(-0.75, 1.22 + sign * 0.66, -2.28), q(0.75, 1.22 - sign * 0.66, -2.28), 0.14, pearl)
    }
  }
  if (f.kind === 'pad' || f.kind === 'ramp') {
    const ramp = f.kind === 'ramp',
      rc = ramp ? '#ff802b' : aqua
    const high = (z: number) => (ramp ? 0.12 + (1.44 * (z + 11)) / 12 : 0.12)
    m.quad(
      q(-5, 0.06, -11),
      q(5, 0.06, -11),
      q(5, high(1), 1),
      q(-5, high(1), 1),
      ramp ? navy : '#057392',
    )
    for (const k of [-1, 1]) {
      if (ramp) m.tri(q(5 * k, 0, -11), q(5 * k, 0, 1), q(5 * k, high(1), 1), navy)
      l.rod(q(4.87 * k, 0.14, -11), q(4.87 * k, high(1), 1), 0.12, rc, 0.12, 5)
      for (const z of [-9, -5.5, -2]) {
        l.quad(
          q(0, high(z + 2) + 0.07, z + 2),
          q(3.7 * k, high(z) + 0.07, z),
          q(3.7 * k, high(z - 1.1) + 0.07, z - 1.1),
          q(0, high(z + 0.9) + 0.07, z + 0.9),
          rc,
        )
      }
    }
  }
}

export function coastline(s: T.Scene, c: Circuit, quality: number) {
  const r = rng(c.spec.seed),
    climate = c.spec.climate,
    t = palettes[climate]
  const width = c.width,
    boards = new Boards(),
    fans: T.Group[] = [],
    hover: T.Group[] = []
  const all = new T.Group()
  s.add(all)
  const arch = architecture(t)
  let m = new Forge(),
    l = new Forge()
  const flush = () => {
    if (m.p.length) {
      const geo = m.mesh({}, true)
      if (geo.geometry.getAttribute('surface')) {
        geo.material.dispose()
        geo.material = arch
      }
      all.add(geo)
    }
    if (l.p.length) all.add(l.mesh(false))
    m = new Forge()
    l = new Forge()
  }
  const tower = (x: number, z: number, y: number, h: number, w: number, theta: number) => {
    const c = t.night ? blend(t.shade, t.city, r() * 0.55) : blend(t.city, t.shade, r() * 0.47)
    const style = r()
    const bands = Math.min(10, Math.max(2, Math.floor(h / 8)))
    m.surface = 2
    m.box([x, y + h * 0.5, z], w, h, w * 0.78, t.shade, theta, c)
    m.surface = 3
    for (let i = 1; i <= bands; i++) {
      const hot = t.night && r() < 0.23
      const d = h / bands
      ;(hot ? l : m).box(
        [x, y + d * i - 0.45 * d, z],
        w * 1.015,
        d * (hot ? 0.075 : 0.081),
        w * 0.8,
        hot ? (r() > 0.45 ? t.glow : '#ffb569') : c,
        theta,
      )
    }
    m.box([x, y + h + 1, z], w * 0.64, 2, w * 0.62, c, theta)
    m.surface = 0
    for (const k of [-1, 1])
      for (const v of [-1, 1]) {
        const a = x + 0.485 * k * w * Math.cos(theta) + 0.39 * v * w * Math.sin(theta),
          b = z - 0.485 * k * w * Math.sin(theta) + 0.39 * v * w * Math.cos(theta)
        m.box([a, y + h * 0.5, b], 0.072 * w, h + 1.08, 0.069 * w, t.shade, theta, t.city)
        if (k > 0 && v > 0 && t.night)
          l.rod([a + 0.06 * w, y, b], [a + 0.06 * w, y + h, b], 0.14, t.sail, 0.22, 4, false)
      }
    if (w > 12) {
      for (let j = 0; j < 4; j++)
        m.box([x + 2 * j - 4, y + h + 2.6, z], 1.75, 2, 2.6, t.shade, theta, t.city)
    }
    if (h > 41 + style * 8) {
      const lean = w * 0.45
      for (const k of [-1, 1]) {
        const half = w * 0.5 * k
        const side = [x + Math.cos(theta) * half, z - Math.sin(theta) * half]
        m.rod([side[0], y, side[1]], [side[0] + lean, y + h + 6, side[1]], w * 0.13, t.city, 0.81, 4)
      }
      m.rod([x, y + h, z], [x, y + h + 12, z], 0.54, c, 0.23, 5)
      l.box([x, y + h + 12, z], 0.7, 1, 0.7, t.sail)
    }
  }
  const palm = (x: number, y: number, z: number, h: number) => {
    const tip: V = [x + h * 0.15, y + h, z]
    m.rod([x, y, z], tip, 0.37, '#73503a', 0.19, 6)
    const a = r() * TAU
    for (let j = 0; j < 8; j++) {
      const q = a + j * 0.7854,
        d = h * (0.4 + r() * 0.34)
      const t = (w: number, l: number, dy: number): V => [
        tip[0] + Math.cos(q) * l - Math.sin(q) * w,
        tip[1] + dy,
        tip[2] + Math.sin(q) * l + Math.cos(q) * w,
      ]
      const shade = j % 2 ? '#4e9825' : '#2a7748'
      for (const k of [-1, 1]) {
        m.tri(t(0, 0, 0), t(0.82 * k, d * 0.6, 0.35), t(0, d * 0.54, 1.06), shade)
        m.tri(t(0, d * 0.54, 1.06), t(0.82 * k, d * 0.6, 0.35), t(0, d, -0.95), k > 0 ? shade : '#92b93c')
      }
    }
  }
  const wheel = (p: Frame, h: number) => {
    const x = p.x,
      z = p.z
    m.rod([x, -1, z], [x, h, z], 1.93, t.city, 0.93)
    const rotor = new T.Group(),
      blades = new Forge()
    for (let i = 0; i < 3; i++) {
      const a = (TAU * i) / 3,
        u = Math.cos(a),
        v = Math.sin(a)
      const q = (d: number, w: number): V => [u * d - v * w, v * d + u * w, 0.58]
      blades.quad(q(0, 0), q(h * 0.42, -1), q(h * 0.43, 0.33), q(h * 0.1, 1.91), t.city)
      blades.tri(q(h * 0.42, -1), q(h * 0.43, 0.33), q(h * 0.51, -0.38), t.sail)
    }
    blades.rod([0, 0, 0], [0, 0, 2], 1.5, t.city, 0.76)
    rotor.position.set(x, h, z)
    rotor.rotation.order = 'YXZ'
    rotor.rotation.y = -p.heading + 0.32
    rotor.rotation.z = r() * TAU
    rotor.add(blades.mesh({}, true))
    fans.push(rotor)
    all.add(rotor)
  }
  const cliff = (x: number, z: number, h: number, w: number, far: boolean) => {
    m.surface = 1
    const sides = far ? 9 : 12
    const delta = r() * TAU
    const shape = Array.from({ length: sides }, (_, i) => {
      const a = ((i + r() * 0.22) * TAU) / sides + delta
      return [Math.cos(a) * (0.8 + r() * 0.23), Math.sin(a) * (0.82 + r() * 0.22), 0.75 + r() * 0.32]
    })
    const glacial = t.night
    const off = r() * 0.19 - 0.09
    const q = (i: number, scale: number, level: number): V => [
      x + (shape[i][0] * scale + off * level) * w,
      h * level * shape[i][2] - 1.1,
      z + shape[i][1] * scale * w,
    ]
    const dark = blend(t.rock, t.shade, 0.3),
      sun = blend(t.rock, t.city, 0.23)
    const base = climate === 'lagoon' ? '#f7d690' : glacial ? '#60819b' : sun
    const sharp = r() * 0.26
    const bands = far
      ? [
          [1, 0],
          [0.56, 0.56],
          [0.06 + sharp, 1],
        ]
      : [
          [1, 0],
          [0.94, 0.06],
          [0.83, 0.15],
          [0.79, 0.25],
          [0.54 + sharp, 0.65],
          [0.5 + sharp, 0.7],
          [0.37 + sharp, 0.91],
          [0.24 + sharp, 1],
        ]
    const cols = far ? [t.rock, t.cap] : [t.shade, base, dark, t.rock, sun, t.rock, t.cap]
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides
      for (let b = 0; b + 1 < bands.length; b++) {
        const [l1, h1] = bands[b],
          [l2, h2] = bands[b + 1]
        m.quad(
          q(i, l1, h1),
          q(j, l1, h1),
          q(j, l2, h2),
          q(i, l2, h2),
          cols[b],
          b === bands.length - 2 ? t.cap : blend(cols[b], sun, 0.3),
        )
      }
      m.tri(q(i, bands.at(-1)![0], 1), q(j, bands.at(-1)![0], 1), [x, h + 1, z], t.cap)
    }
    m.surface = 0
    if (far) return
    if (quality > 0) {
      for (let i = 0; i < sides; i += 2) {
        const v = q(i, 0.91, 0.025),
          radius = w * (0.06 + r() * 0.13)
        m.surface = 1
        m.rod(
          [v[0], -0.6, v[2]],
          [v[0] + 1.1, Math.max(1, radius * 0.66), v[2]],
          radius,
          t.rock,
          radius * 0.67,
          6,
        )
        m.surface = 0
      }
    }
    if (climate === 'bay') {
      for (let i = 0; i < 3; i++)
        tower(
          x + (r() - 0.5) * w * 0.44,
          z + (r() - 0.5) * w * 0.44,
          h * 0.59,
          11 + r() * 34,
          w * 0.19,
          r() * 0.58,
        )
    } else if (climate === 'lagoon') {
      for (let j = 0; j < 7; j++) {
        const p = q(j, 0.838, 0.114)
        palm(p[0], p[1] - 1.18, p[2], 5 + 8 * r())
      }
      for (let j = 0; j < 4; j++)
        palm(x + (r() - 0.5) * w * 0.27, h * 0.79, z + (r() - 0.5) * w * 0.26, 8 + 8 * r())
    } else if (climate === 'ember' && r() > 0.6) {
      m.surface = 1
      m.rod([x, h * 0.7, z], [x + w * 0.08, h * 1.6, z], w * 0.22, t.rock, w * 0.16, 6)
      m.rod([x + w * 0.08, h * 1.54, z], [x + w * 0.08, h * 1.67, z], w * 0.21, t.cap, w * 0.19, 6)
      m.surface = 0
    }
  }
  const bridge = (p: Frame, idx: number) => {
    const span = width + 18
    m.surface = 3
    const y = 24 + (idx % 3) * 4
    panel(m, p, 0, y, 0, span * 6, 2.2, 10, t.shade, t.city)
    panel(m, p, 0, y + 1.4, 0, span * 6, 0.83, 10, t.city)
    panel(l, p, 0, y + 0.1, -5.15, span * 6, 0.27, 0.2, t.glow)
    for (const k of [-1, 1]) {
      for (const z of [-3.81, 3.81]) {
        const peak = place(p, y + 42, k * (span - 6), z)
        m.rod(place(p, -1, k * span, z), peak, 2.9, t.city, 1.12, 6)
        m.rod(place(p, -1, k * (span + 13), z), peak, 2.73, t.city, 1.12, 6)
        for (let i = 0; i < 8; i++)
          m.rod(place(p, y + 1.32, k * (span + 12 + i * 6.8), z), peak, 0.135, t.city, 0.14, 4, false)
        for (let i = 0; i < 5; i++)
          m.rod(place(p, y + 1.32, k * i * 6, z), peak, 0.112, t.city, 0.12, 4, false)
        l.rod(peak, place(p, y + 44, k * (span - 6), z), 0.6, t.sail)
      }
      for (let i = 0; i < 3; i++)
        panel(m, p, k * (span * 1.6 + 22 * i), y * 0.48, 0, 5, y, 8, t.shade, t.city)
    }
    m.surface = 0
  }
  // Gates and their approach fences. The inside edge follows the collision width.
  for (let i = 0; i < c.sectors; i++) {
    const a = (i * c.length) / c.sectors
    const p = c.frame(a)
    for (const k of [-1, 1]) marker(m, l, p, width + 1, k, t.sail)
    if (i === 0 || i % 3 === 2) {
      const col = i === 0 ? navy : t.sail
      panel(m, p, 0, 13.9, 0, width * 2 + 6, 3.6, 2, col)
      panel(l, p, 0, 12.03, 0, width * 2 + 5, 0.22, 1.62, i ? pearl : t.glow)
      boards.add(
        place(p, 12.35, -width, -1.02),
        place(p, 12.35, width, -1.02),
        place(p, 15.43, width, -1.02),
        place(p, 15.43, -width, -1.02),
        i === 0 ? 0 : 1 + (i % 3),
      )
      if (i === 0) {
        for (let k = -16; k < 16; k++)
          for (let row = 0; row < 2; row++) {
            panel(
              l,
              p,
              ((k + 0.5) * width) / 16,
              0.08,
              row * 1.58,
              width / 16,
              0.035,
              1.56,
              (row + k) % 2 ? pearl : navy,
            )
          }
      }
    }
    if ((climate === 'bay' && (i % 3 === 1 || i === 0)) || (climate !== 'bay' && i % 6 === 3))
      bridge(c.frame(a + (i === 0 ? 126 : 91)), i)
  }
  for (const f of c.features) feature(m, l, c, f)
  flush()
  const count = Math.floor(c.length / 10)
  for (let i = 0; i < count; i++) {
    const dist = (i * c.length) / count,
      p = c.frame(dist)
    for (const k of [-1, 1]) {
      const x = width * k,
        q = c.frame(dist + c.length / count, x)
      const a = place(p, 0.27, x),
        b = place(q, 0.27)
      m.rod(a, b, 0.265, i % 3 === 0 ? t.sail : t.city, 0.265, 5, false)
      if (i % 2 === 0) {
        panel(m, p, x, 0.48, 0, 0.83, 1.53, 1.4, navy)
        panel(l, p, x, 1.17, 0, 0.91, 0.29, 1.35, t.glow)
      }
      if (Math.abs(p.curve) > 0.0045 && Math.sign(p.curve) !== k && i % 2 === 0) {
        const y = 2.3,
          x2 = (width + 1.73) * k
        panel(m, p, x2, y, 0, 1, 3.41, 8, navy)
        for (const d of [-2.1, 0.4, 2.9])
          for (const sgn of [-1, 1]) {
            l.rod(
              place(p, y + 1.13 * sgn, x2 - k * 0.55, d - 1.25),
              place(p, y, x2 - k * 0.55, d),
              0.21,
              yellow,
              0.21,
              4,
              false,
            )
          }
      } else if (i % 8 === 3) {
        panel(m, p, x * 1.04, 2.4, 0, 0.19, 5.53, 0.28, t.city)
        m.tri(
          place(p, 3.6, x * 1.04),
          place(p, 5.2, x * 1.04),
          place(p, 4.81, x * 1.04 + 1.15 * k, -4.24),
          i % 4 ? t.sail : pearl,
        )
      }
    }
    if (i % 65 === 64) flush()
  }
  flush()
  // Harbour zones are generated from the course seed, not from frame time.
  for (let i = 0; i < c.length / 36; i++) {
    for (const k of [-1, 1]) {
      const a = 36 * i + 8 * r(),
        waterfront = climate === 'bay' || climate === 'aurora'
      const near = waterfront && Math.sin(i * 0.42 + k) > 0.05
      const p = c.frame(a, k * (width + (near ? 16 : 36) + 29 * r()))
      const gap = c.clearance(p.x, p.z)
      if (gap < 13) continue
      if (near) {
        const h = 6 + Math.pow(r(), 2.37) * 65
        const w = Math.min(gap * 0.89, 14 + r() * 13)
        panel(m, p, 0, 0.36, 0, w * 1.53, 3, w * 1.39, t.shade, t.city)
        panel(l, p, 0, 1.31, 0, w * 1.55, 0.22, w * 1.42, t.glow)
        tower(p.x, p.z, 1, h, w, -p.heading)
        if (i % 3 === 0) {
          const v = c.frame(a, k * (width + 5))
          panel(m, v, 0, 0.7, 0, 4, 2.4, 18, t.shade, t.city)
          for (const z of [-5, 0, 5]) {
            if (!t.night) {
              const q = place(v, 1.65, 0, z)
              palm(q[0], q[1], q[2], 6 + r() * 4)
            } else panel(l, v, 0, 3.16, z, 0.52, 5, 0.52, t.sail)
          }
        }
      } else if (i % 9 === 0) {
        wheel(p, 28 + r() * 37)
      } else {
        const w = Math.min(gap * 0.91, 24 + r() * 49)
        const h = (0.35 + 0.79 * r()) * w * (climate === 'ember' ? 1.25 : climate === 'bay' ? 0.7 : 1)
        if (i % 7 !== 1 && r() > 0.17) cliff(p.x, p.z, h, w, false)
      }
      if ((i + 1) % 3 === 0) {
        const q = c.frame(a, k * (155 + r() * 138)),
          span = Math.min(165, c.clearance(q.x, q.z) * 0.88)
        if (span > 28) cliff(q.x, q.z, span * (0.44 + r() * 0.61), span, true)
      }
    }
    if (i % 12 === 11) flush()
  }
  flush()
  all.add(boards.done())
  for (let i = 0; i < 4; i++) {
    const p = c.frame((i * c.length) / 4 + 210, -100)
    const g = new T.Group(),
      m = new Forge()
    m.rod([0, 0, -22], [0, 0, -10], 0.12, t.city, 6, 12)
    m.rod([0, 0, -10], [0, 0, 8], 6, t.city, 5.8, 12)
    m.rod([0, 0, 8], [0, 0, 22], 5.8, t.sail, 1.7, 12)
    m.box([0, -5, 0], 4, 4, 12, t.shade)
    m.box([0, 4, 17], 0.84, 8, 7, t.sail)
    m.box([0, 0, 16], 13, 0.6, 5, t.city)
    g.add(m.mesh({}, true))
    g.position.set(p.x, 58 + r() * 41, p.z)
    g.rotation.y = -p.heading + 1.3
    hover.push(g)
    all.add(g)
  }
  const animate = landmarks(all, c)
  return (time: number) => {
    animate(time)
    for (let i = 0; i < fans.length; i++) fans[i].rotation.z = time * 0.63 + i * 1.42
    for (let i = 0; i < hover.length; i++)
      hover[i].position.y = 65 + i * 13 + Math.sin(time * 0.49 + i) * 2.1
  }
}
