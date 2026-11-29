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
await context.grantPermissions(['notifications'], { origin: base })
const page = await context.newPage()
const problems = []
page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`))
page.on('console', (message) => {
  if (message.type() === 'error') problems.push(`console: ${message.text()}`)
})

await page.goto(base, { waitUntil: 'networkidle' })
const sw = await page.evaluate(async () => {
  const registration = await navigator.serviceWorker.ready
  return { active: Boolean(registration.active) }
})
console.log('service worker:', JSON.stringify(sw))

if (await page.locator('.onboarding').isVisible()) {
  await page.getByLabel('Как вас зовут').fill('Проверка')
  await page.getByRole('button', { name: 'Далее' }).click()
  await page.getByRole('button', { name: 'Начать' }).click()
  await page.waitForTimeout(300)
}

console.log('карточка голодания:', (await page.locator('.fasting-card-title').textContent())?.trim())
await page.locator('.fasting-card').click()
await page.waitForTimeout(400)
console.log('таймер:', (await page.locator('.fasting-mode').textContent())?.trim(), (await page.locator('.fasting-remain').textContent())?.trim())
console.log('режимов:', await page.locator('.fasting-protocol').count())
await page.screenshot({ path: path.join(SHOTS, 'live-09-fasting.png') })
await page.locator('.sheet-head .link-btn--strong').click()
await page.waitForTimeout(200)

await page.locator('.tab').nth(4).click()
await page.locator('.list-row', { hasText: 'Напоминания' }).click()
await page.waitForTimeout(300)
console.log('напоминаний:', await page.locator('.reminder-row').count())
const times = await page.locator('.reminder-row .time-input').evaluateAll((nodes) => nodes.map((n) => n.value))
console.log('время:', JSON.stringify(times))
await page.locator('.chips .chip', { hasText: 'Ужин' }).click()
await page.waitForTimeout(700)
console.log('дебаг:', (await page.locator('.banner').textContent())?.trim())
await page.screenshot({ path: path.join(SHOTS, 'live-10-reminders.png') })
await page.locator('.sheet-head .link-btn--strong').click()
await page.waitForTimeout(200)

console.log('версия:', (await page.locator('.about-meta').textContent())?.trim())
console.log('problems:', problems.length ? JSON.stringify(problems) : 'none')
await browser.close()
