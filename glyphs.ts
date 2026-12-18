// 24-unit optical grid. The start mark and the intertwined wake are also used on the timing screen.
const paths: Record<string, string> = {
  play: 'M8 4 20 12 8 20z M3 4v16',
  flag: 'M4 21V4q4-3 8-.5t8-.5v11q-4 3-8 .5T4 15M9 3v10m6-9v11M4 9q4-3 8-.5t8-.5',
  cup: 'M7 3h10v5q0 7-5 7T7 8z M7 5H3q0 7 5 7m9-7h4q0 7-5 7m-4 3v5m-4 1h8',
  garage: 'M2 20V8l10-5 10 5v12h-4V10H6v10z M6 14h12 M6 18h12',
  lab: 'M6 3h12m-9 0v7L3 20q0 1 2 1h14q2 0 2-1l-6-10V3m-9 12h12',
  bolt: 'M14 2 4 14h7l-1 8 10-13h-7z',
  echo: 'M2 6c8 0 12 12 20 12M2 18C10 18 14 6 22 6M2 12q3 0 5 1m10-2q2 1 5 1',
  book: 'M12 6q-5-4-10-2v15q6-2 10 1 4-3 10-1V4q-5-2-10 2v14',
  chart: 'M4 3v17h17M8 16v-4m5 4V6m5 10V9',
  cross: 'M5 5l14 14M5 19 19 5',
  arrow: 'M4 12h16m-7-7 7 7-7 7',
  right: 'm9 5 7 7-7 7',
  left: 'm15 5-7 7 7 7',
  back: 'M20 12H4m7-7-7 7 7 7',
  volume: 'M3 9h4l6-5v16l-6-5H3z M16 8q4 4 0 8m3-11q7 7 0 14',
  mute: 'M2 9h4l6-5v16l-6-5H2z M16 9l6 6m-6 0 6-6',
  settings: 'M3 6h4m4 0h10m-18 6h10m4 0h4M3 18h4m4 0h10M7 4h4v4H7zm6 6h4v4h-4zm-6 6h4v4H7z',
  expand: 'M4 9V4h5m6 0h5v5m0 6v5h-5M9 20H4v-5',
  clock: 'M9 2h6M12 2v3m6 2 2-2 M20.5 13a8.5 8.5 0 1 1-17 0 8.5 8.5 0 1 1 17 0 M12 9v4l3 2',
  sun: 'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0 M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M19 5l-1 1',
  ship: 'm12 3 4 9 4-2 2 10-10-4-10 4 2-10 4 2z M12 10v5',
  play2: 'm6 3 14 9-14 9z',
  pause: 'M7 4h2v16H7zm8 0h2v16h-2z',
  restart: 'M4 10a8 8 0 1 1 0 5m0-12v7h7',
  camera: 'M3 7h4l2-3h6l2 3h4v13H3z M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  check: 'M4 12l5 5L20 6',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3m-4 4v3',
  star: 'm12 2 2.9 6.1 6.7 1-4.9 4.7 1.2 6.6-5.9-3.1-5.9 3.1 1.2-6.6-4.9-4.7 6.7-1z',
  loop: 'M4 9a8 8 0 0 1 15-1l2 3m0-6v6h-6M20 15a8 8 0 0 1-15 1l-2-3m0 6v-6h6',
  move: 'M4 12h16m-4-4 4 4-4 4M8 8l-4 4 4 4',
  home: 'M3 10 12 3l9 7v11h-7v-7h-4v7H3z',
  share: 'M8 8h-4v12h16V8h-4m-4 7V2M7 7l5-5 5 5',
  compass: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M8 16l2-6 6-2-2 6z',
  speed: 'M3 18a10 10 0 1 1 18 0H3zm9-4 5-5M5 9l2 2m5-5v2',
  waves: 'M2 7q2-2 5 0t5 0 5 0 5 0M2 12q2-2 5 0t5 0 5 0 5 0M2 17q2-2 5 0t5 0 5 0 5 0',
}
export function icon(n: string) {
  return (
    '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
    (paths[n] || paths.arrow) +
    '"/></svg>'
  )
}
export const mark =
  '<svg class="mark" viewBox="0 0 92 55" aria-hidden="true"><path fill="currentColor" d="M0 2h17l6 31L43 2h17L27 53H12zM32 53l11-17 5 5L74 2h17L58 53z"/></svg>'
export const two = (v: number) => String(v).padStart(2, '0')
export function timer(t: number, short = false) {
  if (!Number.isFinite(t)) return '–:––.––'
  return (
    (short ? Math.floor(t / 60) : two(Math.floor(t / 60))) +
    ':' +
    two(Math.floor(t) % 60) +
    '.' +
    two(Math.floor(t * 100) % 100)
  )
}
export const stars = (v: number) =>
  '<div class="stars">' +
  [1, 2, 3]
    .map((i) => '<span class="' + (v >= i ? 'won' : '') + '">' + icon('star') + '</span>')
    .join('') +
  '</div>'
