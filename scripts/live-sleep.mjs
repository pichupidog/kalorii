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
  return { active: Boolean(registration.active), scope: registration.scope }
})
console.log('service worker:', JSON.stringify(sw))

if (await page.locator('.onboarding').isVisible()) {
  await page.getByLabel('Как вас зовут').fill('Проверка')
  await page.getByRole('button', { name: 'Далее' }).click()
  await page.getByRole('button', { name: 'Начать' }).click()
  await page.waitForTimeout(300)
}

console.log('вкладки:', JSON.stringify(await page.locator('.tab-label').allTextContents()))

await page.locator('.tab').nth(1).click()
await page.waitForTimeout(250)
console.log('экран сна виден:', await page.locator('.screen-title').textContent())
await page.screenshot({ path: path.join(SHOTS, 'live-05-sleep.png') })

await page.locator('.screen-head .link-btn--strong').click()
await page.waitForTimeout(300)
const duration = await page.locator('.sleep-total-value').textContent()
console.log('длительность по умолчанию:', duration)
await page.screenshot({ path: path.join(SHOTS, 'live-06-sleep-form.png') })
await page.locator('.sheet-head .link-btn').first().click()

await page.locator('.tab').nth(0).click()
await page.locator('.meal-add').first().click()
await page.locator('.search input').fill('чай с сахаром')
const tea = await page.locator('.food-row').first().textContent()
console.log('чай:', tea?.replace(/\s+/g, ' ').trim())

await page.locator('.sheet-head .link-btn--strong').click()
await page.waitForTimeout(200)

await page.locator('.tab').nth(4).click()
await page.waitForTimeout(250)
console.log('версия:', (await page.locator('.about-meta').textContent())?.trim())
await page.screenshot({ path: path.join(SHOTS, 'live-07-version.png') })

console.log('problems:', problems.length ? JSON.stringify(problems) : 'none')
await browser.close()
