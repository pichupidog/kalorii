import { useState } from 'react'
import type { Food, FoodGroup } from '../types'
import { FOOD_GROUPS } from '../lib/foods'
import { DecimalInput, Field, TextInput } from './Controls'

interface FoodFormProps {
  initial?: Food
  submitLabel?: string
  onSubmit: (input: Omit<Food, 'id' | 'custom'>) => void
  onCancel: () => void
}

export function FoodForm({ initial, submitLabel = 'Сохранить', onSubmit, onCancel }: FoodFormProps) {
  const [name, setName] = useState(initial?.name ?? '')
  const [group, setGroup] = useState<FoodGroup>(initial?.group ?? 'custom')
  const [kcal, setKcal] = useState<number | null>(initial?.kcal ?? null)
  const [protein, setProtein] = useState<number | null>(initial?.protein ?? null)
  const [fat, setFat] = useState<number | null>(initial?.fat ?? null)
  const [carbs, setCarbs] = useState<number | null>(initial?.carbs ?? null)

  const valid = name.trim().length > 0 && kcal !== null && kcal >= 0

  return (
    <div className="stack">
      <p className="form-note">
        Значения указываются на 100 г — порцию в граммах вы выберете при добавлении в дневник.
      </p>

      <Field label="Название">
        <TextInput
          value={name}
          onChange={setName}
          placeholder="Например, мой протеиновый коктейль"
          maxLength={60}
          autoFocus={!initial}
        />
      </Field>

      <Field label="Категория">
        <select
          className="select"
          value={group}
          onChange={(event) => setGroup(event.target.value as FoodGroup)}
        >
          {FOOD_GROUPS.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}
        </select>
      </Field>

      <Field label="Калории на 100 г">
        <DecimalInput value={kcal} onChange={setKcal} suffix="ккал" min={0} max={1000} />
      </Field>

      <div className="field-row">
        <Field label="Белки">
          <DecimalInput value={protein} onChange={setProtein} suffix="г" min={0} max={100} />
        </Field>
        <Field label="Жиры">
          <DecimalInput value={fat} onChange={setFat} suffix="г" min={0} max={100} />
        </Field>
        <Field label="Углеводы">
          <DecimalInput value={carbs} onChange={setCarbs} suffix="г" min={0} max={100} />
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
            onSubmit({
              name: name.trim(),
              group,
              kcal: kcal ?? 0,
              protein: protein ?? 0,
              fat: fat ?? 0,
              carbs: carbs ?? 0,
            })
          }
        >
          {submitLabel}
        </button>
      </div>
    </div>
  )
}
