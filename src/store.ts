import { useSyncExternalStore } from 'react'
import type {
  AppState,
  Entry,
  Food,
  MeasureEntry,
  Meal,
  Profile,
  SleepEntry,
  Targets,
  Theme,
  WeightEntry,
} from './types'
import { SEED_FOODS } from './lib/foods'
import { autoTargets } from './lib/calc'
import { todayISO } from './lib/date'
import { calcSleepMinutes } from './lib/sleep'

const STORAGE_KEY = 'calorie-app.v1'

export const DEFAULT_PROFILE: Profile = {
  name: '',
  sex: 'male',
  age: 30,
  heightCm: 175,
  weightKg: 75,
  activity: 'moderate',
  goal: 'lose',
  targetWeightKg: null,
}

export function uid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return Math.random().toString(36).slice(2) + Date.now().toString(36)
}

function emptyState(): AppState {
  return {
    version: 1,
    onboarded: false,
    profile: { ...DEFAULT_PROFILE },
    targets: autoTargets(DEFAULT_PROFILE),
    foods: SEED_FOODS.map((f) => ({ ...f })),
    entries: [],
    weights: [],
    sleeps: [],
    measures: [],
    settings: { theme: 'system' },
  }
}

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const num = (v: unknown, fallback: number): number => (isNum(v) ? v : fallback)
const str = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : fallback)

function normalizeFood(raw: unknown): Food | null {
  if (!raw || typeof raw !== 'object') return null
  const f = raw as Record<string, unknown>
  const name = str(f.name).trim()
  if (!name) return null
  return {
    id: str(f.id) || uid(),
    name,
    kcal: Math.max(0, num(f.kcal, 0)),
    protein: Math.max(0, num(f.protein, 0)),
    fat: Math.max(0, num(f.fat, 0)),
    carbs: Math.max(0, num(f.carbs, 0)),
    group: (str(f.group, 'custom') as Food['group']) ?? 'custom',
    custom: f.custom === true,
  }
}

function normalizeEntry(raw: unknown): Entry | null {
  if (!raw || typeof raw !== 'object') return null
  const e = raw as Record<string, unknown>
  const date = str(e.date)
  const name = str(e.name).trim()
  if (!date || !name) return null
  const meal = str(e.meal, 'snack') as Meal
  if (!['breakfast', 'lunch', 'dinner', 'snack'].includes(meal)) return null
  return {
    id: str(e.id) || uid(),
    date,
    meal,
    name,
    grams: isNum(e.grams) ? e.grams : null,
    kcal: Math.max(0, num(e.kcal, 0)),
    protein: Math.max(0, num(e.protein, 0)),
    fat: Math.max(0, num(e.fat, 0)),
    carbs: Math.max(0, num(e.carbs, 0)),
    foodId: typeof e.foodId === 'string' ? e.foodId : null,
    createdAt: num(e.createdAt, Date.now()),
  }
}

function normalizeWeight(raw: unknown): WeightEntry | null {
  if (!raw || typeof raw !== 'object') return null
  const w = raw as Record<string, unknown>
  const date = str(w.date)
  if (!date || !isNum(w.kg)) return null
  return {
    id: str(w.id) || uid(),
    date,
    kg: Math.round(w.kg * 100) / 100,
    createdAt: num(w.createdAt, Date.now()),
  }
}

function normalizeSleep(raw: unknown): SleepEntry | null {
  if (!raw || typeof raw !== 'object') return null
  const s = raw as Record<string, unknown>
  const date = str(s.date)
  if (!date) return null
  const bedTime = /^\d{2}:\d{2}$/.test(str(s.bedTime)) ? str(s.bedTime) : '23:30'
  const wakeTime = /^\d{2}:\d{2}$/.test(str(s.wakeTime)) ? str(s.wakeTime) : '07:00'
  const feeling = str(s.feeling, 'neutral')
  const allowed: SleepEntry['feeling'][] = ['rested', 'good', 'neutral', 'heavy', 'broken']
  return {
    id: str(s.id) || uid(),
    date,
    bedTime,
    wakeTime,
    minutes: Math.min(24 * 60, Math.max(1, Math.round(num(s.minutes, calcSleepMinutes(bedTime, wakeTime))))),
    quality: Math.min(5, Math.max(1, Math.round(num(s.quality, 3)))),
    feeling: allowed.includes(feeling as SleepEntry['feeling'])
      ? (feeling as SleepEntry['feeling'])
      : 'neutral',
    energy: Math.min(10, Math.max(1, Math.round(num(s.energy, 5)))),
    note: str(s.note),
    createdAt: num(s.createdAt, Date.now()),
  }
}

