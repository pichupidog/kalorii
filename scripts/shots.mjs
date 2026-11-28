import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright-core'

const ROOT = path.resolve('dist')
const SHOTS = path.resolve('shots')
const PORT = 4174

fs.mkdirSync(SHOTS, { recursive: true })

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
}

const server = http.createServer((req, res) => {
  let urlPath = decodeURIComponent((req.url ?? '/').split('?')[0])
  if (urlPath === '/' || urlPath === '') urlPath = '/index.html'
  const file = path.join(ROOT, urlPath)
  if (!file.startsWith(ROOT)) {
    res.writeHead(403)
    res.end('forbidden')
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
page.on('pageerror', (error) => {
  problems.push(`pageerror: ${error.message}`)
  console.log('PAGEERROR:', error.message)
})
page.on('console', (message) => {
  if (message.type() === 'error') {
    problems.push(`console: ${message.text()}`)
    console.log('CONSOLE ERROR:', message.text())
  }
})

const shot = async (name) => {
  await page.waitForTimeout(340)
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
await shot('01-onboarding-step1')

await step('заполнить профиль', async () => {
  await page.getByLabel('Как вас зовут').fill('Алексей')
  await page.getByLabel('Возраст').fill('32')
  await page.getByLabel('Рост').fill('182')
  await page.getByLabel('Текущий вес').fill('87,5')
})
await shot('02-onboarding-filled')

await step('шаг 2', async () => {
  await page.getByRole('button', { name: 'Далее' }).click()
})
await shot('03-onboarding-step2')

await step('начать', async () => {
  await page.getByRole('button', { name: 'Начать' }).click()
})
await page.waitForTimeout(350)
console.log('scrollY after onboarding:', await page.evaluate(() => window.scrollY))
await shot('04-today-empty')

await step('завтрак: поиск + порция', async () => {
  await page.locator('.meal-add').first().click()
  await page.locator('.search input').fill('куриная')
  await page.locator('.food-row').first().click()
  await page.locator('.grams input').fill('150')
  await lastSheet().locator('.btn-primary').click()
})
await shot('05-added-toast')

await step('обед: быстрые калории', async () => {
  await page.locator('.chips .chip', { hasText: 'Обед' }).click()
  await page.getByRole('button', { name: 'Быстрые калории' }).click()
  await page.locator('.field', { hasText: 'Что съели' }).locator('input').fill('Бизнес-ланч')
  await page.locator('.field', { hasText: 'Калории' }).locator('input').fill('640')
  await page.locator('.sheet-layer').last().getByRole('button', { name: 'Добавить', exact: true }).click()
})

await step('ужин: лосось', async () => {
  await page.locator('.chips .chip', { hasText: 'Ужин' }).click()
  await page.locator('.search input').fill('лосось')
  await page.locator('.food-row').first().click()
  await page.locator('.grams input').fill('120')
  await lastSheet().locator('.btn-primary').click()
})
await shot('06-add-food-list')

await step('закрыть дневник еды', async () => {
  await page.locator('.sheet-head .link-btn--strong').click()
})
await shot('07-today-full')

await step('редактирование записи', async () => {
  await page.locator('.entry').first().click()
})
await shot('08-entry-editor')
await step('закрыть редактор', async () => {
  await page.locator('.sheet-head .link-btn--strong').click()
})

await step('свой продукт', async () => {
  await page.locator('.meal-add').nth(3).click()
  await page.getByRole('button', { name: 'Свой продукт' }).click()
  await page.getByLabel('Название').fill('Протеиновый коктейль')
  await page.getByLabel('Калории на 100 г').fill('120')
  await page.getByLabel('Белки').fill('10')
  await page.getByLabel('Жиры').fill('1')
  await page.getByLabel('Углеводы').fill('15')
  await page.getByRole('button', { name: 'Сохранить и добавить' }).click()
  await page.locator('.grams input').fill('300')
})
await shot('09-custom-product')
await step('добавить свой продукт', async () => {
  await lastSheet().locator('.btn-primary').click()
  await page.locator('.sheet-head .link-btn--strong').click()
})

// Демо-данные: история веса и более насыщенный дневник
await step('засеять историю', async () => {
  await page.evaluate(() => {
    const key = 'calorie-app.v1'
    const state = JSON.parse(localStorage.getItem(key))
    const day = (offset) => {
      const d = new Date()
      d.setDate(d.getDate() - offset)
      const pad = (n) => String(n).padStart(2, '0')
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
    }
    const weights = []
    let kg = 89.6
    for (let i = 44; i >= 0; i -= 1) {
      kg -= 0.04 + Math.sin(i / 3) * 0.05
      weights.push({ id: `w-${i}`, date: day(i), kg: Math.round(kg * 10) / 10, createdAt: Date.now() - i * 86400000 })
    }
    state.weights = weights
    state.profile.weightKg = weights[weights.length - 1].kg
    state.profile.targetWeightKg = 82

    const foods = [
      ['Овсянка на молоке', 102, 3.2, 3.2, 14, 250],
      ['Яйцо куриное', 155, 12.6, 10.6, 1.1, 100],
      ['Куриная грудка, варёная', 165, 31, 3.6, 0, 180],
      ['Гречка, варёная', 110, 4, 1, 21, 200],
      ['Салат Цезарь', 190, 9, 14, 8, 220],
      ['Лосось', 208, 20, 13, 0, 150],
      ['Банан', 96, 1.5, 0.2, 21, 120],
      ['Творог 5%', 121, 17, 5, 3, 180],
      ['Кофе чёрный', 2, 0.1, 0, 0.3, 200],
      ['Протеиновый батончик', 350, 30, 10, 40, 60],
    ]
    const meals = ['breakfast', 'lunch', 'dinner', 'snack']
    const entries = []
    for (let i = 20; i >= 0; i -= 1) {
      if (i % 7 === 3) continue
      const picks = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]
        .sort(() => Math.random() - 0.5)
        .slice(0, 4 + (i % 3))
      picks.forEach((idx, n) => {
        const [name, kcal, protein, fat, carbs, grams] = foods[idx]
        const scale = grams / 100
        entries.push({
          id: `e-${i}-${n}`,
          date: day(i),
          meal: meals[n % 4],
          name,
          grams,
          kcal: Math.round(kcal * scale),
          protein: Math.round(protein * scale * 10) / 10,
          fat: Math.round(fat * scale * 10) / 10,
          carbs: Math.round(carbs * scale * 10) / 10,
          foodId: null,
          createdAt: Date.now() - i * 86400000 + n * 60000,
        })
      })
    }
    state.entries = entries
    localStorage.setItem(key, JSON.stringify(state))
  })
  await page.reload({ waitUntil: 'networkidle' })
})
await shot('10-today-demo')

await step('вкладка вес', async () => {
  await page.locator('.tab').nth(1).click()
})
await shot('11-weight')

await step('вкладка статистика', async () => {
  await page.locator('.tab').nth(2).click()
})
await shot('12-stats')

await step('статистика 30 дней', async () => {
  await page.getByRole('tab', { name: '30 дней' }).click()
})
await shot('13-stats-30')

await step('вкладка ещё', async () => {
  await page.locator('.tab').nth(3).click()
})
await shot('14-settings')

await step('библиотека продуктов', async () => {
  await page.locator('.list-row').first().click()
})
await shot('15-products')
await step('закрыть библиотеку', async () => {
  await page.locator('.sheet-head .link-btn').first().click()
})

await step('тёмная тема', async () => {
  await page.evaluate(() => {
    const key = 'calorie-app.v1'
    const state = JSON.parse(localStorage.getItem(key))
    state.settings.theme = 'dark'
    localStorage.setItem(key, JSON.stringify(state))
  })
  await page.reload({ waitUntil: 'networkidle' })
})
await shot('16-settings-dark')

await step('сегодня в тёмной теме', async () => {
  await page.locator('.tab').nth(0).click()
})
await shot('17-today-dark')

await step('вес в тёмной теме', async () => {
  await page.locator('.tab').nth(1).click()
})
await shot('18-weight-dark')

const persisted = await page.evaluate(() => {
  const state = JSON.parse(localStorage.getItem('calorie-app.v1'))
  return {
    entries: state.entries.length,
    weights: state.weights.length,
    foods: state.foods.length,
    custom: state.foods.filter((f) => f.custom).length,
    onboarded: state.onboarded,
    targets: state.targets,
  }
})
console.log('persisted:', JSON.stringify(persisted))
console.log('problems:', problems.length ? JSON.stringify(problems, null, 2) : 'none')

await browser.close()
server.close()
