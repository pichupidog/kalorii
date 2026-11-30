import { useEffect, useRef, useState } from 'react'
import { actions, useApp } from '../store'
import { ACTIVITIES, GOALS, bmi, bmiLabel, fmtDecimal, fmtInt } from '../lib/calc'
import { todayISO } from '../lib/date'
import type { Profile } from '../types'
import { DecimalInput, Field, Segmented, TextInput } from '../components/Controls'
import { Icon } from '../components/Icon'
import { Sheet } from '../components/Sheet'
import { ProductLibrarySheet } from './ProductLibrary'
import { NotificationsScreen } from './NotificationsScreen'
import { ExtraSettingsScreen } from './ExtraSettingsScreen'
import { currentPermission } from '../lib/notifications'

const APP_VERSION = '1.8.2'

function buildStamp(): string {
  try {
    return new Intl.DateTimeFormat('ru-RU', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(__BUILD_ID__))
  } catch {
    return '—'
  }
}

export function SettingsScreen() {
  const state = useApp()
  const [profileOpen, setProfileOpen] = useState(false)
  const [targetsOpen, setTargetsOpen] = useState(false)
  const [libraryOpen, setLibraryOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [extraOpen, setExtraOpen] = useState(false)
  const [resetOpen, setResetOpen] = useState(false)
  const [status, setStatus] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!status) return
    const timer = window.setTimeout(() => setStatus(null), 4000)
    return () => window.clearTimeout(timer)
  }, [status])

  const profile = state.profile
  const sexLabel = profile.sex === 'male' ? 'Мужчина' : 'Женщина'
  const bmiValue = bmi(state.profile.weightKg, state.profile.heightCm)

  const handleExport = () => {
    const blob = new Blob([actions.exportData()], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `kalorii-backup-${todayISO()}.json`
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    setStatus('Резервная копия сохранена в «Файлы»')
  }

  const handleImportFile = async (file: File | undefined) => {
    if (!file) return
    try {
      const text = await file.text()
      const result = actions.importData(text)
      setStatus(result.ok ? 'Данные восстановлены из копии' : (result.error ?? 'Ошибка импорта'))
    } catch {
      setStatus('Не удалось прочитать файл')
    }
  }

  return (
    <div className="screen">
      <header className="screen-head screen-head--title">
        <h1 className="screen-title">Ещё</h1>
      </header>

      {status ? (
        <button type="button" className="banner" onClick={() => setStatus(null)}>
          <Icon name="check" size={16} strokeWidth={2.4} />
          <span>{status}</span>
        </button>
      ) : null}

      <section className="card">
        <button type="button" className="profile-row" onClick={() => setProfileOpen(true)}>
          <span className="avatar">{profile.name ? profile.name.trim()[0]?.toUpperCase() : 'Я'}</span>
          <span className="profile-main">
            <span className="profile-name">{profile.name || 'Без имени'}</span>
            <span className="profile-sub">
              {sexLabel} · {profile.age} лет · {profile.heightCm} см
            </span>
          </span>
          <span className="chevron">
            <Icon name="chevronRight" size={18} strokeWidth={2} />
          </span>
        </button>

        <div className="divider" />

        <div className="profile-stats">
          <div>
            <span className="mini-value">{fmtDecimal(state.profile.weightKg)} кг</span>
            <span className="mini-label">текущий вес</span>
          </div>
          <div>
            <span className="mini-value">{fmtDecimal(bmiValue)}</span>
            <span className="mini-label">{bmiLabel(bmiValue)}</span>
          </div>
          <div>
            <span className="mini-value">{fmtInt(state.entries.length)}</span>
            <span className="mini-label">записей о еде</span>
          </div>
        </div>
      </section>

      <section className="card">
        <div className="card-head">
          <h2 className="card-title">Норма</h2>
          <button type="button" className="link-btn" onClick={() => setTargetsOpen(true)}>
            Изменить
          </button>
        </div>

        <div className="target-row">
          <div className="target-kcal">
            {fmtInt(state.targets.kcal)} <span>ккал</span>
          </div>
          <div className="target-mode">
            {state.targets.manual ? 'задано вручную' : `расчёт по цели: ${goalLabel(profile.goal)}`}
          </div>
        </div>

        <div className="target-macros">
          <span>Б {fmtInt(state.targets.protein)} г</span>
          <span>Ж {fmtInt(state.targets.fat)} г</span>
          <span>У {fmtInt(state.targets.carbs)} г</span>
        </div>
      </section>

      <section className="card">
        <div className="card-head">
          <h2 className="card-title">Оформление</h2>
        </div>
        <Segmented
          value={state.settings.theme}
          onChange={(theme) => actions.setTheme(theme)}
          options={[
            { id: 'system', label: 'Как в системе' },
            { id: 'light', label: 'Светлая' },
            { id: 'dark', label: 'Тёмная' },
          ]}
          ariaLabel="Тема оформления"
        />
      </section>

      <section className="card">
        <button type="button" className="list-row" onClick={() => setExtraOpen(true)}>
          <span className="list-icon">
            <Icon name="settings" size={19} strokeWidth={1.8} />
          </span>
          <span className="list-main">
            <span className="list-title">Дополнительные настройки</span>
            <span className="list-sub">
              ночной сон с {state.settings.sleep.nightStart} до {state.settings.sleep.nightEnd}
            </span>
          </span>
          <span className="chevron">
            <Icon name="chevronRight" size={18} strokeWidth={2} />
          </span>
        </button>

        <button type="button" className="list-row" onClick={() => setNotificationsOpen(true)}>
          <span className="list-icon">
            <Icon name="bell" size={19} strokeWidth={1.8} />
          </span>
          <span className="list-main">
            <span className="list-title">Напоминания</span>
            <span className="list-sub">
              {currentPermission() !== 'granted'
                ? 'нужно разрешение на уведомления'
                : state.settings.notifications.enabled
                  ? `включено ${Object.values(state.settings.notifications.reminders).filter((item) => item.enabled).length} из 6`
                  : 'выключены'}
            </span>
          </span>
          <span className="chevron">
            <Icon name="chevronRight" size={18} strokeWidth={2} />
          </span>
        </button>

        <div className="divider" />

        <button type="button" className="list-row" onClick={() => setLibraryOpen(true)}>
          <span className="list-icon">
            <Icon name="apple" size={19} strokeWidth={1.8} />
          </span>
          <span className="list-main">
            <span className="list-title">Продукты</span>
            <span className="list-sub">{state.foods.length} в библиотеке</span>
          </span>
          <span className="chevron">
            <Icon name="chevronRight" size={18} strokeWidth={2} />
          </span>
        </button>

        <div className="divider" />

        <button type="button" className="list-row" onClick={handleExport}>
          <span className="list-icon">
            <Icon name="export" size={19} strokeWidth={1.8} />
          </span>
          <span className="list-main">
            <span className="list-title">Экспорт данных</span>
            <span className="list-sub">файл с копией всех записей</span>
          </span>
          <span className="chevron">
            <Icon name="chevronRight" size={18} strokeWidth={2} />
          </span>
        </button>

        <div className="divider" />

        <button type="button" className="list-row" onClick={() => fileRef.current?.click()}>
          <span className="list-icon">
            <Icon name="import" size={19} strokeWidth={1.8} />
          </span>
          <span className="list-main">
            <span className="list-title">Импорт данных</span>
            <span className="list-sub">восстановить из копии</span>
          </span>
          <span className="chevron">
            <Icon name="chevronRight" size={18} strokeWidth={2} />
          </span>
        </button>

        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="visually-hidden"
          onChange={(event) => {
            void handleImportFile(event.target.files?.[0])
            event.target.value = ''
          }}
        />

        <div className="divider" />

        <button type="button" className="list-row" onClick={() => setResetOpen(true)}>
          <span className="list-icon list-icon--danger">
            <Icon name="trash" size={19} strokeWidth={1.8} />
          </span>
          <span className="list-main">
            <span className="list-title list-title--danger">Сбросить всё</span>
            <span className="list-sub">удалить записи и настройки</span>
          </span>
        </button>
      </section>

      <section className="card card-about">
        <div className="about-title">Калории</div>
        <p className="about-text">
          Личный дневник еды и веса. Все данные хранятся только на этом устройстве, без
          аккаунтов и облака. Раз в месяц делайте экспорт — это ваша страховка.
        </p>
        <div className="about-meta">
          Версия {APP_VERSION} · сборка {buildStamp()} · PWA · работает офлайн
        </div>
      </section>

      <ProfileSheet open={profileOpen} onClose={() => setProfileOpen(false)} />
      <TargetsSheet open={targetsOpen} onClose={() => setTargetsOpen(false)} />
      <ProductLibrarySheet open={libraryOpen} onClose={() => setLibraryOpen(false)} />
      {extraOpen ? <ExtraSettingsScreen onClose={() => setExtraOpen(false)} /> : null}
      {notificationsOpen ? (
        <NotificationsScreen onClose={() => setNotificationsOpen(false)} />
      ) : null}

      <Sheet open={resetOpen} title="Сбросить всё?" variant="bottom" onClose={() => setResetOpen(false)}>
        <div className="stack">
          <p className="form-note">
            Удалятся все записи о еде, весе и настройки. Отменить это будет нельзя. Сначала
            лучше сделать экспорт.
          </p>
          <button
            type="button"
            className="btn btn-danger btn-block"
            onClick={() => {
              actions.resetAll()
              setResetOpen(false)
            }}
          >
            Удалить все данные
          </button>
          <button type="button" className="btn btn-ghost btn-block" onClick={() => setResetOpen(false)}>
            Оставить как есть
          </button>
        </div>
      </Sheet>
    </div>
  )
}

