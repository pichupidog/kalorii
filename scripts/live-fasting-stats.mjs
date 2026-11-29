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

await page.locator('.fasting-card').click()
await page.waitForTimeout(300)
const tabs = await page.locator('.sheet-body > .stack > .segmented button').allTextContents()
console.log('вкладки:', JSON.stringify(tabs))

await page.locator('.sheet-body > .stack > .segmented button').nth(1).click()
await page.waitForTimeout(300)
const empty = await page.locator('.empty-title').textContent().catch(() => 'нет')
console.log('пустое состояние:', empty?.trim())

await page.evaluate(() => {
  const key = 'calorie-app.v1'
  const state = JSON.parse(localStorage.getItem(key))
  const now = Date.now()
  state.fastingSessions = [1, 2, 3].map((k) => ({
    id: `live-${k}`,
    startedAt: now - k * 86_400_000 - 16 * 3600_000,
    endedAt: now - k * 86_400_000,
    plannedMinutes: 960,
    actualMinutes: 960,
    protocol: '16:8',
  }))
  localStorage.setItem(key, JSON.stringify(state))
})
await page.reload({ waitUntil: 'networkidle' })
await page.waitForTimeout(300)
await page.locator('.fasting-card').click()
await page.waitForTimeout(300)
await page.locator('.sheet-body > .stack > .segmented button').nth(1).click()
await page.waitForTimeout(300)

console.log('статы:', JSON.stringify(await page.locator('.stat-value').allTextContents()))
console.log('серия:', JSON.stringify(await page.locator('.fasting-streak-value').allTextContents()))
console.log('циклов в списке:', await page.locator('.fasting-session').count())
await page.screenshot({ path: path.join(SHOTS, 'live-11-fasting-stats.png') })

await page.locator('.sheet-head .link-btn--strong').click()
await page.waitForTimeout(200)
await page.locator('.tab').nth(4).click()
await page.waitForTimeout(250)
console.log('версия:', (await page.locator('.about-meta').textContent())?.trim())
console.log('problems:', problems.length ? JSON.stringify(problems) : 'none')

await browser.close()
