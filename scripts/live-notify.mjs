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
  acceptDownloads: true,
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
  await page.getByLabel('Как вас зовут').fill('Проверка')
  await page.getByRole('button', { name: 'Далее' }).click()
  await page.getByRole('button', { name: 'Начать' }).click()
  await page.waitForTimeout(300)
}

await page.locator('.tab').nth(4).click()
await page.locator('.list-row', { hasText: 'Напоминания' }).click()
await page.waitForTimeout(400)
console.log('диагностика:', JSON.stringify((await page.locator('.diag-row').allTextContents()).map((r) => r.replace(/\s+/g, ' ').trim())))

const [download] = await Promise.all([
  page.waitForEvent('download', { timeout: 15000 }),
  page.getByRole('button', { name: 'Скачать напоминания (.ics)' }).click(),
])
const target = path.join(SHOTS, 'live-reminders.ics')
await download.saveAs(target)
const ics = fs.readFileSync(target, 'utf8')
console.log('ics событий:', (ics.match(/BEGIN:VEVENT/g) ?? []).length)
console.log('ics ежедневных:', (ics.match(/FREQ=DAILY/g) ?? []).length)
console.log('ics недельных:', (ics.match(/FREQ=WEEKLY/g) ?? []).length)

await page.screenshot({ path: path.join(SHOTS, 'live-12-notify.png') })
await page.locator('.sheet-head .link-btn--strong').click()
await page.waitForTimeout(200)
console.log('версия:', (await page.locator('.about-meta').textContent())?.trim())
console.log('problems:', problems.length ? JSON.stringify(problems) : 'none')

await browser.close()
