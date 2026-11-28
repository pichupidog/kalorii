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
page.on('requestfailed', (request) => problems.push(`failed: ${request.url()} ${request.failure()?.errorText}`))

const response = await page.goto(base, { waitUntil: 'networkidle' })
console.log('status:', response?.status())
console.log('title:', await page.title())

const sw = await page.evaluate(async () => {
  if (!('serviceWorker' in navigator)) return { supported: false }
  const registration = await navigator.serviceWorker.ready
  return { supported: true, scope: registration.scope, active: Boolean(registration.active) }
})
console.log('service worker:', JSON.stringify(sw))

console.log('secure context:', await page.evaluate(() => window.isSecureContext))
console.log('manifest link:', await page.evaluate(() => document.querySelector('link[rel=manifest]')?.getAttribute('href')))
console.log('apple icon:', await page.evaluate(() => document.querySelector('link[rel=apple-touch-icon]')?.getAttribute('href')))
console.log('onboarding visible:', await page.locator('.onboarding').isVisible())

await page.screenshot({ path: path.join(SHOTS, 'live-01-onboarding.png') })

await page.getByLabel('Как вас зовут').fill('Проверка')
await page.getByRole('button', { name: 'Далее' }).click()
await page.getByRole('button', { name: 'Начать' }).click()
await page.waitForTimeout(500)
await page.screenshot({ path: path.join(SHOTS, 'live-02-today.png') })

const ringText = await page.locator('.ring-value').textContent()
const targetText = await page.locator('.ring-unit').textContent()
console.log('ring:', ringText, '|', targetText)

// Проверяем офлайн-режим на живом домене
await page.reload({ waitUntil: 'networkidle' })
await context.setOffline(true)
await page.reload({ waitUntil: 'domcontentloaded' }).catch(() => {})
await page.waitForTimeout(900)
const offline = await page.evaluate(() => ({
  tabbar: Boolean(document.querySelector('.tabbar')),
  ring: document.querySelector('.ring-value')?.textContent ?? null,
}))
console.log('offline:', JSON.stringify(offline))
await page.screenshot({ path: path.join(SHOTS, 'live-03-offline.png') })

await context.setOffline(false)
console.log('problems:', problems.length ? JSON.stringify(problems, null, 2) : 'none')

await browser.close()
