import { useMemo, useState } from 'react'
import { actions, useApp } from '../store'
import type { SleepEntry, SleepFeeling, SleepKind } from '../types'
import { addDays, humanDay, todayISO, formatDayShort } from '../lib/date'
import {
  SLEEP_FEELINGS,
  SLEEP_GOAL_MINUTES,
  calcSleepMinutes,
  feelingLabel,
  formatSleepDuration,
  parseClockMinutes,
  qualityLabel,
  sleepKindFor,
  sleepKindLabel,
  sleepSeries,
  sleepSort,
  sleepSummary,
} from '../lib/sleep'
import { Sheet } from '../components/Sheet'
import { Icon } from '../components/Icon'
import { EmptyState, Field, Segmented, TextInput } from '../components/Controls'
import { DurationBars } from '../components/Charts'

export function SleepScreen() {
  const state = useApp()
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<SleepEntry | null>(null)
  const [allOpen, setAllOpen] = useState(false)

  const sleeps = useMemo(() => [...state.sleeps].sort(sleepSort), [state.sleeps])
  const last = sleeps[0]
  const series = useMemo(
    () => sleepSeries(sleeps, addDays(todayISO(), -13), todayISO()),
    [sleeps],
  )
  const summary = useMemo(() => sleepSummary(sleeps, 14), [sleeps])

  return (
    <div className="screen">
      <header className="screen-head screen-head--title">
        <h1 className="screen-title">Сон</h1>
        <button type="button" className="link-btn link-btn--strong" onClick={() => setAdding(true)}>
          Добавить
        </button>
      </header>

      {last ? (
        <section className="card sleep-hero">
          <div className="hero-label">Последний сон · {humanDay(last.date).toLowerCase()}</div>
          <div className="sleep-duration">{formatSleepDuration(last.minutes)}</div>
          <div className="sleep-times">
            {last.bedTime} → {last.wakeTime}
          </div>
          <div className="sleep-pills">
            <span className="sleep-pill">
              <Icon name={last.kind === 'day' ? 'sun' : 'moon'} size={14} strokeWidth={2} />
              {sleepKindLabel(last.kind)}
            </span>
            <span className="sleep-pill">
              <Icon name="sparkle" size={14} strokeWidth={2} />
              {qualityLabel(last.quality)}
            </span>
            <span className="sleep-pill">
              <Icon name="flame" size={14} strokeWidth={2} />
              {last.energy} из 10
            </span>
            <span className="sleep-pill">{feelingLabel(last.feeling)}</span>
          </div>
        </section>
      ) : (
        <section className="card">
          <EmptyState
            title="Как спалось?"
            text="Записывайте сон утром: длительность, качество, ощущение после пробуждения и заряд. Через неделю появится динамика."
          />
          <button type="button" className="btn btn-primary btn-block" onClick={() => setAdding(true)}>
            Добавить первый сон
          </button>
        </section>
      )}

      {sleeps.length > 0 ? (
        <section className="card">
          <div className="card-head">
            <h2 className="card-title">Динамика</h2>
            <span className="card-caption">
              14 ночей · в среднем {formatSleepDuration(summary.avgMinutes)}
            </span>
          </div>
          <DurationBars days={series} goalMinutes={SLEEP_GOAL_MINUTES} />
          <div className="chart-legend">
            <span className="legend-item">
              <span className="legend-dot legend-dot--sleep" /> ночной
            </span>
            <span className="legend-item">
              <span className="legend-dot legend-dot--sleep-day" /> дневной
            </span>
            <span className="legend-item">
              <span className="legend-line" /> цель 8 ч
            </span>
          </div>
          {summary.dayCount > 0 ? (
            <p className="form-note">
              Дневной сон за 14 дней: {formatSleepDuration(summary.dayTotal)} · дней с дневным сном:{' '}
              {summary.dayDays} · в среднем {formatSleepDuration(summary.avgDayMinutes)} за раз.
            </p>
          ) : null}
        </section>
      ) : null}

      {sleeps.length > 0 ? (
        <section className="card">
          <div className="card-head">
            <h2 className="card-title">Записи</h2>
            {sleeps.length > 6 ? (
              <button type="button" className="link-btn" onClick={() => setAllOpen(true)}>
                Все
              </button>
            ) : null}
          </div>
          <div className="sleep-list">
            {sleeps.slice(0, 6).map((sleep) => (
              <SleepRow key={sleep.id} sleep={sleep} onClick={() => setEditing(sleep)} />
            ))}
          </div>
        </section>
      ) : null}

      {adding ? (
        <SleepSheet key="new" entry={null} onClose={() => setAdding(false)} />
      ) : null}

      {editing ? (
        <SleepSheet key={editing.id} entry={editing} onClose={() => setEditing(null)} />
      ) : null}

      <Sheet open={allOpen} title="Все сны" onClose={() => setAllOpen(false)}>
        <div className="sleep-list">
          {sleeps.map((sleep) => (
            <SleepRow
              key={sleep.id}
              sleep={sleep}
              wide
              onClick={() => {
                setAllOpen(false)
                setEditing(sleep)
              }}
            />
          ))}
        </div>
      </Sheet>
    </div>
  )
}

