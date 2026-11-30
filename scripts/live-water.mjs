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

console.log('карточка:', (await page.locator('.water-card-value').textContent())?.trim())
await page.locator('.water-card').click()
await page.waitForTimeout(400)
console.log('стаканов:', await page.locator('.water-glass').count())

await page.locator('.water-glass').nth(1).click()
await page.waitForTimeout(600)
console.log('после двух стаканов:', (await page.locator('.water-total-value').textContent())?.trim())
console.log('заполнено:', await page.locator('.water-glass.is-filled').count())
await page.screenshot({ path: path.join(SHOTS, 'live-13-water.png') })

await page.locator('.sheet-body > .stack > .segmented button').first().click()
await page.waitForTimeout(400)
console.log('числа:', (await page.locator('.water-big').textContent())?.trim())

await page.locator('.sheet-head .link-btn--strong').click()
await page.waitForTimeout(250)
console.log('карточка после:', (await page.locator('.water-card-value').textContent())?.trim())

await page.locator('.tab').nth(4).click()
await page.waitForTimeout(250)
console.log('версия:', (await page.locator('.about-meta').textContent())?.trim())
console.log('problems:', problems.length ? JSON.stringify(problems) : 'none')

await browser.close()
