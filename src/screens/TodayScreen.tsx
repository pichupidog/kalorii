import { useState } from 'react'
import { actions, useApp } from '../store'
import type { Entry, Meal } from '../types'
import { addDays, formatDayLong, humanDay, isToday, todayISO } from '../lib/date'
import { MEALS, dayEntries, mealEntries, streakDays, sumEntries } from '../lib/selectors'
import { fmtInt, pluralRu, portionOf } from '../lib/calc'
import { Ring } from '../components/Ring'
import { Icon } from '../components/Icon'
import { Sheet } from '../components/Sheet'
import { DecimalInput, Field, TextInput } from '../components/Controls'
import { FastingCard, FastingScreen } from './FastingScreen'
import { WaterCard, WaterScreen } from './WaterScreen'

const MEAL_ICONS = {
  breakfast: 'sunrise',
  lunch: 'sun',
  dinner: 'moon',
  snack: 'apple',
} as const

interface TodayScreenProps {
  date: string
  onDateChange: (date: string) => void
  onAddFood: (meal: Meal) => void
}

export function TodayScreen({ date, onDateChange, onAddFood }: TodayScreenProps) {
  const state = useApp()
  const entries = dayEntries(state.entries, date)
  const totals = sumEntries(entries)
  const targets = state.targets
  const remaining = targets.kcal - totals.kcal
  const streak = streakDays(state.entries)
  const [editing, setEditing] = useState<Entry | null>(null)
  const [fastingOpen, setFastingOpen] = useState(false)
  const [waterOpen, setWaterOpen] = useState(false)

  const percent = targets.kcal > 0 ? Math.round((totals.kcal / targets.kcal) * 100) : 0

  return (
    <div className="screen">
      <header className="screen-head">
        <div className="day-nav">
          <button
            type="button"
            className="icon-btn"
            aria-label="Предыдущий день"
            onClick={() => onDateChange(addDays(date, -1))}
          >
            <Icon name="chevronLeft" size={22} strokeWidth={2.2} />
          </button>
          <button type="button" className="day-label" onClick={() => onDateChange(todayISO())}>
            <span className="day-main">{humanDay(date)}</span>
            <span className="day-sub">{formatDayLong(date)}</span>
          </button>
          <button
            type="button"
            className="icon-btn"
            aria-label="Следующий день"
            disabled={isToday(date)}
            onClick={() => onDateChange(addDays(date, 1))}
          >
            <Icon name="chevronRight" size={22} strokeWidth={2.2} />
          </button>
        </div>
      </header>

      <section className="card card-ring">
        <Ring value={totals.kcal} max={targets.kcal} size={216} stroke={15}>
          <span className="ring-value">{fmtInt(totals.kcal)}</span>
          <span className="ring-unit">из {fmtInt(targets.kcal)} ккал</span>
          <span className="ring-percent">{percent}%</span>
        </Ring>

        <div className={`remain ${remaining < 0 ? 'is-over' : ''}`}>
          {remaining >= 0 ? (
            <>
              Осталось <strong>{fmtInt(remaining)}</strong> ккал
            </>
          ) : (
            <>
              Перебор на <strong>{fmtInt(-remaining)}</strong> ккал
            </>
          )}
        </div>

        <div className="macro-row">
          <Macro label="Белки" value={totals.protein} target={targets.protein} tone="p" />
          <Macro label="Жиры" value={totals.fat} target={targets.fat} tone="f" />
          <Macro label="Углеводы" value={totals.carbs} target={targets.carbs} tone="c" />
        </div>

        {streak >= 2 ? (
          <div className="streak">
            <Icon name="flame" size={16} strokeWidth={2} />
            <span>
              {streak} {pluralRu(streak, 'день', 'дня', 'дней')} подряд с записями
            </span>
          </div>
        ) : null}
      </section>

      <FastingCard onOpen={() => setFastingOpen(true)} />
      <WaterCard onOpen={() => setWaterOpen(true)} />

      <div className="meals">
        {MEALS.map((meal) => {
          const items = mealEntries(entries, date, meal.id)
          const mealKcal = items.reduce((sum, item) => sum + item.kcal, 0)
          return (
            <section className="card card-meal" key={meal.id}>
              <div className="meal-head">
                <span className={`meal-icon meal-icon--${meal.id}`}>
                  <Icon name={MEAL_ICONS[meal.id]} size={18} strokeWidth={1.9} />
                </span>
                <span className="meal-name">{meal.label}</span>
                <span className="meal-kcal">{fmtInt(mealKcal)} ккал</span>
                <button
                  type="button"
                  className="meal-add"
                  aria-label={`Добавить в ${meal.label.toLowerCase()}`}
                  onClick={() => onAddFood(meal.id)}
                >
                  <Icon name="plus" size={20} strokeWidth={2.2} />
                </button>
              </div>

              {items.length > 0 ? (
                <div className="meal-items">
                  {items.map((entry) => (
                    <button
                      type="button"
                      className="entry"
                      key={entry.id}
                      onClick={() => setEditing(entry)}
                    >
                      <span className="entry-main">
                        <span className="entry-name">{entry.name}</span>
                        <span className="entry-sub">
                          {entry.grams !== null ? `${fmtInt(entry.grams)} г · ` : ''}
                          Б {fmtInt(entry.protein)} · Ж {fmtInt(entry.fat)} · У{' '}
                          {fmtInt(entry.carbs)}
                        </span>
                      </span>
                      <span className="entry-kcal">{fmtInt(entry.kcal)}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <button type="button" className="meal-empty" onClick={() => onAddFood(meal.id)}>
                  Добавить
                </button>
              )}
            </section>
          )
        })}
      </div>

      <EntryEditor entry={editing} onClose={() => setEditing(null)} />
      {fastingOpen ? <FastingScreen onClose={() => setFastingOpen(false)} /> : null}
      {waterOpen ? <WaterScreen onClose={() => setWaterOpen(false)} /> : null}
    </div>
  )
}

function Macro({
  label,
  value,
  target,
  tone,
}: {
  label: string
  value: number
  target: number
  tone: 'p' | 'f' | 'c'
}) {
  const percent = target > 0 ? Math.min(100, (value / target) * 100) : 0
  return (
    <div className={`macro macro--${tone}`}>
      <div className="macro-top">
        <span className="macro-label">{label}</span>
        <span className="macro-value">
          {fmtInt(value)}
          <span className="macro-target">/{fmtInt(target)}</span>
        </span>
      </div>
      <div className="macro-bar">
        <span style={{ width: `${percent}%` }} />
      </div>
    </div>
  )
}

function EntryEditor({ entry, onClose }: { entry: Entry | null; onClose: () => void }) {
  if (!entry) return null
  return <EntryEditorInner key={entry.id} entry={entry} onClose={onClose} />
}

function EntryEditorInner({ entry, onClose }: { entry: Entry; onClose: () => void }) {
  const state = useApp()
  const food = entry.foodId ? state.foods.find((item) => item.id === entry.foodId) : undefined
  const [draft, setDraft] = useState<Entry>(entry)

  const apply = (patch: Partial<Entry>) => {
    const next = { ...draft, ...patch }
    setDraft(next)
    actions.updateEntry(entry.id, patch)
  }

  const changeGrams = (value: number | null) => {
    if (!food || value === null || value <= 0) {
      apply({ grams: value })
      return
    }
    const portion = portionOf(food, value)
    apply({ grams: value, ...portion })
  }

  return (
    <Sheet
      open
      title="Запись"
      variant="bottom"
      onClose={onClose}
      leftAction={
        <button
          type="button"
          className="link-btn link-btn--danger"
          onClick={() => {
            actions.deleteEntry(entry.id)
            onClose()
          }}
        >
          Удалить
        </button>
      }
      rightAction={
        <button type="button" className="link-btn link-btn--strong" onClick={onClose}>
          Готово
        </button>
      }
    >
      <div className="stack">
        <div className="chips">
          {MEALS.map((meal) => (
            <button
              key={meal.id}
              type="button"
              className={`chip ${draft.meal === meal.id ? 'is-active' : ''}`}
              onClick={() => apply({ meal: meal.id })}
            >
              {meal.label}
            </button>
          ))}
        </div>

        <Field label="Название">
          <TextInput value={draft.name} onChange={(name) => apply({ name })} />
        </Field>

        {food ? (
          <Field label="Порция" hint={`${food.name} · ${fmtInt(food.kcal)} ккал на 100 г`}>
            <DecimalInput
              value={draft.grams}
              onChange={changeGrams}
              suffix="г"
              min={1}
              max={5000}
            />
          </Field>
        ) : null}

        <Field label="Калории">
          <DecimalInput
            value={draft.kcal}
            onChange={(kcal) => apply({ kcal: kcal ?? 0 })}
            suffix="ккал"
            min={0}
            max={10000}
          />
        </Field>

        <div className="field-row">
          <Field label="Белки">
            <DecimalInput
              value={draft.protein}
              onChange={(protein) => apply({ protein: protein ?? 0 })}
              suffix="г"
              min={0}
            />
          </Field>
          <Field label="Жиры">
            <DecimalInput
              value={draft.fat}
              onChange={(fat) => apply({ fat: fat ?? 0 })}
              suffix="г"
              min={0}
            />
          </Field>
          <Field label="Углеводы">
            <DecimalInput
              value={draft.carbs}
              onChange={(carbs) => apply({ carbs: carbs ?? 0 })}
              suffix="г"
              min={0}
            />
          </Field>
        </div>
      </div>
    </Sheet>
  )
}
