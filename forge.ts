import * as T from 'three'
import { TAU } from './courses.ts'

export type V = [number, number, number]
export type Tint = string | number | T.Color
const rgb = new T.Color()
const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
export function blend(a: Tint, b: Tint, n: number) {
  return new T.Color(a).lerp(new T.Color(b), n)
}
/** Batch static coloured geometry into a single draw call. Faces in this
 * builder are flat shaded unless a caller supplies explicit vertex normals. */
export class Forge {
  p: number[] = []
  c: number[] = []
  n: number[] = []
  surface = 0
  masks: number[] = []
  private point(a: V, color: Tint, n: V) {
    this.masks.push(this.surface)
    rgb.set(color)
    this.p.push(a[0], a[1], a[2])
    this.c.push(rgb.r, rgb.g, rgb.b)
    this.n.push(...n)
  }
  tri(a: V, b: V, c: V, color: Tint, second: Tint = color, third: Tint = color) {
    const ux = b[0] - a[0],
      uy = b[1] - a[1],
      uz = b[2] - a[2],
      vx = c[0] - a[0],
      vy = c[1] - a[1],
      vz = c[2] - a[2]
    const x = uy * vz - uz * vy,
      y = uz * vx - ux * vz,
      z = ux * vy - uy * vx,
      l = Math.hypot(x, y, z) || 1
    const norm: V = [x / l, y / l, z / l]
    this.point(a, color, norm)
    this.point(b, second, norm)
    this.point(c, third, norm)
  }
  quad(a: V, b: V, c: V, d: V, color: Tint, top: Tint = color) {
    this.tri(a, b, c, color, color, top)
    this.tri(a, c, d, color, top, top)
  }
  box(o: V, w: number, h: number, d: number, color: Tint, yaw = 0, top: Tint = color) {
    const x = (Math.cos(yaw) * w) / 2,
      z = (Math.sin(yaw) * w) / 2,
      j = (Math.sin(yaw) * d) / 2,
      k = (Math.cos(yaw) * d) / 2
    const corners: V[] = [
      [x - j, 0, -z - k],
      [x + j, 0, -z + k],
      [-x + j, 0, z + k],
      [-x - j, 0, z - k],
    ]
    const lo = corners.map((a) => add(add(a, o), [0, -h / 2, 0]))
    const hi = lo.map((a) => add(a, [0, h, 0]))
    for (let i = 0; i < 4; i++) {
      const t = (i + 1) % 4
      this.quad(lo[t], lo[i], hi[i], hi[t], color, top)
    }
    this.quad(hi[3], hi[2], hi[1], hi[0], top)
    this.quad(lo[0], lo[1], lo[2], lo[3], color)
  }
  rod(a: V, b: V, r: number, color: Tint, r2 = r, sides = 8, cap = true) {
    const dir = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize()
    const u = new T.Vector3()
      .crossVectors(dir, Math.abs(dir.y) > 0.97 ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 1, 0))
      .normalize()
    const v = new T.Vector3().crossVectors(dir, u)
    const off = (i: number, d: number): V => {
      const c = Math.cos((i * TAU) / sides) * d,
        s = Math.sin((i * TAU) / sides) * d
      return [u.x * c + v.x * s, u.y * c + v.y * s, u.z * c + v.z * s]
    }
    for (let i = 0; i < sides; i++) {
      const l = add(a, off(i, r)),
        m = add(a, off(i + 1, r)),
        n = add(b, off(i + 1, r2)),
        o = add(b, off(i, r2))
      this.quad(l, m, n, o, color)
      if (cap) {
        this.tri(m, l, a, color)
        this.tri(o, n, b, color)
      }
    }
  }
  /** Skin clockwise (in local x/y) stations, bow to stern on +Z. */
  loft(sections: V[][], color: Tint | Tint[], cap = true) {
    for (let j = 1; j < sections.length; j++) {
      const a = sections[j - 1],
        b = sections[j]
      for (let i = 0; i < a.length; i++) {
        const n = (i + 1) % a.length
        this.quad(a[i], a[n], b[n], b[i], Array.isArray(color) ? color[i % color.length] : color)
      }
    }
    if (cap) {
      const a = sections[0],
        b = sections[sections.length - 1]
      for (let i = 1; i < a.length - 1; i++) {
        const col = Array.isArray(color) ? color[0] : color
        this.tri(a[i + 1], a[i], a[0], col)
        this.tri(b[0], b[i], b[i + 1], col)
      }
    }
  }
  mesh(opt: T.MeshStandardMaterialParameters | false = {}, flat = false) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3))
    if (this.masks.some((n) => n !== 0))
      g.setAttribute('surface', new T.Float32BufferAttribute(this.masks, 1))
    g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3))
    const common = { vertexColors: true, side: T.DoubleSide }
    const m =
      opt === false
        ? new T.MeshBasicMaterial(common)
        : flat
          ? new T.MeshLambertMaterial(common)
          : new T.MeshStandardMaterial({ ...common, ...opt })
    return new T.Mesh(g, m)
  }
}
export function texture(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
  linear = false,
) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d')!)
  const t = new T.CanvasTexture(canvas)
  if (!linear) t.colorSpace = T.SRGBColorSpace
  return t
}
export function haloMap() {
  return texture(96, 96, (ctx) => {
    const g = ctx.createRadialGradient(48, 48, 0, 48, 48, 48)
    for (const [n, a] of [
      [0, 1],
      [0.17, 0.67],
      [0.38, 0.28],
      [0.75, 0.07],
      [1, 0],
    ])
      g.addColorStop(n, 'rgba(255,255,255,' + a + ')')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 96, 96)
  })
}
export function shadow(map: T.Texture, w: number, h: number, color = 0x001229, opacity = 0.72) {
  const m = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({ map, transparent: true, opacity, color, depthWrite: false }),
  )
  m.rotation.x = -Math.PI / 2
  return m
}
export function dispose(root: T.Object3D) {
  const done = new Set<unknown>()
  const clean = (x: { dispose: () => void } | null | undefined) => {
    if (x && !done.has(x)) {
      x.dispose()
      done.add(x)
    }
  }
  root.traverse((obj) => {
    const m = obj as T.Mesh
    if (m.geometry) clean(m.geometry)
    const mats = Array.isArray(m.material) ? m.material : [m.material]
    for (const mat of mats)
      if (mat) {
        for (const t of Object.values(mat)) if (t instanceof T.Texture) clean(t)
        if (mat instanceof T.ShaderMaterial)
          for (const u of Object.values(mat.uniforms)) if (u.value instanceof T.Texture) clean(u.value)
        clean(mat)
      }
  })
}
