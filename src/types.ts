export type Sex = 'male' | 'female'
export type Activity = 'sedentary' | 'light' | 'moderate' | 'high' | 'athlete'
export type Goal = 'lose' | 'maintain' | 'gain'
export type Meal = 'breakfast' | 'lunch' | 'dinner' | 'snack'
export type Theme = 'system' | 'light' | 'dark'

export interface Profile {
  name: string
  sex: Sex
  age: number
  heightCm: number
  weightKg: number
  activity: Activity
  goal: Goal
  targetWeightKg: number | null
}

export interface Targets {
  kcal: number
  protein: number
  fat: number
  carbs: number
  /** true — значения заданы вручную и не пересчитываются при смене профиля */
  manual: boolean
}

export type FoodGroup =
  | 'meat'
  | 'dairy'
  | 'grain'
  | 'veg'
  | 'fruit'
  | 'drink'
  | 'sweet'
  | 'dish'
  | 'fat'
  | 'nuts'
  | 'custom'

/** Продукт: пищевая ценность на 100 г (или 100 мл). */
export interface Food {
  id: string
  name: string
  kcal: number
  protein: number
  fat: number
  carbs: number
  group: FoodGroup
  /** создан пользователем — можно редактировать и удалять */
  custom: boolean
}

export interface Entry {
  id: string
  date: string
  meal: Meal
  name: string
  /** граммы порции; null — если калории введены вручную */
  grams: number | null
  kcal: number
  protein: number
  fat: number
  carbs: number
  foodId: string | null
  createdAt: number
}

export interface WeightEntry {
  id: string
  date: string
  kg: number
  createdAt: number
}

/** Ощущение после сна. */
export type SleepFeeling = 'rested' | 'good' | 'neutral' | 'heavy' | 'broken'

/** Ночной или дневной сон. */
export type SleepKind = 'night' | 'day'

export interface SleepSettings {
  /** начало ночного сна, HH:MM */
  nightStart: string
  /** конец ночного сна, HH:MM */
  nightEnd: string
}

export interface SleepEntry {
  id: string
  /** день пробуждения: сон «за ночь с 27 на 28» относится к 28-му */
  date: string
  bedTime: string
  wakeTime: string
  /** длительность в минутах, считается по времени */
  minutes: number
  /** ночной или дневной */
  kind: SleepKind
  /** как спалось, 1–5 */
  quality: number
  feeling: SleepFeeling
  /** насколько заряжен, 1–10 */
  energy: number
  note: string
  createdAt: number
}

/** Обхваты тела: замер за конкретный день. */
export type MeasureKey = 'chest' | 'waist' | 'hips' | 'biceps'

export interface MeasureEntry {
  id: string
  date: string
  /** сантиметры; null — в этот день не мерили */
  chest: number | null
  waist: number | null
  hips: number | null
  biceps: number | null
  createdAt: number
}

export type WaterMode = 'numeric' | 'glasses'

export interface WaterSettings {
  mode: WaterMode
  /** сколько нужно выпить за день, мл */
  goalMl: number
}

export interface Settings {
  theme: Theme
  notifications: NotificationSettings
  fasting: FastingSettings
  water: WaterSettings
  sleep: SleepSettings
}

export type ReminderId = 'breakfast' | 'lunch' | 'dinner' | 'snack' | 'weight' | 'measures'

export interface ReminderConfig {
  enabled: boolean
  /** время в формате HH:MM */
  time: string
  /** 0–6, используется только для недельного напоминания */
  weekday: number
}

export interface NotificationSettings {
  enabled: boolean
  reminders: Record<ReminderId, ReminderConfig>
}

export type FastingProtocolId = '14:10' | '16:8' | '18:6' | '20:4' | '23:1'

/** Завершённый цикл голодания: от закрытия окна до его следующего открытия. */
export interface FastingSession {
  id: string
  startedAt: number
  endedAt: number
  plannedMinutes: number
  actualMinutes: number
  protocol: FastingProtocolId
}

export interface FastingSettings {
  enabled: boolean
  protocol: FastingProtocolId
  /** начало окна еды, HH:MM */
  windowStart: string
  /** когда началось текущее голодание (ms), null — цикл не идёт */
  activeStart: number | null
  /** протокол, с которым начат текущий цикл */
  activeProtocol: FastingProtocolId | null
}

export interface AppState {
  version: 1
  onboarded: boolean
  profile: Profile
  targets: Targets
  foods: Food[]
  entries: Entry[]
  weights: WeightEntry[]
  sleeps: SleepEntry[]
  measures: MeasureEntry[]
  fastingSessions: FastingSession[]
  /** выпитая вода по дням: YYYY-MM-DD → мл */
  water: Record<string, number>
  settings: Settings
}

export type TabId = 'today' | 'sleep' | 'weight' | 'stats' | 'settings'
