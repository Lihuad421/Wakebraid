import * as T from 'three'
import { Circuit, rng, TAU } from './courses.ts'
import { palettes } from './ocean.ts'
import { Forge } from './forge.ts'
import type { V } from './forge.ts'

/** Landmarks are aligned to the incoming tangent, so they also frame
 * the exit when running a reversed course. All spans clear the jump arc. */
export function landmarks(root: T.Group, c: Circuit) {
  const biome = c.spec.climate,
    p = palettes[biome],
    r = rng(c.spec.seed ^ 35)
  const flow: T.Group[] = []
  const w = c.width
  const pearl = '#e7fbff',
    dark = '#0c2540'
  const mount = (s: number) => {
    const a = c.frame(s)
    const g = new T.Group()
    g.position.set(a.x, 0, a.z)
    g.rotation.y = -a.heading
    root.add(g)
    return g
  }
  const stands = (at: number) => {
    const group = mount(at)
    const f = new Forge(),
      lights = new Forge(),
      crowd = new Forge()
    for (const k of [-1, 1]) {
      const b = (w + 6) * k
      for (let j = 0; j < 5; j++) {
        const y = j * 1.18 + 1,
          x = b + j * 2 * k
        f.box([x, y / 2, 0], 2.26, y + 1, 48, j % 2 ? p.city : p.shade)
        for (let z = -23; z < 23; z += 1.1) {
          if (r() < 0.18) continue
          const color = [p.sail, pearl, p.glow, dark, '#f99455', '#087198', '#10ccb8'][
            Math.floor(r() * 7)
          ]
          const ht = 0.72 + r() * 0.63
          crowd.box([x, y + 0.64 + ht * 0.43, z], 0.54, ht, 0.56, color)
          crowd.box([x, y + ht + 0.68, z], 0.42, 0.47, 0.44, r() > 0.6 ? '#ffc094' : '#734431')
        }
      }
      for (let i = -2; i <= 2; i++) {
        const d = 11 * i
        f.rod([b + k * 9, 0, d], [b + k * 11, 16, d], 0.46, pearl, 0.27)
        f.rod([b + k * 11, 16, d], [b - k * 2, 11, d], 0.12, dark, 0.1)
        lights.rod([b + k * 11, 16, d], [b + k * 11, 17, d], 0.24, p.sail)
        if (i < 2) {
          const a: V = [b - k * 2, 11, d],
            e: V = [b - k * 2, 11, d + 11],
            tip: V = [b + k * 11, 16, d]
          f.tri(a, e, tip, i % 2 ? p.sail : pearl)
          f.tri(e, [b + k * 11, 16, d + 11], tip, pearl)
          lights.rod(a, e, 0.14, p.glow)
        }
      }
      f.box([b - k, 1.31, 0], 0.38, 2.8, 50, dark)
      for (let z = -24; z < 25; z += 2.8) {
        lights.rod(
          [b - 1.24 * k, 0.52, z],
          [b - 1.24 * k, 2.17, z + 1.21],
          0.25,
          z > 0 ? p.sail : p.glow,
          0.25,
          4,
        )
      }
    }
    group.add(f.mesh({}, true), lights.mesh(false), crowd.mesh({}, true))
  }
  if (biome === 'bay') {
    stands(42)
    stands(c.length * 0.42)
    // A suspended observation wheel. Its spoke assembly turns independently.
    const at = c.frame(0.69 * c.length, -(w + 46)),
      f = new Forge(),
      m = new Forge()
    for (const k of [-1, 1]) f.rod([k * 14, 0, 1], [0, 39, 1], 1.4, pearl, 0.64)
    for (let i = 0; i < 40; i++) {
      const q = (a: number, d: number, z: number): V => [
        Math.sin((a * TAU) / 40) * d,
        Math.cos((a * TAU) / 40) * d,
        z,
      ]
      m.rod(q(i, 32, 0), q(i + 1, 32, 0), 0.39, pearl)
      m.rod(q(i, 29, 0), q(i + 1, 29, 0), 0.26, p.sail)
      m.rod(q(i, 29, 0), q(i + 1, 32, 0), 0.22, pearl)
      if (i % 2 === 0) {
        m.rod([0, 0, 2], q(i, 29, 0), 0.13, pearl)
        m.rod(q(i, 32, 0), q(i, 32, 2), 1.7, i % 4 ? p.sail : p.shade, 1.7, 8)
      }
    }
    const stand = new T.Group(),
      rotor = new T.Group()
    stand.position.set(at.x, 0, at.z)
    stand.rotation.y = -at.heading
    rotor.add(m.mesh({}, true))
    rotor.position.y = 39
    stand.add(f.mesh({}, true), rotor)
    root.add(stand)
    flow.push(rotor)
  } else if (biome === 'aurora') {
    for (const d of [42, c.length * 0.29, c.length * 0.67]) {
      for (let i = 0; i < 8; i++) {
        const g = mount(d + i * 10),
          f = new Forge(),
          l = new Forge()
        const v = (a: number, offset: number = 0): V => [
          (w + 4 + offset) * Math.cos((a * Math.PI) / 12),
          (17 + offset) * Math.sin((a * Math.PI) / 12),
          0,
        ]
        const col = i % 4 === 0 ? p.sail : p.glow
        for (let j = 0; j < 12; j++) {
          f.rod(v(j), v(j + 1), 1.12, dark, 1.12, 6, false)
          l.rod(v(j, -1.17), v(j + 1, -1.17), 0.245, col, 0.245, 4, false)
          if (j % 2 === 0) f.rod(v(j), v(j, -1.66), 0.41, p.city, 0.29, 5)
        }
        g.add(f.mesh({}, true), l.mesh(false))
      }
    }
  } else if (biome === 'ember') {
    for (const d of [68, c.length * 0.34, c.length * 0.76]) {
      const g = mount(d),
        f = new Forge(),
        l = new Forge()
      for (const k of [-1, 1]) {
        for (const z of [-11, 11]) {
          for (const v of [-1, 1])
            f.rod([(w + 8) * k + v * 5, 0, z], [(w + 8) * k - v * 3, 25, z], 1.1, p.shade, 0.82, 5)
          for (let j = 0; j < 4; j++) f.box([(w + 8) * k, 4 + j * 5, z], 9, 0.82, 1, pearl)
        }
        f.rod([(w + 16) * k, 0, 0], [(w + 16) * k, 39, 0], 4.3, p.shade, 2.7, 12)
        for (const y of [11, 28, 33, 38])
          l.rod(
            [(w + 16) * k, y, 0],
            [(w + 16) * k, y + 1.1, 0],
            3.91 - y * 0.018,
            '#ff813a',
            3.91 - y * 0.018,
            12,
          )
      }
      for (const z of [-11, -7, 7, 11]) {
        f.rod([-w - 16, 19, z], [w + 16, 19, z], 1.74, p.rock, 1.74, 9)
        for (let k = -5; k <= 5; k++) f.rod([k * 7, 19, z], [k * 7 + 0.69, 19, z], 1.95, p.city, 1.95, 9)
        l.box([0, 17, z], 2 * w + 9, 0.18, 0.27, '#ff9b42')
      }
      g.add(f.mesh({}, true), l.mesh(false))
    }
  } else {
    for (const d of [75, c.length * 0.25, c.length * 0.55, c.length * 0.81]) {
      const g = mount(d),
        f = new Forge(),
        l = new Forge()
      for (const k of [-1, 1]) {
        const b = (w + 7) * k
        f.rod([b, -1, 0], [b, 24, 0], 0.67, '#925338', 0.37)
        f.rod([b, -1, 4], [b, 18, 4], 0.51, '#be7342', 0.32)
        for (let j = 0; j < 6; j++) {
          const h = j * 2.76 + 3
          f.box([b, h, 2], 0.6, 0.53, 5, '#fec868')
          l.box([b, h + 1.32, 2], 0.56, 1.6, 1.77, j % 2 ? p.glow : p.sail)
        }
      }
      for (let j = -13; j < 13; j++) {
        const q = (i: number, y = 0): V => [(i * (w + 7)) / 13, 12.5 + Math.pow(i / 13, 2) * 9 + y, 0]
        f.rod(q(j), q(j + 1), 0.084, dark, 0.084, 4)
        l.tri(
          q(j),
          q(j + 1),
          q(j + 0.5, -1.6 - r()),
          [pearl, p.glow, p.sail, '#15dfd6', '#ff4c64'][Math.floor(r() * 5)],
        )
      }
      g.add(f.mesh({}, true), l.mesh(false))
      for (const k of [-1, 1]) {
        const f = new Forge(),
          palm = c.frame(d + 36, k * (w + 12))
        const boat = new T.Group()
        boat.position.set(palm.x, 0.18, palm.z)
        boat.rotation.order = 'YXZ'
        boat.rotation.y = -palm.heading + 0.59 * k
        f.rod([0, 0, -6], [0, 0, 5], 1.22, pearl, 1.56, 7)
        f.rod([0, 0.1, 0], [0, 15, 0], 0.127, dark, 0.08)
        f.tri([0, 14.7, 0], [0, 2.9, -6.1], [0, 2.28, 0], pearl)
        f.tri([0, 12, 0], [0, 3.4, 6], [0, 2.2, 0.6], p.sail)
        boat.add(f.mesh({}, true))
        root.add(boat)
        flow.push(boat)
      }
    }
  }
  return (time: number) => {
    flow.forEach((o, i) => {
      o.rotation.z = biome === 'bay' ? time * 0.062 : 0.058 * Math.cos(time * 1.89 + i)
    })
  }
}