function goalLabel(goal: Profile['goal']): string {
  return GOALS.find((item) => item.id === goal)?.label.toLowerCase() ?? 'поддержание'
}

function ProfileSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const state = useApp()
  const [draft, setDraft] = useState<Profile>(state.profile)

  useEffect(() => {
    if (open) setDraft(state.profile)
  }, [open, state.profile])

  const patch = (next: Partial<Profile>) => setDraft((prev) => ({ ...prev, ...next }))

  return (
    <Sheet
      open={open}
      title="Профиль"
      onClose={onClose}
      rightAction={
        <button
          type="button"
          className="link-btn link-btn--strong"
          onClick={() => {
            actions.updateProfile(draft)
            onClose()
          }}
        >
          Сохранить
        </button>
      }
    >
      <div className="stack">
        <Field label="Имя">
          <TextInput value={draft.name} onChange={(name) => patch({ name })} maxLength={24} />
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
            <DecimalInput value={draft.age} onChange={(age) => patch({ age: age ?? 0 })} min={10} max={120} suffix="лет" />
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

        <div className="field-row">
          <Field label="Текущий вес">
            <DecimalInput
              value={draft.weightKg}
              onChange={(weight) => patch({ weightKg: weight ?? 0 })}
              min={30}
              max={300}
              suffix="кг"
            />
          </Field>
          <Field label="Целевой вес">
            <DecimalInput
              value={draft.targetWeightKg}
              onChange={(value) => patch({ targetWeightKg: value })}
              min={30}
              max={300}
              suffix="кг"
              placeholder="—"
            />
          </Field>
        </div>

        <Field label="Цель">
          <Segmented
            value={draft.goal}
            onChange={(goal) => patch({ goal })}
            options={GOALS.map((goal) => ({ id: goal.id, label: goal.label }))}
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

        <p className="form-note">
          Норма калорий пересчитается автоматически, если вы не задавали её вручную.
        </p>
      </div>
    </Sheet>
  )
}

function TargetsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const state = useApp()
  const [kcal, setKcal] = useState<number | null>(state.targets.kcal)
  const [protein, setProtein] = useState<number | null>(state.targets.protein)
  const [fat, setFat] = useState<number | null>(state.targets.fat)
  const [carbs, setCarbs] = useState<number | null>(state.targets.carbs)

  useEffect(() => {
    if (open) {
      setKcal(state.targets.kcal)
      setProtein(state.targets.protein)
      setFat(state.targets.fat)
      setCarbs(state.targets.carbs)
    }
  }, [open, state.targets])

  const kcalFromMacros =
    (protein ?? 0) * 4 + (fat ?? 0) * 9 + (carbs ?? 0) * 4

  return (
    <Sheet
      open={open}
      title="Норма"
      onClose={onClose}
      rightAction={
        <button
          type="button"
          className="link-btn link-btn--strong"
          onClick={() => {
            actions.setTargets({
              kcal: kcal ?? 2000,
              protein: protein ?? 0,
              fat: fat ?? 0,
              carbs: carbs ?? 0,
              manual: true,
            })
            onClose()
          }}
        >
          Сохранить
        </button>
      }
    >
      <div className="stack">
        <Field label="Калории в день">
          <DecimalInput value={kcal} onChange={setKcal} suffix="ккал" min={400} max={10000} />
        </Field>

        <div className="field-row">
          <Field label="Белки">
            <DecimalInput value={protein} onChange={setProtein} suffix="г" min={0} max={500} />
          </Field>
          <Field label="Жиры">
            <DecimalInput value={fat} onChange={setFat} suffix="г" min={0} max={500} />
          </Field>
          <Field label="Углеводы">
            <DecimalInput value={carbs} onChange={setCarbs} suffix="г" min={0} max={800} />
          </Field>
        </div>

        <p className="form-note">
          Из БЖУ получается {fmtInt(kcalFromMacros)} ккал — обычно это совпадает с нормой
          калорий.
        </p>

        <button
          type="button"
          className="btn btn-ghost btn-block"
          onClick={() => {
            actions.recalcTargets()
            onClose()
          }}
        >
          <Icon name="refresh" size={17} strokeWidth={2} />
          Рассчитать автоматически
        </button>
      </div>
    </Sheet>
  )
}
