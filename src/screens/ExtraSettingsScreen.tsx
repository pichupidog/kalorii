import { actions, useApp } from '../store'
import { Sheet } from '../components/Sheet'

/** Дополнительные настройки: сейчас это граница ночного и дневного сна. */
export function ExtraSettingsScreen({ onClose }: { onClose: () => void }) {
  const state = useApp()
  const sleep = state.settings.sleep

  return (
    <Sheet
      open
      title="Дополнительные настройки"
      onClose={onClose}
      leftAction={null}
      rightAction={
        <button type="button" className="link-btn link-btn--strong" onClick={onClose}>
          Готово
        </button>
      }
    >
      <div className="stack">
        <section className="card">
          <div className="card-head">
            <h2 className="card-title">Ночной сон</h2>
            <span className="card-caption">граница дня и ночи</span>
          </div>

          <div className="time-row">
            <label className="time-field">
              <span className="field-label">С</span>
              <input
                className="time-input"
                type="time"
                value={sleep.nightStart}
                onChange={(event) => actions.setSleepSettings({ nightStart: event.target.value })}
              />
            </label>
            <label className="time-field">
              <span className="field-label">До</span>
              <input
                className="time-input"
                type="time"
                value={sleep.nightEnd}
                onChange={(event) => actions.setSleepSettings({ nightEnd: event.target.value })}
              />
            </label>
          </div>

          <p className="form-note">
            Сон, который начался в этом промежутке, считается ночным, остальное — дневным. Промежуток
            может переходить через полночь. При добавлении сна тип подставляется автоматически, но
            его всегда можно поменять вручную.
          </p>
          <p className="form-note">
            Уже записанные сны сохраняют свою отметку — новая граница влияет на новые записи и на
            подстановку типа.
          </p>
        </section>
      </div>
    </Sheet>
  )
}
