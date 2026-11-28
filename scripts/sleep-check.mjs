import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright-core'

const ROOT = path.resolve('dist')
const SHOTS = path.resolve('shots')
const PORT = 4178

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

const lastSheet = () => page.locator('.sheet-layer').last()

await page.goto(base, { waitUntil: 'networkidle' })

await step('онбординг', async () => {
  await page.getByLabel('Как вас зовут').fill('Сон')
  await page.getByRole('button', { name: 'Далее' }).click()
  await page.getByRole('button', { name: 'Начать' }).click()
})

await step('вкладка сна', async () => {
  await page.locator('.tab').nth(1).click()
})
await shot('sleep-01-empty')

const tabs = await page.locator('.tab-label').allTextContents()
console.log('вкладки:', JSON.stringify(tabs))

await step('открыть добавление сна', async () => {
  await page.locator('.screen-head .link-btn--strong').click()
})
await shot('sleep-02-sheet')

await step('заполнить опрос', async () => {
  await page.locator('.quality-btn').nth(3).click()
  await page.locator('.chips .chip', { hasText: 'Бодрый' }).click()
  await page.locator('.range').fill('8')
  await page.locator('.field', { hasText: 'Заметка' }).locator('input').fill('Лег рано')
})

const durationInSheet = await page.locator('.sleep-total-value').textContent()
console.log('длительность в форме:', durationInSheet)
await shot('sleep-03-filled')

await step('сохранить сон', async () => {
  await lastSheet().locator('.btn-primary').click()
})
await shot('sleep-04-first')

const hero = await page.locator('.sleep-duration').textContent()
console.log('в карточке:', hero)
console.log('оценка:', await page.locator('.sleep-pill').first().textContent())

await step('второй сон (дневной)', async () => {
  await page.locator('.screen-head .link-btn--strong').click()
  await page.locator('.time-input').nth(0).fill('14:00')
  await page.locator('.time-input').nth(1).fill('15:10')
  await page.locator('.quality-btn').nth(2).click()
  await lastSheet().locator('.btn-primary').click()
})
await page.waitForTimeout(200)
console.log('записей:', await page.locator('.sleep-row').count())

await step('правка записи', async () => {
  await page.locator('.sleep-row').first().click()
  await page.locator('.range').fill('9')
  await lastSheet().locator('.btn-primary').click()
})
await page.waitForTimeout(200)
console.log('заряд после правки:', await page.locator('.sleep-row-energy').first().textContent())
await shot('sleep-05-two')

await step('статистика', async () => {
  await page.locator('.tab').nth(3).click()
})
await shot('sleep-06-stats')
const sleepStats = await page.locator('.sleep-stat-value').allTextContents()
console.log('статистика сна:', JSON.stringify(sleepStats))

await step('чай с сахаром в продуктах', async () => {
  await page.locator('.tab').nth(0).click()
  await page.locator('.meal-add').first().click()
  await page.locator('.search input').fill('чай с сахаром')
})
await shot('sleep-07-tea')
const teaText = await page.locator('.food-row').first().textContent()
console.log('продукт:', teaText?.replace(/\s+/g, ' ').trim())

await step('зелёный чай не сломан', async () => {
  await page.locator('.search input').fill('чай без сахара')
})
const plainTea = await page.locator('.food-row').first().textContent()
console.log('обычный чай:', plainTea?.replace(/\s+/g, ' ').trim())

await step('закрыть шторку', async () => {
  await page.locator('.sheet-head .link-btn--strong').click()
})

await page.reload({ waitUntil: 'networkidle' })
const persisted = await page.evaluate(() => {
  const state = JSON.parse(localStorage.getItem('calorie-app.v1'))
  return {
    sleeps: state.sleeps.length,
    tea: state.foods.some((food) => food.name === 'Чай с сахаром'),
    teaKcal: state.foods.find((food) => food.name === 'Чай с сахаром')?.kcal,
    teaCarbs: state.foods.find((food) => food.name === 'Чай с сахаром')?.carbs,
    version: JSON.parse(localStorage.getItem('calorie-app.v1')).version,
  }
})
console.log('после перезагрузки:', JSON.stringify(persisted))

const overflow = await page.evaluate(
  () => document.documentElement.scrollWidth > window.innerWidth + 1,
)
console.log('overflow:', overflow)

console.log('problems:', problems.length ? JSON.stringify(problems, null, 1) : 'none')

await browser.close()
server.close()
