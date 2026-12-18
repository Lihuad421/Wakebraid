import * as T from 'three'
import { TAU } from './courses.ts'
import { Forge, blend, texture } from './forge.ts'
import type { V, Tint } from './forge.ts'
import { paints, hulls } from './race.ts'

/** [longitudinal station, keel centre, beam radius, cabin height, sweep]. */
type Station = [number, number, number, number, number?]
function section([z, y, w, h, x = 0]: Station): V[] {
  return [
    [x + w, y, z],
    [x + 0.84 * w, y + h * 0.67, z],
    [x + 0.46 * w, y + h, z],
    [x - 0.46 * w, y + h, z],
    [x - 0.84 * w, y + h * 0.67, z],
    [x - w, y, z],
    [x - 0.74 * w, y - 0.58 * h, z],
    [x, y - 0.84 * h, z],
    [x + 0.74 * w, y - 0.58 * h, z],
  ]
}
function pod(rows: Station[], stamp: number, scale = 1): V[][] {
  return rows.map(([z, y, w, h, x = 0]) => section([z * scale, y, w, h, x * stamp]))
}
function taper(m: Forge, p: V[], w: number, c: Tint) {
  const top = p.map(([x, y, z]): V => [x, y + w, z])
  for (let i = 0; i < p.length; i++) {
    let j = (i + 1) % p.length
    m.quad(p[i], p[j], top[j], top[i], c)
  }
  for (let i = 1; i < p.length - 1; i++) {
    m.tri(p[0], p[i], p[i + 1], c)
    m.tri(top[0], top[i + 1], top[i], c)
  }
}
function tail(m: Forge, x: number, angle: number, poly: number[][], t: number, color: Tint) {
  const side = (n: number) => poly.map(([z, y]): V => [x + angle * (y - 0.7) + n, y, z])
  const a = side(-t),
    b = side(t)
  m.loft([a, b], color)
}
function annulus(m: Forge, x: number, y: number, z: number, r: number, ri: number, color: Tint) {
  const q = (i: number, w: number): V => [
    x + w * Math.cos((i * TAU) / 20),
    y + w * Math.sin((i * TAU) / 20),
    z,
  ]
  for (let i = 0; i < 20; i++) m.quad(q(i, r), q(i + 1, r), q(i + 1, ri), q(i, ri), color)
}
function decal(id: number, ink: string) {
  return texture(256, 128, (g) => {
    g.fillStyle = ink
    g.font = 'italic 900 100px Arial'
    g.textAlign = 'center'
    g.fillText(hulls[id].code.slice(-2), 122, 91)
    g.fillRect(55, 101, 140, 6)
    g.fillRect(70, 113, 112, 3)
  })
}
/** Four hydrofoils. Dimensions are shared with the collision envelope.
 * Front is -Z. The pilot's seat sits behind the first transverse spar. */
