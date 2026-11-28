import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { chromium } from 'playwright-core'

const ROOT = path.resolve('dist')
const PORT = 4177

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

const run = (command) =>
  new Promise((resolve) => {
    const child = spawn(command, { shell: true, stdio: 'inherit', cwd: process.cwd() })
    child.on('close', (code) => resolve(code))
  })

const browser = await chromium.launch({ channel: 'chrome', headless: true })
const context = await browser.newContext({
  viewport: { width: 393, height: 852 },
  locale: 'ru-RU',
  timezoneId: 'Europe/Moscow',
})
const page = await context.newPage()
const problems = []
page.on('pageerror', (error) => problems.push(error.message))

const readBuild = async () => {
  await page.locator('.tab').nth(4).click()
  await page.waitForTimeout(200)
  return page.locator('.about-meta').textContent()
}

await page.goto(base, { waitUntil: 'networkidle' })
await page.evaluate(() => navigator.serviceWorker.ready)
console.log('sw active:', await page.evaluate(() => Boolean(navigator.serviceWorker.controller)))

await page.getByLabel('Как вас зовут').fill('Обновление')
await page.getByRole('button', { name: 'Далее' }).click()
await page.getByRole('button', { name: 'Начать' }).click()
await page.waitForTimeout(300)

const before = await readBuild()
const scriptBefore = await page.evaluate(() => document.querySelector('script[type=module]')?.src)
console.log('до обновления:', before)
console.log('бандл:', scriptBefore)

// Принудительно устареваем кеш: кладём в HTTP-кеш «старый» ответ не нужно —
// проверяем именно то, что SW берёт свежий index.html мимо кеша.
await run('npm run build')

await page.reload({ waitUntil: 'networkidle' })
const after = await readBuild()
const scriptAfter = await page.evaluate(() => document.querySelector('script[type=module]')?.src)
console.log('после обновления:', after)
console.log('бандл:', scriptAfter)

console.log('обновилось:', scriptBefore !== scriptAfter ? 'ДА' : 'НЕТ')

// Офлайн после обновления
await context.setOffline(true)
await page.reload({ waitUntil: 'domcontentloaded' }).catch(() => {})
await page.waitForTimeout(800)
console.log(
  'офлайн:',
  JSON.stringify({
    tabbar: await page.locator('.tabbar').isVisible().catch(() => false),
  }),
)
await context.setOffline(false)

console.log('problems:', problems.length ? JSON.stringify(problems) : 'none')
await browser.close()
server.close()
