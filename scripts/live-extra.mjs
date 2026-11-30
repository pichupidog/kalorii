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
  state.settings.theme = 'dark'
  const today = new Date()
  const iso = (date) => date.toISOString().slice(0, 10)
  state.sleeps = [
    { id: 'z1', date: iso(today), bedTime: '23:40', wakeTime: '07:10', minutes: 450, kind: 'night', quality: 4, feeling: 'good', energy: 7, note: '', createdAt: Date.now() - 90000 },
    { id: 'z2', date: iso(today), bedTime: '14:00', wakeTime: '16:20', minutes: 140, kind: 'day', quality: 4, feeling: 'good', energy: 8, note: '', createdAt: Date.now() - 50000 },
  ]
  localStorage.setItem(key, JSON.stringify(state))
})
await page.reload({ waitUntil: 'networkidle' })
await page.waitForTimeout(400)

await page.locator('.tab').nth(1).click()
await page.waitForTimeout(350)
const bars = await page.evaluate(() => {
  const result = []
  for (const group of document.querySelectorAll('svg g')) {
    const night = group.querySelector('.chart-bar--sleep')
    const day = group.querySelector('.chart-bar--sleep-day')
    if (night && day) result.push({ nightY: Number(night.getAttribute('y')), dayY: Number(day.getAttribute('y')) })
  }
  return result
})
console.log('дневной под ночным:', bars.length > 0 && bars[0].dayY > bars[0].nightY)
await page.screenshot({ path: path.join(SHOTS, 'live-15-chart.png') })

await page.locator('.tab').nth(4).click()
await page.waitForTimeout(300)
console.log('первая строка:', (await page.locator('.list-title').first().textContent())?.trim())
await page.locator('.screen .list-row').first().click()
await page.waitForTimeout(350)
const titleBox = await page.locator('.sheet-title').boundingBox()
console.log('заголовок высота:', Math.round(titleBox?.height ?? 0))
console.log('подменю:', JSON.stringify((await page.locator('.sheet-body .list-title').allTextContents()).map((t) => t.trim())))
await page.locator('.sheet-body .list-row').first().click()
await page.waitForTimeout(350)
console.log(
  'время:',
  JSON.stringify(await page.locator('.settings-time').evaluateAll((nodes) => nodes.map((n) => n.value))),
)
const geo = await page.locator('.settings-time').evaluateAll((nodes) =>
  nodes.map((n) => Math.round(n.getBoundingClientRect().y)),
)
console.log('поля на разных строках:', geo.length === 2 && geo[0] !== geo[1])
await page.screenshot({ path: path.join(SHOTS, 'live-16-extra-dark.png') })
await page.locator('.sheet-head .link-btn--strong').click()
await page.waitForTimeout(250)
console.log('версия:', (await page.locator('.about-meta').textContent())?.trim())
console.log('problems:', problems.length ? JSON.stringify(problems) : 'none')

await browser.close()
