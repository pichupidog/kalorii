import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright-core'

const ROOT = path.resolve('dist')
const SHOTS = path.resolve('shots')
const PORT = 4176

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

const SEED = {
  version: 1,
  onboarded: true,
  profile: {
    name: 'Алексей',
    sex: 'male',
    age: 32,
    heightCm: 182,
    weightKg: 87.6,
    activity: 'moderate',
    goal: 'lose',
    targetWeightKg: 82,
  },
  targets: { kcal: 2450, protein: 158, fat: 79, carbs: 277, manual: false },
  foods: [],
  entries: [
    {
      id: 'e1',
      date: new Date().toISOString().slice(0, 10),
      meal: 'breakfast',
      name: 'Овсянка на молоке',
      grams: 250,
      kcal: 255,
      protein: 8,
      fat: 8,
      carbs: 35,
      foodId: null,
      createdAt: Date.now() - 1000,
    },
    {
      id: 'e2',
      date: new Date().toISOString().slice(0, 10),
      meal: 'lunch',
      name: 'Куриная грудка, варёная',
      grams: 180,
      kcal: 297,
      protein: 56,
      fat: 6,
      carbs: 0,
      foodId: null,
      createdAt: Date.now() - 500,
    },
  ],
  weights: [
    { id: 'w1', date: '2026-11-20', kg: 88.4, createdAt: Date.now() - 8 * 86400000 },
    { id: 'w2', date: '2026-11-24', kg: 88.1, createdAt: Date.now() - 4 * 86400000 },
    { id: 'w3', date: '2026-11-27', kg: 87.8, createdAt: Date.now() - 86400000 },
    { id: 'w4', date: '2026-11-28', kg: 87.6, createdAt: Date.now() },
  ],
  settings: { theme: 'system' },
}

const browser = await chromium.launch({ channel: 'chrome', headless: true })
const context = await browser.newContext({
  viewport: { width: 375, height: 667 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'ru-RU',
  timezoneId: 'Europe/Moscow',
})
await context.addInitScript((seed) => {
  localStorage.setItem('calorie-app.v1', JSON.stringify(seed))
}, SEED)

const page = await context.newPage()
const problems = []
page.on('pageerror', (error) => problems.push(error.message))

const overflow = async (label) => {
  const result = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }))
  const bad = result.scrollWidth > result.innerWidth + 1
  console.log(`${label}: ${result.scrollWidth}/${result.innerWidth} ${bad ? 'OVERFLOW' : 'ok'}`)
  return bad
}

await page.goto(base, { waitUntil: 'networkidle' })
await page.waitForTimeout(300)
await page.screenshot({ path: path.join(SHOTS, 'se-01-today.png') })
await overflow('today')

for (const [index, name] of [
  [2, 'weight'],
  [3, 'stats'],
  [4, 'settings'],
]) {
  await page.locator('.tab').nth(index).click()
  await page.waitForTimeout(280)
  await page.screenshot({ path: path.join(SHOTS, `se-0${index + 1}-${name}.png`) })
  await overflow(name)
}

await page.locator('.tab').nth(0).click()
await page.locator('.meal-add').first().click()
await page.waitForTimeout(300)
await page.screenshot({ path: path.join(SHOTS, 'se-05-add-food.png') })
await overflow('add-food')

await page.locator('.search input').fill('сыр')
await page.locator('.food-row').first().click()
await page.waitForTimeout(300)
await page.screenshot({ path: path.join(SHOTS, 'se-06-portion.png') })
await overflow('portion')

console.log('problems:', problems.length ? JSON.stringify(problems) : 'none')

await browser.close()
server.close()
