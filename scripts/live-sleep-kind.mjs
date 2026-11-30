import path from 'node:path'
import fs from 'node:fs'
import { chromium } from 'playwright-core'

const base = process.env.LIVE_URL ?? 'https://pichupidog.github.io/kalorii/'
const SHOTS = path.resolve('shots')
fs.mkdirSync(SHOTS, { recursive: true })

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

await page.goto(base, { waitUntil: 'networkidle' })
if (await page.locator('.onboarding').isVisible()) {
  await page.getByLabel('Как вас зовут').fill('Проверка')
  await page.getByRole('button', { name: 'Далее' }).click()
  await page.getByRole('button', { name: 'Начать' }).click()
  await page.waitForTimeout(300)
}

await page.evaluate(() => {
  const key = 'calorie-app.v1'
  const state = JSON.parse(localStorage.getItem(key))
  const today = new Date()
  const iso = (date) => date.toISOString().slice(0, 10)
  const yesterday = new Date(today.getTime() - 86_400_000)
  state.sleeps = [
    { id: 'ln1', date: iso(yesterday), bedTime: '23:20', wakeTime: '07:00', minutes: 460, kind: 'night', quality: 4, feeling: 'good', energy: 7, note: '', createdAt: Date.now() - 200000 },
    { id: 'ln2', date: iso(today), bedTime: '23:40', wakeTime: '07:10', minutes: 450, kind: 'night', quality: 3, feeling: 'neutral', energy: 6, note: '', createdAt: Date.now() - 100000 },
    { id: 'ld1', date: iso(today), bedTime: '14:00', wakeTime: '15:20', minutes: 80, kind: 'day', quality: 4, feeling: 'good', energy: 8, note: '', createdAt: Date.now() - 50000 },
  ]
  localStorage.setItem(key, JSON.stringify(state))
})
await page.reload({ waitUntil: 'networkidle' })
await page.waitForTimeout(400)

await page.locator('.tab').nth(1).click()
await page.waitForTimeout(400)
console.log('легенда:', JSON.stringify((await page.locator('.chart-legend .legend-item').allTextContents()).map((t) => t.trim())))
console.log('ночные:', await page.locator('.chart-bar--sleep').count(), 'дневные:', await page.locator('.chart-bar--sleep-day').count())
console.log('герой:', (await page.locator('.sleep-pills').textContent())?.replace(/\s+/g, ' ').trim())
await page.screenshot({ path: path.join(SHOTS, 'live-14-sleep.png') })

await page.locator('.tab').nth(3).click()
await page.waitForTimeout(350)
console.log('статы:', JSON.stringify((await page.locator('.sleep-stat-label').allTextContents()).map((t) => t.trim())))

await page.locator('.tab').nth(4).click()
await page.waitForTimeout(300)
console.log('первая строка:', (await page.locator('.list-title').first().textContent())?.trim())
await page.locator('.list-row').first().click()
await page.waitForTimeout(350)
console.log('в настройках:', (await page.locator('.time-input').evaluateAll((nodes) => nodes.map((n) => n.value))).join(' — '))
await page.locator('.sheet-head .link-btn--strong').click()
await page.waitForTimeout(200)
console.log('версия:', (await page.locator('.about-meta').textContent())?.trim())
console.log('problems:', problems.length ? JSON.stringify(problems) : 'none')

await browser.close()
