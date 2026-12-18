import { Circuit, clamp, createCourse, league, dateKey } from './courses.ts'
import type { Course, Mode } from './courses.ts'
import { Race, STEP } from './race.ts'
import type { RaceSetup } from './race.ts'
import { Display, Showroom, Flyover } from './viewport.ts'
import { EngineRoom } from './synth.ts'
import { Menus, button, stage } from './menus.ts'
import type { Screen, Plan } from './menus.ts'
import { Instruments } from './hud.ts'
import { loadLog, saveLog, settle, recordId, getGhost } from './logbook.ts'
import { encodeRelay, decodeRelay, MAX_BYTES } from './relay.ts'
import type { Relay } from './relay.ts'
import { timer, icon } from './glyphs.ts'

const root = document.getElementById('game')!
const canvas = document.getElementById('scene') as HTMLCanvasElement
const ui = document.getElementById('ui')!
const L = loadLog()
const plan: Plan = { index: 0, reverse: false, seed: 8582, mode: 'race', laps: 2, event: 0 }
const menus = new Menus(L, plan),
  { t } = menus
const sound = new EngineRoom(L)
let screen: Screen = 'home',
  backTo: Screen = 'home',
  source: Screen = 'home'
let display: Display | undefined, world: Flyover | undefined, dock: Showroom | undefined
let challenge: Relay | undefined
let game: Race, results: ReturnType<typeof settle>, hud: Instruments
let countdown = 0,
  tickLeft = 0,
  prevTime = 0,
  carry = 0,
  time = 0
let replayTime = 0,
  replayOn = true,
  angle = 3,
  rate = 1
let slow = 0,
  autoQuality = L.quality,
  saving = true
