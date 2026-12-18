import * as T from 'three'
import { Circuit, clamp, mix, mod, rng } from './courses.ts'
import { Race, readLine, playback, paints } from './race.ts'
import type { Pose, Ghost } from './race.ts'
import { texture, haloMap, shadow, dispose, Forge } from './forge.ts'
import { sculpt } from './shipyard.ts'
import { coastline } from './coast.ts'
import { Ocean, lightRig } from './ocean.ts'

export class Display {
  renderer: T.WebGLRenderer
  camera = new T.PerspectiveCamera(60, 1, 0.23, 2100)
  width = 0
  height = 0
  scale = 1
  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    })
    this.renderer.setClearColor(0, 0)
    this.renderer.autoClear = true
  }
  fit(quality: number) {
    const canvas = this.renderer.domElement
    const w = canvas.clientWidth || innerWidth,
      h = canvas.clientHeight || innerHeight
    const max = [880, 1430, 2100][quality]
    const f = Math.min(devicePixelRatio, max / Math.max(w, h), quality === 0 ? 0.85 : 1.6)
    if (w !== this.width || h !== this.height || f !== this.scale) {
      this.width = w
      this.height = h
      this.scale = f
      this.camera.aspect = w / h
      this.camera.updateProjectionMatrix()
      this.renderer.setPixelRatio(f)
      this.renderer.setSize(w, h, false)
    }
  }
}
export class Showroom {
  scene = new T.Scene()
  stand = new T.Group()
  env: T.Texture
  rig: ReturnType<typeof sculpt>
  angle = 2.3
  lift = 0.36
  zoom = 1
  spin = true
  constructor(hull: number, paint: number) {
    const halo = haloMap()
    this.env = lightRig(this.scene, 'bay', true)
    this.rig = sculpt(hull, paint, halo)
    this.stand.add(this.rig.obj)
    const deck = new Forge()
    deck.rod([0, -0.85, 0], [0, -0.62, 0], 5.88, '#273844', 5.88, 96)
    deck.rod([0, -0.7, 0], [0, -0.5, 0], 5.73, '#586978', 5.71, 96)
    deck.rod([0, -0.49, 0], [0, -0.43, 0], 5.65, '#163047', 5.65, 96)
    deck.rod([0, -0.43, 0], [0, -0.37, 0], 5.41, '#324254', 5.41, 96)
    this.scene.add(deck.mesh({ metalness: 0.42, roughness: 0.47 }))
    const accents = new Forge()
    for (let i = 0; i < 120; i++) {
      const a = (i / 120) * Math.PI * 2,
        r = i % 10 === 0 ? 5.2 : 5.47
      accents.box(
        [Math.sin(a) * r, -0.348, Math.cos(a) * r],
        i % 10 === 0 ? 0.14 : 0.059,
        0.015,
        i % 10 === 0 ? 0.55 : 0.135,
        i % 10 === 0 ? paints[paint][2] : '#72939f',
        a,
      )
    }
    this.scene.add(accents.mesh(false))
    const sh = shadow(halo, 12, 15, 0x010a12, 0.99)
    sh.position.y = -0.355
    this.scene.add(this.stand, sh)
  }
  draw(display: Display, time: number, dt: number) {
    const cam = display.camera,
      vertical = display.width <= 760 && display.height > 525
    if (this.spin) this.angle += dt * 0.146
    this.rig.obj.position.y = 0.12 + Math.sin(time * 1.7) * 0.067
    cam.clearViewOffset()
    cam.fov = 32
    const bayWidth = vertical ? cam.aspect * 0.88 : cam.aspect * 0.56
    const dist = clamp(18.9 / Math.min(1.08, bayWidth), 15.5, 75) * this.zoom
    cam.position.set(
      Math.sin(this.angle) * dist * Math.cos(this.lift),
      Math.sin(this.lift) * dist + 1,
      Math.cos(this.angle) * dist * Math.cos(this.lift),
    )
    cam.lookAt(0, 0.34, 0)
    cam.setViewOffset(
      display.width,
      display.height,
      vertical ? 0 : display.width * 0.168,
      vertical ? Math.min(display.height * 0.159, 157) : -display.height * 0.032,
      display.width,
      display.height,
    )
    cam.updateProjectionMatrix()
    display.renderer.render(this.scene, cam)
  }
  release() {
    dispose(this.scene)
    this.env.dispose()
  }
}
function foamSprite() {
  return texture(80, 80, (g) => {
    const r = rng(11)
    for (let i = 0; i < 90; i++) {
      g.fillStyle = 'rgba(255,255,255,' + (0.13 + 0.67 * r()) + ')'
      g.beginPath()
      g.arc(22 + r() * 36, 22 + r() * 36, r() * 5.5, 0, Math.PI * 2)
      g.fill()
    }
  })
}
/** Dynamic indexed strips share all positions and indices across frames.
 * The broad section reads as spray and the inner thread marks the slipstream. */
