import { useMemo, useState } from 'react'
import { actions, useApp } from '../store'
import type { Food, FoodGroup, Meal } from '../types'
import { MEALS, recentFoods } from '../lib/selectors'
import { fmtInt, portionOf } from '../lib/calc'
import { FOOD_GROUPS } from '../lib/foods'
import { Sheet } from '../components/Sheet'
import { FoodForm } from '../components/FoodForm'
import { Icon } from '../components/Icon'
import { DecimalInput, EmptyState, Field, TextInput } from '../components/Controls'

interface AddFoodSheetProps {
  date: string
  meal: Meal
  onClose: () => void
}

type Mode = 'browse' | 'custom' | 'quick'

export function AddFoodSheet({ date, meal, onClose }: AddFoodSheetProps) {
  const state = useApp()
  const [mealId, setMealId] = useState<Meal>(meal)
  const [query, setQuery] = useState('')
  const [mode, setMode] = useState<Mode>('browse')
  const [picked, setPicked] = useState<Food | null>(null)
  const [created, setCreated] = useState<Food | null>(null)
  const [lastAdded, setLastAdded] = useState<string | null>(null)

  const recents = useMemo(() => recentFoods(state.foods, state.entries, 8), [state.foods, state.entries])

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return null
    const score = (food: Food) => (food.name.toLowerCase().startsWith(q) ? 0 : 1)
    return state.foods
      .filter((food) => food.name.toLowerCase().includes(q))
      .sort((a, b) => score(a) - score(b) || a.name.localeCompare(b.name, 'ru'))
      .slice(0, 60)
  }, [query, state.foods])

  const groups = useMemo(() => {
    const byGroup = new Map<FoodGroup, Food[]>()
    for (const food of state.foods) {
      const list = byGroup.get(food.group) ?? []
      list.push(food)
      byGroup.set(food.group, list)
    }
    return FOOD_GROUPS.filter((group) => (byGroup.get(group.id)?.length ?? 0) > 0).map((group) => ({
      ...group,
      items: (byGroup.get(group.id) ?? []).slice().sort((a, b) => a.name.localeCompare(b.name, 'ru')),
    }))
  }, [state.foods])

  const openPortion = (food: Food) => {
    setCreated(null)
    setPicked(food)
  }

  return (
    <>
      <Sheet
        open
        title="Добавить еду"
        onClose={onClose}
        leftAction={null}
        rightAction={
          <button type="button" className="link-btn link-btn--strong" onClick={onClose}>
            Готово
          </button>
        }
      >
        <div className="stack">
          <div className="chips">
            {MEALS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`chip ${mealId === item.id ? 'is-active' : ''}`}
                onClick={() => setMealId(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>

          {lastAdded ? (
            <div className="toast-inline">
              <Icon name="check" size={16} strokeWidth={2.4} />
              <span>{lastAdded}</span>
            </div>
          ) : null}

          {mode === 'browse' ? (
            <>
              <div className="search">
                <Icon name="search" size={18} strokeWidth={1.9} />
                <input
                  type="search"
                  inputMode="search"
                  enterKeyHint="search"
                  value={query}
                  placeholder="Найти продукт"
                  onChange={(event) => setQuery(event.target.value)}
                />
                {query ? (
                  <button
                    type="button"
                    className="search-clear"
                    aria-label="Очистить"
                    onClick={() => setQuery('')}
                  >
                    <Icon name="close" size={15} strokeWidth={2.2} />
                  </button>
                ) : null}
              </div>

              <div className="quick-actions">
                <button type="button" className="ghost-btn" onClick={() => setMode('custom')}>
                  <Icon name="plus" size={17} strokeWidth={2.2} />
                  Свой продукт
                </button>
                <button type="button" className="ghost-btn" onClick={() => setMode('quick')}>
                  <Icon name="flame" size={17} strokeWidth={2} />
                  Быстрые калории
                </button>
              </div>

              {results ? (
                results.length > 0 ? (
                  <div className="food-list">
                    {results.map((food) => (
                      <FoodRow key={food.id} food={food} onClick={() => openPortion(food)} />
                    ))}
                  </div>
                ) : (
                  <EmptyState
                    title="Ничего не нашлось"
                    text="Создайте свой продукт — он сохранится в библиотеке."
                  />
                )
              ) : (
                <>
                  {recents.length > 0 ? (
                    <section className="food-section">
                      <h3 className="section-title">Недавние</h3>
                      <div className="food-list">
                        {recents.map((food) => (
                          <FoodRow key={food.id} food={food} onClick={() => openPortion(food)} />
                        ))}
                      </div>
                    </section>
                  ) : null}

                  {groups.map((group) => (
                    <section className="food-section" key={group.id}>
                      <h3 className="section-title">{group.label}</h3>
                      <div className="food-list">
                        {group.items.map((food) => (
                          <FoodRow key={food.id} food={food} onClick={() => openPortion(food)} />
                        ))}
                      </div>
                    </section>
                  ))}
                </>
              )}
            </>
          ) : null}

          {mode === 'custom' ? (
            <>
              <h3 className="section-title">Новый продукт</h3>
              <FoodForm
                submitLabel="Сохранить и добавить"
                onCancel={() => setMode('browse')}
                onSubmit={(input) => {
                  const id = actions.addFood(input)
                  setMode('browse')
                  setQuery('')
                  setCreated({ ...input, id, custom: true })
                  setPicked({ ...input, id, custom: true })
                }}
              />
            </>
          ) : null}

          {mode === 'quick' ? (
            <QuickCalories
              onCancel={() => setMode('browse')}
              onSubmit={(name, kcal, protein, fat, carbs) => {
                actions.addEntry({
                  date,
                  meal: mealId,
                  name,
                  grams: null,
                  kcal,
                  protein,
                  fat,
                  carbs,
                  foodId: null,
                })
                setLastAdded(`${name} — ${fmtInt(kcal)} ккал`)
                setMode('browse')
              }}
            />
          ) : null}
        </div>
      </Sheet>

      {picked ? (
        <PortionSheet
          food={picked}
          date={date}
          meal={mealId}
          justCreated={created !== null && picked.id === created.id}
          onClose={() => setPicked(null)}
          onAdded={(text) => {
            setLastAdded(text)
            setPicked(null)
          }}
        />
      ) : null}
    </>
  )
}

function FoodRow({ food, onClick }: { food: Food; onClick: () => void }) {
  return (
    <button type="button" className="food-row" onClick={onClick}>
      <span className="food-main">
        <span className="food-name">{food.name}</span>
        <span className="food-sub">
          {fmtInt(food.kcal)} ккал · Б {fmtInt(food.protein)} · Ж {fmtInt(food.fat)} · У{' '}
          {fmtInt(food.carbs)}
        </span>
      </span>
      <span className="food-add">
        <Icon name="plus" size={18} strokeWidth={2.2} />
      </span>
    </button>
  )
}

function PortionSheet({
  food,
  date,
  meal,
  justCreated,
  onClose,
  onAdded,
}: {
  food: Food
  date: string
  meal: Meal
  justCreated: boolean
  onClose: () => void
  onAdded: (text: string) => void
}) {
  const [grams, setGrams] = useState<number>(100)
  const portion = portionOf(food, grams || 0)
  const mealLabel = MEALS.find((item) => item.id === meal)?.label ?? ''

  const add = () => {
    const value = grams > 0 ? grams : 0
    actions.addEntry({
      date,
      meal,
      name: food.name,
      grams: value,
      foodId: food.id,
      ...portionOf(food, value),
    })
    onAdded(`${food.name}, ${fmtInt(value)} г — ${fmtInt(portionOf(food, value).kcal)} ккал`)
  }

  return (
    <Sheet
      open
      title="Порция"
      variant="bottom"
      onClose={onClose}
      leftLabel="Назад"
    >
      <div className="stack">
        <div className="portion-head">
          <span className="portion-name">{food.name}</span>
          <span className="portion-sub">
            {fmtInt(food.kcal)} ккал на 100 г · {mealLabel.toLowerCase()}
          </span>
          {justCreated ? <span className="pill">Сохранено в библиотеку</span> : null}
        </div>

        <div className="grams">
          <DecimalInput
            value={grams}
            onChange={(value) => setGrams(value ?? 0)}
            suffix="г"
            min={1}
            max={5000}
          />
        </div>

        <div className="chips">
          {[30, 50, 100, 150, 200, 250].map((value) => (
            <button
              key={value}
              type="button"
              className={`chip ${grams === value ? 'is-active' : ''}`}
              onClick={() => setGrams(value)}
            >
              {value} г
            </button>
          ))}
        </div>

        <div className="portion-total">
          <span className="portion-kcal">{fmtInt(portion.kcal)}</span>
          <span className="portion-kcal-unit">ккал</span>
        </div>

        <div className="portion-macros">
          <div>
            <span>Белки</span>
            <strong>{portion.protein} г</strong>
          </div>
          <div>
            <span>Жиры</span>
            <strong>{portion.fat} г</strong>
          </div>
          <div>
            <span>Углеводы</span>
            <strong>{portion.carbs} г</strong>
          </div>
        </div>

        <button type="button" className="btn btn-primary btn-block" onClick={add}>
          Добавить в {mealLabel.toLowerCase()}
        </button>
      </div>
    </Sheet>
  )
}

function QuickCalories({
  onCancel,
  onSubmit,
}: {
  onCancel: () => void
  onSubmit: (name: string, kcal: number, protein: number, fat: number, carbs: number) => void
}) {
  const [name, setName] = useState('')
  const [kcal, setKcal] = useState<number | null>(null)
  const [protein, setProtein] = useState<number | null>(null)
  const [fat, setFat] = useState<number | null>(null)
  const [carbs, setCarbs] = useState<number | null>(null)

  const valid = name.trim().length > 0 && kcal !== null && kcal >= 0

  return (
    <div className="stack">
      <h3 className="section-title">Быстрые калории</h3>
      <p className="form-note">
        Если не хочется считать граммы: введите блюдо и его калорийность целиком.
      </p>

      <Field label="Что съели">
        <TextInput value={name} onChange={setName} placeholder="Например, бизнес-ланч" maxLength={60} />
      </Field>

      <Field label="Калории">
        <DecimalInput value={kcal} onChange={setKcal} suffix="ккал" min={0} max={10000} />
      </Field>

      <div className="field-row">
        <Field label="Белки">
          <DecimalInput value={protein} onChange={setProtein} suffix="г" min={0} max={500} />
        </Field>
        <Field label="Жиры">
          <DecimalInput value={fat} onChange={setFat} suffix="г" min={0} max={500} />
        </Field>
        <Field label="Углеводы">
          <DecimalInput value={carbs} onChange={setCarbs} suffix="г" min={0} max={500} />
        </Field>
      </div>

      <div className="form-actions">
        <button type="button" className="btn btn-ghost" onClick={onCancel}>
          Отмена
        </button>
        <button
          type="button"
          className="btn btn-primary"
          disabled={!valid}
          onClick={() =>
            onSubmit(name.trim(), kcal ?? 0, protein ?? 0, fat ?? 0, carbs ?? 0)
          }
        >
          Добавить
        </button>
      </div>
    </div>
  )
}
