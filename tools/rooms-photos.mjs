// Run on a graphics machine with Chrome. One page, one scene, ten fixed views.
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright'
import { serve } from './server.mjs'

const shots = [
  ['01-street-10m-day', 'street', 0],
  ['02-street-10m-dusk', 'street', 50],
  ['03-sill-3m-day', 'near', 0],
  ['04-passing-left', 'left', 50],
  ['05-sill-3m-dusk', 'near', 50],
  ['06-passing-right', 'right', 50],
  ['07-crown-glass', 'lead', 0],
  ['08-tilted-rooflight', 'tilted', 39, 60],
  ['09-row-60m-dusk', 'row', 50],
  ['10-fronts-26m-night-30pct', 'fronts', 100]
]
const { url, close } = await serve(0, process.argv.includes('--dist'))
const dir = 'test-results/rooms', errors = []
let browser
try {
  await mkdir(dir, { recursive: true })
  browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu'] })
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 })
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  page.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()) })
  await page.goto(url + 'rooms.html?clean&lit=.30' + (process.argv.includes('--gl') ? '&backend=gl' : ''))
  const ready = async () => {
    await page.waitForSelector('canvas[data-ready],canvas[data-error]')
    if (errors.length || await page.locator('canvas[data-error]').count()) throw new Error(errors.join('\n') || await page.textContent('#message'))
  }
  await ready()
  console.log(await page.textContent('#backend'))
  for (const [name, view, evening, lit = 30] of shots) {
    await page.evaluate(({ view, evening, lit }) => {
      const f = document.querySelector('form').elements
      f.view.value = view
      f.view.dispatchEvent(new Event('change'))
      f.lit.value = lit
      f.evening.value = evening
      f.evening.dispatchEvent(new Event('input'))
    }, { view, evening, lit })
    await ready()
    const path = dir + '/' + name + '.png'
    await page.screenshot({ path })
    if (errors.length) throw new Error(errors.join('\n'))
    console.log(path)
  }
} finally {
  await browser?.close()
  close()
}
