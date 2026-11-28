import { useMemo, useState } from 'react'
import { actions, useApp } from '../store'
import type { Food } from '../types'
import { FOOD_GROUPS } from '../lib/foods'
import { fmtInt, pluralRu } from '../lib/calc'
import { Sheet } from '../components/Sheet'
import { FoodForm } from '../components/FoodForm'
import { Icon } from '../components/Icon'
import { EmptyState } from '../components/Controls'

interface ProductLibraryProps {
  open: boolean
  onClose: () => void
}

export function ProductLibrarySheet({ open, onClose }: ProductLibraryProps) {
  const state = useApp()
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<Food | null>(null)
  const [creating, setCreating] = useState(false)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const foods = q
      ? state.foods.filter((food) => food.name.toLowerCase().includes(q))
      : state.foods
    return foods.slice().sort((a, b) => {
      if (a.custom !== b.custom) return a.custom ? -1 : 1
      return a.name.localeCompare(b.name, 'ru')
    })
  }, [state.foods, query])

  const sections = useMemo(() => {
    const map = new Map<string, Food[]>()
    for (const food of filtered) {
      const key = food.group
      const list = map.get(key) ?? []
      list.push(food)
      map.set(key, list)
    }
    return FOOD_GROUPS.filter((group) => map.has(group.id)).map((group) => ({
      id: group.id,
      label: group.label,
      items: map.get(group.id) ?? [],
    }))
  }, [filtered])

  const customCount = state.foods.filter((food) => food.custom).length

  return (
    <>
      <Sheet
        open={open}
        title="Продукты"
        onClose={onClose}
        rightAction={
          <button type="button" className="link-btn link-btn--strong" onClick={() => setCreating(true)}>
            Создать
          </button>
        }
      >
        <div className="stack">
          <div className="search">
            <Icon name="search" size={18} strokeWidth={1.9} />
            <input
              type="search"
              inputMode="search"
              value={query}
              placeholder="Найти продукт"
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>

          <p className="form-note">
            Всего {fmtInt(state.foods.length)}{' '}
            {pluralRu(state.foods.length, 'продукт', 'продукта', 'продуктов')}, из них своих —{' '}
            {fmtInt(customCount)}. Встроенную библиотеку менять нельзя, свои продукты можно
            редактировать и удалять.
          </p>

          {filtered.length === 0 ? (
            <EmptyState title="Ничего не нашлось" text="Попробуйте другое название." />
          ) : (
            sections.map((section) => (
              <section className="food-section" key={section.id}>
                <h3 className="section-title">{section.label}</h3>
                <div className="food-list">
                  {section.items.map((food) => (
                    <button
                      key={food.id}
                      type="button"
                      className="food-row"
                      onClick={() => (food.custom ? setEditing(food) : undefined)}
                    >
                      <span className="food-main">
                        <span className="food-name">
                          {food.name}
                          {food.custom ? <span className="pill pill--inline">свой</span> : null}
                        </span>
                        <span className="food-sub">
                          {fmtInt(food.kcal)} ккал · Б {fmtInt(food.protein)} · Ж{' '}
                          {fmtInt(food.fat)} · У {fmtInt(food.carbs)}
                        </span>
                      </span>
                      {food.custom ? (
                        <span className="food-add">
                          <Icon name="pencil" size={16} strokeWidth={1.8} />
                        </span>
                      ) : null}
                    </button>
                  ))}
                </div>
              </section>
            ))
          )}
        </div>
      </Sheet>

      {creating ? (
        <Sheet open title="Новый продукт" variant="bottom" onClose={() => setCreating(false)}>
          <FoodForm
            onCancel={() => setCreating(false)}
            onSubmit={(input) => {
              actions.addFood(input)
              setCreating(false)
            }}
          />
        </Sheet>
      ) : null}

      {editing ? (
        <Sheet open title="Изменить продукт" variant="bottom" onClose={() => setEditing(null)}>
          <FoodForm
            initial={editing}
            onCancel={() => setEditing(null)}
            onSubmit={(input) => {
              actions.updateFood(editing.id, input)
              setEditing(null)
            }}
          />
          <button
            type="button"
            className="btn btn-danger btn-block"
            onClick={() => {
              actions.deleteFood(editing.id)
              setEditing(null)
            }}
          >
            Удалить продукт
          </button>
        </Sheet>
      ) : null}
    </>
  )
}
