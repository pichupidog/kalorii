import { useMemo, useState } from 'react'
import { actions, useApp } from '../store'
import type { MeasureEntry, MeasureKey } from '../types'
import { formatDayShort, humanDay, todayISO } from '../lib/date'
import {
  MEASURE_FIELDS,
  formatCm,
  hasAnyValue,
  latestMeasures,
  measureDelta,
  measureSummaryLine,
  sortMeasures,
} from '../lib/measures'
import { pluralRu } from '../lib/calc'
import { BodyFigure } from '../components/BodyFigure'
import { Sheet } from '../components/Sheet'
import { DecimalInput, EmptyState, Field } from '../components/Controls'
import { Icon } from '../components/Icon'

/** Вкладка «Обхваты» внутри экрана «Тело». */
export function MeasureSection() {
  const state = useApp()
  const [editing, setEditing] = useState<MeasureEntry | null>(null)
  const [creating, setCreating] = useState(false)

  const sorted = useMemo(() => sortMeasures(state.measures), [state.measures])
  const latest = useMemo(() => latestMeasures(state.measures), [state.measures])
  const latestDate = sorted[0]?.date

  return (
    <>
      <section className="card body-card">
        <div className="card-head">
          <h2 className="card-title">Обхваты</h2>
          <span className="card-caption">
            {latestDate ? `замер ${humanDay(latestDate).toLowerCase()}` : 'нет замеров'}
          </span>
        </div>

        <BodyFigure values={latest} />

        {sorted.length === 0 ? (
          <button type="button" className="btn btn-primary btn-block" onClick={() => setCreating(true)}>
            Добавить первый замер
          </button>
        ) : (
          <div className="measure-deltas">
            {MEASURE_FIELDS.map((field) => {
              const delta = measureDelta(state.measures, field.key)
              if (!delta) return null
              return (
                <span className="delta-chip" key={field.key}>
                  {field.label}
                  <strong>
                    {delta.diff > 0 ? '+' : delta.diff < 0 ? '−' : ''}
                    {formatCm(Math.abs(delta.diff))}
                  </strong>
                </span>
              )
            })}
          </div>
        )}
      </section>

      <section className="card">
        <div className="card-head">
          <h2 className="card-title">История</h2>
          <span className="card-caption">
            {sorted.length > 0
              ? `${sorted.length} ${pluralRu(sorted.length, 'замер', 'замера', 'замеров')}`
              : 'пусто'}
          </span>
        </div>

        {sorted.length === 0 ? (
          <EmptyState
            title="Замеров пока нет"
            text="Измеряйте обхваты сантиметровой лентой утром, до еды — так динамика будет честнее."
          />
        ) : (
          <div className="measure-list">
            {sorted.map((entry) => (
              <button
                type="button"
                className="measure-row"
                key={entry.id}
                onClick={() => setEditing(entry)}
              >
                <span className="measure-row-main">
                  <span className="measure-row-date">
                    {formatDayShort(entry.date)} · {humanDay(entry.date)}
                  </span>
                  <span className="measure-row-values">{measureSummaryLine(entry)}</span>
                </span>
                <span className="chevron">
                  <Icon name="chevronRight" size={18} strokeWidth={2} />
                </span>
              </button>
            ))}
          </div>
        )}
      </section>

      {creating ? <MeasureSheet entry={null} onClose={() => setCreating(false)} /> : null}
      {editing ? (
        <MeasureSheet key={editing.id} entry={editing} onClose={() => setEditing(null)} />
      ) : null}
    </>
  )
}

export function MeasureSheet({ entry, onClose }: { entry: MeasureEntry | null; onClose: () => void }) {
  const state = useApp()
  const [date, setDate] = useState(entry?.date ?? todayISO())
  const [values, setValues] = useState<Record<MeasureKey, number | null>>({
    chest: entry?.chest ?? null,
    waist: entry?.waist ?? null,
    hips: entry?.hips ?? null,
    biceps: entry?.biceps ?? null,
  })

  const previous = useMemo(
    () => latestMeasures(state.measures.filter((item) => item.id !== entry?.id)),
    [state.measures, entry],
  )

  const valid = hasAnyValue(values)

  const save = () => {
    if (!valid) return
    const payload = { date, ...values }
    if (entry) {
      actions.updateMeasure(entry.id, payload)
      onClose()
      return
    }
    const sameDay = state.measures.find((item) => item.date === date)
    if (sameDay) actions.updateMeasure(sameDay.id, payload)
    else actions.addMeasure(payload)
    onClose()
  }

  return (
    <Sheet
      open
      title={entry ? 'Замер' : 'Новый замер'}
      variant="bottom"
      onClose={onClose}
      leftAction={
        entry ? (
          <button
            type="button"
            className="link-btn link-btn--danger"
            onClick={() => {
              actions.deleteMeasure(entry.id)
              onClose()
            }}
          >
            Удалить
          </button>
        ) : undefined
      }
    >
      <div className="stack">
        <Field label="Дата">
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

        <div className="measure-grid">
          {MEASURE_FIELDS.map((field) => {
            const old = previous[field.key]
            return (
              <Field
                key={field.key}
                label={field.label}
                hint={old ? `было ${formatCm(old.value)} см` : undefined}
              >
                <DecimalInput
                  value={values[field.key]}
                  onChange={(value) =>
                    setValues((prev) => ({ ...prev, [field.key]: value }))
                  }
                  suffix="см"
                  min={10}
                  max={200}
                />
              </Field>
            )
          })}
        </div>

        <p className="form-note">
          Заполните то, что измерили, — остальное можно оставить пустым. Значения в сантиметрах.
        </p>

        <button type="button" className="btn btn-primary btn-block" disabled={!valid} onClick={save}>
          {entry ? 'Сохранить' : 'Добавить замер'}
        </button>
      </div>
    </Sheet>
  )
}