function normalizeMeasure(raw: unknown): MeasureEntry | null {
  if (!raw || typeof raw !== 'object') return null
  const m = raw as Record<string, unknown>
  const date = str(m.date)
  if (!date) return null
  const cm = (value: unknown): number | null => {
    if (!isNum(value) || value <= 0) return null
    return Math.round(Math.min(300, Math.max(10, value)) * 10) / 10
  }
  return {
    id: str(m.id) || uid(),
    date,
    chest: cm(m.chest),
    waist: cm(m.waist),
    hips: cm(m.hips),
    biceps: cm(m.biceps),
    createdAt: num(m.createdAt, Date.now()),
  }
}

function normalize(raw: unknown): AppState {
  const base = emptyState()
  if (!raw || typeof raw !== 'object') return base
  const r = raw as Record<string, unknown>
  const profileRaw = (r.profile ?? {}) as Record<string, unknown>

  const profile: Profile = {
    name: str(profileRaw.name),
    sex: profileRaw.sex === 'female' ? 'female' : 'male',
    age: Math.min(120, Math.max(10, Math.round(num(profileRaw.age, base.profile.age)))),
    heightCm: Math.min(250, Math.max(100, Math.round(num(profileRaw.heightCm, base.profile.heightCm)))),
    weightKg: Math.min(400, Math.max(20, num(profileRaw.weightKg, base.profile.weightKg))),
    activity: (str(profileRaw.activity, 'moderate') as Profile['activity']) ?? 'moderate',
    goal: (str(profileRaw.goal, 'lose') as Profile['goal']) ?? 'lose',
    targetWeightKg: isNum(profileRaw.targetWeightKg)
      ? Math.min(400, Math.max(20, profileRaw.targetWeightKg))
      : null,
  }

  const targetsRaw = (r.targets ?? {}) as Record<string, unknown>
  const targets: Targets = {
    kcal: Math.min(10000, Math.max(400, Math.round(num(targetsRaw.kcal, base.targets.kcal)))),
    protein: Math.max(0, Math.round(num(targetsRaw.protein, base.targets.protein))),
    fat: Math.max(0, Math.round(num(targetsRaw.fat, base.targets.fat))),
    carbs: Math.max(0, Math.round(num(targetsRaw.carbs, base.targets.carbs))),
    manual: targetsRaw.manual === true,
  }

  const foods: Food[] = Array.isArray(r.foods)
    ? (r.foods.map(normalizeFood).filter(Boolean) as Food[])
    : []
  const known = new Set(foods.map((f) => f.id))
  for (const seed of SEED_FOODS) {
    if (!known.has(seed.id)) foods.push({ ...seed })
  }

  const entries: Entry[] = Array.isArray(r.entries)
    ? (r.entries.map(normalizeEntry).filter(Boolean) as Entry[])
    : []
  entries.sort((a, b) => a.createdAt - b.createdAt)

  const weights: WeightEntry[] = Array.isArray(r.weights)
    ? (r.weights.map(normalizeWeight).filter(Boolean) as WeightEntry[])
    : []
  weights.sort((a, b) => a.date.localeCompare(b.date))

  const sleeps: SleepEntry[] = Array.isArray(r.sleeps)
    ? (r.sleeps.map(normalizeSleep).filter(Boolean) as SleepEntry[])
    : []
  sleeps.sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt)

  const measures: MeasureEntry[] = Array.isArray(r.measures)
    ? (r.measures.map(normalizeMeasure).filter(Boolean) as MeasureEntry[])
    : []
  measures.sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt)

  const settingsRaw = (r.settings ?? {}) as Record<string, unknown>
  const theme = str(settingsRaw.theme, 'system') as Theme

  return {
    version: 1,
    onboarded: r.onboarded === true,
    profile,
    targets,
    foods,
    entries,
    weights,
    sleeps,
    measures,
    settings: { theme: ['system', 'light', 'dark'].includes(theme) ? theme : 'system' },
  }
}

function load(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return emptyState()
    return normalize(JSON.parse(raw))
  } catch {
    return emptyState()
  }
}

let state: AppState = load()
const listeners = new Set<() => void>()

function persist(): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch (error) {
    console.error('Не удалось сохранить данные', error)
  }
}

