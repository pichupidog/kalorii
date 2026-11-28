import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright-core'

const ROOT = path.resolve('dist')
const PORT = 4175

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
  locale: 'ru-RU',
  timezoneId: 'Europe/Moscow',
})
const page = await context.newPage()
const problems = []
page.on('pageerror', (error) => problems.push(error.message))

await page.goto(base, { waitUntil: 'networkidle' })

const swState = await page.evaluate(async () => {
  if (!('serviceWorker' in navigator)) return { supported: false }
  const registration = await navigator.serviceWorker.ready
  return {
    supported: true,
    scope: registration.scope,
    active: Boolean(registration.active),
    script: registration.active?.scriptURL ?? null,
  }
})
console.log('service worker:', JSON.stringify(swState))

const manifest = await page.evaluate(async () => {
  const response = await fetch('./manifest.webmanifest')
  const data = await response.json()
  return { status: response.status, name: data.name, display: data.display, icons: data.icons.length }
})
console.log('manifest:', JSON.stringify(manifest))

const iconStatus = await page.evaluate(async () => {
  const list = ['./icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png']
  const results = {}
  for (const url of list) {
    const response = await fetch(url)
    results[url] = response.status
  }
  return results
})
console.log('icons:', JSON.stringify(iconStatus))

// Даём service worker встать в управление и прогреваем кэш
await page.reload({ waitUntil: 'networkidle' })
const controlled = await page.evaluate(() => Boolean(navigator.serviceWorker.controller))
console.log('controlled by sw:', controlled)

// Проходим онбординг, чтобы данные точно были
await page.getByLabel('Как вас зовут').fill('Офлайн')
await page.getByRole('button', { name: 'Далее' }).click()
await page.getByRole('button', { name: 'Начать' }).click()
await page.waitForTimeout(400)

// Офлайн-перезагрузка
await context.setOffline(true)
await page.reload({ waitUntil: 'domcontentloaded' }).catch((error) => console.log('reload warn:', error.message))
await page.waitForTimeout(800)

const offline = await page.evaluate(() => ({
  tabbar: Boolean(document.querySelector('.tabbar')),
  ring: Boolean(document.querySelector('.ring-value')),
  kcal: document.querySelector('.ring-value')?.textContent ?? null,
  title: document.title,
  online: navigator.onLine,
}))
console.log('offline render:', JSON.stringify(offline))
await page.screenshot({ path: path.resolve('shots', '19-offline.png') })

await context.setOffline(false)
console.log('problems:', problems.length ? JSON.stringify(problems) : 'none')

await browser.close()
server.close()
