import { useEffect } from 'react'
import type { NotificationSettings, ReminderId } from '../types'
import { toISODate } from './date'

export type PermissionState = NotificationPermission | 'unsupported'
export type SendResult = 'ok' | 'denied' | 'unsupported' | 'error'

export interface ReminderMeta {
  id: ReminderId
  label: string
  hint: string
  body: string
  weekly: boolean
}

export const REMINDERS: ReminderMeta[] = [
  {
    id: 'breakfast',
    label: 'Завтрак',
    hint: 'утренний приём пищи',
    body: 'Время завтрака — отметьте его в дневнике.',
    weekly: false,
  },
  {
    id: 'snack',
    label: 'Перекус',
    hint: 'между обедом и ужином',
    body: 'Перекус по расписанию — если он запланирован.',
    weekly: false,
  },
  {
    id: 'lunch',
    label: 'Обед',
    hint: 'дневной приём пищи',
    body: 'Обед: самое время заглянуть в дневник.',
    weekly: false,
  },
  {
    id: 'dinner',
    label: 'Ужин',
    hint: 'вечерний приём пищи',
    body: 'Ужин — успейте отметить до конца окна еды.',
    weekly: false,
  },
  {
    id: 'weight',
    label: 'Взвешивание',
    hint: 'утром, натощак',
    body: 'Время взвеситься. Лучше натощак, до завтрака.',
    weekly: false,
  },
  {
    id: 'measures',
    label: 'Замер обхватов',
    hint: 'раз в неделю',
    body: 'День замеров: грудь, талия, бёдра и бицепс.',
    weekly: true,
  },
]

export function reminderMeta(id: ReminderId): ReminderMeta {
  return REMINDERS.find((item) => item.id === id) ?? REMINDERS[0]
}

export function notificationsSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window
}

export function currentPermission(): PermissionState {
  if (!notificationsSupported()) return 'unsupported'
  return Notification.permission
}

/** Запрашиваем разрешение (нужен жест пользователя). */
export async function requestPermission(): Promise<PermissionState> {
  if (!notificationsSupported()) return 'unsupported'
  try {
    return await Notification.requestPermission()
  } catch {
    return 'unsupported'
  }
}

export async function ensurePermission(): Promise<PermissionState> {
  const state = currentPermission()
  if (state === 'default') return requestPermission()
  return state
}

/**
 * Показывает уведомление. На iOS работает только через service worker —
 * конструктор Notification там не поддерживается.
 */
export async function showReminder(
  meta: ReminderMeta,
  time: string,
  bodyOverride?: string,
): Promise<SendResult> {
  if (!notificationsSupported()) return 'unsupported'
  if (Notification.permission !== 'granted') return 'denied'

  const options: NotificationOptions = {
    body: bodyOverride ?? `${time} · ${meta.body}`,
    icon: './icons/icon-192.png',
    badge: './icons/icon-192.png',
    tag: `reminder-${meta.id}`,
    data: { id: meta.id },
  }

  try {
    const registration = await navigator.serviceWorker.getRegistration()
    if (registration) {
      await registration.showNotification(meta.label, options)
      return 'ok'
    }
    new Notification(meta.label, options)
    return 'ok'
  } catch {
    return 'error'
  }
}

const FIRED_KEY = 'calorie-app.reminders.fired.v1'

function loadFired(): Record<string, string> {
  try {
    const raw = localStorage.getItem(FIRED_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as Record<string, string>
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

function saveFired(map: Record<string, string>): void {
  try {
    localStorage.setItem(FIRED_KEY, JSON.stringify(map))
  } catch {
    /* игнорируем */
  }
}

/**
 * Проверяет расписание, пока приложение открыто.
 * Закрытое PWA на iOS не просыпается без сервера пушей — это ограничение платформы.
 */
export function useReminderScheduler(settings: NotificationSettings, active: boolean): void {
  useEffect(() => {
    if (!active || !settings.enabled) return
    let stopped = false

    const check = async () => {
      if (stopped || !notificationsSupported() || Notification.permission !== 'granted') return
      const now = new Date()
      const today = toISODate(now)
      const nowMinutes = now.getHours() * 60 + now.getMinutes()
      const fired = loadFired()
      let changed = false

      for (const meta of REMINDERS) {
        const config = settings.reminders[meta.id]
        if (!config?.enabled) continue
        if (meta.weekly && now.getDay() !== config.weekday) continue
        const [hours, minutes] = config.time.split(':').map(Number)
        const target = hours * 60 + minutes
        if (!Number.isFinite(target)) continue
        if (fired[meta.id] === today) continue
        // не вспоминаем о пропущенном больше двух часов назад
        if (nowMinutes < target || nowMinutes - target > 120) continue
        fired[meta.id] = today
        changed = true
        void showReminder(meta, config.time)
      }

      if (changed) saveFired(fired)
    }

    void check()
    const interval = window.setInterval(() => void check(), 30_000)
    const onVisible = () => {
      if (document.visibilityState === 'visible') void check()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      stopped = true
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [settings, active])
}