class Ribbon {
  positions: Float32Array
  node: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>
  n: number
  constructor(n: number, color: string, opacity: number, additive = false) {
    this.n = n
    this.positions = new Float32Array(n * 6)
    const g = new T.BufferGeometry(),
      uv = [],
      index = [],
      colors = []
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1),
        q = 2 * i
      if (i) index.push(q - 2, q - 1, q, q, q - 1, q + 1)
      uv.push(0, t, 1, t)
      const a = 1 - Math.pow(t, 1.34)
      colors.push(1, 1, 1, a, 1, 1, 1, a)
    }
    g.setIndex(index)
    g.setAttribute('position', new T.BufferAttribute(this.positions, 3).setUsage(T.DynamicDrawUsage))
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 4))
    this.node = new T.Mesh(
      g,
      new T.MeshBasicMaterial({
        transparent: true,
        opacity,
        depthWrite: false,
        side: T.DoubleSide,
        color,
        vertexColors: true,
        blending: additive ? T.AdditiveBlending : T.NormalBlending,
      }),
    )
    this.node.frustumCulled = false
  }
  set(i: number, p: { x: number; z: number; dx: number; dz: number }, y: number, w: number) {
    const j = i * 6,
      a = this.positions
    a[j] = p.x - w * p.dz
    a[j + 1] = y
    a[j + 2] = p.z + w * p.dx
    a[j + 3] = p.x + w * p.dz
    a[j + 4] = y
    a[j + 5] = p.z - w * p.dx
  }
  flush() {
    this.node.geometry.attributes.position.needsUpdate = true
  }
}
interface Rig {
  boat: ReturnType<typeof sculpt>
  shade: ReturnType<typeof shadow>
  trails: Ribbon[]
  jets: T.Mesh[]
}
type Projection = { x: number; y: number; visible: boolean; distance: number }
export class Flyover {
  scene = new T.Scene()
  sea: Ocean
  boats: Rig[] = []
  c: Circuit
  ghost?: ReturnType<typeof sculpt>
  ghostTape?: Ghost
  coastline: (time: number) => void
  echo: Ribbon[] = []
  spray: T.InstancedMesh
  quality: number
  map = haloMap()
  labels: Projection[] = []
  private dummy = new T.Object3D()
  private cameraPoint = new T.Vector3()
  private lastTime = -4
  private lastCamera = -1
  constructor(c: Circuit, game: Race, q: number, tape?: Ghost) {
    this.c = c
    this.quality = q
    this.sea = new Ocean(this.scene, c.spec.climate)
    this.coastline = coastline(this.scene, c, q)
    for (const v of game.fleet) {
      const boat = sculpt(v.hull, v.paint, this.map, !v.id)
      const shade = shadow(this.map, 10, 14)
      const trails = [
        new Ribbon(32, '#f6ffff', 0.69),
        new Ribbon(32, '#e6fffd', 0.71),
        new Ribbon(32, v.id ? '#65f6ff' : '#ceff4a', 0.65, true),
      ]
      const jets = boat.engines.map((glow) => {
        const m = new T.Mesh(
          new T.ConeGeometry(0.34, 4.1, 10, 1, true),
          new T.MeshBasicMaterial({
            blending: T.AdditiveBlending,
            transparent: true,
            depthWrite: false,
            side: T.DoubleSide,
            color: paints[v.paint][2],
          }),
        )
        m.rotation.x = Math.PI / 2
        m.position.copy(glow.position)
        m.position.z += 1.81
        boat.obj.add(m)
        return m
      })
      this.boats.push({ boat, shade, trails, jets })
      this.scene.add(boat.obj, shade, ...trails.map((t) => t.node))
      this.labels.push({ x: 0, y: 0, visible: false, distance: 0 })
    }
    if (tape) {
      this.ghostTape = tape
      this.ghost = sculpt(tape.hull, tape.paint, this.map, false, true)
      this.scene.add(this.ghost.obj)
    }
    this.echo = [
      new Ribbon(116, '#27fbff', 0.39),
      new Ribbon(116, '#f1ffb5', 0.91, true),
      new Ribbon(116, '#dcfffc', 0.87, true),
    ]
    this.scene.add(...this.echo.map((t) => t.node))
    this.spray = new T.InstancedMesh(
      new T.PlaneGeometry(1, 1),
      new T.MeshBasicMaterial({
        map: foamSprite(),
        transparent: true,
        depthWrite: false,
        color: '#dafcff',
        opacity: 0.77,
        side: T.DoubleSide,
      }),
      320,
    )
    this.spray.frustumCulled = false
    this.spray.renderOrder = 4
    this.scene.add(this.spray)
  }
  private place(obj: T.Group, v: Pose, t: number) {
    const p = this.c.frame(v.s, v.lane),
      heave = Math.sin(v.s * 0.19 + t * 4) * 0.047
    obj.position.set(p.x, 0.03 + v.air + heave, p.z)
    obj.rotation.order = 'YXZ'
    obj.rotation.set(
      (v.air ? 0.05 : 0) + 0.016 * Math.sin(t * 8 + v.s * 0.041) + Math.min(0.044, v.speed * 0.00052),
      -p.heading + v.bank * 0.51,
      v.bank * 0.69,
    )
  }
  private camera(
    display: Display,
    p: Pose,
    time: number,
    camMode: number,
    reduce: boolean,
    intro: number,
  ) {
    const cam = display.camera
    cam.clearViewOffset()
    const rate = clamp(p.speed / 94, 0, 1)
    const height = camMode === 1 ? 7.2 : camMode === 2 ? 2.7 : 5.43
    const distance = camMode === 1 ? 19.5 : camMode === 2 ? 9.3 : 14.1
    const back = this.c.frame(p.s - distance - rate * 1.96, p.lane * 0.87)
    const lead = this.c.frame(p.s + 13 + rate * 8, p.lane * 0.82)
    const aim = new T.Vector3(lead.x, 1.08 + p.air * 0.42, lead.z)
    const dt = clamp(time - this.lastTime, 0, 0.1)
    const pos = new T.Vector3(back.x, height + p.air * 0.58 + rate * 0.36, back.z)
    if (camMode === 3 || intro > 0) {
      const a = camMode === 3 ? time * 0.39 : intro * 2.74
      const center = this.c.frame(p.s, p.lane)
      const d = camMode === 3 ? 13 : 14.1
      pos.set(
        center.x + Math.sin(a - center.heading) * d,
        3.3 + p.air + Math.sin(time) * 0.99,
        center.z + Math.cos(a - center.heading) * d,
      )
      aim.set(center.x, 0.63 + p.air, center.z)
      if (camMode !== 3) {
        const ease = 1 - clamp(intro * 2.5, 0, 1)
        pos.lerp(new T.Vector3(back.x, height + p.air, back.z), ease)
        aim.lerp(new T.Vector3(lead.x, 1.1 + p.air * 0.42, lead.z), ease)
      }
    }
    if (camMode === 4) {
      const look = this.c.frame(p.s + 28, p.lane * 0.34),
        front = this.c.frame(p.s, p.lane)
      pos.set(look.x, 13.2, look.z)
      aim.set(front.x, p.air, front.z)
    }
    if (
      this.lastTime < 0 ||
      time <= this.lastTime ||
      Math.abs(time - this.lastTime) > 0.19 ||
      this.lastCamera !== camMode
    )
      this.cameraPoint.copy(pos)
    else this.cameraPoint.lerp(pos, 1 - Math.exp(-dt * 23))
    cam.position.copy(this.cameraPoint)
    cam.up.set(0, 1, 0)
    cam.lookAt(aim)
    if (!reduce && camMode <= 2) cam.rotateZ(p.bank * 0.115)
    const fov =
      (camMode >= 3 ? 52 : camMode === 2 ? 70 : 59) +
      (!reduce && camMode < 3 ? rate * 6 + Math.min(1, p.boost * 3) * 5 : 0) +
      clamp((1.25 - cam.aspect) * 27, 0, 23)
    cam.fov = mix(
      cam.fov,
      fov,
      intro > 0 || this.lastCamera !== camMode || dt === 0 ? 1 : 1 - Math.exp(-dt * 7),
    )
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
    this.lastCamera = camMode
    this.lastTime = time
  }
  draw(
    display: Display,
    game: Race,
    time: number,
    camMode = 0,
    reduce = false,
    intro = 0,
    replay = false,
  ) {
    const me = game.me
    const poses: Pose[] = replay ? game.tapes.map((t) => playback(t, time)) : game.fleet
    const lead = poses[0]
    this.camera(display, lead, time, camMode, reduce, intro)
    const cam = display.camera
    let count = 0
    for (let i = 0; i < poses.length; i++) {
      const v = poses[i],
        state = game.fleet[i]
      const { boat, shade, trails, jets } = this.boats[i]
      const obj = boat.obj
      this.place(obj, v, time)
      const d = obj.position.distanceTo(cam.position)
      const visible = d < 385 && (!(state.out || state.finish) || replay || i === 0)
      obj.visible = shade.visible = visible
      const pt = obj.position.clone()
      pt.y += 3.14
      pt.project(cam)
      this.labels[i] = {
        visible: visible && d < 106 && pt.z < 1 && pt.z > 0 && Math.abs(pt.x) < 1 && Math.abs(pt.y) < 1,
        x: (1 + pt.x) * 0.5,
        y: (1 - pt.y) * 0.5,
        distance: d,
      }
      for (const t of trails) t.node.visible = visible && v.speed > 1
      if (!visible) continue
      shade.position.set(obj.position.x, 0.073, obj.position.z)
      shade.rotation.order = 'YXZ'
      shade.rotation.y = obj.rotation.y
      shade.material.opacity = 0.86 - v.air * 0.093
      boat.engines.forEach((g, j) => {
        g.scale.setScalar((v.boost > 0 ? 4.63 : 2.24) + 0.16 * Math.sin(time * 40 + i))
        jets[j].visible = v.boost > 0
        ;(jets[j].material as T.MeshBasicMaterial).opacity = 0.52 + 0.2 * Math.sin(time * 26)
      })
      if (v.speed < 1) continue
      const tr = game.traces[i]
      for (let j = 0; j < 32; j++) {
        const t = j / 31,
          a = v.s - 2 - t * Math.min(78, v.speed * 1.16)
        let lane = v.lane
        if (replay) lane = playback(game.tapes[i], Math.max(0, time - t * 1.16)).lane
        else {
          const k = tr[Math.max(0, tr.length - 1 - Math.round(t * 35))]
          if (k) lane = k.lane
        }
        for (let side = 0; side < 2; side++) {
          const k = side ? 1 : -1
          const p = this.c.frame(a, lane + k * (1.84 + 4.5 * t + 0.17 * Math.sin(time * 16 + j)))
          trails[side].set(j, p, 0.14 + t * 0.02, 0.37 + 1.03 * t + 0.14 * Math.sin(time * 28 + j * 7))
        }
        trails[2].set(j, this.c.frame(a, lane), 0.157, 0.54 + 0.52 * t)
      }
      for (const t of trails) t.flush()
      const num = d > 100 || reduce ? 0 : i === 0 ? 72 : d < 50 ? 33 : 16
      for (let j = 0; j < num && count < 320; j++) {
        const t = mod(j * 0.719 + time * (1.5 + 0.23 * Math.sin(j)), 1)
        const x = (j % 2 ? 1 : -1) * (1.8 + t * (2 + 1.45 * Math.sin(j * 1.31)))
        const a = this.c.frame(v.s - t * v.speed * 0.31 - 1.05, v.lane + x)
        const y = 0.04 + Math.sin(t * Math.PI) * (0.6 + 0.77 * Math.sin(j * 44)) * (v.speed / 68)
        const size = (1 - t * 0.68) * Math.min(1.43, v.speed / 54)
        this.dummy.position.set(a.x, y, a.z)
        this.dummy.quaternion.copy(cam.quaternion)
        this.dummy.scale.set(1.2 * size, 0.86 * size, 1)
        this.dummy.updateMatrix()
        this.spray.setMatrixAt(count++, this.dummy.matrix)
      }
    }
    this.spray.count = count
    this.spray.instanceMatrix.needsUpdate = true
    for (const strip of this.echo) strip.node.visible = me.lap > 0 && !replay
    if (me.lap > 0 && !replay) {
      for (let j = 0; j < 116; j++) {
        const s = me.s + j * 1.81 - 6
        const v = readLine(me.echo, s, this.c)
        this.echo[0].set(j, this.c.frame(s, v), 0.18, 2.8)
        for (let i = 1; i < 3; i++)
          this.echo[i].set(
            j,
            this.c.frame(s, v + (i === 1 ? 1 : -1) * (1.9 + 0.54 * Math.cos(s * 0.14 - time * 3))),
            0.216,
            0.15,
          )
      }
      for (const strip of this.echo) strip.flush()
    }
    if (this.ghost && this.ghostTape) {
      const v = playback(this.ghostTape, time)
      this.ghost.obj.visible =
        !replay && time > 1 && time < this.ghostTape.time && Math.abs(v.s - me.s) > 3
      this.place(this.ghost.obj, v, time)
    }
    this.coastline(time)
    this.sea.draw(display.renderer, cam, time, this.quality)
  }
  release() {
    this.sea.release()
    dispose(this.scene)
  }
}
