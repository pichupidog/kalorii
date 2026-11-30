import type { WaterMode } from '../types'

/** Объём одного стакана. */
export const GLASS_ML = 250

/** Три рекомендуемых нормы — общие для обоих режимов. */
export const WATER_GOALS = [1500, 2000, 2500]

export function glassesFor(goalMl: number): number {
  return Math.max(1, Math.round(goalMl / GLASS_ML))
}

export function formatWater(ml: number): string {
  const value = Math.max(0, Math.round(ml))
  if (value >= 1000) return `${String(Math.round(value / 100) / 10).replace('.', ',')} л`
  return `${value} мл`
}

export function waterModeLabel(mode: WaterMode): string {
  return mode === 'glasses' ? 'Стаканы' : 'Числа'
}

export function waterGoalLabel(mode: WaterMode, goalMl: number): string {
  return mode === 'glasses' ? `${glassesFor(goalMl)} стаканов` : formatWater(goalMl)
}
