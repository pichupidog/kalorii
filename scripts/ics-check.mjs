import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright-core'

const ROOT = path.resolve('dist')
const SHOTS = path.resolve('shots')
const PORT = 4182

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
  acceptDownloads: true,
})
await context.grantPermissions(['notifications'], { origin: base })
const page = await context.newPage()
const problems = []
page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`))
page.on('console', (message) => {
  if (message.type() === 'error') problems.push(`console: ${message.text()}`)
})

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
await page.getByLabel('Как вас зовут').fill('ICS')
await page.getByRole('button', { name: 'Далее' }).click()
await page.getByRole('button', { name: 'Начать' }).click()
await page.waitForTimeout(300)

await page.locator('.tab').nth(4).click()
await page.locator('.list-row', { hasText: 'Напоминания' }).click()
await page.waitForTimeout(400)

await step('диагностика видна', async () => {
  const rows = await page.locator('.diag-row').allTextContents()
  console.log('диагностика:', JSON.stringify(rows.map((r) => r.replace(/\s+/g, ' ').trim())))
})
await page.screenshot({ path: path.join(SHOTS, 'notify-01-diagnostics.png') })

await step('скачать .ics', async () => {
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 15000 }),
    page.getByRole('button', { name: 'Скачать напоминания (.ics)' }).click(),
  ])
  const target = path.join(SHOTS, 'reminders.ics')
  await download.saveAs(target)
  console.log('файл:', download.suggestedFilename())
  const text = fs.readFileSync(target, 'utf8')
  const events = (text.match(/BEGIN:VEVENT/g) ?? []).length
  console.log('событий:', events)
  console.log('ежедневные:', (text.match(/RRULE:FREQ=DAILY/g) ?? []).length)
  console.log('недельные:', (text.match(/RRULE:FREQ=WEEKLY;BYDAY=\w\w/g) ?? []).join(','))
  console.log('времена:', (text.match(/DTSTART:\d{8}T\d{6}/g) ?? []).join(' '))
  console.log('первая строка:', text.split('\r\n')[0])
  const hasAlarm = text.includes('BEGIN:VALARM')
  console.log('напоминание в событии:', hasAlarm)
})

await step('сменить время и пересобрать', async () => {
  await page.locator('.reminder-row .time-input').first().fill('09:45')
  await page.waitForTimeout(300)
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 15000 }),
    page.getByRole('button', { name: 'Скачать напоминания (.ics)' }).click(),
  ])
  const target = path.join(SHOTS, 'reminders-2.ics')
  await download.saveAs(target)
  const text = fs.readFileSync(target, 'utf8')
  console.log('новое время в файле:', text.includes('T094500'))
})

await page.screenshot({ path: path.join(SHOTS, 'notify-02-calendar.png') })
console.log('problems:', problems.length ? JSON.stringify(problems, null, 1) : 'none')

await browser.close()
server.close()
