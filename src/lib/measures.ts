import type { MeasureEntry, MeasureKey } from '../types'
import { round1 } from './calc'

export const MEASURE_FIELDS: { key: MeasureKey; label: string }[] = [
  { key: 'chest', label: 'Грудь' },
  { key: 'waist', label: 'Талия' },
  { key: 'hips', label: 'Бёдра' },
  { key: 'biceps', label: 'Бицепс' },
]

export interface LatestMeasure {
  value: number
  date: string
}

export function sortMeasures(entries: MeasureEntry[]): MeasureEntry[] {
  return [...entries].sort(
    (a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt,
  )
}

/** Последнее известное значение по каждому обхвату (даты могут отличаться). */
export function latestMeasures(entries: MeasureEntry[]): Record<MeasureKey, LatestMeasure | null> {
  const sorted = sortMeasures(entries)
  const result: Record<MeasureKey, LatestMeasure | null> = {
    chest: null,
    waist: null,
    hips: null,
    biceps: null,
  }
  for (const entry of sorted) {
    for (const field of MEASURE_FIELDS) {
      if (result[field.key]) continue
      const value = entry[field.key]
      if (typeof value === 'number' && value > 0) {
        result[field.key] = { value, date: entry.date }
      }
    }
  }
  return result
}

export function formatCm(value: number | null | undefined): string {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return '—'
  return String(Math.round(value * 10) / 10).replace('.', ',')
}

/** Изменение между двумя последними замерами обхвата. */
export function measureDelta(
  entries: MeasureEntry[],
  key: MeasureKey,
): { diff: number; from: string } | null {
  const values = sortMeasures(entries)
    .map((entry) => ({ date: entry.date, value: entry[key] }))
    .filter((item): item is { date: string; value: number } => typeof item.value === 'number' && item.value > 0)
  if (values.length < 2) return null
  return { diff: round1(values[0].value - values[1].value), from: values[1].date }
}

export function hasAnyValue(entry: Pick<MeasureEntry, MeasureKey>): boolean {
  return MEASURE_FIELDS.some((field) => {
    const value = entry[field.key]
    return typeof value === 'number' && value > 0
  })
}

export function measureSummaryLine(entry: MeasureEntry): string {
  return MEASURE_FIELDS.filter((field) => {
    const value = entry[field.key]
    return typeof value === 'number' && value > 0
  })
    .map((field) => `${field.label} ${formatCm(entry[field.key])}`)
    .join(' · ')
}
