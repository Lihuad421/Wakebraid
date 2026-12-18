import { icon, mark, two, timer, stars } from './glyphs.ts'
import { Circuit, createCourse, climates, tracks, dateKey, league, modes } from './courses.ts'
import type { Mode, Text, EventSpec, Course } from './courses.ts'
import { hulls, paints, pilots } from './race.ts'
import type { Race } from './race.ts'
import { badges, recordId } from './logbook.ts'
import type { Logbook, settle } from './logbook.ts'

export type Screen =
  | 'home'
  | 'tour'
  | 'select'
  | 'dock'
  | 'log'
  | 'daily'
  | 'controls'
  | 'prefs'
  | 'paused'
  | 'score'
  | 'replay'
  | 'loading'
  | 'race'
export interface Plan {
  index: number
  reverse: boolean
  seed: number
  mode: Mode
  laps: number
  event: number
}
export const courses = tracks.map((k) => new Circuit(k))
export const stage = (p: Plan): Course => (p.index === -1 ? createCourse(p.seed) : tracks[p.index])
export const modeIcon = { race: 'flag', clock: 'clock', cut: 'cup', weave: 'echo' }
export function button(key: string, label: string, pic = '', cls = '', more = '') {
  return `<button class="${cls}" data-action="${key}" ${more}>${pic ? icon(pic) : ''}${label}</button>`
}
export function small(key: string, pic: string, label: string, cls = '') {
  return button(key, '', pic, 'square ' + cls, `title="${label}" aria-label="${label}"`)
}
export const primary = (key: string, label: string, symbol = 'arrow') =>
  button(key, `<span>${label}</span>${icon(symbol)}`, '', 'action primary')
