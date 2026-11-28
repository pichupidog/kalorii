import { useMemo, useState } from 'react'
import { actions } from '../store'
import { ACTIVITIES, GOALS, autoTargets, calcTDEE, fmtInt } from '../lib/calc'
import type { Goal, Profile } from '../types'
import { DecimalInput, Field, Segmented, TextInput } from '../components/Controls'
import { Icon } from '../components/Icon'

const START: Profile = {
  name: '',
  sex: 'male',
  age: 30,
  heightCm: 175,
  weightKg: 75,
  activity: 'moderate',
  goal: 'lose',
  targetWeightKg: null,
}

export function Onboarding() {
  const [step, setStep] = useState(0)
  const [draft, setDraft] = useState<Profile>(START)

  const patch = (next: Partial<Profile>) => setDraft((prev) => ({ ...prev, ...next }))

  const targets = useMemo(() => autoTargets(draft), [draft])
  const maintenance = useMemo(() => Math.round(calcTDEE(draft) / 10) * 10, [draft])

  const validBasics =
    draft.age >= 10 &&
    draft.age <= 120 &&
    draft.heightCm >= 100 &&
    draft.heightCm <= 250 &&
    draft.weightKg >= 30 &&
    draft.weightKg <= 300

  return (
    <div className="onboarding">
      <div className="onb-inner">
        <div className="onb-hero">
          <div className="onb-mark">
            <Icon name="flame" size={30} strokeWidth={2} />
          </div>
          <h1 className="onb-title">Калории</h1>
          <p className="onb-sub">
            Дневник еды и веса. Всё хранится только на этом телефоне.
          </p>
        </div>

        <div className="progress-dots" aria-hidden="true">
          <span className={step === 0 ? 'is-active' : ''} />
          <span className={step === 1 ? 'is-active' : ''} />
        </div>

        {step === 0 ? (
          <div className="onb-card">
            <Field label="Как вас зовут" hint="Можно пропустить">
              <TextInput
                value={draft.name}
                onChange={(name) => patch({ name })}
                placeholder="Имя"
                maxLength={24}
              />
            </Field>

            <Field label="Пол">
              <Segmented
                value={draft.sex}
                onChange={(sex) => patch({ sex })}
                options={[
                  { id: 'male', label: 'Мужской' },
                  { id: 'female', label: 'Женский' },
                ]}
              />
            </Field>

            <div className="field-row">
              <Field label="Возраст">
                <DecimalInput
                  value={draft.age}
                  onChange={(age) => patch({ age: age ?? 0 })}
                  min={10}
                  max={120}
                  suffix="лет"
                />
              </Field>
              <Field label="Рост">
                <DecimalInput
                  value={draft.heightCm}
                  onChange={(height) => patch({ heightCm: height ?? 0 })}
                  min={100}
                  max={250}
                  suffix="см"
                />
              </Field>
            </div>

            <Field label="Текущий вес" hint="Можно изменить в любой момент">
              <DecimalInput
                value={draft.weightKg}
                onChange={(weight) => patch({ weightKg: weight ?? 0 })}
                min={30}
                max={300}
                suffix="кг"
              />
            </Field>
          </div>
        ) : (
          <div className="onb-card">
            <Field label="Цель">
              <Segmented
                value={draft.goal}
                onChange={(goal: Goal) => patch({ goal })}
                options={GOALS.map((goal) => ({ id: goal.id, label: goal.label }))}
              />
            </Field>

            <Field label="Целевой вес" hint="Необязательно — для ориентира на графике">
              <DecimalInput
                value={draft.targetWeightKg}
                onChange={(value) => patch({ targetWeightKg: value })}
                min={30}
                max={300}
                suffix="кг"
                placeholder="—"
              />
            </Field>

            <div className="field">
              <span className="field-label">Активность</span>
              <div className="option-list">
                {ACTIVITIES.map((activity) => (
                  <button
                    key={activity.id}
                    type="button"
                    className={`option ${draft.activity === activity.id ? 'is-active' : ''}`}
                    onClick={() => patch({ activity: activity.id })}
                  >
                    <span className="option-main">{activity.label}</span>
                    <span className="option-hint">{activity.hint}</span>
                    {draft.activity === activity.id ? (
                      <span className="option-check">
                        <Icon name="check" size={18} strokeWidth={2.4} />
                      </span>
                    ) : null}
                  </button>
                ))}
              </div>
            </div>

            <div className="preview">
              <div className="preview-label">Ваша норма</div>
              <div className="preview-value">
                {fmtInt(targets.kcal)} <span>ккал в день</span>
              </div>
              <div className="preview-macros">
                <span>Б {fmtInt(targets.protein)}</span>
                <span>Ж {fmtInt(targets.fat)}</span>
                <span>У {fmtInt(targets.carbs)}</span>
              </div>
              <div className="preview-note">
                Поддержание веса ≈ {fmtInt(maintenance)} ккал. Норму можно изменить позже.
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="onb-actions">
        {step === 1 ? (
          <button type="button" className="btn btn-ghost" onClick={() => setStep(0)}>
            Назад
          </button>
        ) : null}
        {step === 0 ? (
          <button
            type="button"
            className="btn btn-primary btn-block"
            disabled={!validBasics}
            onClick={() => setStep(1)}
          >
            Далее
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-primary btn-block"
            onClick={() => actions.completeOnboarding(draft)}
          >
            Начать
          </button>
        )}
      </div>
    </div>
  )
}
