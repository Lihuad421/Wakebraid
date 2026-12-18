// An optional real-time system test against the *shipping*, offline file.
import { chromium } from 'playwright-core'
import { strict as assert } from 'node:assert'
import { readFile } from 'node:fs/promises'
const browser = await chromium.launch({ channel: process.env.BROWSER || 'chrome', headless: true })
try {
  const tab = await browser.newPage({
    locale: 'en-US',
    viewport: { width: 1100, height: 700 },
    acceptDownloads: true,
  })
  const errors = []
  tab.on('pageerror', (e) => errors.push(e.stack))
  tab.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  tab.on('request', (r) => {
    if (r.url().startsWith('http')) errors.push('External request: ' + r.url())
  })
  const click = (id) =>
    tab
      .locator('[data-action="' + id + '"]')
      .first()
      .click({ timeout: 15000 })
  await tab.goto(new URL('index.html', import.meta.url).href)
  const source = () => tab.locator('#ui').getAttribute('data-screen')
  assert.equal(await source(), 'home')
  await click('dock')
  await click('hull:1')
  await click('paint:3')
  await click('back')
  await tab.reload()
  assert.match(await tab.locator('nav').innerText(), /V–12/)
  await click('controls')
  await click('back')
  await click('select')
  await click('mode:clock')
  for (let i = 0; i < 4; i++) await click('laps')
  await click('select-go')
  await tab.locator('#race').waitFor({ timeout: 30000 })
  await tab.keyboard.press('Escape')
  assert.equal(await source(), 'paused')
  await click('resume')
  await tab.locator('#startNo').waitFor({ state: 'hidden', timeout: 60000 })
  await tab.keyboard.press('Space', { delay: 240 })
  await tab.keyboard.press('c')
  await tab.locator('.results').waitFor({ timeout: 180000 })
  console.log('Trial', await tab.locator('.sheet').innerText())
  const [tape] = await Promise.all([tab.waitForEvent('download'), click('share-relay')])
  assert.ok(tape.suggestedFilename().endsWith('.wbr'))
  const bytes = await readFile(await tape.path())
  await click('replay')
  await click('rate')
  await click('angle')
  const [still] = await Promise.all([tab.waitForEvent('download'), click('record-shot')])
  assert.ok((await readFile(await still.path())).length > 20000)
  await click('back')
  await click('quit')
  const [file] = await Promise.all([tab.waitForEvent('filechooser'), click('open-relay')])
  await file.setFiles({ name: 'race.wbr', mimeType: 'application/octet-stream', buffer: bytes })
  await tab.locator('#race').waitFor()
  await tab.locator('#split').filter({ hasText: 'GHOST' }).waitFor({ timeout: 60000 })
  await tab.keyboard.press('p')
  await click('quit')
  assert.equal(await source(), 'select')
  assert.deepEqual(errors, [])
  console.log('Offline race, audio graph, persistence, replay export and ghost challenge passed.')
} finally {
  await browser.close()
}
