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
if (await page.locator('.onboarding').isVisible()) {
  await page.getByLabel('Как вас зовут').fill('Пуши')
  await page.getByRole('button', { name: 'Далее' }).click()
  await page.getByRole('button', { name: 'Начать' }).click()
  await page.waitForTimeout(300)
}

await page.locator('.tab').nth(4).click()
await page.locator('.list-row', { hasText: 'Напоминания' }).click()
await page.waitForTimeout(400)

const cardTitle = await page.locator('.card-title', { hasText: 'Пуши на телефон' }).count()
console.log('карточка пушей:', cardTitle)
const buttonText = await page.getByRole('button', { name: /Включить пуши|Подключаем/ }).textContent().catch(() => 'нет кнопки')
console.log('кнопка:', buttonText?.trim())
await page.screenshot({ path: path.join(SHOTS, 'push-01-card.png') })

await page.getByRole('button', { name: /Включить пуши/ }).click()
await page.waitForTimeout(4000)
const status = await page.locator('.banner').textContent().catch(() => 'нет статуса')
console.log('после нажатия:', status?.trim())
console.log('поддержка PushManager:', await page.evaluate(() => 'PushManager' in window))
await page.screenshot({ path: path.join(SHOTS, 'push-02-status.png') })

console.log('problems:', problems.length ? JSON.stringify(problems) : 'none')
await browser.close()
