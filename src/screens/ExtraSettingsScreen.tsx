import { useState } from 'react'
import { actions, useApp } from '../store'
import { Sheet } from '../components/Sheet'
import { Icon } from '../components/Icon'

/** Дополнительные настройки с подменю: пока внутри только сон. */
export function ExtraSettingsScreen({ onClose }: { onClose: () => void }) {
  const state = useApp()
  const sleep = state.settings.sleep
  const [section, setSection] = useState<'list' | 'sleep'>('list')

  return (
    <Sheet
      open
      title={section === 'sleep' ? 'Сон' : 'Дополнительные настройки'}
      onClose={onClose}
      leftAction={
        section === 'sleep' ? (
          <button type="button" className="link-btn" onClick={() => setSection('list')}>
            Назад
          </button>
        ) : null
      }
      rightAction={
        <button type="button" className="link-btn link-btn--strong" onClick={onClose}>
          Готово
        </button>
      }
    >
      {section === 'list' ? (
        <div className="stack">
          <section className="card">
            <button type="button" className="list-row" onClick={() => setSection('sleep')}>
              <span className="list-icon">
                <Icon name="moon" size={19} strokeWidth={1.8} />
              </span>
              <span className="list-main">
                <span className="list-title">Сон</span>
                <span className="list-sub">
                  ночной с {sleep.nightStart} до {sleep.nightEnd}
                </span>
              </span>
              <span className="chevron">
                <Icon name="chevronRight" size={18} strokeWidth={2} />
              </span>
            </button>
          </section>
        </div>
      ) : (
        <div className="stack">
          <section className="card">
            <div className="card-head">
              <h2 className="card-title">Границы ночи</h2>
              <span className="card-caption">день и ночь</span>
            </div>

            <label className="settings-row">
              <span className="settings-label">Начало ночи</span>
              <input
                className="settings-time"
                type="time"
                value={sleep.nightStart}
                onChange={(event) => actions.setSleepSettings({ nightStart: event.target.value })}
              />
            </label>

            <label className="settings-row">
              <span className="settings-label">Конец ночи</span>
              <input
                className="settings-time"
                type="time"
                value={sleep.nightEnd}
                onChange={(event) => actions.setSleepSettings({ nightEnd: event.target.value })}
              />
            </label>
          </section>

          <p className="form-note">
            Сон, который начался в этом промежутке, считается ночным, остальное — дневным. Промежуток
            может переходить через полночь: с 22:00 до 11:00 — обычный вариант.
          </p>
          <p className="form-note">
            При добавлении сна тип подставляется автоматически, но его всегда можно поменять. Уже
            записанные сны сохраняют свою отметку — новая граница влияет на новые записи.
          </p>
        </div>
      )}
    </Sheet>
  )
}
