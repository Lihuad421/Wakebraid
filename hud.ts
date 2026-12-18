import { ghostDelta } from './relay.ts'
import { icon, two, timer } from './glyphs.ts'
import { small } from './menus.ts'
import type { Menus } from './menus.ts'
import { paints, pilots } from './race.ts'
import type { Race, Cue } from './race.ts'
import { league, clamp, mod } from './courses.ts'
import type { Flyover } from './viewport.ts'
const get = (id: string) => document.getElementById(id)!
const set = (node: Element, s: string) => {
  if (node.textContent !== s) node.textContent = s
}
export class Instruments {
  nodes: Record<string, HTMLElement> = {}
  tags: HTMLElement[] = []
  points: SVGCircleElement[] = []
  venue: ReturnType<Race['circuit']['svg']>
  menu: Menus
  game: Race
  noticeUntil = 0
  lastLap = 0
  lastHint = -1
  constructor(game: Race, menu: Menus, ui: HTMLElement) {
    this.menu = menu
    this.game = game
    const { t, i } = menu,
      field = game.fleet
    const map = (this.venue = game.circuit.svg(186, 130, 10))
    const ev = game.setup.mission === undefined ? null : league[game.setup.mission]
    const noPosition = game.setup.mode === 'clock' || game.setup.mode === 'weave'
    const button = (value: string, name: string, ic: string) =>
      `<button aria-label="${name}" class="pad ${value}" data-pad="${value}">${icon(ic)}<span>${name}</span></button>`
    ui.innerHTML = `<div id="race" class="race">
    <div class="vignette"></div>
    <div id="flare"></div>
    <div class="hud-left">
     <div class="position"><small>${noPosition ? t('圈数', 'LAP') : t('名次', 'POS')}</small><strong id="pos">01</strong><span id="total"></span></div>
     <div class="lapline"><b id="lap">${i(game.circuit.spec.name)}</b><span id="target">${ev ? menu.target(ev) : game.circuit.spec.code}</span></div>
    </div>
    <div class="pace"><b id="elapsed">00:00.00</b><span id="split"></span></div>
    <div class="hud-right">
     ${small('camera', 'camera', t('切换视角', 'Camera'))}${small('pause', 'pause', t('暂停', 'Pause'))}
    </div>
    <div class="radar">
     <svg viewBox="0 0 186 130"><path fill="none" d="${map.path}" stroke="#001f33" stroke-width="8"/><path fill="none" d="${map.path}" stroke="#fffe" stroke-width="3"/>
      <path d="M${map.map(game.circuit.frame(0)).join(',')}l0 -7l9 0l-3 4l3 4h-9" fill="var(--lime)"/>
      ${field
        .slice()
        .reverse()
        .map(
          (v) =>
            `<circle id="point${v.id}" stroke="#0c2438" stroke-width="1.7" fill="${v.id ? paints[v.paint][1] : 'var(--lime)'}" r="${v.id ? 3.7 : 5.4}"/>`,
        )
        .join('')}
     </svg>
     <div class="radarline"><i id="progress"></i></div>
    </div>
    <div class="telemetry">
     <div class="speed"><b id="speed">000</b><em>KM/H</em></div>
     <div class="charge"><div id="power"></div></div>
     <div class="gauge-text">${icon('bolt')}<strong id="chargeN">43</strong><span id="status"></span></div>
    </div>
    <div id="center">
     <div id="signal"></div><b id="call"></b><span id="ribbon"></span>
    </div>
    <div id="pilotTags">${field
      .slice(1)
      .map((v) => `<div class="rival" style="--a:${paints[v.paint][1]}">${pilots[v.id]}</div>`)
      .join('')}</div>
    <div class="approach" id="gate"></div>
    <div id="startNo"></div>
    <div class="bottom-tip" id="hint"></div>
    <div class="touch-controls"><div>${button('left', t('左', 'Left'), 'left')}${button('right', t('右', 'Right'), 'right')}</div>
     <div>${button('brake', t('制动', 'Brake'), 'pause')}${button('carve', t('压弯', 'Carve'), 'waves')}${button('surge', t('加速', 'Surge'), 'bolt')}</div>
    </div>
   </div>`
    for (const n of ui.querySelectorAll<HTMLElement>('[id]')) this.nodes[n.id] = n
    this.tags = Array.from(ui.querySelectorAll('.rival'))
    this.points = field.map((v) => get('point' + v.id) as unknown as SVGCircleElement)
    this.updateLabels()
  }
  updateLabels() {
    const { t, i } = this.menu,
      { setup: s } = this.game
    const mission = s.mission === undefined ? null : league[s.mission]
    const n = this.nodes
    set(n.lap, i(this.game.circuit.spec.name))
    set(n.target, mission ? this.menu.target(mission) : this.game.circuit.spec.code)
    if (s.mode === 'weave')
      set(n.target, t('织流', 'Knots') + ' 0' + (mission ? ' / ' + mission.target : ''))
  }
  cue(c: Cue) {
    const { t } = this.menu
    const v = c.value,
      n = this.nodes
    const title = {
      surge: t('爆发加速', 'SURGE'),
      braid: t('回声接入', 'ECHO LINK'),
      draft: t('尾流蓄能', 'DRAFT'),
      ring: t('金环补给', 'REFILL') + '  +85',
      pad: t('推进带', 'BOOST PAD') + '  +30',
      ramp: t('飞跃', 'LIFTOFF') + '  +50',
      low: t('需要 35 能量', 'NEED 35 CHARGE'),
      lap: t('第 ' + v + ' 圈', 'LAP ' + v),
      cut: t('剩余 ' + v + ' 艘', 'CUT · ' + v + ' LEFT'),
      knot: t('织流', 'KNOT') + ' +' + v,
      buoy: t('浮标撞击', 'BUOY HIT'),
      wall: t('擦碰护栏', 'RAIL HIT'),
      miss: t('撞上拦流板', 'BREAKER HIT'),
      lock: t('穿门', 'CLEAR') + ' +100',
      beat: t('穿越浮标', 'CLEAN PASS') + ' +40',
      contact: '',
      out: '',
    }[c.kind]
    if (
      c.kind === 'contact' ||
      !title ||
      (this.noticeUntil - this.game.time > 0.7 && ['draft', 'braid', 'wall'].includes(c.kind))
    )
      return
    n.call.textContent = title
    n.call.className = c.kind
    this.noticeUntil = this.game.time + (c.kind === 'lap' ? 1.8 : c.kind === 'knot' ? 1.5 : 0.96)
    if (!this.menu.log.reduce)
      n.call.animate(
        [
          { transform: 'scale(1.2) skew(-9deg)', opacity: 0.12 },
          { transform: 'scale(1) skew(-9deg)', opacity: 1 },
        ],
        { duration: 160 },
      )
  }
  draw(world: Flyover, countdown: number) {
    const { game: g, menu, nodes: n } = this,
      v = g.me,
      c = g.circuit,
      { t } = menu,
      m = g.setup.mode,
      solo = m === 'clock' || m === 'weave'
    const lap = Math.min(v.lap + 1, g.setup.laps)
    const seconds = g.time
    const value = countdown > 0 ? String(Math.ceil(countdown)) : seconds < 0.68 ? 'GO' : ''
    set(n.startNo, value)
    n.race.classList.toggle('intro', countdown > 0.32)
    set(n.pos, two(solo ? lap : g.rank))
    set(n.total, '/ ' + two(solo ? g.setup.laps : g.fleet.length - g.knockouts))
    if (!solo) set(n.lap, t('圈数 ', 'LAP  ') + two(lap) + ' / ' + two(g.setup.laps))
    if (m === 'weave')
      set(
        n.target,
        t('织流 ', 'Knots ') +
          g.knots +
          (g.setup.mission !== undefined ? ' / ' + league[g.setup.mission].target : ''),
      )
    set(n.elapsed, timer(seconds))
    if (world.ghostTape && v.s > 1) {
      const dt = ghostDelta(world.ghostTape, v.s, g.time)
      set(n.split, 'GHOST  ' + (dt > 0 ? '+' : '') + dt.toFixed(2) + ' S')
      n.split.style.color = dt > 0 ? '#ffb7ac' : 'var(--lime)'
    } else
      set(
        n.split,
        v.times.length
          ? 'BEST  ' + timer(Math.min(...v.times))
          : g.circuit.spec.code + '   /   ' + (g.circuit.length / 1000).toFixed(2) + ' KM',
      )
    set(n.speed, String(Math.floor(v.speed * 3.6)).padStart(3, '0'))
    set(n.chargeN, two(Math.floor(v.energy)))
    n.power.style.width = v.energy + '%'
    n.progress.style.width = (mod(v.s, c.length) / c.length) * 100 + '%'
    n.race.classList.toggle('ready', v.energy >= 35)
    n.race.classList.toggle('burning', v.boost > 0)
    n.race.classList.toggle('linked', v.linked > 1)
    set(
      n.status,
      v.boost > 0
        ? t('加力中', 'SURGING')
        : v.energy >= 35
          ? t('加速就绪', 'READY')
          : t('充能中', 'CHARGING'),
    )
    set(
      n.ribbon,
      v.linked > 1
        ? t('回声带 · 加速织流', 'ECHO · SURGE TO KNOT')
        : v.linked
          ? t('尾流充能', 'DRAFT CHARGE')
          : v.carve
            ? t('压弯充能', 'CARVING')
            : v.air
              ? t('腾空', 'AIRBORNE')
              : '',
    )
    n.call.style.opacity = String(clamp((this.noticeUntil - seconds) * 4, 0, 1))
    n.flare.style.opacity = menu.log.reduce
      ? '0'
      : String(v.hit > 0 ? Math.min(1, v.hit * 4) : Math.min(1, v.boost * 3) * 0.72)
    n.flare.classList.toggle('impact', v.hit > 0)
    for (let j = 0; j < g.fleet.length; j++) {
      const boat = g.fleet[j],
        pt = this.points[j],
        [x, y] = this.venue.map(c.frame(boat.s, boat.lane))
      pt.setAttribute('cx', String(x))
      pt.setAttribute('cy', String(y))
      pt.style.display = boat.out ? 'none' : ''
      if (!j) continue
      const tag = this.tags[j - 1],
        p = world.labels[j]
      const visible = p.visible && boat.s > v.s + 2 && p.distance < 88 && countdown <= 0
      tag.hidden = !visible
      if (!visible) continue
      tag.style.left = p.x * 100 + '%'
      tag.style.top = p.y * 100 + '%'
      tag.style.opacity = String(clamp(1.6 - p.distance / 61, 0.3, 0.97))
    }
    const tip =
      countdown > 0 || seconds < 5
        ? 0
        : v.lap === 1 && seconds - v.times[0] < 5
          ? 2
          : seconds < 11
            ? 1
            : -1
    if (this.lastHint !== tip) {
      this.lastHint = tip
      set(
        n.hint,
        tip === 0
          ? matchMedia('(pointer:coarse)').matches
            ? t('自动推进 · 左右转向 · ⚡ 加速', 'Auto throttle · Steer · ⚡ Surge')
            : t(
                'A / D 转向   ·   空格加速   ·   SHIFT 压弯',
                'A / D  STEER   ·   SPACE  SURGE   ·   SHIFT  CARVE',
              )
          : tip === 1
            ? t('跟住蓝色尾流充能，避开红色浮标', 'Ride blue wakes to charge. Dodge red buoys.')
            : tip === 2
              ? t('沿双线回声带加速，完成织流', 'Surge on your twin ribbon to tie a knot.')
              : '',
      )
    }
    const upcoming = c.features.find((p) => {
      const d = mod(p.s - v.s, c.length)
      return d < 115 && d > 13
    })
    if (upcoming && countdown <= 0) {
      const d = Math.round(mod(upcoming.s - v.s, c.length))
      const side = upcoming.lane - v.lane
      const name = {
        lock: t('穿门', 'GATE'),
        buoy: t('浮标', 'BUOY'),
        pad: t('推进带', 'PAD'),
        ramp: t('跳台', 'RAMP'),
        ring: t('金环', 'RING'),
      }[upcoming.kind]
      n.gate.className = 'approach route-' + upcoming.kind
      set(n.gate, (side < -3 ? '‹ ' : '') + name + (side > 3 ? ' ›' : '') + '  ' + d + ' M')
    } else set(n.gate, '')
  }
}
