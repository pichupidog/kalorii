import type { FastingProtocolId, FastingSession, Settings } from '../types'
import { addDays, daysBetween, toISODate, todayISO } from './date'

export interface FastingProtocol {
  id: FastingProtocolId
  label: string
  tagline: string
  description: string
  fastHours: number
  eatHours: number
  accent: 'easy' | 'classic' | 'advanced' | 'hard'
}

export const FASTING_PROTOCOLS: FastingProtocol[] = [
  {
    id: '14:10',
    label: '14:10',
    tagline: 'Мягкий старт',
    description: '14 часов без еды, 10 — окно еды. Можно ужинать в 20:00 и завтракать в 10:00.',
    fastHours: 14,
    eatHours: 10,
    accent: 'easy',
  },
  {
    id: '16:8',
    label: '16:8',
    tagline: 'Классика',
    description: 'Самый изученный режим: 16 часов голода и 8 часов еды. Например, 12:00–20:00.',
    fastHours: 16,
    eatHours: 8,
    accent: 'classic',
  },
  {
    id: '18:6',
    label: '18:6',
    tagline: 'Продвинутый',
    description: '18 часов голода, 6 часов еды. Сложнее социально: обычно два приёма пищи.',
    fastHours: 18,
    eatHours: 6,
    accent: 'advanced',
  },
  {
    id: '20:4',
    label: '20:4',
    tagline: 'Воин',
    description: '4 часа еды в сутки. Подходит только опытным и не на каждый день.',
    fastHours: 20,
    eatHours: 4,
    accent: 'hard',
  },
  {
    id: '23:1',
    label: '23:1',
    tagline: 'OMAD',
    description: 'Один приём пищи в день. Очень требовательно к качеству рациона.',
    fastHours: 23,
    eatHours: 1,
    accent: 'hard',
  },
]

export function fastingProtocol(id: FastingProtocolId): FastingProtocol {
  return FASTING_PROTOCOLS.find((item) => item.id === id) ?? FASTING_PROTOCOLS[1]
}

export interface FastingPhase {
  from: number
  to: number
  title: string
  text: string
}

export const FASTING_PHASES: FastingPhase[] = [
  {
    from: 0,
    to: 4,
    title: 'Пищеварение',
    text: 'Организм разбирает последний приём пищи, инсулин повышен, жир не тратится.',
  },
  {
    from: 4,
    to: 8,
    title: 'Сахар снижается',
    text: 'Глюкоза крови падает, в дело идёт гликоген из печени и мышц.',
  },
  {
    from: 8,
    to: 12,
    title: 'Жиросжигание',
    text: 'Запасы гликогена заканчиваются, растёт использование жирных кислот.',
  },
  {
    from: 12,
    to: 16,
    title: 'Кетоз',
    text: 'Печень начинает производить кетоны, аппетит часто снижается.',
  },
  {
    from: 16,
    to: 30,
    title: 'Глубокий кетоз',
    text: 'Дольше без еды — больше кетонов. Аутофагия изучена в основном на животных, у людей данных мало.',
  },
]

const pad = (value: number) => String(value).padStart(2, '0')

export function parseTime(value: string): number {
  const [hours, minutes] = value.split(':').map(Number)
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return 0
  return ((hours * 60 + minutes) % 1440 + 1440) % 1440
}

export function formatClock(minutes: number): string {
  const normalized = ((Math.round(minutes) % 1440) + 1440) % 1440
  return `${pad(Math.floor(normalized / 60))}:${pad(normalized % 60)}`
}

export interface FastingState {
  enabled: boolean
  protocol: FastingProtocol
  mode: 'fasting' | 'eating'
  fastMinutes: number
  eatMinutes: number
  /** прогресс текущей фазы 0..1 */
  progress: number
  remainingMinutes: number
  endsAt: number
  startedAt: number
  windowFrom: number
  windowTo: number
  phase: FastingPhase
  phaseProgress: number
  nowMinutes: number
}

