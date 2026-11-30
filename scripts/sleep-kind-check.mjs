import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright-core'

const ROOT = path.resolve('dist')
const SHOTS = path.resolve('shots')
const PORT = 4184

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
}

const server = http.createServer((req, res) => {
  let urlPath = decodeURIComponent((req.url ?? '/').split('?')[0])
  if (urlPath === '/' || urlPath === '') urlPath = '/index.html'
  const file = path.join(ROOT, urlPath)
  if (!file.startsWith(ROOT)) {
    res.writeHead(403)
    res.end()
    return
  }
  fs.readFile(file, (error, data) => {
    if (error) {
      res.writeHead(404)
      res.end('not found')
      return
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] ?? 'application/octet-stream' })
    res.end(data)
  })
})

await new Promise((resolve) => server.listen(PORT, '127.0.0.1', resolve))
const base = `http://127.0.0.1:${PORT}/`

const browser = await chromium.launch({ channel: 'chrome', headless: true })
const context = await browser.newContext({
  viewport: { width: 393, height: 852 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'ru-RU',
  timezoneId: 'Europe/Moscow',
})
const page = await context.newPage()
const problems = []
page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`))
page.on('console', (message) => {
  if (message.type() === 'error') problems.push(`console: ${message.text()}`)
})

const shot = async (name) => {
  await page.waitForTimeout(320)
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`) })
  console.log('shot:', name)
}

const step = async (label, fn) => {
  try {
    await fn()
    console.log('ok:', label)
  } catch (error) {
    problems.push(`step "${label}": ${error.message.split('\n')[0]}`)
    console.log('FAIL:', label, '—', error.message.split('\n')[0])
  }
}

await page.goto(base, { waitUntil: 'networkidle' })
await page.getByLabel('Как вас зовут').fill('Сон')
await page.getByRole('button', { name: 'Далее' }).click()
await page.getByRole('button', { name: 'Начать' }).click()
await page.waitForTimeout(300)

await step('подготовить сны', async () => {
  await page.evaluate(() => {
    const key = 'calorie-app.v1'
    const state = JSON.parse(localStorage.getItem(key))
    const today = new Date()
    const iso = (date) => date.toISOString().slice(0, 10)
    const yesterday = new Date(today.getTime() - 86_400_000)
    const dayBefore = new Date(today.getTime() - 2 * 86_400_000)
    state.sleeps = [
      { id: 'n1', date: iso(yesterday), bedTime: '23:30', wakeTime: '07:00', minutes: 450, kind: 'night', quality: 4, feeling: 'good', energy: 7, note: '', createdAt: Date.now() - 200000 },
      { id: 'n2', date: iso(today), bedTime: '23:40', wakeTime: '07:10', minutes: 450, kind: 'night', quality: 3, feeling: 'neutral', energy: 6, note: '', createdAt: Date.now() - 100000 },
      { id: 'd1', date: iso(today), bedTime: '14:00', wakeTime: '15:20', minutes: 80, kind: 'day', quality: 4, feeling: 'good', energy: 8, note: '', createdAt: Date.now() - 50000 },
      { id: 'd2', date: iso(dayBefore), bedTime: '15:30', wakeTime: '16:10', minutes: 40, kind: 'day', quality: 3, feeling: 'neutral', energy: 6, note: '', createdAt: Date.now() - 300000 },
    ]
    localStorage.setItem(key, JSON.stringify(state))
  })
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForTimeout(400)
})

await page.locator('.tab').nth(1).click()
await page.waitForTimeout(400)

console.log('легенда:', JSON.stringify((await page.locator('.chart-legend .legend-item').allTextContents()).map((t) => t.trim())))
console.log('полосы дня:', await page.locator('.chart-bar--sleep').count(), '| дневные:', await page.locator('.chart-bar--sleep-day').count())
console.log('первая запись:', (await page.locator('.sleep-row-sub').first().textContent())?.trim())
console.log('герой:', (await page.locator('.sleep-pills').textContent())?.replace(/\s+/g, ' ').trim())
console.log('заметка о дневном:', (await page.locator('.form-note').first().textContent())?.replace(/\s+/g, ' ').trim())
await shot('sleep-01-chart')

await step('добавить дневной сон', async () => {
  await page.locator('.screen-head .link-btn--strong').click()
  await page.waitForTimeout(300)
  await page.locator('.time-input').first().fill('14:30')
  await page.waitForTimeout(200)
})
const activeKind = await page.locator('.sheet-body .segmented button.is-active').textContent().catch(() => 'нет')
console.log('тип подставился:', activeKind?.trim())
await shot('sleep-02-sheet')

await step('сохранить', async () => {
  await page.getByRole('button', { name: 'Добавить сон' }).click()
  await page.waitForTimeout(400)
})

const lastSaved = await page.evaluate(() => {
  const state = JSON.parse(localStorage.getItem('calorie-app.v1'))
  const item = state.sleeps[state.sleeps.length - 1]
  return { bed: item.bedTime, kind: item.kind, minutes: item.minutes }
})
console.log('сохранено:', JSON.stringify(lastSaved))

await page.locator('.tab').nth(3).click()
await page.waitForTimeout(400)
const statsLabels = (await page.locator('.sleep-stat-label').allTextContents()).map((t) => t.trim())
const statsValues = (await page.locator('.sleep-stat-value').allTextContents()).map((t) => t.trim())
console.log('статы:', JSON.stringify(statsValues))
console.log('подписи:', JSON.stringify(statsLabels))
await shot('sleep-03-stats')

await page.locator('.tab').nth(4).click()
await page.waitForTimeout(300)
const rows = (await page.locator('.list-title').allTextContents()).map((t) => t.trim())
console.log('строки в Ещё:', JSON.stringify(rows.slice(0, 4)))
console.log('подпись доп. настроек:', (await page.locator('.list-row .list-sub').first().textContent())?.trim())

await step('открыть доп. настройки и поменять границу', async () => {
  await page.locator('.list-row').first().click()
  await page.waitForTimeout(300)
  await page.locator('.time-input').nth(1).fill('12:00')
  await page.waitForTimeout(300)
})
await shot('sleep-04-extra')
const savedSleep = await page.evaluate(() => JSON.parse(localStorage.getItem('calorie-app.v1')).settings.sleep)
console.log('настройка сохранена:', JSON.stringify(savedSleep))

const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)
console.log('overflow:', overflow)
console.log('problems:', problems.length ? JSON.stringify(problems, null, 1) : 'none')

await browser.close()
server.close()
