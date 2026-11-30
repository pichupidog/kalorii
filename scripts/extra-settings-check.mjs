import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright-core'

const ROOT = path.resolve('dist')
const SHOTS = path.resolve('shots')
const PORT = 4185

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
const problems = []

const step = async (label, fn) => {
  try {
    await fn()
    console.log('ok:', label)
  } catch (error) {
    problems.push(`step "${label}": ${error.message.split('\n')[0]}`)
    console.log('FAIL:', label, '—', error.message.split('\n')[0])
  }
}

async function makePage(width, height, dark) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'ru-RU',
    timezoneId: 'Europe/Moscow',
  })
  const page = await context.newPage()
  page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`))
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(`console: ${message.text()}`)
  })
  await page.goto(base, { waitUntil: 'networkidle' })
  if (await page.locator('.onboarding').isVisible()) {
    await page.getByLabel('Как вас зовут').fill('Тест')
    await page.getByRole('button', { name: 'Далее' }).click()
    await page.getByRole('button', { name: 'Начать' }).click()
    await page.waitForTimeout(250)
  }
  await page.evaluate(
    ({ dark }) => {
      const key = 'calorie-app.v1'
      const state = JSON.parse(localStorage.getItem(key))
      if (dark) state.settings.theme = 'dark'
      const today = new Date()
      const iso = (date) => date.toISOString().slice(0, 10)
      state.sleeps = [
        { id: 'a1', date: iso(today), bedTime: '23:40', wakeTime: '07:10', minutes: 450, kind: 'night', quality: 4, feeling: 'good', energy: 7, note: '', createdAt: Date.now() - 200000 },
        { id: 'a2', date: iso(today), bedTime: '14:00', wakeTime: '16:20', minutes: 140, kind: 'day', quality: 4, feeling: 'good', energy: 8, note: '', createdAt: Date.now() - 100000 },
        { id: 'a3', date: iso(new Date(today.getTime() - 86400000)), bedTime: '00:10', wakeTime: '07:30', minutes: 440, kind: 'night', quality: 3, feeling: 'neutral', energy: 6, note: '', createdAt: Date.now() - 86400000 },
      ]
      localStorage.setItem(key, JSON.stringify(state))
    },
    { dark },
  )
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForTimeout(350)
  return { context, page }
}

// 1. Тёмная тема: подменю настроек
{
  const { context, page } = await makePage(393, 852, true)
  await page.locator('.tab').nth(4).click()
  await page.waitForTimeout(250)
  await page.locator('.screen .list-row').first().click()
  await page.waitForTimeout(350)

  const title = page.locator('.sheet-title')
  const box = await title.boundingBox()
  console.log('заголовок:', (await title.textContent())?.trim(), '| высота:', Math.round(box?.height ?? 0))
  console.log(
    'строки подменю:',
    JSON.stringify((await page.locator('.sheet-body .list-title').allTextContents()).map((t) => t.trim())),
  )
  await page.screenshot({ path: path.join(SHOTS, 'extra-01-list-dark.png') })

  await step('открыть раздел Сон', async () => {
    await page.locator('.sheet-body .list-row').first().click()
    await page.waitForTimeout(300)
  })
  console.log('название раздела:', (await page.locator('.sheet-title').textContent())?.trim())
  console.log(
    'поля:',
    JSON.stringify(await page.locator('.settings-time').evaluateAll((nodes) => nodes.map((n) => n.value))),
  )
  const boxes = await page.locator('.settings-time').evaluateAll((nodes) =>
    nodes.map((n) => {
      const r = n.getBoundingClientRect()
      return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width) }
    }),
  )
  console.log('геометрия полей:', JSON.stringify(boxes))
  await page.screenshot({ path: path.join(SHOTS, 'extra-02-sleep-dark.png') })

  await step('поменять конец ночи', async () => {
    await page.locator('.settings-time').nth(1).fill('12:00')
    await page.waitForTimeout(300)
  })
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('calorie-app.v1')).settings.sleep)
  console.log('сохранено:', JSON.stringify(saved))

  await step('вернуться назад', async () => {
    await page.getByRole('button', { name: 'Назад' }).click()
    await page.waitForTimeout(250)
  })
  console.log('подпись после возврата:', (await page.locator('.sheet-body .list-sub').first().textContent())?.trim())
  await page.screenshot({ path: path.join(SHOTS, 'extra-03-back-dark.png') })
  await context.close()
}

// 2. Узкий экран 375: заголовок в одну строку
{
  const { context, page } = await makePage(375, 812, false)
  await page.locator('.tab').nth(4).click()
  await page.waitForTimeout(250)
  await page.locator('.screen .list-row').first().click()
  await page.waitForTimeout(350)
  const box = await page.locator('.sheet-title').boundingBox()
  console.log('375px высота заголовка:', Math.round(box?.height ?? 0), '| ширина:', Math.round(box?.width ?? 0))
  await page.screenshot({ path: path.join(SHOTS, 'extra-04-375.png') })
  await page.locator('.sheet-body .list-row').first().click()
  await page.waitForTimeout(300)
  await page.screenshot({ path: path.join(SHOTS, 'extra-05-375-sleep.png') })
  await context.close()
}

// 3. Порядок столбиков: дневной под ночным
{
  const { context, page } = await makePage(393, 852, false)
  await page.locator('.tab').nth(1).click()
  await page.waitForTimeout(350)
  const bars = await page.evaluate(() => {
    const result = []
    for (const group of document.querySelectorAll('svg g')) {
      const night = group.querySelector('.chart-bar--sleep')
      const day = group.querySelector('.chart-bar--sleep-day')
      if (night && day) {
        result.push({
          nightY: Number(night.getAttribute('y')),
          nightH: Number(night.getAttribute('height')),
          dayY: Number(day.getAttribute('y')),
          dayH: Number(day.getAttribute('height')),
        })
      }
    }
    return result
  })
  console.log('столбики:', JSON.stringify(bars))
  if (bars.length > 0) {
    const bar = bars[0]
    console.log(
      'дневной под ночным:',
      bar.dayY > bar.nightY && Math.abs(bar.nightY + bar.nightH - bar.dayY) < 3,
    )
  }
  await page.screenshot({ path: path.join(SHOTS, 'extra-06-chart.png') })
  await context.close()
}

console.log('problems:', problems.length ? JSON.stringify(problems, null, 1) : 'none')
await browser.close()
server.close()
