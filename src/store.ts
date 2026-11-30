import { useSyncExternalStore } from 'react'
import type {
  AppState,
  Entry,
  FastingProtocolId,
  FastingSession,
  FastingSettings,
  Food,
  MeasureEntry,
  Meal,
  NotificationSettings,
  Profile,
  ReminderConfig,
  ReminderId,
  SleepEntry,
  SleepSettings,
  Targets,
  Theme,
  WaterSettings,
  WeightEntry,
} from './types'
import { SEED_FOODS } from './lib/foods'
import { autoTargets } from './lib/calc'
import { todayISO } from './lib/date'
import { DEFAULT_SLEEP_SETTINGS, calcSleepMinutes, parseClockMinutes, sleepKindFor } from './lib/sleep'
import { fastingProtocol } from './lib/fasting'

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

export const DEFAULT_REMINDERS: Record<ReminderId, ReminderConfig> = {
  breakfast: { enabled: true, time: '07:00', weekday: 1 },
  snack: { enabled: true, time: '13:00', weekday: 1 },
  lunch: { enabled: true, time: '16:00', weekday: 1 },
  dinner: { enabled: true, time: '19:00', weekday: 1 },
  weight: { enabled: true, time: '06:30', weekday: 1 },
  measures: { enabled: true, time: '10:00', weekday: 0 },
}

export const DEFAULT_FASTING: FastingSettings = {
  enabled: false,
  protocol: '16:8',
  windowStart: '12:00',
  activeStart: null,
  activeProtocol: null,
}

function cloneReminders(): Record<ReminderId, ReminderConfig> {
  const result = {} as Record<ReminderId, ReminderConfig>
  for (const key of Object.keys(DEFAULT_REMINDERS) as ReminderId[]) {
    result[key] = { ...DEFAULT_REMINDERS[key] }
  }
  return result
}

