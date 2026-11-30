import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright-core'

const ROOT = path.resolve('dist')
const SHOTS = path.resolve('shots')
const PORT = 4183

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
await page.getByLabel('Как вас зовут').fill('Вода')
await page.getByRole('button', { name: 'Далее' }).click()
await page.getByRole('button', { name: 'Начать' }).click()
await page.waitForTimeout(300)

console.log('карточка воды:', (await page.locator('.water-card-value').textContent())?.trim())
await shot('water-01-card')

await step('открыть воду', async () => {
  await page.locator('.water-card').click()
})
await page.waitForTimeout(400)
console.log('стаканов на экране:', await page.locator('.water-glass').count())
console.log('режим:', (await page.locator('.sheet-body > .stack > .segmented button.is-active').textContent())?.trim())
await shot('water-02-glasses-empty')

await step('выпить три стакана', async () => {
  await page.locator('.water-glass').nth(2).click()
})
await page.waitForTimeout(600)
console.log('итог:', (await page.locator('.water-total-value').textContent())?.trim())
console.log('заполнено стаканов:', await page.locator('.water-glass.is-filled').count())
await shot('water-03-glasses-filled')

await step('добавить ещё стакан кнопкой', async () => {
  await page.getByRole('button', { name: '+ стакан' }).click()
})
await page.waitForTimeout(500)
console.log('итог:', (await page.locator('.water-total-value').textContent())?.trim())
await shot('water-04-more')

await step('переключить на числа', async () => {
  await page.locator('.sheet-body > .stack > .segmented button').first().click()
})
await page.waitForTimeout(400)
console.log('число:', (await page.locator('.water-big').textContent())?.trim())
await shot('water-05-numeric')

await step('быстрое добавление 500', async () => {
  await page.getByRole('button', { name: '+500 мл' }).click()
})
await page.waitForTimeout(400)
console.log('после +500:', (await page.locator('.water-big').textContent())?.trim())

await step('сменить цель на 2,5 л', async () => {
  await page.locator('.chips .chip').nth(2).click()
})
await page.waitForTimeout(300)
console.log('цель:', (await page.locator('.chips .chip.is-active').textContent())?.trim())
await shot('water-06-goal')

const saved = await page.evaluate(() => {
  const state = JSON.parse(localStorage.getItem('calorie-app.v1'))
  return { water: state.water, settings: state.settings.water }
})
console.log('сохранено:', JSON.stringify(saved))

const overflow = await page.evaluate(
  () => document.documentElement.scrollWidth > window.innerWidth + 1,
)
console.log('overflow:', overflow)
console.log('problems:', problems.length ? JSON.stringify(problems, null, 1) : 'none')

await browser.close()
server.close()
