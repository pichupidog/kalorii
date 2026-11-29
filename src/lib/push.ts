import type { NotificationSettings, ReminderId } from '../types'
import { REMINDERS, ensurePermission } from './notifications'

/** Адрес push-сервера (VPS). Меняется здесь, если сервер переедет. */
export const PUSH_SERVER = 'https://194.41.112.53.sslip.io'

const FLAG_KEY = 'calorie-app.push.enabled.v1'

export interface PushReminder {
  id: ReminderId
  time: string
  weekday: number | null
}

export function scheduleFromSettings(settings: NotificationSettings): PushReminder[] {
  return REMINDERS.filter((meta) => settings.reminders[meta.id]?.enabled).map((meta) => ({
    id: meta.id,
    time: settings.reminders[meta.id].time,
    weekday: meta.weekly ? settings.reminders[meta.id].weekday : null,
  }))
}

export function isPushSubscribed(): boolean {
  try {
    return localStorage.getItem(FLAG_KEY) === '1'
  } catch {
    return false
  }
}

function setFlag(value: boolean): void {
  try {
    if (value) localStorage.setItem(FLAG_KEY, '1')
    else localStorage.removeItem(FLAG_KEY)
  } catch {
    /* игнорируем */
  }
}

function isIOS(): boolean {
  if (typeof navigator === 'undefined') return false
  return /iPad|iPhone|iPod/.test(navigator.userAgent)
}

function isStandalone(): boolean {
  const nav = navigator as Navigator & { standalone?: boolean }
  return window.matchMedia?.('(display-mode: standalone)').matches === true || nav.standalone === true
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const raw = atob(base64)
  const output = new Uint8Array(raw.length)
  for (let index = 0; index < raw.length; index += 1) output[index] = raw.charCodeAt(index)
  return output
}

async function fetchVapidKey(): Promise<string> {
  const response = await fetch(`${PUSH_SERVER}/vapid`, { cache: 'no-store' })
  if (!response.ok) throw new Error(`сервер ответил ${response.status}`)
  const data = (await response.json()) as { publicKey?: string }
  if (!data.publicKey) throw new Error('сервер не отдал ключ')
  return data.publicKey
}

async function pushRegistration(): Promise<ServiceWorkerRegistration> {
  return navigator.serviceWorker.ready
}

export async function subscribePush(
  settings: NotificationSettings,
): Promise<{ ok: boolean; reason?: string }> {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    return { ok: false, reason: 'браузер не поддерживает пуши' }
  }
  if (isIOS() && !isStandalone()) {
    return { ok: false, reason: 'на iPhone пуши работают только у приложения с домашнего экрана' }
  }

  const permission = await ensurePermission()
  if (permission !== 'granted') {
    return { ok: false, reason: `нет разрешения на уведомления (${permission})` }
  }

  try {
    const registration = await pushRegistration()
    const publicKey = await fetchVapidKey()
    const existing = await registration.pushManager.getSubscription()
    const subscription =
      existing ??
      (await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey) as BufferSource,
      }))

    const response = await fetch(`${PUSH_SERVER}/subscribe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        subscription: subscription.toJSON(),
        reminders: scheduleFromSettings(settings),
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      }),
    })
    if (!response.ok) return { ok: false, reason: `сервер ответил ${response.status}` }
    setFlag(true)
    return { ok: true }
  } catch (error) {
    return { ok: false, reason: error instanceof Error ? error.message : 'не удалось подписаться' }
  }
}

/** Обновляет расписание на сервере после изменения настроек. */
export async function syncPush(settings: NotificationSettings): Promise<void> {
  if (!isPushSubscribed()) return
  try {
    const registration = await pushRegistration()
    const subscription = await registration.pushManager.getSubscription()
    if (!subscription) {
      setFlag(false)
      return
    }
    await fetch(`${PUSH_SERVER}/subscribe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        subscription: subscription.toJSON(),
        reminders: scheduleFromSettings(settings),
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      }),
    })
  } catch {
    /* сервер недоступен — попробуем при следующем изменении */
  }
}

export async function unsubscribePush(): Promise<void> {
  try {
    const registration = await pushRegistration()
    const subscription = await registration.pushManager.getSubscription()
    if (subscription) {
      await fetch(`${PUSH_SERVER}/unsubscribe`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ endpoint: subscription.endpoint }),
      }).catch(() => {})
      await subscription.unsubscribe().catch(() => {})
    }
  } finally {
    setFlag(false)
  }
}

export async function sendTestPush(): Promise<{ ok: boolean; reason?: string }> {
  try {
    const registration = await pushRegistration()
    const subscription = await registration.pushManager.getSubscription()
    if (!subscription) return { ok: false, reason: 'нет подписки на этом устройстве' }
    const response = await fetch(`${PUSH_SERVER}/test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ endpoint: subscription.endpoint }),
    })
    if (!response.ok) return { ok: false, reason: `сервер ответил ${response.status}` }
    const data = (await response.json()) as { ok?: boolean }
    return data.ok ? { ok: true } : { ok: false, reason: 'сервер не смог отправить' }
  } catch (error) {
    return { ok: false, reason: error instanceof Error ? error.message : 'ошибка' }
  }
}
