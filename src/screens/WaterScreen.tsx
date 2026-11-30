import { actions, useApp } from '../store'
import { todayISO } from '../lib/date'
import { GLASS_ML, WATER_GOALS, formatWater, glassesFor } from '../lib/water'
import { Sheet } from '../components/Sheet'
import { Segmented } from '../components/Controls'
import { Icon } from '../components/Icon'
import { WaterGlass, WaterPitcher } from '../components/Water'

/** Компактная карточка на экране «Сегодня». */
export function WaterCard({ onOpen }: { onOpen: () => void }) {
  const state = useApp()
  const settings = state.settings.water
  const ml = state.water[todayISO()] ?? 0
  const goal = Math.max(1, settings.goalMl)
  const ratio = Math.min(1, ml / goal)
  const glasses = glassesFor(goal)
  const filled = Math.min(glasses, Math.floor(ml / GLASS_ML + 0.0001))

  return (
    <button type="button" className="card water-card" onClick={onOpen}>
      <span className="water-card-icon">
        <Icon name="drop" size={21} strokeWidth={1.8} />
      </span>
      <span className="water-card-main">
        <span className="water-card-top">
          <span className="water-card-title">Вода</span>
          <span className="water-card-value">
            {settings.mode === 'glasses'
              ? `${filled} из ${glasses} стаканов`
              : `${formatWater(ml)} из ${formatWater(goal)}`}
          </span>
        </span>
        <span className="water-card-bar">
          <span style={{ width: `${ratio * 100}%` }} />
        </span>
      </span>
      <span className="chevron">
        <Icon name="chevronRight" size={18} strokeWidth={2} />
      </span>
    </button>
  )
}

/** Полный экран воды: стаканы с кувшином или числовой режим. */
export function WaterScreen({ onClose }: { onClose: () => void }) {
  const state = useApp()
  const settings = state.settings.water
  const today = todayISO()
  const ml = state.water[today] ?? 0
  const goal = Math.max(1, settings.goalMl)
  const ratio = Math.min(1, ml / goal)

  const count = glassesFor(goal)
  const filled = Math.min(count, Math.floor(ml / GLASS_ML + 0.0001))
  const columns = count <= 5 ? count : Math.ceil(count / 2)

  const setGlasses = (value: number) => actions.setWater(Math.max(0, value) * GLASS_ML)

  const drinkTo = (index: number) => {
    const target = index + 1
    if (target === filled) setGlasses(target - 1)
    else setGlasses(target)
  }

  const recommend = String(Math.round((state.profile.weightKg * 30) / 100) / 10).replace('.', ',')
  const [bigValue, bigUnit] = formatWater(ml).split(' ')

  return (
    <Sheet
      open
      title="Вода"
      onClose={onClose}
      leftAction={null}
      rightAction={
        <button type="button" className="link-btn link-btn--strong" onClick={onClose}>
          Готово
        </button>
      }
    >
      <div className="stack">
        <Segmented
          value={settings.mode}
          onChange={(mode) => actions.setWaterSettings({ mode })}
          options={[
            { id: 'numeric', label: 'Числа' },
            { id: 'glasses', label: 'Стаканы' },
          ]}
          ariaLabel="Вид трекера воды"
        />

        {settings.mode === 'glasses' ? (
          <section className="card water-hero">
            <div className="water-total">
              <span className="water-total-value">{formatWater(ml)}</span>
              <span className="water-total-label">
                из {formatWater(goal)} · стакан {GLASS_ML} мл
              </span>
            </div>

            <WaterPitcher ratio={ratio} />

            <div
              className="water-glasses"
              style={{ gridTemplateColumns: `repeat(${columns}, 1fr)` }}
            >
              {Array.from({ length: count }).map((_, index) => (
                <button
                  key={index}
                  type="button"
                  className={`water-glass ${index < filled ? 'is-filled' : ''}`}
                  aria-label={
                    index < filled
                      ? `Снять ${index + 1}-й стакан`
                      : `Выпить ${index + 1}-й стакан`
                  }
                  onClick={() => drinkTo(index)}
                >
                  <WaterGlass filled={index < filled} />
                </button>
              ))}
            </div>

            <div className="water-actions">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => actions.addWater(-GLASS_ML)}
                disabled={ml <= 0}
              >
                − стакан
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => actions.addWater(GLASS_ML)}
              >
                + стакан
              </button>
            </div>
          </section>
        ) : (
          <section className="card water-hero water-hero--numeric">
            <span className="water-big">
              {bigValue}
              <span className="water-big-unit">{bigUnit}</span>
            </span>
            <span className="water-big-label">
              из {formatWater(goal)} · {Math.round(ratio * 100)}%
            </span>

            <div className="water-progress">
              <span style={{ width: `${ratio * 100}%` }} />
            </div>

            <div className="water-quick">
              {[150, 250, 500].map((value) => (
                <button
                  key={value}
                  type="button"
                  className="chip"
                  onClick={() => actions.addWater(value)}
                >
                  +{value} мл
                </button>
              ))}
              <button
                type="button"
                className="chip"
                onClick={() => actions.addWater(-250)}
                disabled={ml <= 0}
              >
                −250 мл
              </button>
            </div>

            <p className="form-note">
              Любой объём учитывается в миллилитрах; в режиме стаканов он округляется по 250 мл.
            </p>
          </section>
        )}

        <section className="card">
          <div className="card-head">
            <h2 className="card-title">Сколько пить в день</h2>
            <span className="card-caption">
              {settings.mode === 'glasses' ? `${count} стаканов` : formatWater(goal)}
            </span>
          </div>

          <div className="chips">
            {WATER_GOALS.map((value) => (
              <button
                key={value}
                type="button"
                className={`chip ${settings.goalMl === value ? 'is-active' : ''}`}
                onClick={() => actions.setWaterSettings({ goalMl: value })}
              >
                {settings.mode === 'glasses' ? `${glassesFor(value)} стаканов` : formatWater(value)}
              </button>
            ))}
          </div>

          <p className="form-note">
            Ориентир — примерно 30 мл на килограмм веса: при вашем весе это около {recommend} л.
            Норма воды зависит от еды, жары и нагрузок, это не медицинская рекомендация.
          </p>
        </section>

        <button
          type="button"
          className="link-btn link-btn--danger"
          onClick={() => actions.setWater(0)}
          disabled={ml <= 0}
        >
          Сбросить воду за сегодня
        </button>
      </div>
    </Sheet>
  )
}
