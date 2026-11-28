import type { AppState, Entry, Food, Meal, WeightEntry } from '../types'
import { addDays, daysBetween, todayISO } from './date'
import { round1 } from './calc'

export const MEALS: { id: Meal; label: string; hint: string }[] = [
  { id: 'breakfast', label: 'Завтрак', hint: 'утро' },
  { id: 'lunch', label: 'Обед', hint: 'день' },
  { id: 'dinner', label: 'Ужин', hint: 'вечер' },
  { id: 'snack', label: 'Перекусы', hint: 'между делом' },
]

export interface Totals {
  kcal: number
  protein: number
  fat: number
  carbs: number
}

export const EMPTY_TOTALS: Totals = { kcal: 0, protein: 0, fat: 0, carbs: 0 }

export function sumEntries(entries: Entry[]): Totals {
  const totals = entries.reduce<Totals>(
    (acc, entry) => ({
      kcal: acc.kcal + entry.kcal,
      protein: acc.protein + entry.protein,
      fat: acc.fat + entry.fat,
      carbs: acc.carbs + entry.carbs,
    }),
    { ...EMPTY_TOTALS },
  )
  return {
    kcal: Math.round(totals.kcal),
    protein: round1(totals.protein),
    fat: round1(totals.fat),
    carbs: round1(totals.carbs),
  }
}

export function dayEntries(entries: Entry[], date: string): Entry[] {
  return entries.filter((entry) => entry.date === date)
}

export function dayTotals(entries: Entry[], date: string): Totals {
  return sumEntries(dayEntries(entries, date))
}

export function mealEntries(entries: Entry[], date: string, meal: Meal): Entry[] {
  return entries.filter((entry) => entry.date === date && entry.meal === meal)
}

/** Продукты, которые недавно добавляли (по убыванию свежести). */
export function recentFoods(foods: Food[], entries: Entry[], limit = 12): Food[] {
  const seen = new Set<string>()
  const result: Food[] = []
  const sorted = [...entries].sort((a, b) => b.createdAt - a.createdAt)
  for (const entry of sorted) {
    if (!entry.foodId || seen.has(entry.foodId)) continue
    const food = foods.find((f) => f.id === entry.foodId)
    if (!food) continue
    seen.add(entry.foodId)
    result.push(food)
    if (result.length >= limit) break
  }
  return result
}

/** Сколько дней подряд есть записи (серия). */
export function streakDays(entries: Entry[]): number {
  const dates = new Set(entries.map((entry) => entry.date))
  if (dates.size === 0) return 0
  const today = todayISO()
  let cursor = dates.has(today) ? today : addDays(today, -1)
  if (!dates.has(cursor)) return 0
  let streak = 0
  while (dates.has(cursor)) {
    streak += 1
    cursor = addDays(cursor, -1)
  }
  return streak
}

export function weightTrend(weights: WeightEntry[]): {
  current: number | null
  delta7: number | null
  delta30: number | null
} {
  if (weights.length === 0) return { current: null, delta7: null, delta30: null }
  const sorted = [...weights].sort((a, b) => a.date.localeCompare(b.date))
  const current = sorted[sorted.length - 1].kg
  const today = todayISO()

  const weightOnOrBefore = (target: string): number | null => {
    let found: number | null = null
    for (const item of sorted) {
      if (item.date <= target) found = item.kg
      else break
    }
    return found
  }

  const w7 = weightOnOrBefore(addDays(today, -7))
  const w30 = weightOnOrBefore(addDays(today, -30))

  return {
    current,
    delta7: w7 === null ? null : round1(current - w7),
    delta30: w30 === null ? null : round1(current - w30),
  }
}

/** Скользящее среднее по 7 дням — сглаживает скачки веса. */
export function smoothWeights(weights: WeightEntry[], windowSize = 7): { date: string; kg: number }[] {
  const sorted = [...weights].sort((a, b) => a.date.localeCompare(b.date))
  return sorted.map((item, index) => {
    const start = Math.max(0, index - windowSize + 1)
    const slice = sorted.slice(start, index + 1)
    const avg = slice.reduce((sum, w) => sum + w.kg, 0) / slice.length
    return { date: item.date, kg: Math.round(avg * 100) / 100 }
  })
}

export interface DayStat {
  date: string
  kcal: number
  protein: number
  fat: number
  carbs: number
  logged: boolean
}

export function dailyStats(entries: Entry[], from: string, to: string): DayStat[] {
  const count = daysBetween(from, to) + 1
  const days: DayStat[] = []
  for (let i = 0; i < count; i += 1) {
    const date = addDays(from, i)
    const items = dayEntries(entries, date)
    const totals = sumEntries(items)
    days.push({ date, ...totals, logged: items.length > 0 })
  }
  return days
}

export function averageOf(values: number[]): number {
  if (values.length === 0) return 0
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

export interface PeriodSummary {
  days: DayStat[]
  loggedDays: number
  avgKcal: number
  avgProtein: number
  avgFat: number
  avgCarbs: number
  onTargetDays: number
  totalKcal: number
}

export function periodSummary(state: AppState, days: number): PeriodSummary {
  const today = todayISO()
  const from = addDays(today, -(days - 1))
  const stats = dailyStats(state.entries, from, today)
  const logged = stats.filter((day) => day.logged)
  const target = state.targets.kcal
  const onTarget = logged.filter((day) => Math.abs(day.kcal - target) <= target * 0.1).length

  return {
    days: stats,
    loggedDays: logged.length,
    avgKcal: Math.round(averageOf(logged.map((day) => day.kcal))),
    avgProtein: Math.round(averageOf(logged.map((day) => day.protein))),
    avgFat: Math.round(averageOf(logged.map((day) => day.fat))),
    avgCarbs: Math.round(averageOf(logged.map((day) => day.carbs))),
    onTargetDays: onTarget,
    totalKcal: Math.round(logged.reduce((sum, day) => sum + day.kcal, 0)),
  }
}
