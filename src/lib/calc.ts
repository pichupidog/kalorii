import type { Activity, Goal, Profile, Targets } from '../types'

export const ACTIVITIES: { id: Activity; label: string; hint: string; factor: number }[] = [
  { id: 'sedentary', label: 'Сидячий', hint: 'офис, мало движения', factor: 1.2 },
  { id: 'light', label: 'Лёгкая', hint: '1–2 тренировки в неделю', factor: 1.375 },
  { id: 'moderate', label: 'Средняя', hint: '3–4 тренировки в неделю', factor: 1.55 },
  { id: 'high', label: 'Высокая', hint: '5–6 тренировок в неделю', factor: 1.725 },
  { id: 'athlete', label: 'Очень высокая', hint: 'каждый день или физический труд', factor: 1.9 },
]

export const GOALS: { id: Goal; label: string; hint: string }[] = [
  { id: 'lose', label: 'Похудеть', hint: 'дефицит ~15%' },
  { id: 'maintain', label: 'Держать', hint: 'поддержание веса' },
  { id: 'gain', label: 'Набрать', hint: 'профицит ~10%' },
]

export function activityFactor(activity: Activity): number {
  return ACTIVITIES.find((a) => a.id === activity)?.factor ?? 1.375
}

/** Базовый метаболизм по формуле Миффлина — Сан Жеора. */
export function calcBMR(profile: Profile): number {
  const base = 10 * profile.weightKg + 6.25 * profile.heightCm - 5 * profile.age
  return profile.sex === 'male' ? base + 5 : base - 161
}

export function calcTDEE(profile: Profile): number {
  return calcBMR(profile) * activityFactor(profile.activity)
}

/** Норма калорий и БЖУ по профилю и цели. */
export function autoTargets(profile: Profile): Targets {
  const maintenance = calcTDEE(profile)
  const floor = profile.sex === 'male' ? 1500 : 1200

  let kcal = maintenance
  if (profile.goal === 'lose') kcal = maintenance * 0.85
  if (profile.goal === 'gain') kcal = maintenance * 1.1
  kcal = Math.max(floor, Math.round(kcal / 10) * 10)

  const proteinPerKg = profile.goal === 'maintain' ? 1.6 : 1.8
  const protein = Math.round(proteinPerKg * profile.weightKg)
  const fat = Math.round(0.9 * profile.weightKg)
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4))

  return { kcal, protein, fat, carbs, manual: false }
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function round1(value: number): number {
  return Math.round(value * 10) / 10
}

/** Калории и БЖУ для порции продукта. */
export function portionOf(
  food: { kcal: number; protein: number; fat: number; carbs: number },
  grams: number,
) {
  const k = grams / 100
  return {
    kcal: Math.round(food.kcal * k),
    protein: round1(food.protein * k),
    fat: round1(food.fat * k),
    carbs: round1(food.carbs * k),
  }
}

/** Индекс массы тела. */
export function bmi(weightKg: number, heightCm: number): number {
  const h = heightCm / 100
  return h > 0 ? weightKg / (h * h) : 0
}

export function bmiLabel(value: number): string {
  if (value <= 0) return '—'
  if (value < 18.5) return 'недостаточный вес'
  if (value < 25) return 'норма'
  if (value < 30) return 'избыточный вес'
  return 'ожирение'
}

const numberFormatter = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 })
const decimalFormatter = new Intl.NumberFormat('ru-RU', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
})

export function fmtInt(value: number): string {
  return numberFormatter.format(Math.round(value))
}

export function fmtDecimal(value: number): string {
  return decimalFormatter.format(value)
}

/** Русское склонение: 1 день / 2 дня / 5 дней. */
export function pluralRu(count: number, one: string, few: string, many: string): string {
  const n = Math.abs(Math.round(count))
  const mod10 = n % 10
  const mod100 = n % 100
  if (mod10 === 1 && mod100 !== 11) return one
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few
  return many
}

/** «1 234» с неразрывным пробелом для чисел. */
export function fmtKcal(value: number): string {
  return numberFormatter.format(Math.round(value))
}
