import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright-core'

const ROOT = path.resolve('dist')
const SHOTS = path.resolve('shots')
const PORT = 4180

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
}

const server = http.createServer((req, res) => {
  let urlPath = decodeURIComponent((req.url ?? '/').split('?')[0])
  if (urlPath === '/' || urlPath === '') urlPath = '/index.html'
  const file = path.join(ROOT, urlPath)
  if (!file.startsWith(ROOT)) {
    res.writeHead(403)
    res.end()
    return
  }
  fs.readFile(file, (error, data) => {
    if (error) {
      res.writeHead(404)
      res.end('not found')
      return
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] ?? 'application/octet-stream' })
    res.end(data)
  })
})

await new Promise((resolve) => server.listen(PORT, '127.0.0.1', resolve))
const base = `http://127.0.0.1:${PORT}/`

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

const shot = async (name) => {
  await page.waitForTimeout(320)
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`) })
  console.log('shot:', name)
}

const step = async (label, fn) => {
  try {
    await fn()
    console.log('ok:', label)
  } catch (error) {
    problems.push(`step "${label}": ${error.message.split('\n')[0]}`)
    console.log('FAIL:', label, '—', error.message.split('\n')[0])
  }
}

await page.goto(base, { waitUntil: 'networkidle' })
await page.getByLabel('Как вас зовут').fill('Тест')
await page.getByRole('button', { name: 'Далее' }).click()
await page.getByRole('button', { name: 'Начать' }).click()
await page.waitForTimeout(300)

console.log('permission:', await page.evaluate(() => Notification.permission))

// --- Голодание ---
await step('карточка голодания на «Сегодня»', async () => {
  const title = await page.locator('.fasting-card-title').textContent()
  console.log('карточка:', title?.trim())
})
await shot('fasting-01-card')

await step('открыть экран голодания', async () => {
  await page.locator('.fasting-card').click()
})
await page.waitForTimeout(400)
console.log('режим на таймере:', (await page.locator('.fasting-mode').textContent())?.trim())
console.log('осталось:', (await page.locator('.fasting-remain').textContent())?.trim())
console.log('протоколов:', await page.locator('.fasting-protocol').count())
await shot('fasting-02-timer')

await step('выбрать 18:6', async () => {
  await page.locator('.fasting-protocol').nth(2).click()
})
await page.waitForTimeout(200)
console.log(
  'активный режим:',
  (await page.locator('.fasting-protocol.is-active .fasting-protocol-label').textContent())?.trim(),
)

await step('начало окна 14:00', async () => {
  await page.locator('.card', { hasText: 'Начало окна еды' }).getByRole('button', { name: '14:00' }).click()
})
await page.waitForTimeout(300)
console.log('мета:', (await page.locator('.fasting-hero-meta').textContent())?.replace(/\s+/g, ' ').trim())
await shot('fasting-03-protocols')

await step('прокрутить к обучению', async () => {
  await page.locator('text=Что это такое').scrollIntoViewIfNeeded()
})
await shot('fasting-04-education')

await step('закрыть голодание', async () => {
  await page.locator('.sheet-head .link-btn--strong').click()
})
await page.waitForTimeout(300)
console.log('карточка после:', (await page.locator('.fasting-card-title').textContent())?.trim())

// --- Напоминания ---
await step('открыть настройки', async () => {
  await page.locator('.tab').nth(4).click()
})
await step('открыть напоминания', async () => {
  await page.locator('.list-row', { hasText: 'Напоминания' }).click()
})
await page.waitForTimeout(300)
console.log('напоминаний:', await page.locator('.reminder-row').count())
const times = await page.locator('.reminder-row .time-input').evaluateAll((nodes) =>
  nodes.map((node) => node.value),
)
console.log('время по умолчанию:', JSON.stringify(times))
await shot('reminders-01-list')

await step('проверка уведомления (обед)', async () => {
  await page.locator('.chips .chip', { hasText: 'Обед' }).click()
})
await page.waitForTimeout(700)
console.log('статус:', (await page.locator('.banner').textContent())?.trim())
await shot('reminders-02-debug')

await step('изменить время завтрака', async () => {
  await page.locator('.reminder-row .time-input').first().fill('08:15')
})
await page.waitForTimeout(200)

await step('выключить напоминание о перекусе', async () => {
  await page.locator('.reminder-row').nth(1).locator('.switch input').click()
})
await page.waitForTimeout(200)

await step('закрыть напоминания', async () => {
  await page.locator('.sheet-head .link-btn--strong').click()
})
await page.waitForTimeout(200)

const saved = await page.evaluate(() => {
  const state = JSON.parse(localStorage.getItem('calorie-app.v1'))
  return {
    notifications: state.settings.notifications,
    fasting: state.settings.fasting,
  }
})
console.log('сохранено:', JSON.stringify(saved))

await page.reload({ waitUntil: 'networkidle' })
const afterReload = await page.evaluate(() => {
  const state = JSON.parse(localStorage.getItem('calorie-app.v1'))
  return { breakfast: state.settings.notifications.reminders.breakfast.time, fasting: state.settings.fasting.protocol }
})
console.log('после перезагрузки:', JSON.stringify(afterReload))

const overflow = await page.evaluate(
  () => document.documentElement.scrollWidth > window.innerWidth + 1,
)
console.log('overflow:', overflow)
console.log('problems:', problems.length ? JSON.stringify(problems, null, 1) : 'none')

await browser.close()
server.close()
