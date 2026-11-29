/* Service worker: офлайн-режим и мгновенный запуск с домашнего экрана. */
const VERSION = 'v2'
const CACHE = `calorie-app-${VERSION}`

const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
]

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE)
      await Promise.all(
        SHELL.map((url) =>
          cache.add(url).catch(() => {
            /* отдельный файл не критичен для установки */
          }),
        ),
      )
      await self.skipWaiting()
    })(),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys()
      await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('message', (event) => {
  if (event.data === 'skip-waiting') self.skipWaiting()
})

/* Push от сервера напоминаний: показываем уведомление, даже если приложение закрыто. */
self.addEventListener('push', (event) => {
  let payload = { title: 'Калории', body: 'Напоминание', tag: 'reminder', url: './' }
  try {
    if (event.data) payload = { ...payload, ...event.data.json() }
  } catch {
    if (event.data) payload.body = event.data.text()
  }

  event.waitUntil(
    self.registration.showNotification(payload.title || 'Калории', {
      body: payload.body,
      icon: './icons/icon-192.png',
      badge: './icons/icon-192.png',
      tag: payload.tag,
      data: { url: payload.url || './' },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const target = (event.notification.data && event.notification.data.url) || './'
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      for (const client of windows) {
        if ('focus' in client) {
          await client.focus()
          return
        }
      }
      await self.clients.openWindow(target)
    })(),
  )
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  // Навигация: всегда идём в сеть мимо HTTP-кеша, чтобы подхватывать новые
  // версии сразу после выкладки. Офлайн — отдаём сохранённую копию.
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          let fresh
          try {
            fresh = await fetch(request, { cache: 'no-store' })
          } catch {
            fresh = await fetch(request)
          }
          const cache = await caches.open(CACHE)
          cache.put('./index.html', fresh.clone())
          return fresh
        } catch {
          const cache = await caches.open(CACHE)
          return (
            (await cache.match('./index.html')) ||
            (await cache.match('./')) ||
            new Response('Офлайн', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
          )
        }
      })(),
    )
    return
  }

  // Остальное: сначала кэш (файлы с хэшем в имени), затем сеть с сохранением.
  event.respondWith(
    (async () => {
      const cached = await caches.match(request)
      if (cached) return cached
      try {
        const response = await fetch(request)
        if (response.ok) {
          const cache = await caches.open(CACHE)
          cache.put(request, response.clone())
        }
        return response
      } catch {
        return new Response('Офлайн', { status: 503 })
      }
    })(),
  )
})