const keys = new Set<string>()
const touches = new Map<number, string>()
let drag: { x: number; y: number } | null = null
function clearInput() {
  keys.clear()
  touches.clear()
  drag = null
  for (const p of document.querySelectorAll('.held')) p.classList.remove('held')
}
let toastTimer = 0
function toast(s: string) {
  let e = document.getElementById('toast')
  if (!e) {
    e = document.createElement('aside')
    e.id = 'toast'
    root.append(e)
  }
  e.textContent = s
  e.hidden = false
  window.clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => {
    e!.hidden = true
  }, 2900)
}
function save() {
  if (!saveLog(L) && saving) {
    saving = false
    toast(t('浏览器未开放存储，进度仅在本次会话保留。', 'Storage unavailable. Progress is session-only.'))
  }
}
function initRenderer() {
  if (display) return true
  try {
    display = new Display(canvas)
    display.fit(L.quality)
    return true
  } catch {
    ui.innerHTML = `<div class="curtain"><div class="dialog"><h3>WebGL 2</h3><p>${t('请在支持 WebGL 2 的浏览器中开启硬件加速并重试。', 'Enable graphics acceleration in a WebGL 2 browser and try again.')}</p>${button('quit', t('返回', 'Back'), 'back', 'action')}</div></div>`
    return false
  }
}
function redraw() {
  document.documentElement.lang = L.lang ? 'en' : 'zh-CN'
  document.body.classList.toggle('reduce', L.reduce)
  ui.dataset.screen = screen
  canvas.style.visibility =
    screen === 'dock' ||
    screen === 'race' ||
    screen === 'replay' ||
    screen === 'score' ||
    screen === 'paused' ||
    !!world
      ? 'visible'
      : 'hidden'
  const fn = {
    home: () => menus.home(),
    prefs: () => menus.prefs(!!world),
    controls: () => menus.controls(),
    select: () => menus.selector(),
    daily: () => menus.daily(),
    tour: () => menus.tour(),
    dock: () => menus.dock(),
    log: () => menus.logbook(),
    paused: () => menus.pause(),
    score: () => menus.result(game, results, challenge?.time),
    replay: () => menus.replay(),
    loading: () => menus.loading(game.circuit),
    race: () => '',
  }
  const oldScroll = ui.dataset.previous === screen ? ui.querySelector('.scroll')?.scrollTop || 0 : 0
  ui.innerHTML = fn[screen]()
  ui.dataset.previous = screen
  if (oldScroll) ui.querySelector('.scroll')!.scrollTop = oldScroll
  if (screen === 'race') hud = new Instruments(game, menus, ui)
  if (screen === 'tour') ui.querySelector('.event.picked')?.scrollIntoView({ block: 'nearest' })
  if (screen === 'dock' && initRenderer()) {
    const old = dock
    dock = new Showroom(L.hull, L.paint)
    if (old) {
      dock.angle = old.angle
      dock.lift = old.lift
      dock.zoom = old.zoom
      dock.spin = old.spin
      old.release()
    } else dock.spin = !L.reduce
  }
}
function show(next: Screen) {
  if (screen === 'dock' && next !== 'dock') {
    dock?.release()
    dock = undefined
  }
  clearInput()
  screen = next
  redraw()
}
function goBack() {
  switch (screen) {
    case 'loading':
      break
    case 'race':
      pause()
      break
    case 'paused':
      resume()
      break
    case 'replay':
      show('score')
      break
    case 'score':
      leave()
      break
    case 'controls':
    case 'prefs':
      show(backTo)
      break
    case 'home':
      break
    default:
      show('home')
  }
}
function leave() {
  world?.release()
  world = undefined
  show(source)
}
function enter(course: Course, opts: Partial<RaceSetup>, from: Screen, incoming?: Relay) {
  challenge = incoming
  source = from
  world?.release()
  world = undefined
  autoQuality = L.quality
  slow = 0
  game = new Race(new Circuit(course), {
    mode: 'race',
    hull: L.hull,
    paint: L.paint,
    laps: 2,
    level: L.level,
    assist: L.assist,
    ...opts,
  })
  countdown = L.reduce ? 3 : 3.7
  carry = 0
  tickLeft = 4
  show('loading')
  const current = game
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      if (screen !== 'loading' || current !== game || !initRenderer()) return
      const key = currentID()
      const tape = incoming?.ghost ?? (game.setup.mode === 'clock' && L.ghost ? getGhost(key) : undefined)
      display!.fit(autoQuality)
      try {
        world = new Flyover(game.circuit, game, autoQuality, tape)
        world.draw(display!, game, 0, L.camera, L.reduce, L.reduce ? 0 : 1)
      } catch (e) {
        console.error(e)
        ui.innerHTML = `<div class="dialog">${t('初始化航线失败，试试流畅模式。', 'Unable to build this course. Try Light graphics.')}${button('quit', t('返回', 'Back'), 'back', 'action')}</div>`
        return
      }
      show('race')
      prevTime = performance.now()
      sound.play('start')
    }),
  )
}
function currentID() {
  return recordId(game.circuit.spec.code, game.setup.mode, game.setup.laps, !!game.circuit.spec.reverse)
}
function eventStart() {
  const ev = league[plan.event]
  enter(
    { ...stage({ ...plan, index: ev.track }), reverse: plan.event >= 8 },
    { mode: ev.mode, laps: ev.laps, mission: plan.event },
    'tour',
  )
}
function pause() {
  if (screen === 'race') {
    show('paused')
    sound.update(false)
  }
}
function resume() {
  show('race')
  prevTime = performance.now()
  carry = 0
}
function closeRace() {
  results = settle(L, game, currentID())
  if (!game.me.out) sound.play('finish')
  show('score')
}
function switchCamera() {
  L.camera = (L.camera + 1) % 3
  save()
  if (screen !== 'race') redraw()
}
function shareStill() {
  if (!display || !world) return
  world.draw(display, game, replayTime, angle, true, 0, true)
  canvas.toBlob((blob) => {
    if (!blob) return
    const link = document.createElement('a')
    link.download = 'Wakebraid-' + game.circuit.spec.code + '-' + Math.floor(replayTime * 100) + '.png'
    link.href = URL.createObjectURL(blob)
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 5000)
  })
}
function act(cmd: string) {
  const [key, arg] = cmd.split(':'),
    num = Number(arg)
  if (key !== 'mute' && key !== 'fullscreen') sound.play('select')
  const before = screen
  switch (key) {
    case 'fullscreen':
      if (document.fullscreenElement) void document.exitFullscreen()
      else
        void document.documentElement
          .requestFullscreen()
          .catch(() => toast(t('当前浏览器不支持全屏', 'Fullscreen unavailable')))
      return
    case 'lang':
      L.lang = L.lang ? 0 : 1
      break
    case 'mute':
    case 'assist':
    case 'reduce':
    case 'ghost':
      L[key] = !L[key]
      sound.apply()
      break
    case 'back':
      goBack()
      return
    case 'quick':
      enter(stage({ ...plan, index: 0 }), {}, 'home')
      return
    case 'tour': {
      const idx = L.stars.findIndex((x) => !x)
      plan.event = idx < 0 ? 11 : idx
      show('tour')
      return
    }
    case 'event':
      plan.event = num
      break
    case 'daily':
    case 'select':
    case 'log':
    case 'dock':
      show(key)
      return
    case 'prefs':
    case 'controls':
      if (!['prefs', 'controls'].includes(before)) backTo = before
      show(key)
      return
    case 'level':
      L.level = (L.level + 1) % 3
      break
    case 'quality':
      L.quality = (L.quality + 1) % 3
      autoQuality = L.quality
      slow = 0
      if (world) world.quality = autoQuality
      break
    case 'camera':
      switchCamera()
      return
    case 'track':
      plan.index = num
      break
    case 'mode':
      plan.mode = arg as Mode
      if (arg === 'cut') plan.laps = 3
      if (arg === 'weave') plan.laps = Math.max(plan.laps, 2)
      break
    case 'reverse':
      plan.reverse = !plan.reverse
      break
    case 'laps': {
      const min = plan.mode === 'weave' || plan.mode === 'cut' ? 2 : 1,
        max = plan.mode === 'cut' ? 4 : 5
      plan.laps = plan.laps >= max ? min : plan.laps + 1
      break
    }
    case 'hull':
      L.hull = num
      break
    case 'prev-hull':
    case 'next-hull':
      L.hull = (L.hull + (key === 'prev-hull' ? 3 : 1)) % 4
      break
    case 'paint':
      L.paint = num
      break
    case 'random':
      plan.index = -1
      plan.seed = 1 + Math.floor(Math.random() * 99999998)
      break
    case 'seed': {
      const value = (document.getElementById('route') as HTMLInputElement).value.trim()
      if (!/^\d{1,8}$/.test(value) || !Number(value)) {
        toast(t('请输入 1 至 8 位正整数', 'Enter 1–8 digits above zero'))
        return
      }
      plan.index = -1
      plan.seed = Number(value)
      break
    }
    case 'open-relay': {
      const input = document.createElement('input')
      input.type = 'file'
      input.accept = '.wbr,application/json'
      input.onchange = async () => {
        const file = input.files?.[0]
        if (!file) return
        try {
          if (file.size > MAX_BYTES) throw new Error('File too large')
          const relay = decodeRelay(await file.text())
          if (screen === 'select') {
            enter(relay.spec, { ...relay.setup, paint: L.paint }, 'select', relay)
            toast(t('挑战目标 ', 'Target ') + timer(relay.time))
          }
        } catch {
          toast(t('无法还原这份挑战，请选择完整的 .wbr 文件。', 'Use a complete Wakebraid .wbr file.'))
        }
      }
      input.click()
      return
    }
    case 'share-relay': {
      const a = document.createElement('a')
      a.download = 'Wakebraid-' + game.circuit.spec.code + '-' + Math.round(game.me.finish * 100) + '.wbr'
      a.href = URL.createObjectURL(new Blob([encodeRelay(game)], { type: 'application/octet-stream' }))
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 5000)
      return
    }
    case 'select-go':
      enter({ ...stage(plan), reverse: plan.reverse }, { mode: plan.mode, laps: plan.laps }, 'select')
      return
    case 'tour-go':
      eventStart()
      return
    case 'daily-go':
      enter(createCourse(dateKey()), { mode: 'clock', daily: true, hull: 0, assist: true }, 'daily')
      return
    case 'pause':
      pause()
      return
    case 'resume':
      resume()
      return
    case 'retry':
      enter(game.circuit.spec, game.setup, source, challenge)
      return
    case 'quit':
      leave()
      return
    case 'next':
      plan.event++
      eventStart()
      return
    case 'replay':
      angle = 3
      replayTime = 0
      replayOn = true
      rate = 1
      show('replay')
      return
    case 'record-shot':
      shareStill()
      return
    case 'pause-tape':
      if (replayTime >= game.time && !replayOn) replayTime = 0
      replayOn = !replayOn
      ui.querySelector('[data-action="pause-tape"]')!.innerHTML = icon(replayOn ? 'pause' : 'play2')
      return
    case 'rate':
      rate = rate === 2 ? 0.25 : rate * 2
      ui.querySelector('[data-action="rate"]')!.textContent = rate + '×'
      return
    case 'angle':
      angle = (angle + 1) % 5
      return
    default:
      return
  }
  save()
  redraw()
}
ui.addEventListener('click', (e) => {
  const el = (e.target as Element).closest('button')
  if (!el || !el.dataset.action || el.disabled) return
  if (screen === 'race') el.blur()
  act(el.dataset.action)
})
ui.addEventListener('input', (e) => {
  const el = e.target as HTMLInputElement
  if (el.id === 'timeline') replayTime = (Number(el.value) / 1000) * game.time
  const k = el.dataset.volume
  if (k === 'sound' || k === 'music') {
    L[k] = Number(el.value)
    el.nextElementSibling!.textContent = el.value
    sound.apply()
    save()
  }
})
window.addEventListener('pointerdown', () => sound.arm(), { passive: true })
ui.addEventListener('pointerdown', (e) => {
  const target = e.target as HTMLElement
  const pad = target.closest<HTMLElement>('[data-pad]')
  if (pad && screen === 'race') {
    e.preventDefault()
    touches.set(e.pointerId, pad.dataset.pad!)
    pad.setPointerCapture(e.pointerId)
    pad.classList.add('held')
  }
  if (target.closest('.dragzone') && dock) {
    drag = { x: e.clientX, y: e.clientY }
    dock.spin = false
    target.setPointerCapture(e.pointerId)
  }
})
ui.addEventListener('pointermove', (e) => {
  if (!drag || !dock) return
  dock.angle -= (e.clientX - drag.x) * 0.009
  dock.lift = clamp(dock.lift + (e.clientY - drag.y) * 0.006, 0.07, 1.17)
  drag = { x: e.clientX, y: e.clientY }
})
ui.addEventListener(
  'wheel',
  (e) => {
    if (dock) {
      e.preventDefault()
      dock.zoom = clamp(dock.zoom + e.deltaY * 0.00065, 0.79, 1.55)
    }
  },
  { passive: false },
)
for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  window.addEventListener(event, (e) => {
    drag = null
    const p = e as PointerEvent
    const tag = touches.get(p.pointerId)
    touches.delete(p.pointerId)
    if (tag) ui.querySelector('[data-pad="' + tag + '"]')?.classList.remove('held')
  })
}
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.altKey || e.metaKey) return
  sound.arm()
  if (e.code === 'Escape') {
    if (!e.repeat) goBack()
    return
  }
  if (e.target instanceof HTMLInputElement) {
    if (e.code === 'Enter' && e.target.id === 'route') act('seed')
    return
  }
  if (screen === 'race') {
    if (
      ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'ShiftLeft', 'ShiftRight'].includes(
        e.code,
      )
    )
      e.preventDefault()
    if (e.repeat) return
    if (e.code === 'KeyP') {
      pause()
      return
    }
    if (e.code === 'KeyC') {
      switchCamera()
      return
    }
    keys.add(e.code)
  } else if (!e.repeat) {
    if (screen === 'paused' && e.code === 'KeyP') resume()
    else if (screen === 'replay' && e.code === 'Space') {
      e.preventDefault()
      act('pause-tape')
    } else if (screen === 'dock' && e.code.startsWith('Arrow'))
      act(e.code === 'ArrowRight' ? 'next-hull' : 'prev-hull')
    else if (screen === 'home' && e.code === 'Enter' && !(e.target instanceof HTMLButtonElement))
      act('quick')
  }
})
window.addEventListener('keyup', (e) => keys.delete(e.code))
window.addEventListener('blur', () => {
  clearInput()
  pause()
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    pause()
    sound.hide()
  } else {
    sound.arm()
    prevTime = performance.now()
  }
})
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault()
  pause()
  toast(t('绘图设备正在恢复', 'Recovering graphics device'))
})
canvas.addEventListener('webglcontextrestored', () => {
  if (world) world.draw(display!, game, game.time, L.camera, L.reduce)
})
const control = { steer: 0, surge: false, brake: false, carve: false }
let gpPause = false
function input() {
  const pad = navigator.getGamepads?.()?.find((p) => p?.connected)
  const pressed = (n: number) => !!pad?.buttons[n]?.pressed
  const touch = (name: string) => Array.from(touches.values()).includes(name)
  const key = (...names: string[]) => names.some((k) => keys.has(k))
  const axis = pad?.axes[0] ?? 0
  control.steer = clamp(
    Number(key('KeyD', 'ArrowRight') || touch('right') || pressed(15)) -
      Number(key('KeyA', 'ArrowLeft') || touch('left') || pressed(14)) +
      (Math.abs(axis) > 0.14 ? axis : 0),
    -1,
    1,
  )
  control.brake = key('KeyS', 'ArrowDown') || touch('brake') || pressed(1) || pressed(6)
  control.surge = key('Space', 'KeyW', 'ArrowUp') || touch('surge') || pressed(0) || pressed(7)
  control.carve = key('ShiftLeft', 'ShiftRight') || touch('carve') || pressed(2)
  if (pressed(9) && !gpPause) {
    if (screen === 'race') pause()
    else if (screen === 'paused') resume()
  }
  gpPause = pressed(9)
}
function racing(dt: number) {
  if (!world || !display) return
  if (dt > 0.04) slow++
  else slow = Math.max(0, slow - 1)
  if (slow > 49 && autoQuality > 0) {
    slow = 0
    autoQuality--
    world.quality = autoQuality
    toast(t('已自动降低本场画质', 'Graphics lowered for this race'))
  }
  display.fit(autoQuality)
  if (countdown > 0) {
    countdown = Math.max(0, countdown - dt)
    const k = Math.ceil(countdown)
    if (tickLeft !== k && k <= 3) {
      sound.play(k ? 'tick' : 'go')
      tickLeft = k
    }
  } else {
    carry += dt
    while (carry >= STEP && !game.ended) {
      game.step(control)
      carry -= STEP
    }
    for (const cue of game.cues) {
      hud.cue(cue)
      sound.play(cue.kind)
    }
    game.cues.length = 0
  }
  world.draw(
    display,
    game,
    countdown ? -countdown : game.time,
    L.camera,
    L.reduce,
    L.reduce ? 0 : countdown / 3.7,
  )
  hud.draw(world, countdown)
  if (game.ended) closeRace()
}
function frame(stamp: number) {
  const dt = clamp((stamp - prevTime) * 0.001, 0, 0.12)
  time += dt
  prevTime = stamp
  if (screen === 'race' || screen === 'paused') input()
  if (screen === 'race') racing(dt)
  else if (screen === 'dock' && display && dock) {
    display.fit(L.quality)
    dock.draw(display, time, dt)
  } else if (screen === 'replay' && display && world) {
    display.fit(autoQuality)
    if (replayOn) replayTime = Math.min(game.time, replayTime + dt * rate)
    if (replayOn && replayTime >= game.time) act('pause-tape')
    world.draw(display, game, replayTime, angle, L.reduce, 0, true)
    document.getElementById('time')!.textContent = timer(replayTime)
    ;(document.getElementById('timeline') as HTMLInputElement).value = String(
      Math.round((replayTime / game.time) * 1000),
    )
  }
  const live = screen === 'race' || (screen === 'replay' && replayOn)
  sound.update(
    live,
    live ? game.me.speed : 0,
    live && game.me.boost > 0,
    live && game.me.linked > 0,
    live && game.me.lap > 0,
  )
  requestAnimationFrame(frame)
}
redraw()
requestAnimationFrame(frame)
