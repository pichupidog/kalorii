import { useEffect, useState } from 'react'
import { actions, useApp } from '../store'
import { todayISO } from '../lib/date'
import { fmtInt } from '../lib/calc'
import { dayTotals } from '../lib/selectors'
import {
  FASTING_PHASES,
  FASTING_PROTOCOLS,
  computeFasting,
  fastingProtocol,
  fastingSegments,
  formatClock,
  formatDuration,
} from '../lib/fasting'
import { Ring } from '../components/Ring'
import { Sheet } from '../components/Sheet'
import { Icon } from '../components/Icon'
import { Segmented } from '../components/Controls'
import { FastingStatsView } from './FastingStatsView'

/** Компактная карточка на экране «Сегодня». */
export function FastingCard({ onOpen }: { onOpen: () => void }) {
  const state = useApp()
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000)
    return () => window.clearInterval(timer)
  }, [])

  const settings = state.settings.fasting
  const current = computeFasting(settings, now)

  if (!settings.enabled) {
    return (
      <button type="button" className="card fasting-card" onClick={onOpen}>
        <span className="fasting-card-icon">
          <Icon name="timer" size={22} strokeWidth={1.8} />
        </span>
        <span className="fasting-card-main">
          <span className="fasting-card-title">Интервальное голодание</span>
          <span className="fasting-card-sub">Выберите режим и запустите таймер</span>
        </span>
        <span className="chevron">
          <Icon name="chevronRight" size={18} strokeWidth={2} />
        </span>
      </button>
    )
  }

  return (
    <button type="button" className="card fasting-card" onClick={onOpen}>
      <span className={`fasting-card-ring tone-${current.mode}`}>
        <Ring value={current.progress} max={1} size={46} stroke={4.5}>
          <Icon name="timer" size={17} strokeWidth={1.9} />
        </Ring>
      </span>
      <span className="fasting-card-main">
        <span className="fasting-card-title">
          {current.mode === 'fasting' ? 'Голодание' : 'Окно еды'} · {current.protocol.label}
        </span>
        <span className="fasting-card-sub">
          {current.mode === 'fasting' ? 'осталось' : 'закроется через'}{' '}
          {formatDuration(current.remainingMinutes)} · окно {formatClock(current.windowFrom)}–
          {formatClock(current.windowTo)}
        </span>
      </span>
      <span className="chevron">
        <Icon name="chevronRight" size={18} strokeWidth={2} />
      </span>
    </button>
  )
}