export function sculpt(id: number, paint: number, halo: T.Texture, detail = true, ghost = false) {
  const obj = new T.Group()
  const [base, trim, light] = paints[paint]
  const dark = '#101e30',
    rubber = '#19232c',
    metal = '#586579',
    edge = '#b7cad6'
  const armor = new Forge(),
    glass = new Forge(),
    lit = new Forge(),
    hardware = new Forge()
  const l = [1, 0.88, 1.12, 0.87][id],
    beam = [1, 1.13, 0.91, 1.01][id]
  const mid = blend(base, dark, 0.17),
    shade = blend(base, dark, 0.6)
  const shell = [base, base, base, base, base, mid, shade, shade, mid]
  const core: Station[] = [
    [-4.18, 0.54, 0.024, 0.03],
    [-3.31, 0.64, 0.32, 0.14],
    [-1.82, 0.64, 0.66, 0.28],
    [-0.68, 0.62, 0.89, 0.4],
    [0.48, 0.65, 0.92, 0.42],
    [1.48, 0.52, 0.92, 0.53],
    [2.33, 0.56, 0.76, 0.43],
    [3.14, 0.66, 0.52, 0.24],
  ]
  armor.loft(pod(core, 1, l), shell)
  hardware.loft(
    pod(
      [
        [-3.62, 0.46, 0.13, 0.06],
        [-1.2, 0.34, 0.63, 0.33],
        [1.35, 0.36, 0.92, 0.34],
        [2.83, 0.48, 0.59, 0.26],
      ],
      1,
      l,
    ),
    [rubber, metal, dark, metal, rubber, dark, dark, dark, dark],
  )
  const stripe: Station[] = core.map(([z, y, w, h]): Station => [z, y + h + 0.006, 0.24 * w, 0.009])
  armor.loft(pod(stripe, 1, l), trim)
  const cabin: Station[] = [
    [-2.32, 0.84, 0.065, 0.026],
    [-1.63, 0.83, 0.38, 0.22],
    [-0.96, 0.84, 0.52, 0.45],
    [-0.17, 0.83, 0.62, 0.66],
    [0.64, 0.88, 0.56, 0.57],
    [1.37, 0.92, 0.31, 0.23],
    [1.83, 0.87, 0.1, 0.12],
  ]
  const dome = ([z, y, w, h]: Station, f: number): V[] =>
    Array.from({ length: 19 }, (_, i) => {
      const a = (i * Math.PI) / 18
      return [Math.cos(a) * w * f, y + Math.sin(a) * h * f, z * l]
    })
  glass.loft(
    cabin.map((r) => dome(r, 1)),
    [
      '#293e5a',
      '#1b2a46',
      '#13283e',
      '#172943',
      '#213347',
      '#18283f',
      '#102139',
      '#132941',
      '#243457',
      '#14243b',
      '#15283f',
      '#1a374e',
      '#223545',
      '#10243b',
      '#182f41',
      '#162b43',
      '#112843',
      '#2c415c',
    ],
  )
  for (const i of [1, 4, 5]) {
    const row = cabin[i]
    armor.loft(
      [
        dome([row[0] - 0.028, row[1], row[2], row[3]], 1.028),
        dome([row[0] + 0.027, row[1], row[2], row[3]], 1.028),
      ],
      i === 4 ? trim : dark,
      false,
    )
  }
  const engines: T.Sprite[] = []
  for (const side of [-1, 1]) {
    const b = side * beam
    const sparZ = id === 1 ? -1.06 : -0.76
    for (const z of [sparZ, 1.38]) {
      const sweep = z < 0 ? (id === 1 ? -0.83 : 0.64) : 0.56
      const coords: V[] = [
        [0.47 * side, 0.49, z - 0.59],
        [2.22 * b, 0.42, z + sweep - 0.34],
        [2.29 * b, 0.44, z + sweep + 0.32],
        [0.58 * side, 0.49, z + 0.55],
      ]
      taper(hardware, coords, 0.16, dark)
      taper(
        armor,
        coords.map(([x, y, z]): V => [x, y + 0.16, z + 0.05]),
        0.12,
        z < 0 ? trim : base,
      )
      hardware.rod([0.58 * side, 0.6, z - 0.58], [2 * b, 0.61, z + sweep - 0.43], 0.075, metal, 0.065, 6)
    }
    // Each outrigger has independent chines, foils, intake and pinstripe.
    const tip = [-4.55, -3.86, -5.18, -3.16][id]
    const float: Station[] = [
      [tip, 0.69, 0.025, 0.015, 1.67 * beam],
      [-2.85, 0.62, 0.21, 0.14, 1.94 * beam],
      [-1.35, 0.48, 0.41, 0.33, 2.08 * beam],
      [0.7, 0.48, 0.47, 0.42, 2.19 * beam],
      [2, 0.48, 0.45, 0.46, 2.05 * beam],
      [3.32, 0.72, 0.21, 0.16, 1.86 * beam],
    ]
    armor.loft(pod(float, side), [base, base, trim, base, base, mid, dark, shade, mid])
    hardware.loft(
      pod(
        float
          .slice(1)
          .map(([z, y, w, h, x]): Station => [z - 0.01, y - h * 0.56, w * 0.834, h * 0.72, x]),
        side,
      ),
      rubber,
    )
    for (const z of [-1.65, 1.99]) {
      const x = b * (z < 0 ? 2.04 : 2.05)
      hardware.rod([x, 0.42, z], [x - 0.19 * side, -0.37, z + 0.3], 0.093, dark, 0.065, 6)
      hardware.box([x, -0.22, z + 0.28], 0.61, 0.065, 0.47, metal)
    }
    for (const zz of [-0.04, 0.087, 0.21, 0.337])
      hardware.box([b * 2.046, 0.843, zz], 0.19, 0.021, 0.045, rubber, 0.1 * side)
    const x = b * [1.21, 1.47, 1.14, 1.33][id],
      y = id === 3 ? 0.98 : 0.86
    const r = [0.46, 0.405, 0.46, 0.58][id],
      z0 = 2.95 * l + 0.17
    const engine = (
      start: number,
      end: number,
      r1: number,
      r2: number,
      color: Tint,
      mat = hardware,
      n = 18,
    ) => {
      mat.rod([x, y, start], [x, y, end], r1, color, r2, n)
    }
    engine(-0.44 * l, 1.13 * l, r * 0.62, r, dark)
    annulus(hardware, x, y, -0.456 * l, r * 0.669, r * 0.548, edge)
    engine(-0.531 * l, -0.443 * l, r * 0.154, r * 0.21, metal)
    for (let j = 0; j < 12; j++) {
      const a = (j * Math.PI) / 6
      const fan = (a: number, d: number): V => [
        x + r * Math.cos(a) * d,
        y + r * Math.sin(a) * d,
        -0.464 * l,
      ]
      hardware.tri(fan(a, 0.16), fan(a + 0.26, 0.564), fan(a + 0.54, 0.547), j % 2 ? metal : '#71859a')
    }
    annulus(lit, x, y, -0.475 * l, r * 0.52, r * 0.473, light)
    engine(-0.34 * l, -0.02 * l, r * 0.77, r * 0.79, edge)
    engine(0.04 * l, 0.96 * l, r * 0.88, r * 0.99, base, armor)
    engine(0.17 * l, 0.33 * l, r * 0.913, r * 0.959, trim, armor)
    engine(1.07 * l, 2.21 * l, r * 1.06, r * 1.1, base, armor)
    engine(1.38 * l, 1.72 * l, r * 1.095, r * 1.12, trim, armor)
    engine(2.19 * l, z0, r * 1.06, r * 0.9, dark)
    engine(2.41 * l, 2.56 * l, r * 1.087, r * 1.03, metal)
    engine(z0 - 0.11, z0 + 0.05, r * 0.96, r * 0.92, edge)
    annulus(hardware, x, y, z0 + 0.06, r * 0.935, 0, dark)
    annulus(lit, x, y, z0 + 0.075, r * 0.76, r * 0.58, light)
    annulus(lit, x, y, z0 + 0.078, r * 0.47, 0, '#eaffff')
    if (detail) {
      for (let j = 0; j < 14; j++) {
        const a = (j * TAU) / 14,
          tx = Math.cos(a),
          ty = Math.sin(a)
        hardware.rod(
          [x + tx * r * 1.065, y + ty * r * 1.065, 2.23 * l],
          [x + tx * r * 0.965, y + ty * r * 0.965, z0 - 0.1],
          0.026,
          metal,
          0.021,
          4,
        )
      }
      for (let j = 0; j < 6; j++) {
        const zz = 1.91 + j * 0.13
        hardware.box([side * 0.34, 1.035 - j * 0.016, zz * l], 0.255, 0.046, 0.056, dark, -side * 0.15)
        hardware.box([b * 2.05, 0.958 - j * 0.017, zz - 0.12], 0.34, 0.04, 0.06, rubber, side * 0.23)
      }
      for (let j = 0; j < 3; j++)
        hardware.rod(
          [b * 1.55, 0.56, -1.52 + j * 0.16],
          [b * 1.63, 0.58, 0.32 + j * 0.13],
          0.034,
          j === 1 ? trim : metal,
          0.034,
          6,
        )
    }
    const wingX = b * [1.62, 2.15, 1.04, 1.89][id]
    const sweep = side * [0.34, 0.68, 0.13, 0.5][id]
    const ht = [2.15, 1.67, 2.43, 1.83][id]
    const back = 3 * l
    tail(
      armor,
      wingX,
      sweep,
      [
        [back - 1.72, 0.73],
        [back - 0.09, ht],
        [back + 0.48, ht + 0.04],
        [back + 0.08, 0.74],
      ],
      0.083,
      trim,
    )
    tail(
      hardware,
      wingX + 0.088 * side,
      sweep,
      [
        [back - 1.34, 0.79],
        [back - 0.07, ht - 0.27],
        [back + 0.23, ht - 0.245],
        [back - 0.1, 0.79],
      ],
      0.008,
      dark,
    )
    tail(
      armor,
      wingX + 0.104 * side,
      sweep,
      [
        [back - 0.94, 1.04],
        [back - 0.47, 1.38],
        [back + 0.01, 1.38],
        [back - 0.185, 1.04],
      ],
      0.011,
      base,
    )
    lit.rod(
      [wingX + sweep * (ht - 0.7), ht, back - 0.07],
      [wingX + sweep * (ht - 0.66), ht + 0.04, back + 0.46],
      0.036,
      light,
      0.03,
      5,
    )
    // Two distinct planforms extend the main foils on the ray and sprint boats.
    if (id === 1 || id === 3) {
      const tipX = b * (id === 1 ? 3 : 2.74)
      taper(
        armor,
        [
          [b * 1.76, 0.62, -1.57],
          [tipX, 0.77, id === 1 ? 0.81 : 1.53],
          [tipX * 0.97, 0.69, 2.23],
          [b * 1.91, 0.56, 1.3],
        ],
        0.14,
        base,
      )
      taper(
        armor,
        [
          [b * 2.38, 0.81, 0.07],
          [tipX, 0.93, id === 1 ? 0.81 : 1.53],
          [tipX * 0.97, 0.85, 2.23],
          [b * 2.51, 0.81, 1.52],
        ],
        0.025,
        trim,
      )
    }
    const glow = new T.Sprite(
      new T.SpriteMaterial({
        map: halo,
        color: light,
        blending: T.AdditiveBlending,
        opacity: 0.83,
        depthWrite: false,
      }),
    )
    glow.position.set(x, y, z0 + 0.17)
    glow.scale.setScalar(2.3)
    engines.push(glow)
    obj.add(glow)
    if (detail && !ghost) {
      const mark = new T.Mesh(
        new T.PlaneGeometry(0.48, 0.37),
        new T.MeshBasicMaterial({ map: decal(id, '#fcffff'), transparent: true, depthWrite: false }),
      )
      mark.rotation.x = -Math.PI / 2
      mark.rotation.z = Math.PI
      mark.position.set(b * 2.165, 0.927, 0.65)
      obj.add(mark)
    }
  }
  if (id === 2)
    tail(
      armor,
      0,
      0,
      [
        [0.84, 1],
        [2.77, 2.06],
        [3.28, 2.01],
        [3.12, 0.79],
      ],
      0.074,
      base,
    )
  if (id === 3)
    taper(
      armor,
      [
        [-2.42, 1.39, 2.29],
        [2.42, 1.39, 2.29],
        [2.56, 1.47, 2.81],
        [-2.56, 1.47, 2.81],
      ],
      0.11,
      trim,
    )
  hardware.box([0, 0.59, 3.12 * l], 1.01, 0.25, 0.19, dark)
  lit.box([0, 0.68, 3.22 * l], 0.83, 0.064, 0.04, trim)
  const parts = [
    armor.mesh({ roughness: 0.32, metalness: 0.31 }),
    hardware.mesh({ roughness: 0.38, metalness: 0.48 }),
    glass.mesh({ roughness: 0.11, metalness: 0.57 }),
    lit.mesh(false),
  ]
  for (const part of parts) {
    if (ghost) {
      part.material.dispose()
      part.material = new T.MeshBasicMaterial({
        color: '#84f9ff',
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
        side: T.FrontSide,
      })
    }
    obj.add(part)
  }
  return { obj, engines }
}
