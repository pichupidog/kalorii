import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright-core'

const ROOT = path.resolve('dist')
const SHOTS = path.resolve('shots')
const PORT = 4181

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
await page.getByLabel('Как вас зовут').fill('Статистика')
await page.getByRole('button', { name: 'Далее' }).click()
await page.getByRole('button', { name: 'Начать' }).click()
await page.waitForTimeout(300)

// Окно еды открылось 2 часа назад — значит, сейчас идёт еда,
// а активный цикл должен закрыться и попасть в статистику.
await step('подготовить активный цикл', async () => {
  await page.evaluate(() => {
    const key = 'calorie-app.v1'
    const state = JSON.parse(localStorage.getItem(key))
    const start = new Date(Date.now() - 2 * 3600_000)
    const pad = (n) => String(n).padStart(2, '0')
    state.settings.fasting = {
      enabled: true,
      protocol: '16:8',
      windowStart: `${pad(start.getHours())}:${pad(start.getMinutes())}`,
      activeStart: Date.now() - 18 * 3600_000,
      activeProtocol: '16:8',
    }
    localStorage.setItem(key, JSON.stringify(state))
  })
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForTimeout(800)
})

const sessionsAfterTracker = await page.evaluate(() => {
  const state = JSON.parse(localStorage.getItem('calorie-app.v1'))
  return state.fastingSessions
})
console.log('циклы после трекера:', JSON.stringify(sessionsAfterTracker))

await step('открыть голодание', async () => {
  await page.locator('.fasting-card').click()
})
await page.waitForTimeout(300)
console.log(
  'вкладки:',
  JSON.stringify(await page.locator('.sheet-body > .stack > .segmented button').allTextContents()),
)

await step('перейти в статистику', async () => {
  await page.locator('.sheet-body > .stack > .segmented button').nth(1).click()
})
await page.waitForTimeout(300)
console.log('статы:', JSON.stringify(await page.locator('.stat-value').allTextContents()))
await shot('fasting-stats-01')

await step('добавить прошлые циклы', async () => {
  await page.evaluate(() => {
    const key = 'calorie-app.v1'
    const state = JSON.parse(localStorage.getItem(key))
    const seeds = [1, 2, 3, 4, 5, 9].map((k) => ({
      id: `seed-${k}`,
      startedAt: Date.now() - k * 86_400_000 - 17 * 3600_000,
      endedAt: Date.now() - k * 86_400_000,
      plannedMinutes: 960,
      actualMinutes: 900 + k * 20,
      protocol: '16:8',
    }))
    state.fastingSessions = [...state.fastingSessions, ...seeds]
    localStorage.setItem(key, JSON.stringify(state))
  })
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForTimeout(300)
  await page.locator('.fasting-card').click()
  await page.waitForTimeout(300)
  await page.locator('.sheet-body > .stack > .segmented button').nth(1).click()
})
await page.waitForTimeout(400)
console.log('статы:', JSON.stringify(await page.locator('.stat-value').allTextContents()))
console.log('серия:', JSON.stringify(await page.locator('.fasting-streak-value').allTextContents()))
console.log('циклы в списке:', await page.locator('.fasting-session').count())
console.log('первый цикл:', (await page.locator('.fasting-session').first().textContent())?.replace(/\s+/g, ' ').trim())
await shot('fasting-stats-02')

const overflow = await page.evaluate(
  () => document.documentElement.scrollWidth > window.innerWidth + 1,
)
console.log('overflow:', overflow)
console.log('problems:', problems.length ? JSON.stringify(problems, null, 1) : 'none')

await browser.close()
server.close()