function SleepRow({
  sleep,
  onClick,
  wide = false,
}: {
  sleep: SleepEntry
  onClick: () => void
  wide?: boolean
}) {
  return (
    <button type="button" className={`sleep-row ${wide ? 'sleep-row--wide' : ''}`} onClick={onClick}>
      <span className="sleep-row-main">
        <span className="sleep-row-title">
          {wide ? `${formatDayShort(sleep.date)} · ${humanDay(sleep.date)}` : humanDay(sleep.date)}
        </span>
        <span className="sleep-row-sub">
          {sleepKindLabel(sleep.kind).toLowerCase()} · {sleep.bedTime} → {sleep.wakeTime} ·{' '}
          {qualityLabel(sleep.quality).toLowerCase()}
        </span>
      </span>
      <span className="sleep-row-duration">{formatSleepDuration(sleep.minutes)}</span>
      <span className="sleep-row-energy">{sleep.energy}/10</span>
    </button>
  )
}

/** Сдвиг времени на минуты (с переходом через полночь). */
function shiftTime(time: string, deltaMinutes: number): string {
  const start = parseClockMinutes(time)
  if (start === null) return time
  const total = (start + deltaMinutes + 24 * 60) % (24 * 60)
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

function SleepSheet({ entry, onClose }: { entry: SleepEntry | null; onClose: () => void }) {
  const state = useApp()
  const sleepSettings = state.settings.sleep
  const [date, setDate] = useState(entry?.date ?? todayISO())
  const [bedTime, setBedTime] = useState(entry?.bedTime ?? '23:30')
  const [wakeTime, setWakeTime] = useState(entry?.wakeTime ?? '07:00')
  const [kind, setKind] = useState<SleepKind>(
    entry?.kind ?? sleepKindFor(entry?.bedTime ?? '23:30', sleepSettings),
  )
  const [kindTouched, setKindTouched] = useState(Boolean(entry))
  const [wakeTouched, setWakeTouched] = useState(Boolean(entry))
  const [quality, setQuality] = useState(entry?.quality ?? 3)
  const [feeling, setFeeling] = useState<SleepFeeling>(entry?.feeling ?? 'neutral')
  const [energy, setEnergy] = useState(entry?.energy ?? 6)
  const [note, setNote] = useState(entry?.note ?? '')

  const minutes = calcSleepMinutes(bedTime, wakeTime)
  const valid = minutes > 0 && minutes <= 24 * 60

  const changeBedTime = (value: string) => {
    setBedTime(value)
    const nextKind = kindTouched ? kind : sleepKindFor(value, sleepSettings)
    if (!kindTouched) setKind(nextKind)
    if (!wakeTouched) setWakeTime(shiftTime(value, nextKind === 'day' ? 90 : 480))
  }

  const changeKind = (value: SleepKind) => {
    setKind(value)
    setKindTouched(true)
    if (!wakeTouched) setWakeTime(shiftTime(bedTime, value === 'day' ? 90 : 480))
  }

  const save = () => {
    if (!valid) return
    const payload = {
      date,
      bedTime,
      wakeTime,
      minutes,
      kind,
      quality,
      feeling,
      energy,
      note: note.trim(),
    }
    if (entry) actions.updateSleep(entry.id, payload)
    else actions.addSleep(payload)
    onClose()
  }

  return (
    <Sheet
      open
      title={entry ? 'Сон' : 'Новый сон'}
      variant="bottom"
      onClose={onClose}
      leftAction={
        entry ? (
          <button
            type="button"
            className="link-btn link-btn--danger"
            onClick={() => {
              actions.deleteSleep(entry.id)
              onClose()
            }}
          >
            Удалить
          </button>
        ) : undefined
      }
    >
      <div className="stack">
        <Field label="Дата пробуждения" hint="Сон «с 27 на 28» записывается 28-м числом">
          <div className="input-wrap">
            <input
              className="input"
              type="date"
              value={date}
              max={todayISO()}
              onChange={(event) => setDate(event.target.value)}
            />
          </div>
        </Field>

        <div className="time-row">
          <label className="time-field">
            <span className="field-label">Лёг</span>
            <input
              className="time-input"
              type="time"
              value={bedTime}
              onChange={(event) => changeBedTime(event.target.value)}
            />
          </label>
          <label className="time-field">
            <span className="field-label">Встал</span>
            <input
              className="time-input"
              type="time"
              value={wakeTime}
              onChange={(event) => {
                setWakeTime(event.target.value)
                setWakeTouched(true)
              }}
            />
          </label>
        </div>

        <div className="sleep-total">
          <span className="sleep-total-value">{formatSleepDuration(minutes)}</span>
          <span className="sleep-total-label">длительность</span>
        </div>

        <Field
          label="Какой это сон"
          hint={`Ночью считается сон с ${sleepSettings.nightStart} до ${sleepSettings.nightEnd} — тип подставляется сам, но его можно поменять`}
        >
          <Segmented
            value={kind}
            onChange={changeKind}
            options={[
              { id: 'night', label: 'Ночной' },
              { id: 'day', label: 'Дневной' },
            ]}
            ariaLabel="Тип сна"
          />
        </Field>

        <div className="field">
          <span className="field-label">Как спалось</span>
          <div className="quality-row">
            {[1, 2, 3, 4, 5].map((value) => (
              <button
                key={value}
                type="button"
                className={`quality-btn ${value <= quality ? 'is-filled' : ''} ${value === quality ? 'is-active' : ''}`}
                aria-label={qualityLabel(value)}
                aria-pressed={value === quality}
                onClick={() => setQuality(value)}
              >
                <Icon name="moon" size={21} strokeWidth={1.6} />
              </button>
            ))}
          </div>
          <span className="quality-caption">{qualityLabel(quality)}</span>
        </div>

        <div className="field">
          <span className="field-label">Ощущение после сна</span>
          <div className="chips chips--wrap">
            {SLEEP_FEELINGS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`chip ${feeling === item.id ? 'is-active' : ''}`}
                aria-pressed={feeling === item.id}
                onClick={() => setFeeling(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <span className="field-label">Насколько заряжен</span>
          <div className="energy-row">
            <span className="energy-value">{energy}</span>
            <span className="energy-max">из 10</span>
          </div>
          <input
            className="range"
            type="range"
            min={1}
            max={10}
            step={1}
            value={energy}
            aria-label="Насколько заряжен от 1 до 10"
            onChange={(event) => setEnergy(Number(event.target.value))}
          />
          <div className="range-labels">
            <span>разбитый</span>
            <span>полон сил</span>
          </div>
        </div>

        <Field label="Заметка" hint="Необязательно">
          <TextInput
            value={note}
            onChange={setNote}
            placeholder="Например, поздно лёг"
            maxLength={120}
          />
        </Field>

        <button type="button" className="btn btn-primary btn-block" disabled={!valid} onClick={save}>
          {entry ? 'Сохранить' : 'Добавить сон'}
        </button>
      </div>
    </Sheet>
  )
}