/** Текущее состояние окна еды и голодания. */
export function computeFasting(
  settings: Settings['fasting'],
  now: Date = new Date(),
): FastingState {
  const protocol = fastingProtocol(settings.protocol)
  const fastMinutes = protocol.fastHours * 60
  const eatMinutes = protocol.eatHours * 60
  const windowFrom = parseTime(settings.windowStart)
  const windowTo = (windowFrom + eatMinutes) % 1440
  const nowMinutes = now.getHours() * 60 + now.getMinutes()

  // окно еды может переходить через полночь
  const inWindow =
    windowFrom + eatMinutes <= 1440
      ? nowMinutes >= windowFrom && nowMinutes < windowFrom + eatMinutes
      : nowMinutes >= windowFrom || nowMinutes < windowTo

  if (inWindow) {
    const elapsed = (nowMinutes - windowFrom + 1440) % 1440
    const remaining = eatMinutes - elapsed
    return {
      enabled: settings.enabled,
      protocol,
      mode: 'eating',
      fastMinutes,
      eatMinutes,
      progress: Math.min(1, elapsed / eatMinutes),
      remainingMinutes: Math.max(0, remaining),
      endsAt: windowTo,
      startedAt: windowFrom,
      windowFrom,
      windowTo,
      phase: FASTING_PHASES[0],
      phaseProgress: 0,
      nowMinutes,
    }
  }

  const fastStart = windowTo
  const elapsed = (nowMinutes - fastStart + 1440) % 1440
  const phase = FASTING_PHASES.find((item) => elapsed >= item.from && elapsed < item.to) ?? FASTING_PHASES[FASTING_PHASES.length - 1]
  const phaseSpan = Math.max(1, Math.min(phase.to, fastMinutes) - phase.from)

  return {
    enabled: settings.enabled,
    protocol,
    mode: 'fasting',
    fastMinutes,
    eatMinutes,
    progress: Math.min(1, elapsed / fastMinutes),
    remainingMinutes: Math.max(0, fastMinutes - elapsed),
    endsAt: windowFrom,
    startedAt: fastStart,
    windowFrom,
    windowTo,
    phase,
    phaseProgress: Math.min(1, Math.max(0, (elapsed - phase.from) / phaseSpan)),
    nowMinutes,
  }
}

export function formatDuration(minutes: number): string {
  const total = Math.max(0, Math.round(minutes))
  const hours = Math.floor(total / 60)
  const rest = total % 60
  if (hours === 0) return `${rest} мин`
  if (rest === 0) return `${hours} ч`
  return `${hours} ч ${rest} мин`
}

/** Куски суток для полосы-таймлайна: где окно еды, где голод. */
export function fastingSegments(state: FastingState): { from: number; to: number; kind: 'eat' | 'fast' }[] {
  const end = state.windowFrom + state.eatMinutes
  const segments: { from: number; to: number; kind: 'eat' | 'fast' }[] =
    end <= 1440
      ? [
          { from: 0, to: state.windowFrom, kind: 'fast' },
          { from: state.windowFrom, to: end, kind: 'eat' },
          { from: end, to: 1440, kind: 'fast' },
        ]
      : [
          { from: 0, to: state.windowTo, kind: 'eat' },
          { from: state.windowTo, to: state.windowFrom, kind: 'fast' },
          { from: state.windowFrom, to: 1440, kind: 'eat' },
        ]
  return segments.filter((segment) => segment.to > segment.from)
}

/** Сколько раз за последние 7 дней окно еды было соблюдено — грубая оценка по записям. */
export const WEEKDAY_LABELS = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб']

export interface FastingDay {
  date: string
  minutes: number
  logged: boolean
}

export interface FastingStats {
  total: number
  last30: number
  avgMinutes: number
  longestMinutes: number
  avgPercent: number
  streak: number
  bestStreak: number
  days: FastingDay[]
  recent: FastingSession[]
}

/** Статистика по завершённым циклам голодания. */
export function computeFastingStats(
  sessions: FastingSession[],
  windowDays = 14,
  now: Date = new Date(),
): FastingStats {
  const sorted = [...sessions].sort((a, b) => b.endedAt - a.endedAt)
  const byDate = new Map<string, number>()
  for (const session of sessions) {
    const date = toISODate(new Date(session.endedAt))
    byDate.set(date, (byDate.get(date) ?? 0) + session.actualMinutes)
  }

  const today = todayISO()
  const from = addDays(today, -(windowDays - 1))
  const days: FastingDay[] = []
  for (let index = 0; index < windowDays; index += 1) {
    const date = addDays(from, index)
    const minutes = byDate.get(date) ?? 0
    days.push({ date, minutes, logged: minutes > 0 })
  }

  const last30 = sessions.filter((session) => session.endedAt >= now.getTime() - 30 * 86_400_000).length
  const avgMinutes = sessions.length
    ? Math.round(sessions.reduce((sum, session) => sum + session.actualMinutes, 0) / sessions.length)
    : 0
  const longestMinutes = sessions.reduce((max, session) => Math.max(max, session.actualMinutes), 0)
  const avgPercent = sessions.length
    ? Math.round(
        sessions.reduce(
          (sum, session) => sum + (session.actualMinutes / Math.max(1, session.plannedMinutes)) * 100,
          0,
        ) / sessions.length,
      )
    : 0

  let streak = 0
  let cursor = byDate.has(today) ? today : addDays(today, -1)
  while (byDate.has(cursor)) {
    streak += 1
    cursor = addDays(cursor, -1)
  }

  const dates = [...byDate.keys()].sort()
  let bestStreak = 0
  let run = 0
  let previous: string | null = null
  for (const date of dates) {
    run = previous && daysBetween(previous, date) === 1 ? run + 1 : 1
    bestStreak = Math.max(bestStreak, run)
    previous = date
  }

  return {
    total: sessions.length,
    last30,
    avgMinutes,
    longestMinutes,
    avgPercent,
    streak,
    bestStreak,
    days,
    recent: sorted.slice(0, 8),
  }
}