function commit(next: AppState): void {
  state = next
  persist()
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function getSnapshot(): AppState {
  return state
}

export function useApp(): AppState {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

export function getState(): AppState {
  return state
}

export interface NewEntryInput {
  date: string
  meal: Meal
  name: string
  grams: number | null
  kcal: number
  protein: number
  fat: number
  carbs: number
  foodId: string | null
}

export const actions = {
  completeOnboarding(profile: Profile): void {
    const targets = autoTargets(profile)
    const weight: WeightEntry[] =
      profile.weightKg > 0
        ? [{ id: uid(), date: todayISO(), kg: profile.weightKg, createdAt: Date.now() }]
        : []
    commit({ ...state, onboarded: true, profile, targets, weights: weight })
  },

  updateProfile(patch: Partial<Profile>): void {
    const profile = { ...state.profile, ...patch }
    const targets = state.targets.manual ? state.targets : autoTargets(profile)
    commit({ ...state, profile, targets })
  },

  setTargets(targets: Targets): void {
    commit({ ...state, targets: { ...targets, manual: true } })
  },

  recalcTargets(): void {
    commit({ ...state, targets: autoTargets(state.profile) })
  },

  addEntry(input: NewEntryInput): void {
    const entry: Entry = {
      ...input,
      id: uid(),
      createdAt: Date.now(),
    }
    commit({ ...state, entries: [...state.entries, entry] })
  },

  updateEntry(id: string, patch: Partial<Entry>): void {
    commit({
      ...state,
      entries: state.entries.map((entry) => (entry.id === id ? { ...entry, ...patch } : entry)),
    })
  },

  deleteEntry(id: string): void {
    commit({ ...state, entries: state.entries.filter((entry) => entry.id !== id) })
  },

  addFood(input: Omit<Food, 'id' | 'custom'>): string {
    const food: Food = { ...input, id: uid(), custom: true }
    commit({ ...state, foods: [...state.foods, food] })
    return food.id
  },

  updateFood(id: string, patch: Partial<Food>): void {
    commit({
      ...state,
      foods: state.foods.map((food) => (food.id === id ? { ...food, ...patch, custom: true } : food)),
    })
  },

  deleteFood(id: string): void {
    commit({ ...state, foods: state.foods.filter((food) => !(food.id === id && food.custom)) })
  },

  addWeight(kg: number, date: string): void {
    const value = Math.round(kg * 100) / 100
    const existing = state.weights.find((w) => w.date === date)
    const weights = existing
      ? state.weights.map((w) => (w.id === existing.id ? { ...w, kg: value } : w))
      : [...state.weights, { id: uid(), date, kg: value, createdAt: Date.now() }]
    weights.sort((a, b) => a.date.localeCompare(b.date))
    const latest = weights[weights.length - 1]
    commit({
      ...state,
      weights,
      profile: latest ? { ...state.profile, weightKg: latest.kg } : state.profile,
    })
  },

  deleteWeight(id: string): void {
    const weights = state.weights.filter((w) => w.id !== id)
    const latest = weights[weights.length - 1]
    commit({
      ...state,
      weights,
      profile: latest ? { ...state.profile, weightKg: latest.kg } : state.profile,
    })
  },

  addSleep(input: Omit<SleepEntry, 'id' | 'createdAt'>): void {
    const sleep: SleepEntry = { ...input, id: uid(), createdAt: Date.now() }
    commit({ ...state, sleeps: [...state.sleeps, sleep] })
  },

  updateSleep(id: string, patch: Partial<SleepEntry>): void {
    commit({
      ...state,
      sleeps: state.sleeps.map((sleep) => (sleep.id === id ? { ...sleep, ...patch } : sleep)),
    })
  },

  deleteSleep(id: string): void {
    commit({ ...state, sleeps: state.sleeps.filter((sleep) => sleep.id !== id) })
  },

  addMeasure(input: Omit<MeasureEntry, 'id' | 'createdAt'>): void {
    const measure: MeasureEntry = { ...input, id: uid(), createdAt: Date.now() }
    commit({ ...state, measures: [...state.measures, measure] })
  },

  updateMeasure(id: string, patch: Partial<MeasureEntry>): void {
    commit({
      ...state,
      measures: state.measures.map((measure) =>
        measure.id === id ? { ...measure, ...patch } : measure,
      ),
    })
  },

  deleteMeasure(id: string): void {
    commit({ ...state, measures: state.measures.filter((measure) => measure.id !== id) })
  },

  setTheme(theme: Theme): void {
    commit({ ...state, settings: { ...state.settings, theme } })
  },

  exportData(): string {
    return JSON.stringify(state, null, 2)
  },

  importData(text: string): { ok: boolean; error?: string } {
    try {
      const parsed = JSON.parse(text) as Record<string, unknown>
      if (!parsed || typeof parsed !== 'object' || !parsed.profile) {
        return { ok: false, error: 'Файл не похож на резервную копию этого приложения.' }
      }
      const next = normalize(parsed)
      next.onboarded = true
      commit(next)
      return { ok: true }
    } catch {
      return { ok: false, error: 'Не удалось прочитать файл: повреждённый JSON.' }
    }
  },

  resetAll(): void {
    try {
      localStorage.removeItem(STORAGE_KEY)
    } catch {
      /* игнорируем */
    }
    const fresh = emptyState()
    for (const listener of listeners) listener()
    state = fresh
    persist()
  },
}