/** Полный экран голодания: таймер, режимы, фазы и объяснение. */
export function FastingScreen({ onClose }: { onClose: () => void }) {
  const state = useApp()
  const [now, setNow] = useState(() => new Date())
  const [tab, setTab] = useState<'timer' | 'stats'>('timer')

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  const settings = state.settings.fasting
  const current = computeFasting(settings, now)
  const protocol = fastingProtocol(settings.protocol)
  const segments = fastingSegments(current)

  const totals = dayTotals(state.entries, todayISO())
  const targetKcal = state.targets.kcal
  const left = Math.max(0, targetKcal - totals.kcal)
  const windowPercent = current.mode === 'eating' ? Math.round(current.progress * 100) : 0
  const kcalPercent = targetKcal > 0 ? Math.round((totals.kcal / targetKcal) * 100) : 0

  const kcalNote =
    current.mode === 'fasting'
      ? `Окно откроется в ${formatClock(current.windowFrom)}. В него нужно уложить ${fmtInt(targetKcal)} ккал.`
      : kcalPercent > windowPercent + 15
        ? 'Едите быстрее, чем идёт окно: есть риск остаться без запаса к вечеру.'
        : 'Темп в порядке — калории идут не быстрее, чем закрывается окно.'

  const phases = FASTING_PHASES.filter((phase) => phase.from < current.protocol.fastHours)

  return (
    <Sheet
      open
      title="Голодание"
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
          value={tab}
          onChange={setTab}
          options={[
            { id: 'timer', label: 'Таймер' },
            { id: 'stats', label: 'Статистика' },
          ]}
          ariaLabel="Раздел голодания"
        />

        {tab === 'stats' ? (
          <FastingStatsView
            sessions={state.fastingSessions}
            goalMinutes={protocol.fastHours * 60}
          />
        ) : (
          <>
        <section className={`card fasting-hero tone-${current.mode}`}>
          <div className="fasting-ring">
            <Ring value={current.progress} max={1} size={232} stroke={14}>
              <span className="fasting-mode">
                {current.mode === 'fasting' ? 'Голодание' : 'Окно еды'}
              </span>
              <span className="fasting-remain">{formatDuration(current.remainingMinutes)}</span>
              <span className="fasting-caption">до {formatClock(current.endsAt)}</span>
            </Ring>
          </div>

          <div className="fasting-hero-meta">
            <span className="pill">{protocol.label}</span>
            <span>
              окно {formatClock(current.windowFrom)}–{formatClock(current.windowTo)}
            </span>
            <span>
              голод {protocol.fastHours} ч · еда {protocol.eatHours} ч
            </span>
          </div>

          <div className="fasting-timeline">
            <div className="fasting-track">
              {segments.map((segment) => (
                <span
                  key={`${segment.kind}-${segment.from}`}
                  className={`fasting-seg fasting-seg--${segment.kind}`}
                  style={{
                    left: `${(segment.from / 1440) * 100}%`,
                    width: `${((segment.to - segment.from) / 1440) * 100}%`,
                  }}
                />
              ))}
              <span
                className="fasting-now"
                style={{ left: `${(current.nowMinutes / 1440) * 100}%` }}
              />
            </div>
            <div className="fasting-track-labels">
              <span>00:00</span>
              <span>{formatClock(current.windowFrom)}</span>
              <span>24:00</span>
            </div>
          </div>
        </section>

        <section className="card">
          <div className="card-head">
            <h2 className="card-title">Окно и калории</h2>
            <span className="card-caption">
              {formatClock(current.windowFrom)}–{formatClock(current.windowTo)}
            </span>
          </div>

          <div className="fasting-kcal-row">
            <div>
              <span className="fasting-kcal-value">{fmtInt(totals.kcal)}</span>
              <span className="fasting-kcal-label">съедено из {fmtInt(targetKcal)} ккал</span>
            </div>
            <div>
              <span className="fasting-kcal-value">{fmtInt(left)}</span>
              <span className="fasting-kcal-label">осталось на окно</span>
            </div>
          </div>

          <div className="fasting-compare">
            <div className="fasting-compare-row">
              <span>Прошло окна</span>
              <span className="fasting-compare-bar">
                <span style={{ width: `${windowPercent}%` }} />
              </span>
              <span>{windowPercent}%</span>
            </div>
            <div className="fasting-compare-row">
              <span>Съедено нормы</span>
              <span className="fasting-compare-bar fasting-compare-bar--eat">
                <span style={{ width: `${Math.min(100, kcalPercent)}%` }} />
              </span>
              <span>{kcalPercent}%</span>
            </div>
          </div>

          <p className="form-note">{kcalNote}</p>
        </section>

        <section className="card">
          <div className="card-head">
            <h2 className="card-title">Режим</h2>
            <span className="card-caption">нажмите, чтобы выбрать</span>
          </div>
          <div className="fasting-protocols">
            {FASTING_PROTOCOLS.map((item) => {
              const active = item.id === settings.protocol
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`fasting-protocol ${active ? 'is-active' : ''}`}
                  onClick={() => actions.setFasting({ protocol: item.id, enabled: true })}
                >
                  <span className="fasting-protocol-head">
                    <span className="fasting-protocol-label">{item.label}</span>
                    <span className="fasting-protocol-tag">{item.tagline}</span>
                    {active ? (
                      <span className="fasting-protocol-check">
                        <Icon name="check" size={16} strokeWidth={2.6} />
                      </span>
                    ) : null}
                  </span>
                  <span className="fasting-protocol-desc">{item.description}</span>
                </button>
              )
            })}
          </div>
        </section>

        <section className="card">
          <div className="card-head">
            <h2 className="card-title">Начало окна еды</h2>
            <span className="card-caption">остальное — голод</span>
          </div>

          <div className="chips">
            {['08:00', '10:00', '12:00', '14:00', '16:00'].map((time) => (
              <button
                key={time}
                type="button"
                className={`chip ${settings.windowStart === time ? 'is-active' : ''}`}
                onClick={() => actions.setFasting({ windowStart: time })}
              >
                {time}
              </button>
            ))}
          </div>

          <div className="fasting-window-row">
            <input
              className="time-input time-input--compact"
              type="time"
              value={settings.windowStart}
              onChange={(event) => actions.setFasting({ windowStart: event.target.value })}
            />
            <span className="field-hint">
              окно {formatClock(current.windowFrom)}–{formatClock(current.windowTo)}
            </span>
          </div>

          <p className="form-note">
            Окно удобнее ставить так, чтобы не завтракать сразу после подъёма и ужинать до сна.
          </p>
        </section>

        <section className="card">
          <div className="card-head">
            <h2 className="card-title">Что происходит</h2>
            <span className="card-caption">
              {current.mode === 'fasting' ? `сейчас: ${current.phase.title}` : 'идёт пищеварение'}
            </span>
          </div>

          <div className="fasting-phases">
            {phases.map((phase) => {
              const active = current.mode === 'fasting' && current.phase.title === phase.title
              return (
                <div key={phase.title} className={`fasting-phase ${active ? 'is-active' : ''}`}>
                  <span className="fasting-phase-hours">
                    {phase.from}–{Math.min(phase.to, current.protocol.fastHours)} ч
                  </span>
                  <span className="fasting-phase-main">
                    <span className="fasting-phase-title">{phase.title}</span>
                    <span className="fasting-phase-text">{phase.text}</span>
                  </span>
                </div>
              )
            })}
          </div>
        </section>

        <section className="card">
          <div className="card-head">
            <h2 className="card-title">Что это такое</h2>
          </div>
          <p className="fasting-text">
            Интервальное голодание — не диета, а расписание. Вы выбираете окно, в которое едите,
            и всё остальное время не едите. Вода, чай без сахара и кофе без молока голодание не
            прерывают.
          </p>
          <p className="fasting-text">
            Работает в основном потому, что в короткое окно сложнее съесть много: меньше поздних
            перекусов — проще держать дефицит калорий. Сам по себе «режим» не даёт преимущества,
            если калории и состав еды остаются прежними.
          </p>
        </section>

        <section className="card">
          <div className="card-head">
            <h2 className="card-title">Какие бывают</h2>
          </div>
          <ul className="fasting-list">
            <li>
              <strong>14:10</strong> — мягкий, 14 часов без еды. Хорош, чтобы попробовать.
            </li>
            <li>
              <strong>16:8</strong> — классика и самый изученный режим: 16 часов голода, 8 часов еды.
            </li>
            <li>
              <strong>18:6</strong> — строже, 6 часов еды, обычно два приёма пищи.
            </li>
            <li>
              <strong>20:4</strong> — «воин»: 4 часа еды. Не на каждый день.
            </li>
            <li>
              <strong>23:1 (OMAD)</strong> — один приём пищи в день. Требует очень плотного рациона.
            </li>
            <li>
              <strong>5:2</strong> — пять обычных дней и два дня с ограничением ~500–600 ккал.
              Считается по дням, а не по часам, поэтому в таймере его нет.
            </li>
          </ul>
        </section>

        <section className="card">
          <div className="card-head">
            <h2 className="card-title">Чем полезно</h2>
          </div>
          <ul className="fasting-list">
            <li>
              В исследованиях 16:8 и 5:2 дают умеренное снижение веса — примерно как обычное
              ограничение калорий при том же дефиците.
            </li>
            <li>Есть данные об улучшении контроля сахара крови и снижении жировой массы.</li>
            <li>Практическая польза: меньше поздних перекусов и понятный режим дня.</li>
            <li>
              Про аутофагию говорят много, но у людей данных мало — в основном это исследования
              на животных.
            </li>
          </ul>
        </section>

        <section className="card">
          <div className="card-head">
            <h2 className="card-title">Кому не подходит</h2>
          </div>
          <p className="fasting-text">
            Беременность и кормление, подростковый возраст, недостаточный вес, расстройства
            пищевого поведения в прошлом, диабет на инсулине или сахароснижающих препаратах,
            обострения болезней ЖКТ.
          </p>
          <p className="fasting-text">
            Это не медицинская рекомендация. При хронических заболеваниях и приёме лекарств сначала
            поговорите с врачом.
          </p>
        </section>

        <button
          type="button"
          className={`btn btn-block ${settings.enabled ? 'btn-ghost' : 'btn-primary'}`}
          onClick={() => actions.setFasting({ enabled: !settings.enabled })}
        >
          {settings.enabled ? 'Выключить голодание' : 'Включить голодание'}
        </button>

        <p className="form-note">
          Источники: обзор клинических исследований интервального голодания (PMC) и материалы
          Zoe о 16:8 и 5:2. Приложение не заменяет консультацию врача.
        </p>
          </>
        )}
      </div>
    </Sheet>
  )
}
