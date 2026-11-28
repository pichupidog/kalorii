const MONTHS_GEN = [
  'января',
  'февраля',
  'марта',
  'апреля',
  'мая',
  'июня',
  'июля',
  'августа',
  'сентября',
  'октября',
  'ноября',
  'декабря',
]

const MONTHS_NOM = [
  'Январь',
  'Февраль',
  'Март',
  'Апрель',
  'Май',
  'Июнь',
  'Июль',
  'Август',
  'Сентябрь',
  'Октябрь',
  'Ноябрь',
  'Декабрь',
]

const WEEKDAYS_SHORT = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб']
const WEEKDAYS_FULL = [
  'воскресенье',
  'понедельник',
  'вторник',
  'среда',
  'четверг',
  'пятница',
  'суббота',
]

const pad = (n: number) => String(n).padStart(2, '0')

/** Локальная дата в формате YYYY-MM-DD (без сдвигов часового пояса). */
export function toISODate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function todayISO(): string {
  return toISODate(new Date())
}

export function parseISO(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, (m ?? 1) - 1, d ?? 1)
}

export function addDays(iso: string, days: number): string {
  const date = parseISO(iso)
  date.setDate(date.getDate() + days)
  return toISODate(date)
}

export function daysBetween(fromISO: string, toISOStr: string): number {
  const a = parseISO(fromISO).getTime()
  const b = parseISO(toISOStr).getTime()
  return Math.round((b - a) / 86_400_000)
}

export function isToday(iso: string): boolean {
  return iso === todayISO()
}

export function formatDay(iso: string): string {
  const date = parseISO(iso)
  return `${date.getDate()} ${MONTHS_GEN[date.getMonth()]}`
}

export function formatDayShort(iso: string): string {
  const date = parseISO(iso)
  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}`
}

export function formatDayLong(iso: string): string {
  const date = parseISO(iso)
  const weekday = WEEKDAYS_FULL[date.getDay()]
  return `${weekday[0].toUpperCase()}${weekday.slice(1)}, ${date.getDate()} ${MONTHS_GEN[date.getMonth()]}`
}

export function weekdayShort(iso: string): string {
  return WEEKDAYS_SHORT[parseISO(iso).getDay()]
}

export function monthTitle(iso: string): string {
  const date = parseISO(iso)
  return `${MONTHS_NOM[date.getMonth()]} ${date.getFullYear()}`
}

/** «Сегодня», «Вчера» или дата словами. */
export function humanDay(iso: string): string {
  const delta = daysBetween(iso, todayISO())
  if (delta === 0) return 'Сегодня'
  if (delta === 1) return 'Вчера'
  if (delta === 2) return 'Позавчера'
  if (delta === -1) return 'Завтра'
  return formatDay(iso)
}

export function relativeDay(iso: string): string {
  const date = parseISO(iso)
  const now = new Date()
  const sameYear = date.getFullYear() === now.getFullYear()
  return sameYear ? formatDay(iso) : `${formatDay(iso)} ${date.getFullYear()}`
}
