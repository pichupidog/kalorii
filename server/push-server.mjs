import http from 'node:http'
import fs from 'node:fs'
import crypto from 'node:crypto'
import webpush from 'web-push'

/**
 * Push-сервер напоминаний приложения «Калории».
 *
 * Хранит подписки устройств и их расписание в JSON-файле, раз в 30 секунд
 * проверяет локальное время каждого устройства и отправляет пуши через
 * Apple/Google. VAPID-ключи создаются при первом запуске.
 */

const PORT = Number(process.env.PORT ?? 8099)
const DATA_FILE = process.env.DATA_FILE ?? '/opt/push/data.json'
const VAPID_SUBJECT = process.env.VAPID_SUBJECT ?? 'mailto:admin@pichupidog.ru'
const MAX_BODY = 64 * 1024
const WINDOW_MINUTES = 10
const TICK_MS = 30_000

const TITLES = {
  breakfast: 'Завтрак',
  snack: 'Перекус',
  lunch: 'Обед',
  dinner: 'Ужин',
  weight: 'Взвешивание',
  measures: 'Замер обхватов',
}

const BODIES = {
  breakfast: 'Время завтрака — отметьте его в дневнике.',
  snack: 'Перекус по расписанию — если он запланирован.',
  lunch: 'Обед: самое время заглянуть в дневник.',
  dinner: 'Ужин — успейте отметить до конца окна еды.',
  weight: 'Время взвеситься. Лучше натощак, до завтрака.',
  measures: 'День замеров: грудь, талия, бёдра и бицепс.',
}

const ALLOWED_IDS = new Set(Object.keys(TITLES))

function loadData() {
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8')
    const parsed = JSON.parse(raw)
    return { vapid: parsed.vapid ?? null, devices: parsed.devices ?? {} }
  } catch {
    return { vapid: null, devices: {} }
  }
}

