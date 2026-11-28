import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright-core'

const ROOT = path.resolve('dist')
const SHOTS = path.resolve('shots')
const PORT = 4179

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

const iso = (offset) => {
  const date = new Date()
  date.setDate(date.getDate() - offset)
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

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

const shot = async (name) => {
  await page.waitForTimeout(300)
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
await page.getByLabel('Как вас зовут').fill('Тело')
await page.getByRole('button', { name: 'Далее' }).click()
await page.getByRole('button', { name: 'Начать' }).click()
await page.waitForTimeout(300)

console.log('вкладки:', JSON.stringify(await page.locator('.tab-label').allTextContents()))

await page.locator('.tab').nth(2).click()
await shot('body-01-weight')

const segment = page.locator('.screen > .segmented button')
console.log('переключатель:', JSON.stringify(await segment.allTextContents()))

await step('перейти к обхватам', async () => {
  await segment.nth(1).click()
})
await shot('body-02-empty')

await step('открыть замер', async () => {
  await page.locator('.screen-head .link-btn--strong').click()
})
await shot('body-03-sheet')

await step('заполнить первый замер (вчера)', async () => {
  await page.locator('.input[type=date]').fill(iso(1))
  const inputs = page.locator('.measure-grid .field input')
  await inputs.nth(0).fill('104')
  await inputs.nth(1).fill('82')
  await inputs.nth(2).fill('98')
  await inputs.nth(3).fill('35')
})
await shot('body-04-filled')

await step('сохранить', async () => {
  await page.locator('.sheet-body .btn-primary').click()
})
await page.waitForTimeout(250)
console.log('значения на фигуре:', JSON.stringify(await page.locator('.body-value').allTextContents()))
await shot('body-05-figure')

await step('второй замер (сегодня, только талия)', async () => {
  await page.locator('.screen-head .link-btn--strong').click()
  await page.locator('.measure-grid .field input').nth(1).fill('80')
  await page.locator('.sheet-body .btn-primary').click()
})
await page.waitForTimeout(250)
console.log('значения на фигуре:', JSON.stringify(await page.locator('.body-value').allTextContents()))
console.log('дельты:', JSON.stringify(await page.locator('.delta-chip').allTextContents()))
await shot('body-06-delta')

await step('правка сегодняшнего замера', async () => {
  await page.locator('.measure-row').first().click()
  await page.locator('.measure-grid .field input').nth(3).fill('36')
  await page.locator('.sheet-body .btn-primary').click()
})
await page.waitForTimeout(250)
console.log('после правки:', JSON.stringify(await page.locator('.body-value').allTextContents()))
console.log('история:', JSON.stringify(await page.locator('.measure-row-values').allTextContents()))
await shot('body-07-history')

await step('удалить последний замер', async () => {
  await page.locator('.measure-row').first().click()
  await page.locator('.sheet-head .link-btn--danger').click()
})
await page.waitForTimeout(250)
console.log('после удаления записей:', await page.locator('.measure-row').count())
await shot('body-08-after-delete')

const persisted = await page.evaluate(() => {
  const state = JSON.parse(localStorage.getItem('calorie-app.v1'))
  return { measures: state.measures, version: state.version }
})
console.log('в хранилище:', JSON.stringify(persisted))

const overflow = await page.evaluate(
  () => document.documentElement.scrollWidth > window.innerWidth + 1,
)
console.log('overflow:', overflow)

await step('тёмная тема', async () => {
  await page.evaluate(() => {
    const key = 'calorie-app.v1'
    const state = JSON.parse(localStorage.getItem(key))
    state.settings.theme = 'dark'
    localStorage.setItem(key, JSON.stringify(state))
  })
  await page.reload({ waitUntil: 'networkidle' })
  await page.locator('.tab').nth(2).click()
  await page.locator('.screen > .segmented button').nth(1).click()
})
await shot('body-09-dark')

console.log('problems:', problems.length ? JSON.stringify(problems, null, 1) : 'none')

await browser.close()
server.close()
