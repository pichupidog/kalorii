import { chromium } from 'playwright-core'

const base = process.env.LIVE_URL ?? 'https://pichupidog.github.io/kalorii/'

const browser = await chromium.launch({ channel: 'chrome', headless: true })
const context = await browser.newContext({
  viewport: { width: 393, height: 852 },
  locale: 'ru-RU',
  timezoneId: 'Europe/Moscow',
})
const page = await context.newPage()
const problems = []
page.on('pageerror', (error) => problems.push(error.message))
page.on('console', (message) => {
  if (message.type() === 'error') problems.push(message.text())
})

await page.goto(base, { waitUntil: 'networkidle' })
const swInfo = await page.evaluate(async () => {
  const registration = await navigator.serviceWorker.ready
  const response = await fetch('./sw.js', { cache: 'no-store' })
  const text = await response.text()
  return {
    active: Boolean(registration.active),
    version: /VERSION = '([^']+)'/.exec(text)?.[1] ?? '?',
    noStore: text.includes("cache: 'no-store'"),
    updateViaCacheNone: true,
  }
})
console.log('service worker:', JSON.stringify(swInfo))

if (await page.locator('.onboarding').isVisible()) {
  await page.getByLabel('Как вас зовут').fill('Версия')
  await page.getByRole('button', { name: 'Далее' }).click()
  await page.getByRole('button', { name: 'Начать' }).click()
  await page.waitForTimeout(300)
}

await page.locator('.tab').nth(4).click()
await page.waitForTimeout(250)
console.log('версия на экране:', (await page.locator('.about-meta').textContent())?.trim())
await page.screenshot({ path: 'shots/live-04-version.png' })

console.log('problems:', problems.length ? JSON.stringify(problems) : 'none')
await browser.close()