function defaultSettings(): AppState['settings'] {
  return {
    theme: 'system',
    notifications: { enabled: true, reminders: cloneReminders() },
    fasting: { ...DEFAULT_FASTING },
    water: { mode: 'glasses', goalMl: 2000 },
    sleep: { ...DEFAULT_SLEEP_SETTINGS },
  }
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
    fastingSessions: [],
    water: {},
    settings: defaultSettings(),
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

function normalizeSleep(raw: unknown, sleepSettings: SleepSettings): SleepEntry | null {
  if (!raw || typeof raw !== 'object') return null
  const s = raw as Record<string, unknown>
  const date = str(s.date)
  if (!date) return null
  const bedTime = /^\d{2}:\d{2}$/.test(str(s.bedTime)) ? str(s.bedTime) : '23:30'
  const wakeTime = /^\d{2}:\d{2}$/.test(str(s.wakeTime)) ? str(s.wakeTime) : '07:00'
  const feeling = str(s.feeling, 'neutral')
  const allowed: SleepEntry['feeling'][] = ['rested', 'good', 'neutral', 'heavy', 'broken']
  const kindRaw = str(s.kind)
  return {
    id: str(s.id) || uid(),
    date,
    bedTime,
    wakeTime,
    minutes: Math.min(24 * 60, Math.max(1, Math.round(num(s.minutes, calcSleepMinutes(bedTime, wakeTime))))),
    kind: kindRaw === 'day' || kindRaw === 'night' ? kindRaw : sleepKindFor(bedTime, sleepSettings),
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

function normalizeFastingSession(raw: unknown): FastingSession | null {
  if (!raw || typeof raw !== 'object') return null
  const s = raw as Record<string, unknown>
  if (!isNum(s.startedAt) || !isNum(s.endedAt) || s.endedAt <= s.startedAt) return null
  const protocols: FastingProtocolId[] = ['14:10', '16:8', '18:6', '20:4', '23:1']
  const protocolRaw = str(s.protocol, '16:8') as FastingProtocolId
  const derived = Math.round((s.endedAt - s.startedAt) / 60000)
  return {
    id: str(s.id) || uid(),
    startedAt: s.startedAt,
    endedAt: s.endedAt,
    plannedMinutes: Math.max(60, Math.round(num(s.plannedMinutes, 16 * 60))),
    actualMinutes: Math.min(48 * 60, Math.max(1, Math.round(num(s.actualMinutes, derived)))),
    protocol: protocols.includes(protocolRaw) ? protocolRaw : '16:8',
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

  const settingsRaw = (r.settings ?? {}) as Record<string, unknown>
  const sleepRaw = (settingsRaw.sleep ?? {}) as Record<string, unknown>
  const sleepNightStart = str(sleepRaw.nightStart)
  const sleepNightEnd = str(sleepRaw.nightEnd)
  const sleepSettings: SleepSettings = {
    nightStart: parseClockMinutes(sleepNightStart) !== null ? sleepNightStart : DEFAULT_SLEEP_SETTINGS.nightStart,
    nightEnd: parseClockMinutes(sleepNightEnd) !== null ? sleepNightEnd : DEFAULT_SLEEP_SETTINGS.nightEnd,
  }

  const sleeps: SleepEntry[] = Array.isArray(r.sleeps)
    ? (r.sleeps.map((item) => normalizeSleep(item, sleepSettings)).filter(Boolean) as SleepEntry[])
    : []
  sleeps.sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt)

  const measures: MeasureEntry[] = Array.isArray(r.measures)
    ? (r.measures.map(normalizeMeasure).filter(Boolean) as MeasureEntry[])
    : []
  measures.sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt)

  const themeRaw = str(settingsRaw.theme, 'system') as Theme

  const notificationsRaw = (settingsRaw.notifications ?? {}) as Record<string, unknown>
  const remindersRaw = (notificationsRaw.reminders ?? {}) as Record<string, unknown>
  const reminders = cloneReminders()
  for (const key of Object.keys(reminders) as ReminderId[]) {
    const item = (remindersRaw[key] ?? {}) as Record<string, unknown>
    reminders[key] = {
      enabled: item.enabled !== false,
      time: /^\d{2}:\d{2}$/.test(str(item.time)) ? str(item.time) : DEFAULT_REMINDERS[key].time,
      weekday:
        isNum(item.weekday) && item.weekday >= 0 && item.weekday <= 6
          ? Math.round(item.weekday)
          : DEFAULT_REMINDERS[key].weekday,
    }
  }
  const notifications: NotificationSettings = {
    enabled: notificationsRaw.enabled !== false,
    reminders,
  }

  const fastingRaw = (settingsRaw.fasting ?? {}) as Record<string, unknown>
  const protocols: FastingSettings['protocol'][] = ['14:10', '16:8', '18:6', '20:4', '23:1']
  const protocolRaw = str(fastingRaw.protocol, '16:8') as FastingSettings['protocol']
  const activeProtocolRaw = str(fastingRaw.activeProtocol, '') as FastingSettings['protocol']
  const fasting: FastingSettings = {
    enabled: fastingRaw.enabled === true,
    protocol: protocols.includes(protocolRaw) ? protocolRaw : '16:8',
    windowStart: /^\d{2}:\d{2}$/.test(str(fastingRaw.windowStart))
      ? str(fastingRaw.windowStart)
      : '12:00',
    activeStart: isNum(fastingRaw.activeStart) ? fastingRaw.activeStart : null,
    activeProtocol: protocols.includes(activeProtocolRaw) ? activeProtocolRaw : null,
  }

  const fastingSessions: FastingSession[] = Array.isArray(r.fastingSessions)
    ? (r.fastingSessions.map(normalizeFastingSession).filter(Boolean) as FastingSession[])
    : []
  fastingSessions.sort((a, b) => a.endedAt - b.endedAt)

  const waterRaw = (r.water ?? {}) as Record<string, unknown>
  const water: Record<string, number> = {}
  for (const [date, value] of Object.entries(waterRaw)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !isNum(value)) continue
    const ml = Math.round(Math.min(10000, Math.max(0, value)))
    if (ml > 0) water[date] = ml
  }

  const waterSettingsRaw = (settingsRaw.water ?? {}) as Record<string, unknown>
  const waterMode = str(waterSettingsRaw.mode, 'glasses') as WaterSettings['mode']
  const waterSettings: WaterSettings = {
    mode: waterMode === 'numeric' ? 'numeric' : 'glasses',
    goalMl: Math.min(5000, Math.max(500, Math.round(num(waterSettingsRaw.goalMl, 2000)))),
  }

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
    fastingSessions,
    water,
    settings: {
      theme: ['system', 'light', 'dark'].includes(themeRaw) ? themeRaw : 'system',
      notifications,
      fasting,
      water: waterSettings,
      sleep: sleepSettings,
    },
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

  setNotificationsEnabled(enabled: boolean): void {
    commit({
      ...state,
      settings: {
        ...state.settings,
        notifications: { ...state.settings.notifications, enabled },
      },
    })
  },

  setReminder(id: ReminderId, patch: Partial<ReminderConfig>): void {
    const notifications = state.settings.notifications
    commit({
      ...state,
      settings: {
        ...state.settings,
        notifications: {
          ...notifications,
          reminders: {
            ...notifications.reminders,
            [id]: { ...notifications.reminders[id], ...patch },
          },
        },
      },
    })
  },

  setFasting(patch: Partial<FastingSettings>): void {
    const next = { ...state.settings.fasting, ...patch }
    // выключили — текущий цикл не засчитываем
    if (patch.enabled === false) {
      next.activeStart = null
      next.activeProtocol = null
    }
    commit({
      ...state,
      settings: { ...state.settings, fasting: next },
    })
  },

  startFastingCycle(startedAt: number, protocol: FastingProtocolId): void {
    commit({
      ...state,
      settings: {
        ...state.settings,
        fasting: { ...state.settings.fasting, activeStart: startedAt, activeProtocol: protocol },
      },
    })
  },

  completeFastingCycle(endedAt: number): void {
    const fasting = state.settings.fasting
    if (!fasting.activeStart || !fasting.activeProtocol) return
    const protocol = fastingProtocol(fasting.activeProtocol)
    const session: FastingSession = {
      id: uid(),
      startedAt: fasting.activeStart,
      endedAt,
      plannedMinutes: protocol.fastHours * 60,
      actualMinutes: Math.max(1, Math.round((endedAt - fasting.activeStart) / 60_000)),
      protocol: fasting.activeProtocol,
    }
    commit({
      ...state,
      fastingSessions: [...state.fastingSessions, session].slice(-400),
      settings: {
        ...state.settings,
        fasting: { ...fasting, activeStart: null, activeProtocol: null },
      },
    })
  },

  clearFastingCycle(): void {
    if (!state.settings.fasting.activeStart) return
    commit({
      ...state,
      settings: {
        ...state.settings,
        fasting: { ...state.settings.fasting, activeStart: null, activeProtocol: null },
      },
    })
  },

  addWater(ml: number, date: string = todayISO()): void {
    const current = state.water[date] ?? 0
    const next = Math.max(0, Math.min(10000, Math.round(current + ml)))
    commit({ ...state, water: { ...state.water, [date]: next } })
  },

  setWater(ml: number, date: string = todayISO()): void {
    const next = Math.max(0, Math.min(10000, Math.round(ml)))
    commit({ ...state, water: { ...state.water, [date]: next } })
  },

  setWaterSettings(patch: Partial<WaterSettings>): void {
    commit({
      ...state,
      settings: { ...state.settings, water: { ...state.settings.water, ...patch } },
    })
  },

  setSleepSettings(patch: Partial<SleepSettings>): void {
    commit({
      ...state,
      settings: { ...state.settings, sleep: { ...state.settings.sleep, ...patch } },
    })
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