const map = (c: Circuit, w = 190, h = 129) => {
  const s = c.svg(w, h),
    [x, y] = s.map(c.frame(0))
  return `<svg class="map" viewBox="0 0 ${w} ${h}" fill="none"><path d="${s.path}" stroke="#101e2f" stroke-width="9"/><path d="${s.path}" stroke="currentColor" stroke-width="3.2"/><circle cx="${x}" cy="${y}" r="5" fill="var(--lime)" stroke="#132531" stroke-width="1.5"/></svg>`
}
export class Menus {
  log: Logbook
  plan: Plan
  constructor(log: Logbook, p: Plan) {
    this.log = log
    this.plan = p
  }
  t = (zh: string, en: string) => (this.log.lang ? en : zh)
  i = (txt: Text) => txt[this.log.lang]
  get difficulty() {
    return [this.t('休闲', 'Cruise'), this.t('职业', 'Pro'), this.t('精英', 'Elite')][this.log.level]
  }
  get on() {
    return this.t('开启', 'On')
  }
  get off() {
    return this.t('关闭', 'Off')
  }
  top(home = false, paused = false) {
    const { log: l, t } = this
    return `<header>${home ? `<div class="series">${mark}<strong>HYDROFOIL</strong><span>RACING SERIES</span></div>` : button('back', t('返回', 'Back'), 'back', 'back')}<div class="tools">${paused ? '' : button('lang', l.lang ? '中文' : 'EN', '', 'language')}
    ${small('mute', l.mute ? 'mute' : 'volume', t('声音', 'Sound'))}
    ${document.fullscreenEnabled ? small('fullscreen', 'expand', t('全屏', 'Fullscreen')) : ''}
    ${paused ? '' : small('prefs', 'settings', t('设置', 'Settings'))}</div></header>`
  }
  home() {
    const { t, i, log: l } = this
    const nav = (name: string, title: string, pic: string, suffix = '', primary = false) =>
      button(
        name,
        `<strong>${title}</strong>${suffix ? ' <em>' + suffix + '</em>' : ''}${icon(primary ? 'arrow' : 'right')}`,
        pic,
        'nav ' + (primary ? 'primary' : ''),
      )
    const done = l.stars.filter(Boolean).length
    return `<div class="home screen">
   <div class="keyart"></div><div class="film"></div>
   ${this.top(true)}
   <div class="front">
    <div class="wordmark"><h1>WAKE<span>BRAID</span></h1>
     <div class="submark"><b>折潮竞速</b><i></i>${icon('echo')}<span>RACING&nbsp; / &nbsp;07</span></div>
    </div>
    <nav>${nav('quick', t('即刻开赛', 'Quick race'), 'play', '', true)}
    ${nav('tour', t('世界巡回赛', 'World tour'), 'cup', two(done) + ' / 12')}
    ${nav('select', t('自定义赛事', 'Race lab'), 'flag')}
    ${nav('dock', t('艇库与涂装', 'Dry dock'), 'ship', hulls[l.hull].code)}
    ${nav('daily', t('每日航线', 'Daily run'), 'sun', 'UTC')}</nav>
   </div>
   <footer>${button('controls', t('驾驶指南', 'Pilot guide'), 'book', 'bare')}${button('log', t('航行档案', 'Logbook'), 'chart', 'bare')}
   <span class="version">WBR &nbsp; / &nbsp; 1.0</span></footer>
   <div class="caption"><div>${i(tracks[0].name)}</div><span>SB–01 &nbsp; / &nbsp; ${i(climates.bay)}</span></div>
  </div>`
  }
  title(title: string, caption: string, note = '') {
    return `<div class="heading"><div><span class="eyebrow">${caption}</span><h2>${title}</h2></div>${note}</div>`
  }
  wrap(title: string, caption: string, body: string, extra = '', note = '') {
    return `<div class="screen sub ${extra}">${this.top()}<section class="scroll"><div class="content">${this.title(title, caption, note)}${body}</div></section></div>`
  }
  modeText(m: Mode) {
    const { t } = this
    return {
      race: t('与七名对手竞速，抢先冲线。', 'Take on seven rivals. Cross the line first.'),
      clock: t('独自冲刺，挑战个人最佳幽灵艇。', 'Beat your personal ghost in clean water.'),
      weave: t(
        '第二圈起，在回声带上按加速完成织流。',
        'From lap 2, surge on your echo strip to weave a knot.',
      ),
      cut: t(
        '每圈末淘汰最后两艇，决胜圈冲线定胜负。',
        'The last two drop each lap. Sprint to win the final lap.',
      ),
    }[m]
  }
  target(e: EventSpec) {
    return e.mode === 'weave'
      ? this.t('织流 ' + e.target + ' 次', e.target + ' knots')
      : e.mode === 'clock'
        ? this.t('用时 ≤ ', 'Time ≤ ') + timer(e.target, true)
        : e.target === 1
          ? this.t('夺冠', 'Win')
          : this.t('前 ' + e.target + ' 名', 'Top ' + e.target)
  }
  tour() {
    const { t, i, plan: p, log: l } = this
    const open = (n: number) => !n || l.stars[n - 1] || l.stars[n]
    const cur = p.event,
      ev = league[cur],
      spec = tracks[ev.track]
    const cards = league
      .map((e, j) =>
        button(
          'event:' + j,
          `<span class="order">${two(j + 1)}</span><div><strong>${i(e.name)}</strong><small>${i(modes[e.mode])}</small></div>${open(j) ? stars(l.stars[j]) : icon('lock')}`,
          '',
          'event ' + (cur === j ? 'picked' : ''),
          open(j) ? '' : 'disabled',
        ),
      )
      .join('')
    const sum = l.stars.reduce((a, b) => a + b, 0)
    const note = `<div class="counter">${icon('star')} ${sum} <span>/ 36</span></div>`
    return this.wrap(
      t('世界巡回赛', 'World tour'),
      'WBR  /  GRAND TOUR',
      `<div class="duo tour-grid"><div class="events">${cards}</div>
   <article class="brief ${spec.climate}"><div class="courseTag"><span>${spec.code}</span>${i(climates[spec.climate])}</div>
    ${map(courses[ev.track], 282, 144)}<h3>${i(spec.name)}</h3>
    <div class="inline">${icon(modeIcon[ev.mode])}${i(modes[ev.mode])}<b>/</b> ${ev.laps} ${t('圈', 'laps')}</div>
    <p>${this.modeText(ev.mode)}</p><small class="tour-limit">${t('撞击护栏或障碍 3 次后最多得两星，6 次后最多一星。', 'Three rail or hazard hits limit you to two stars. Six limit you to one.')}</small>
    <div class="target"><span>${t('晋级条件', 'Qualify')}</span><b>${this.target(ev)}</b></div>
    ${primary('tour-go', t('参加比赛', 'Enter event'))}
   </article></div>`,
      'tour',
      note,
    )
  }
  option(key: string, label: string, value: string) {
    return button(key, `<span>${label}</span><b>${value} ${icon('right')}</b>`, '', 'option')
  }
  selector() {
    const { t, i, plan: p, log: l } = this
    const modesList = (['race', 'clock', 'weave', 'cut'] as Mode[])
      .map((mode) =>
        button(
          'mode:' + mode,
          i(modes[mode]),
          modeIcon[mode],
          'choice ' + (p.mode === mode ? 'picked' : ''),
        ),
      )
      .join('')
    const rows = tracks
      .map((e, j) =>
        button(
          'track:' + j,
          `<span>${e.code}</span>${map(courses[j], 146, 87)}<b>${i(e.name)}</b>`,
          '',
          'tile ' + e.climate + (p.index === j ? ' picked' : ''),
        ),
      )
      .join('')
    const selected = stage(p)
    const c = p.index === -1 ? new Circuit(selected) : courses[p.index]
    const rec = l.scores[recordId(selected.code, p.mode, p.laps, p.reverse)]
    return this.wrap(
      t('自定义赛事', 'Race lab'),
      'WBR  /  FREE PLAY',
      `<div class="duo"><div>
   <div class="tile-grid">${rows}</div>
   <div class="seedRow">${button('random', t('生成航线', 'Generate route'), 'lab', 'bare ' + (p.index === -1 ? 'hot' : ''))}
   <label><span>${t('航线码', 'Route code')}</span><input id="route" inputmode="numeric" maxlength="8" value="${p.seed}" aria-label="${t('航线码', 'Route code')}"></label>
   ${small('seed', 'arrow', t('载入', 'Load route'))}</div>
   <div class="modeRow">${modesList}</div>
   <p>${this.modeText(p.mode)}</p>
   <div class="relay">${button('open-relay', t('导入计时挑战', 'Load a challenge'), 'share', 'bare')}<small>${t('在计时赛结算页导出 .wbr 文件，交给好友追逐你的幽灵艇。', 'Export a .wbr file after a time trial. A friend can load it here to race your ghost.')}</small></div></div>
   <article class="brief ${selected.climate}"><div class="courseTag"><span>${selected.code}</span>${(c.length / 1000).toFixed(2)} KM</div>
    ${map(c, 248, 112)}<h3>${i(selected.name)}</h3>
    <small>${t('个人最佳', 'Record')} &nbsp; ${rec ? (p.mode === 'weave' ? rec.knots + t(' 次', ' knots') : timer(rec.time)) : '––'}</small>
    ${this.option('laps', t('比赛圈数', 'Laps'), String(p.laps))}
    ${this.option('reverse', t('方向', 'Direction'), p.reverse ? t('反向', 'Reverse') : t('正向', 'Forward'))}
    ${p.mode === 'clock' ? this.option('ghost', t('幽灵艇', 'Ghost'), l.ghost ? this.on : this.off) : this.option('level', t('对手', 'Rivals'), this.difficulty)}
    ${primary('select-go', t('开赛', 'Launch'))}
   </article></div>`,
    )
  }
  daily() {
    const { t, i, log: l } = this
    const seed = dateKey(),
      c = new Circuit(createCourse(seed)),
      spec = c.spec
    const rec = l.scores[recordId(spec.code, 'clock', 2)]
    return this.wrap(
      t('每日航线', 'Daily run'),
      'WBR  /  UTC',
      `<article class="brief dailyCard ${spec.climate}"><div class="courseTag"><span>${spec.code}</span>${i(climates[spec.climate])}</div>
    ${map(c, 356, 159)}
    <h3>${new Date().toISOString().slice(0, 10).replaceAll('-', ' / ')}</h3>
    <div class="inline">${icon('clock')} ${i(modes.clock)} <b> / </b> 2 ${t('圈', 'laps')} <b> / </b> ${((2 * c.length) / 1000).toFixed(2)} KM</div>
    <p>${t('每天世界时零点更换路线。所有人驾驶游隼，使用相同的航线码。成绩保存在本机。', 'A new route at midnight UTC. Everyone flies the Kestrel on the same seed. Records stay on this device.')}</p>
    <div class="target"><span>${t('今日最佳', 'Today’s best')}</span><b>${rec ? timer(rec.time) : '––'}</b></div>
    ${primary('daily-go', t('挑战今日航线', 'Race the daily'))}</article>`,
      'daily',
    )
  }
  dock() {
    const { t, i, log: l } = this
    const hull = hulls[l.hull]
    const attrs = [
      { label: t('极速', 'Speed'), v: hull.top / 77 },
      { label: t('转向', 'Handling'), v: hull.turn / 42 },
      { label: t('加速度', 'Acceleration'), v: hull.drive / 28 },
      { label: t('加力', 'Surge'), v: hull.boost / 40 },
    ]
    return `<div class="screen dock">${this.top()}<div class="dock-title">${this.title(t('艇库与涂装', 'Dry dock'), 'WBR  /  HANGAR')}</div>
   <div class="dragzone"><span>${icon('move')} ${t('拖动旋转 · 滚轮缩放', 'Drag to rotate · Scroll to zoom')}</span></div>
   <section class="spec">
    <span class="eyebrow">${hull.code} &nbsp; / &nbsp; ${i(hull.class)}</span>
    <div class="hullName">${small('prev-hull', 'left', t('上一艘', 'Previous'))}<h3>${i(hull.name)}</h3>${small('next-hull', 'right', t('下一艘', 'Next'))}</div>
    <div class="hulls">${hulls.map((h, j) => button('hull:' + j, h.code, '', j === l.hull ? 'picked' : '')).join('')}</div>
    <div class="bars">${attrs.map((a) => `<div><span>${a.label}</span><i><b style="width:${a.v * 100}%"></b></i></div>`).join('')}</div>
    <div class="paints">${paints.map(([a, b], j) => button('paint:' + j, '', '', 'paint ' + (j === l.paint ? 'picked' : ''), `aria-label="${t('涂装', 'Paint')} ${j + 1}" style="--a:${a};--b:${b}"`)).join('')}</div>
    ${primary('back', t('完成装配', 'Equip hull'), 'check')}
   </section></div>`
  }
  prefs(inRace = false) {
    const { t, log: l } = this
    const toggle = (k: 'assist' | 'reduce' | 'ghost' | 'mute', label: string) =>
      this.option(k, label, l[k] ? this.on : this.off)
    const slider = (k: 'music' | 'sound', s: string) =>
      `<label class="option slider"><span>${s}</span><input type="range" min="0" max="100" value="${l[k]}" data-volume="${k}"><b>${l[k]}</b></label>`
    return this.wrap(
      t('驾驶设置', 'Settings'),
      'WBR  /  OPTIONS',
      `<div class="options"><div>
   ${this.option('quality', t('画质', 'Graphics'), [t('流畅', 'Light'), t('均衡', 'Balanced'), t('精细', 'Ultra')][l.quality])}
   ${this.option('camera', t('跟随视角', 'Camera'), [t('追逐', 'Chase'), t('广角', 'Wide'), t('贴水', 'Surface')][l.camera])}
   ${toggle('reduce', t('减弱动效', 'Reduce motion'))}
   ${inRace ? '' : this.option('level', t('对手难度', 'Rivals'), this.difficulty)}
   ${inRace ? '' : toggle('assist', t('转向辅助', 'Steer assist'))}
   ${inRace ? '' : toggle('ghost', t('计时幽灵艇', 'Time trial ghost'))}
   </div><div>${this.option('lang', t('语言', 'Language'), t('简体中文', 'English'))}
    ${toggle('mute', t('静音', 'Mute all'))}${slider('music', t('音乐', 'Music'))}${slider('sound', t('音效', 'Effects'))}
    <p>${t('流畅模式关闭实时倒影。转向辅助会在松开方向键时减小向外侧的漂移。', 'Light mode disables water reflections. Steering assist softens outward drift when you let go.')}</p>
   </div></div>${primary('back', t('保存并返回', 'Save & return'), 'check')}`,
      'prefs',
    )
  }
  controls() {
    const { t } = this
    const entries = [
      [t('转向', 'Steer'), 'A D / ← →', 'move'],
      [t('加速', 'Surge'), 'SPACE / W', 'bolt'],
      [t('压弯', 'Carve'), 'SHIFT', 'waves'],
      [t('制动', 'Brake'), 'S / ↓', 'pause'],
      [t('视角', 'Camera'), 'C', 'camera'],
      [t('暂停', 'Pause'), 'ESC / P', 'clock'],
    ]
    const steps = [
      [
        'flag',
        t('自动推进', 'Auto throttle'),
        t(
          '沿航标航行，压弯时同时按方向键可以急转集能。蓝色箭头加速，橙色跳台起飞，金环补能。穿黄绿门，避开红色浮标和拦流板。',
          'Steer between the rails. Carve into bends for charge. Blue arrows boost, orange ramps launch, gold hoops refill. Aim for lime gates. Avoid red buoys and breakers.',
        ),
      ],
      [
        'echo',
        t('为下一圈铺路', 'Lay your line'),
        t(
          '跟住对手的蓝色尾流能充能。第二圈起，水面会显出自己上一圈的双线回声带。在带内航行可提速。',
          'Ride a blue rival trail to charge. From lap two your previous line returns as a twin ribbon. Follow the strip for extra speed.',
        ),
      ],
      [
        'bolt',
        t('加速，织流', 'Tie a knot'),
        t(
          '储能满 35 即可加速。在回声带里主动加速算一次织流，同时叠上对手尾流可得额外分数。',
          'Spend 35 charge to surge. Surge inside your own ribbon to tie a knot. Overlap a rival’s wake for bonus points.',
        ),
      ],
    ]
    return this.wrap(
      t('驾驶指南', 'Pilot guide'),
      'WBR  /  FLIGHT SCHOOL',
      `<div class="duo guide"><div>${steps.map(([ic, title, desc]) => `<article>${icon(ic)}<div><h4>${title}</h4><p>${desc}</p></div></article>`).join('')}</div><div class="keys">${entries.map(([name, key, pic]) => `<div>${icon(pic)}<b>${name}</b><kbd>${key}</kbd></div>`).join('')}<p>${t('支持屏幕按钮与标准手柄。左摇杆转向，A 加速，X 压弯，B 制动，菜单键暂停。', 'Touch buttons and standard gamepads supported. Left stick to steer, A surge, X carve, B brake, Menu pause.')}</p></div></div>`,
    )
  }
  logbook() {
    const { log: l, t, i } = this
    const rows = [
      [t('出赛', 'Starts'), l.races],
      [t('胜场', 'Wins'), l.wins],
      [t('里程', 'Distance'), (l.metres / 1000).toFixed(1) + ' km'],
      [t('极速', 'Peak'), l.speed + ' km/h'],
      [t('织流', 'Knots'), l.knots],
    ]
    return this.wrap(
      t('航行档案', 'Pilot log'),
      'WBR  /  LOCAL RECORDS',
      `<div class="stats">${rows.map(([s, n]) => `<div><small>${s}</small><strong>${n}</strong></div>`).join('')}</div>
   <div class="achieve">${badges.map((b, j) => `<div class="${l.badges.includes(b.id) ? 'lit' : ''}">${icon(l.badges.includes(b.id) ? ['flag', 'cup', 'speed', 'echo', 'waves', 'sun', 'compass', 'star'][j] : 'lock')}<div><b>${i(b.name)}</b><small>${i(b.desc)}</small></div></div>`).join('')}</div>
   <p>${t('记录保存在当前浏览器。各条赛道的成绩可在自定义赛事里查看。', 'Saved in this browser. Select a route in Race Lab to see its record.')}</p>`,
    )
  }
  pause() {
    const { t } = this
    return `<div class="curtain"><article class="dialog">${this.title(t('已暂停', 'Paused'), 'WBR  /  HOLD')}
  ${primary('resume', t('继续', 'Resume'), 'play2')}
  ${button('retry', t('重新开赛', 'Restart'), 'restart', 'action')}
  ${button('prefs', t('设置', 'Settings'), 'settings', 'action')}
  ${button('controls', t('驾驶指南', 'Pilot guide'), 'book', 'action')}
  ${button('quit', t('退出赛事', 'Leave race'), 'home', 'action')}</article></div>`
  }
  result(r: Race, out: ReturnType<typeof settle>, challengeTime = 0) {
    const { i, t } = this,
      v = r.me,
      m = r.setup.mode,
      entry = r.setup.mission
    const title = v.out
      ? t('遗憾出局', 'Eliminated')
      : entry !== undefined && !out.stars
        ? t('未达目标', 'Try again')
        : m === 'clock'
          ? timer(v.finish)
          : m === 'weave'
            ? r.knots + t(' 次织流', ' knots')
            : t('第 ' + r.rank + ' 名', 'P' + r.rank)
    const finish = entry !== undefined ? this.target(league[entry]) : i(modes[m])
    const result = v.out
      ? t('本圈被淘汰', 'Below the cut')
      : out.personal
        ? t('个人最佳', 'New record')
        : t('完赛', 'Finished')
    const stats = [
      [t('比赛用时', 'Time'), timer(v.finish || r.time)],
      [t('峰值速度', 'Top speed'), Math.round(r.peak * 3.6) + ' km/h'],
      [t('织流', 'Knots'), r.knots],
      [t('积分', 'Score'), Math.floor(v.score)],
    ]
    const replay =
      button('replay', t('回放', 'Replay'), 'camera', 'action') +
      (m === 'clock' ? button('share-relay', t('导出挑战', 'Export'), 'share', 'action') : '')
    const extra =
      entry !== undefined && entry < 11 && out.stars ? primary('next', t('下一站', 'Next event')) : ''
    const times = v.times
      .map((n, j) => `<div class="timing">LAP ${two(j + 1)}<b>${timer(n)}</b></div>`)
      .join('')
    const field = r
      .ordered()
      .map(
        (o, j) =>
          `<div class="standing ${o.id === 0 ? 'player' : ''}"><b>${two(j + 1)}</b><i style="--a:${paints[o.paint][1]}"></i> ${o.id ? pilots[o.id] : t('你', 'YOU')} <span>${o.out ? 'OUT' : o.finish ? timer(o.finish) : Math.round(Math.min(99, (o.s / r.target) * 100)) + '%'}</span></div>`,
      )
      .join('')
    return `<div class="curtain results"><div class="sheet">
   <section><span class="eyebrow">${r.circuit.spec.code} / ${i(r.circuit.spec.name)} · ${result}</span>
   <h2>${title}</h2><div class="inline">${finish}${entry !== undefined ? stars(out.stars) : ''}</div>
   <div class="stats">${stats.map(([k, x]) => `<div><small>${k}</small><strong>${x}</strong></div>`).join('')}</div>
   <div class="splits">${times}${challengeTime ? `<div class="timing">${t('挑战成绩', 'Rival')}<b>${timer(challengeTime)} · ${v.finish < challengeTime ? t('胜出', 'Beat') : v.finish === challengeTime ? t('平手', 'Tied') : t('落后', 'Behind')}</b></div>` : ''}</div>
   <div class="unlock">${out.earned.map((b) => `<span>${icon('star')} ${i(b.name)}</span>`).join('')}${out.ok ? '' : t('存储空间不足', 'Storage unavailable')}</div>
   </section>
   <div class="field">${m === 'clock' || m === 'weave' ? map(r.circuit, 254, 193) : field}</div>
   <div class="actions">${button('quit', t('返回', 'Back'), 'back', 'action')}${replay}${button('retry', t('再来一场', 'Retry'), 'restart', 'action ' + (extra ? '' : 'primary'))}${extra}</div>
  </div></div>`
  }
  replay() {
    const { t } = this
    return `<div class="video"><div class="video-top">${button('back', t('返回成绩', 'Results'), 'back', 'back')}
  <strong>${icon('camera')} REPLAY</strong>${small('record-shot', 'camera', t('保存无界面截图', 'Save clean still'))}</div><div class="transport">
  ${small('pause-tape', 'pause', t('播放或暂停', 'Play / pause'))}<span id="time"></span>
  <input id="timeline" aria-label="${t('进度', 'Timeline')}" type="range" min="0" max="1000" value="0">
  ${button('rate', '1×', '', 'square')}${button('angle', t('换视角', 'Camera'), 'camera', 'back')}</div></div>`
  }
  loading(c: Circuit) {
    const { i, t } = this
    return `<div class="loading"><div>${map(c, 312, 160)}<span class="eyebrow">${c.spec.code}</span><h3>${i(c.spec.name)}</h3><p>${t('正在准备航线…', 'Preparing circuit…')}</p></div></div>`
  }
}