function saveData() {
  const tmp = `${DATA_FILE}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(data, null, 1))
  fs.renameSync(tmp, DATA_FILE)
}

const data = loadData()

if (!data.vapid?.publicKey || !data.vapid?.privateKey) {
  data.vapid = webpush.generateVAPIDKeys()
  saveData()
  console.log('сгенерированы VAPID-ключи')
}

webpush.setVapidDetails(VAPID_SUBJECT, data.vapid.publicKey, data.vapid.privateKey)

const deviceKey = (endpoint) => crypto.createHash('sha256').update(endpoint).digest('hex').slice(0, 32)

function validSubscription(subscription) {
  return (
    subscription &&
    typeof subscription.endpoint === 'string' &&
    subscription.endpoint.startsWith('https://') &&
    subscription.keys &&
    typeof subscription.keys.p256dh === 'string' &&
    typeof subscription.keys.auth === 'string'
  )
}

function normalizeReminders(reminders) {
  if (!Array.isArray(reminders)) return []
  return reminders
    .filter(
      (item) =>
        item &&
        typeof item.id === 'string' &&
        ALLOWED_IDS.has(item.id) &&
        typeof item.time === 'string' &&
        /^\d{2}:\d{2}$/.test(item.time) &&
        (item.weekday === null || (Number.isInteger(item.weekday) && item.weekday >= 0 && item.weekday <= 6)),
    )
    .slice(0, 10)
    .map((item) => ({ id: item.id, time: item.time, weekday: item.weekday ?? null }))
}

function validTimeZone(timeZone) {
  try {
    new Intl.DateTimeFormat('en-GB', { timeZone }).format(new Date())
    return true
  } catch {
    return false
  }
}

const WEEKDAY_INDEX = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }

function localParts(timeZone, date) {
  try {
    const formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      weekday: 'short',
    })
    const parts = {}
    for (const part of formatter.formatToParts(date)) parts[part.type] = part.value
    return {
      date: `${parts.year}-${parts.month}-${parts.day}`,
      minutes: Number(parts.hour) * 60 + Number(parts.minute),
      weekday: WEEKDAY_INDEX[parts.weekday] ?? 0,
    }
  } catch {
    return null
  }
}

function toMinutes(time) {
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}

async function sendPush(device, id) {
  const payload = JSON.stringify({
    title: TITLES[id] ?? 'Напоминание',
    body: BODIES[id] ?? '',
    tag: `reminder-${id}`,
    url: './',
  })
  try {
    await webpush.sendNotification(
      { endpoint: device.endpoint, keys: device.keys },
      payload,
      { TTL: 3600, urgency: 'high' },
    )
    return true
  } catch (error) {
    const status = error?.statusCode
    if (status === 404 || status === 410) {
      delete data.devices[deviceKey(device.endpoint)]
      saveData()
      console.log('подписка удалена как протухшая')
    } else {
      console.error('ошибка отправки', status, error?.message)
    }
    return false
  }
}

let ticking = false

async function tick() {
  if (ticking) return
  ticking = true
  try {
    const now = new Date()
    let changed = false
    for (const device of Object.values(data.devices)) {
      const local = localParts(device.timeZone, now)
      if (!local) continue
      for (const reminder of device.reminders) {
        if (reminder.weekday !== null && reminder.weekday !== local.weekday) continue
        const target = toMinutes(reminder.time)
        if (local.minutes < target || local.minutes - target > WINDOW_MINUTES) continue
        if (device.lastSent?.[reminder.id] === local.date) continue
        device.lastSent = device.lastSent ?? {}
        device.lastSent[reminder.id] = local.date
        changed = true
        await sendPush(device, reminder.id)
      }
    }
    if (changed) saveData()
  } finally {
    ticking = false
  }
}

function json(response, status, body) {
  const payload = JSON.stringify(body)
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(payload),
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'content-type',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Cache-Control': 'no-store',
  })
  response.end(payload)
}

function readBody(request) {
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks = []
    request.on('data', (chunk) => {
      size += chunk.length
      if (size > MAX_BODY) {
        reject(new Error('too large'))
        request.destroy()
        return
      }
      chunks.push(chunk)
    })
    request.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')))
      } catch {
        reject(new Error('bad json'))
      }
    })
    request.on('error', reject)
  })
}

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url ?? '/', `http://${request.headers.host ?? 'localhost'}`)

  if (request.method === 'OPTIONS') {
    response.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'content-type',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Max-Age': '86400',
    })
    response.end()
    return
  }

  try {
    if (url.pathname === '/health') {
      json(response, 200, { ok: true, devices: Object.keys(data.devices).length })
      return
    }

    if (url.pathname === '/vapid') {
      json(response, 200, { publicKey: data.vapid.publicKey })
      return
    }

    if (url.pathname === '/subscribe' && request.method === 'POST') {
      const body = await readBody(request)
      if (!validSubscription(body.subscription)) {
        json(response, 400, { ok: false, error: 'bad subscription' })
        return
      }
      const timeZone = validTimeZone(body.timeZone) ? body.timeZone : 'UTC'
      const reminders = normalizeReminders(body.reminders)
      const key = deviceKey(body.subscription.endpoint)
      const existing = data.devices[key]
      data.devices[key] = {
        endpoint: body.subscription.endpoint,
        keys: { p256dh: body.subscription.keys.p256dh, auth: body.subscription.keys.auth },
        timeZone,
        reminders,
        lastSent: existing?.lastSent ?? {},
        updatedAt: Date.now(),
      }
      saveData()
      json(response, 200, { ok: true, reminders: reminders.length })
      return
    }

    if (url.pathname === '/unsubscribe' && request.method === 'POST') {
      const body = await readBody(request)
      if (typeof body.endpoint === 'string') {
        delete data.devices[deviceKey(body.endpoint)]
        saveData()
      }
      json(response, 200, { ok: true })
      return
    }

    if (url.pathname === '/test' && request.method === 'POST') {
      const body = await readBody(request)
      const endpoint = body.endpoint ?? Object.values(data.devices)[0]?.endpoint
      const device = data.devices[deviceKey(endpoint)] ?? Object.values(data.devices)[0]
      if (!device) {
        json(response, 404, { ok: false, error: 'no devices' })
        return
      }
      const sent = await sendPush(device, body.id ?? 'breakfast')
      json(response, 200, { ok: sent })
      return
    }

    json(response, 404, { ok: false, error: 'not found' })
  } catch (error) {
    json(response, 400, { ok: false, error: error instanceof Error ? error.message : 'error' })
  }
})

server.listen(PORT, '127.0.0.1', () => {
  console.log(`push-сервер слушает 127.0.0.1:${PORT}`)
})

setInterval(() => {
  void tick()
}, TICK_MS)

void tick()
