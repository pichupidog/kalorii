import path from 'node:path'
import fs from 'node:fs'
import { chromium } from 'playwright-core'

const base = process.env.LIVE_URL ?? 'https://pichupidog.github.io/kalorii/'
const SHOTS = path.resolve('shots')
const profile = path.resolve('.chrome-push-profile')
fs.mkdirSync(SHOTS, { recursive: true })

const context = await chromium.launchPersistentContext(profile, {
  channel: 'chrome',
  headless: true,
  viewport: { width: 393, height: 852 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'ru-RU',
  timezoneId: 'Europe/Moscow',
  permissions: ['notifications'],
})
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

await page.getByRole('button', { name: /Включить пуши/ }).click()
await page.waitForTimeout(5000)
const status = await page.locator('.banner').textContent().catch(() => 'нет статуса')
console.log('подписка:', status?.trim())

const subscribed = await page.evaluate(async () => {
  try {
    const registration = await navigator.serviceWorker.ready
    const sub = await registration.pushManager.getSubscription()
    return sub ? { endpoint: sub.endpoint.slice(0, 40) + '…', keys: Object.keys(sub.toJSON().keys ?? {}) } : null
  } catch (error) {
    return { error: error.message }
  }
})
console.log('подписка в браузере:', JSON.stringify(subscribed))

const health = await fetch('https://194.41.112.53.sslip.io/health').then((r) => r.json())
console.log('устройств на сервере:', health.devices)

if (subscribed && !subscribed.error) {
  await page.getByRole('button', { name: 'Тест' }).click()
  await page.waitForTimeout(4000)
  console.log('тест:', (await page.locator('.banner').textContent())?.trim())
}
await page.screenshot({ path: path.join(SHOTS, 'push-03-subscribed.png') })

console.log('problems:', problems.length ? JSON.stringify(problems) : 'none')
await context.close()
