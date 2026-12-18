// Build a self-contained document that also works from file://.
import { build } from 'esbuild'
import { readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { fileURLToPath } from 'node:url'
process.chdir(fileURLToPath(new URL('.', import.meta.url)))
const read = (file) => readFileSync(file, 'utf8')
const data = (file, type) => 'data:' + type + ';base64,' + readFileSync(file).toString('base64')
const fonts = ['exo-2', 'jetbrains-mono']
const root = (name) => 'node_modules/@fontsource-variable/' + name + '/'
const faces = fonts
  .map(
    (name, i) =>
      '@font-face{font-family:f' +
      i +
      ';src:url(' +
      data(root(name) + 'files/' + name + '-latin-wght-normal.woff2', 'font/woff2') +
      ') format("woff2");font-weight:100 1000;font-display:swap}',
  )
  .join('\n')
const licenses = [
  'Three.js\n' + read('node_modules/three/LICENSE'),
  ...fonts.map((n) => n + '\n' + read(root(n) + 'LICENSE')),
].join('\n\n')
writeFileSync('THIRD-PARTY.txt', licenses)
const { outputFiles } = await build({
  entryPoints: ['main.ts'],
  bundle: true,
  minify: true,
  format: 'iife',
  target: 'es2022',
  write: false,
  legalComments: 'inline',
  charset: 'utf8',
  loader: { '.webp': 'dataurl', '.svg': 'dataurl' },
})
const code = outputFiles[0].text.replace(/<\/script/gi, '<\\/script')
// Keep the artwork viewable in git and embed its original WebP in the offline game.
function coverData(file) {
  const encoded = read(file.replace(/\.webp$/, '.svg')).match(/href="(data:image\/webp;base64,[^"]+)"/)
  if (!encoded) throw Error('Missing WebP artwork in ' + file)
  return encoded[1]
}
const css = read('style.css').replace(
  /url\(([-\w]+\.webp)\)/g,
  (_, file) => 'url(' + coverData(file) + ')',
)
const html = `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#061527">
<title>Wakebraid · 折潮竞速</title>
<meta name="description" content="A hydrofoil racing game where each lap lays down the next one’s wake.">
<link rel="icon" href="${data('icon.svg', 'image/svg+xml')}">
<style>${faces}\n${css}</style>
</head><body>
<main id="game"><canvas id="scene" aria-hidden="true"></canvas><div id="ui"></div></main>
<noscript>请启用 JavaScript。Please enable JavaScript.</noscript>
<!--\n${read('LICENSE')}\n${licenses.replaceAll('-->', '—>')}\n-->
<script>${code}</script></body></html>\n`
writeFileSync('index.html', html)
console.log('index.html', Math.round(Buffer.byteLength(html) / 1024), 'KiB')
if (process.argv.includes('--serve')) {
  const port = Number(process.env.PORT || 4471)
  createServer((req, res) => {
    if (!['/', '/index.html'].includes(req.url.split('?')[0])) {
      res.writeHead(404)
      res.end()
      return
    }
    res.setHeader('Content-Type', 'text/html; charset=utf-8')
    res.end(readFileSync('index.html'))
  }).listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port))
}
