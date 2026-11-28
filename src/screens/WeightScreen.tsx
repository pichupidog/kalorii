import { useEffect, useMemo, useState } from 'react'
import { actions, useApp } from '../store'
import { addDays, formatDayShort, humanDay, todayISO } from '../lib/date'
import { bmi, bmiLabel, fmtDecimal, fmtInt, pluralRu } from '../lib/calc'
import { weightTrend } from '../lib/selectors'
import { WeightChart } from '../components/Charts'
import { Sheet } from '../components/Sheet'
import { DecimalInput, EmptyState } from '../components/Controls'
import { Icon } from '../components/Icon'

export function WeightScreen() {
  const state = useApp()
  const [adding, setAdding] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)

  const sorted = useMemo(
    () =>
      [...state.weights]
        .sort((a, b) => a.date.localeCompare(b.date))
        .filter((item) => item.kg > 0),
    [state.weights],
  )

  const trend = weightTrend(state.weights)
  const current = trend.current ?? state.profile.weightKg
  const target = state.profile.targetWeightKg
  const chartPoints = sorted.slice(-40).map((item) => ({ date: item.date, kg: item.kg }))

  const bmiValue = bmi(current, state.profile.heightCm)
  const toTarget = target ? Math.round((current - target) * 10) / 10 : null
  const goalReached =
    target !== null && toTarget !== null
      ? state.profile.goal === 'lose'
        ? toTarget <= 0
        : toTarget >= 0
      : false

  return (
    <div className="screen">
      <header className="screen-head screen-head--title">
        <h1 className="screen-title">Вес</h1>
        <button type="button" className="link-btn link-btn--strong" onClick={() => setAdding(true)}>
          Добавить
        </button>
      </header>

      <section className="card card-hero">
        <div className="hero-label">Сейчас</div>
        <div className="hero-value">
          {fmtDecimal(current)}
          <span className="hero-unit">кг</span>
        </div>

        <div className="delta-row">
          <Delta label="за 7 дней" value={trend.delta7} />
          <Delta label="за 30 дней" value={trend.delta30} />
        </div>

        {target !== null ? (
          <div className={`target-line ${goalReached ? 'is-reached' : ''}`}>
            <Icon name={goalReached ? 'check' : 'weight'} size={16} strokeWidth={2} />
            {goalReached ? (
              <span>Целевой вес {fmtDecimal(target)} кг достигнут</span>
            ) : (
              <span>
                До цели {fmtDecimal(target)} кг — {fmtDecimal(Math.abs(toTarget ?? 0))} кг
              </span>
            )}
          </div>
        ) : null}

        <div className="bmi-line">
          ИМТ {fmtDecimal(bmiValue)} · {bmiLabel(bmiValue)}
        </div>
      </section>

      <section className="card">
        <div className="card-head">
          <h2 className="card-title">Динамика</h2>
          <span className="card-caption">
            {chartPoints.length > 0
              ? `${chartPoints.length} ${pluralRu(chartPoints.length, 'запись', 'записи', 'записей')} · ${fmtDecimal(Math.min(...chartPoints.map((p) => p.kg)))}–${fmtDecimal(Math.max(...chartPoints.map((p) => p.kg)))} кг`
              : 'нет данных'}
          </span>
        </div>
        <WeightChart points={chartPoints} target={target} />
      </section>

      <section className="card">
        <div className="card-head">
          <h2 className="card-title">История</h2>
          {sorted.length > 0 ? (
            <button type="button" className="link-btn" onClick={() => setHistoryOpen(true)}>
              Всё
            </button>
          ) : null}
        </div>

        {sorted.length === 0 ? (
          <EmptyState
            title="Пока пусто"
            text="Добавьте первый вес — и здесь появится история и график."
          />
        ) : (
          <div className="weight-list">
            {[...sorted]
              .reverse()
              .slice(0, 6)
              .map((item, index, array) => {
                const older = array[index + 1]
                const delta = older ? Math.round((item.kg - older.kg) * 10) / 10 : null
                return (
                  <div className="weight-row" key={item.id}>
                    <span className="weight-date">{humanDay(item.date)}</span>
                    <span className="weight-kg">{fmtDecimal(item.kg)} кг</span>
                    <span
                      className={`weight-delta ${delta === null ? 'is-flat' : delta < 0 ? 'is-down' : delta > 0 ? 'is-up' : 'is-flat'}`}
                    >
                      {delta === null ? '—' : `${delta > 0 ? '+' : ''}${fmtDecimal(delta)}`}
                    </span>
                  </div>
                )
              })}
          </div>
        )}
      </section>

      <WeightSheet open={adding} onClose={() => setAdding(false)} />
      <HistorySheet open={historyOpen} onClose={() => setHistoryOpen(false)} />
    </div>
  )
}
function Delta({ label, value }: { label: string; value: number | null }) {
  if (value === null) {
    return (
      <div className="delta is-flat">
        <span className="delta-value">—</span>
        <span className="delta-label">{label}</span>
      </div>
    )
  }
  const sign = value > 0 ? '+' : value < 0 ? '−' : ''
  return (
    <div className={`delta ${value < 0 ? 'is-down' : value > 0 ? 'is-up' : 'is-flat'}`}>
      <span className="delta-value">
        {sign}
        {fmtDecimal(Math.abs(value))} кг
      </span>
      <span className="delta-label">{label}</span>
    </div>
  )
}

function WeightSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const state = useApp()
  const last = state.weights.length > 0 ? state.weights[state.weights.length - 1].kg : state.profile.weightKg
  const [value, setValue] = useState<number | null>(last)
  const [when, setWhen] = useState<'today' | 'yesterday'>('today')

  useEffect(() => {
    if (open) {
      setValue(last)
      setWhen('today')
    }
  }, [open, last])

  const save = () => {
    if (value === null || value <= 0) return
    actions.addWeight(value, when === 'today' ? todayISO() : addDays(todayISO(), -1))
    onClose()
  }

  return (
    <Sheet
      open={open}
      title="Новый вес"
      variant="bottom"
      onClose={onClose}
      rightAction={
        <button
          type="button"
          className="link-btn link-btn--strong"
          onClick={save}
          disabled={value === null || value <= 0}
        >
          Сохранить
        </button>
      }
    >
      <div className="stack">
        <div className="grams">
          <DecimalInput value={value} onChange={setValue} suffix="кг" min={30} max={300} align="right" />
        </div>

        <div className="stepper-row">
          <button type="button" className="stepper" onClick={() => setValue((v) => Math.round(((v ?? 0) - 0.1) * 10) / 10)}>
            −0,1
          </button>
          <button type="button" className="stepper" onClick={() => setValue((v) => Math.round(((v ?? 0) + 0.1) * 10) / 10)}>
            +0,1
          </button>
          <button type="button" className="stepper" onClick={() => setValue((v) => Math.round(((v ?? 0) + 1) * 10) / 10)}>
            +1
          </button>
        </div>

        <div className="segmented">
          <button
            type="button"
            className={when === 'today' ? 'is-active' : ''}
            onClick={() => setWhen('today')}
          >
            Сегодня
          </button>
          <button
            type="button"
            className={when === 'yesterday' ? 'is-active' : ''}
            onClick={() => setWhen('yesterday')}
          >
            Вчера
          </button>
        </div>

        <p className="form-note">
          Взвешивайтесь утром, натощак — так динамика будет честнее. Один вес в день.
        </p>
      </div>
    </Sheet>
  )
}

function HistorySheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const state = useApp()
  const sorted = [...state.weights].sort((a, b) => b.date.localeCompare(a.date))

  return (
    <Sheet open={open} title="Все взвешивания" onClose={onClose}>
      <div className="stack">
        {sorted.length === 0 ? (
          <EmptyState title="Записей нет" />
        ) : (
          sorted.map((item, index) => {
            const older = sorted[index + 1]
            const delta = older ? Math.round((item.kg - older.kg) * 10) / 10 : null
            return (
              <div className="weight-row weight-row--wide" key={item.id}>
                <span className="weight-date">
                  {formatDayShort(item.date)} · {humanDay(item.date)}
                </span>
                <span className="weight-kg">{fmtDecimal(item.kg)} кг</span>
                <span className={`weight-delta ${delta !== null && delta < 0 ? 'is-down' : delta !== null && delta > 0 ? 'is-up' : 'is-flat'}`}>
                  {delta === null ? '—' : `${delta > 0 ? '+' : ''}${fmtDecimal(delta)}`}
                </span>
                <button
                  type="button"
                  className="icon-btn icon-btn--danger"
                  aria-label="Удалить запись"
                  onClick={() => actions.deleteWeight(item.id)}
                >
                  <Icon name="trash" size={17} strokeWidth={1.8} />
                </button>
              </div>
            )
          })
        )}
        <p className="form-note">Всего записей: {fmtInt(sorted.length)}</p>
      </div>
    </Sheet>
  )
}
