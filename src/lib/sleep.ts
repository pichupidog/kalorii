import type { SleepEntry, SleepFeeling } from '../types'
import { addDays, daysBetween, todayISO } from './date'
import { round1 } from './calc'

export const SLEEP_QUALITY_LABELS = ['', 'Ужасно', 'Плохо', 'Нормально', 'Хорошо', 'Отлично']

export const SLEEP_FEELINGS: { id: SleepFeeling; label: string }[] = [
  { id: 'rested', label: 'Отдохнул' },
  { id: 'good', label: 'Бодрый' },
  { id: 'neutral', label: 'Как обычно' },
  { id: 'heavy', label: 'Тяжело' },
  { id: 'broken', label: 'Разбитый' },
]

/** Цель по сну — 8 часов. */
export const SLEEP_GOAL_MINUTES = 8 * 60

/** Длительность сна по времени засыпания и подъёма (переход через полночь учтён). */
export function calcSleepMinutes(bedTime: string, wakeTime: string): number {
  const parse = (value: string): number | null => {
    const [hours, minutes] = value.split(':').map(Number)
    if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return null
    return hours * 60 + minutes
  }
  const bed = parse(bedTime)
  const wake = parse(wakeTime)
  if (bed === null || wake === null) return 0
  let diff = wake - bed
  if (diff <= 0) diff += 24 * 60
  return diff
}

export function formatSleepDuration(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) return '—'
  const hours = Math.floor(minutes / 60)
  const rest = Math.round(minutes % 60)
  if (hours === 0) return `${rest} мин`
  if (rest === 0) return `${hours} ч`
  return `${hours} ч ${rest} мин`
}

export function formatSleepHours(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) return '0'
  return String(Math.round((minutes / 60) * 10) / 10).replace('.', ',')
}

export function qualityLabel(quality: number): string {
  const index = Math.min(5, Math.max(0, Math.round(quality)))
  return SLEEP_QUALITY_LABELS[index] ?? ''
}

export function feelingLabel(feeling: SleepFeeling): string {
  return SLEEP_FEELINGS.find((item) => item.id === feeling)?.label ?? '—'
}

export interface SleepDay {
  date: string
  minutes: number
  logged: boolean
}

/** Сумма сна по дням за период (дневной сон складывается с ночным). */
export function sleepSeries(sleeps: SleepEntry[], from: string, to: string): SleepDay[] {
  const count = daysBetween(from, to) + 1
  const days: SleepDay[] = []
  for (let index = 0; index < count; index += 1) {
    const date = addDays(from, index)
    const items = sleeps.filter((sleep) => sleep.date === date)
    const minutes = items.reduce((sum, sleep) => sum + sleep.minutes, 0)
    days.push({ date, minutes, logged: items.length > 0 })
  }
  return days
}

export interface SleepSummary {
  count: number
  totalMinutes: number
  avgMinutes: number
  avgQuality: number
  avgEnergy: number
  avgPerNight: number
  bestQuality: number
  nights: SleepDay[]
}

export function sleepSummary(sleeps: SleepEntry[], days: number): SleepSummary {
  const today = todayISO()
  const from = addDays(today, -(days - 1))
  const nights = sleepSeries(sleeps, from, today)
  const inPeriod = sleeps.filter((sleep) => sleep.date >= from && sleep.date <= today)
  const totalMinutes = inPeriod.reduce((sum, sleep) => sum + sleep.minutes, 0)
  const loggedNights = nights.filter((night) => night.logged)
  const nightCount = loggedNights.length

  return {
    count: inPeriod.length,
    totalMinutes,
    avgMinutes: nightCount > 0 ? Math.round(totalMinutes / nightCount) : 0,
    avgPerNight: nightCount > 0 ? Math.round(totalMinutes / nightCount) : 0,
    avgQuality:
      inPeriod.length > 0
        ? round1(inPeriod.reduce((sum, sleep) => sum + sleep.quality, 0) / inPeriod.length)
        : 0,
    avgEnergy:
      inPeriod.length > 0
        ? round1(inPeriod.reduce((sum, sleep) => sum + sleep.energy, 0) / inPeriod.length)
        : 0,
    bestQuality: inPeriod.reduce((best, sleep) => Math.max(best, sleep.quality), 0),
    nights,
  }
}

export const sleepSort = (a: SleepEntry, b: SleepEntry): number =>
  b.date.localeCompare(a.date) || b.createdAt - a.createdAt
