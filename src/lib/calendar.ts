import type { NotificationSettings } from '../types'
import { REMINDERS } from './notifications'

const WEEKDAY_ICS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA']

const pad = (value: number) => String(value).padStart(2, '0')

/** Локальное время без зоны: календарь подставит часовой пояс устройства. */
function floating(date: Date): string {
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}T${pad(date.getHours())}${pad(date.getMinutes())}00`
}

function utcStamp(date: Date): string {
  return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`
}

/** Экранирование текста по RFC 5545. */
function escapeText(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/([,;])/g, '\\$1').replace(/\r?\n/g, '\\n')
}

function nextOccurrence(time: string, weekday: number | null, now: Date): Date {
  const [hours, minutes] = time.split(':').map(Number)
  const date = new Date(now)
  date.setHours(hours || 0, minutes || 0, 0, 0)
  if (weekday === null) {
    if (date.getTime() <= now.getTime()) date.setDate(date.getDate() + 1)
    return date
  }
  let guard = 0
  while ((date.getDay() !== weekday || date.getTime() <= now.getTime()) && guard < 14) {
    date.setDate(date.getDate() + 1)
    guard += 1
  }
  return date
}

/**
 * Календарь с напоминаниями: iOS Календарь показывает их как обычные
 * системные уведомления — даже когда приложение закрыто.
 */
export function buildRemindersCalendar(settings: NotificationSettings, now = new Date()): string {
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Kalorii//Reminders//RU',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:Напоминания — Калории',
  ]

  for (const meta of REMINDERS) {
    const config = settings.reminders[meta.id]
    if (!config?.enabled) continue
    const start = nextOccurrence(config.time, meta.weekly ? config.weekday : null, now)
    const end = new Date(start.getTime() + 10 * 60_000)
    const rule = meta.weekly
      ? `RRULE:FREQ=WEEKLY;BYDAY=${WEEKDAY_ICS[config.weekday] ?? 'SU'}`
      : 'RRULE:FREQ=DAILY'

    lines.push(
      'BEGIN:VEVENT',
      `UID:${meta.id}@kalorii.app`,
      `DTSTAMP:${utcStamp(now)}`,
      `DTSTART:${floating(start)}`,
      `DTEND:${floating(end)}`,
      `SUMMARY:${escapeText(meta.label)}`,
      `DESCRIPTION:${escapeText(meta.body)}`,
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escapeText(meta.label)}`,
      'TRIGGER:PT0S',
      'END:VALARM',
      rule,
      'END:VEVENT',
    )
  }

  lines.push('END:VCALENDAR')
  return `${lines.join('\r\n')}\r\n`
}

export function downloadRemindersCalendar(settings: NotificationSettings): void {
  const blob = new Blob([buildRemindersCalendar(settings)], {
    type: 'text/calendar;charset=utf-8',
  })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'napominaniya-kalorii.ics'
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
