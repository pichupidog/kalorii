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

console.log('вкладки:', JSON.stringify(await page.locator('.tab-label').allTextContents()))

await page.locator('.tab').nth(2).click()
await page.waitForTimeout(250)
console.log('разделы:', JSON.stringify(await page.locator('.screen > .segmented button').allTextContents()))

await page.locator('.screen > .segmented button').nth(1).click()
await page.waitForTimeout(200)

await page.locator('.screen-head .link-btn--strong').click()
await page.waitForTimeout(250)
const inputs = page.locator('.measure-grid .field input')
await inputs.nth(0).fill('104')
await inputs.nth(1).fill('82')
await inputs.nth(2).fill('98')
await inputs.nth(3).fill('35')
await page.locator('.sheet-body .btn-primary').click()
await page.waitForTimeout(350)

console.log('на схеме:', JSON.stringify(await page.locator('.body-value').allTextContents()))
await page.screenshot({ path: path.join(SHOTS, 'live-08-body.png') })

await page.locator('.tab').nth(4).click()
await page.waitForTimeout(250)
console.log('версия:', (await page.locator('.about-meta').textContent())?.trim())

console.log('problems:', problems.length ? JSON.stringify(problems) : 'none')
await browser.close()
