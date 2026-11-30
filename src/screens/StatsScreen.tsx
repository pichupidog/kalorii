import { useState } from 'react'
import { useApp } from '../store'
import { addDays, todayISO } from '../lib/date'
import { periodSummary, streakDays } from '../lib/selectors'
import { fmtDecimal, fmtInt } from '../lib/calc'
import {
  SLEEP_GOAL_MINUTES,
  formatSleepDuration,
  sleepSummary,
} from '../lib/sleep'
import { KcalBars, DurationBars } from '../components/Charts'
import { EmptyState, Segmented } from '../components/Controls'

export function StatsScreen() {
  const state = useApp()
  const [period, setPeriod] = useState<'7' | '30'>('7')
  const days = period === '7' ? 7 : 30
  const summary = periodSummary(state, days)
  const streak = streakDays(state.entries)
  const sleep = sleepSummary(state.sleeps, days)

  const from = addDays(todayISO(), -(days - 1))
  const inPeriod = state.weights
    .filter((item) => item.date >= from)
    .sort((a, b) => a.date.localeCompare(b.date))
  const weightDelta =
    inPeriod.length >= 2
      ? Math.round((inPeriod[inPeriod.length - 1].kg - inPeriod[0].kg) * 10) / 10
      : null

  const diff = summary.avgKcal - state.targets.kcal
  const diffText =
    summary.loggedDays === 0
      ? 'нет данных'
      : diff === 0
        ? 'ровно по цели'
        : diff > 0
          ? `на ${fmtInt(diff)} ккал больше цели`
          : `на ${fmtInt(-diff)} ккал меньше цели`

  return (
    <div className="screen">
      <header className="screen-head screen-head--title">
        <h1 className="screen-title">Статистика</h1>
      </header>

      <Segmented
        value={period}
        onChange={setPeriod}
        options={[
          { id: '7', label: '7 дней' },
          { id: '30', label: '30 дней' },
        ]}
        ariaLabel="Период"
      />

      {summary.loggedDays === 0 ? (
        <section className="card">
          <EmptyState
            title="Данных пока нет"
            text="Добавьте пару приёмов пищи — и здесь появится динамика калорий, БЖУ и веса."
          />
        </section>
      ) : (
        <>
          <section className="card">
            <div className="summary-label">Средние калории</div>
            <div className="summary-value">
              {fmtInt(summary.avgKcal)}
              <span className="summary-unit">ккал</span>
            </div>
            <div className={`summary-diff ${diff > 0 ? 'is-up' : diff < 0 ? 'is-down' : ''}`}>
              {diffText}
            </div>

            <KcalBars
              days={summary.days}
              target={state.targets.kcal}
              showValues={days === 7}
              height={160}
            />

            <div className="chart-legend">
              <span className="legend-item">
                <span className="legend-dot legend-dot--accent" /> съедено
              </span>
              <span className="legend-item">
                <span className="legend-line" /> цель {fmtInt(state.targets.kcal)}
              </span>
            </div>
          </section>

          <div className="stat-grid">
            <Stat
              value={`${summary.loggedDays}`}
              unit={`из ${days}`}
              label="дней с записями"
            />
            <Stat
              value={`${summary.onTargetDays}`}
              unit="дн."
              label="в пределах ±10%"
            />
            <Stat value={`${streak}`} unit="дн." label="серия подряд" />
            <Stat
              value={weightDelta === null ? '—' : `${weightDelta > 0 ? '+' : ''}${fmtDecimal(weightDelta)}`}
              unit={weightDelta === null ? '' : 'кг'}
              label="вес за период"
            />
          </div>

          <section className="card">
            <div className="card-head">
              <h2 className="card-title">Среднее БЖУ</h2>
              <span className="card-caption">в день</span>
            </div>

            <div className="macro-summary">
              <MacroSummary
                label="Белки"
                value={summary.avgProtein}
                target={state.targets.protein}
                tone="p"
              />
              <MacroSummary
                label="Жиры"
                value={summary.avgFat}
                target={state.targets.fat}
                tone="f"
              />
              <MacroSummary
                label="Углеводы"
                value={summary.avgCarbs}
                target={state.targets.carbs}
                tone="c"
              />
            </div>
          </section>

          <section className="card">
            <div className="card-head">
              <h2 className="card-title">Дни</h2>
              <span className="card-caption">съедено / цель</span>
            </div>
            <div className="day-list">
              {[...summary.days]
                .reverse()
                .filter((day) => day.logged)
                .slice(0, 10)
                .map((day) => {
                  const percent = state.targets.kcal
                    ? Math.round((day.kcal / state.targets.kcal) * 100)
                    : 0
                  return (
                    <div className="day-row" key={day.date}>
                      <span className="day-row-date">{formatDayLabel(day.date)}</span>
                      <span className="day-row-bar">
                        <span
                          className={`day-row-fill ${percent > 110 ? 'is-over' : ''}`}
                          style={{ width: `${Math.min(100, percent)}%` }}
                        />
                      </span>
                      <span className="day-row-value">
                        {fmtInt(day.kcal)} <span>· {percent}%</span>
                      </span>
                    </div>
                  )
                })}
            </div>
          </section>
        </>
      )}

      <section className="card">
        <div className="card-head">
          <h2 className="card-title">Сон</h2>
          <span className="card-caption">за {days} дней</span>
        </div>

        {sleep.count === 0 ? (
          <EmptyState
            title="Нет записей о сне"
            text="Добавьте сон во вкладке «Сон» — здесь появятся средняя длительность, качество и заряд."
          />
        ) : (
          <>
            <div className="sleep-stat-row">
              <div className="sleep-stat">
                <span className="sleep-stat-value">{formatSleepDuration(sleep.avgMinutes)}</span>
                <span className="sleep-stat-label">средний сон</span>
              </div>
              <div className="sleep-stat">
                <span className="sleep-stat-value">{fmtDecimal(sleep.avgQuality)}</span>
                <span className="sleep-stat-label">качество из 5</span>
              </div>
              <div className="sleep-stat">
                <span className="sleep-stat-value">{fmtDecimal(sleep.avgEnergy)}</span>
                <span className="sleep-stat-label">заряд из 10</span>
              </div>
            </div>

            <div className="sleep-stat-row">
              <div className="sleep-stat">
                <span className="sleep-stat-value">{formatSleepDuration(sleep.avgNightMinutes)}</span>
                <span className="sleep-stat-label">ночной сон</span>
              </div>
              <div className="sleep-stat">
                <span className="sleep-stat-value">
                  {sleep.dayCount > 0 ? formatSleepDuration(sleep.avgDayMinutes) : '—'}
                </span>
                <span className="sleep-stat-label">дневной сон</span>
              </div>
              <div className="sleep-stat">
                <span className="sleep-stat-value">{sleep.dayDays}</span>
                <span className="sleep-stat-label">дней с дневным</span>
              </div>
            </div>

            <DurationBars days={sleep.nights} goalMinutes={SLEEP_GOAL_MINUTES} height={120} />

            <div className="chart-legend">
              <span className="legend-item">
                <span className="legend-dot legend-dot--sleep" /> ночной
              </span>
              <span className="legend-item">
                <span className="legend-dot legend-dot--sleep-day" /> дневной
              </span>
              <span className="legend-item">
                <span className="legend-line" /> цель 8 ч
              </span>
            </div>
          </>
        )}
      </section>
    </div>
  )
}

function formatDayLabel(iso: string): string {
  const delta = Math.round(
    (new Date(`${todayISO()}T00:00:00`).getTime() - new Date(`${iso}T00:00:00`).getTime()) /
      86_400_000,
  )
  if (delta === 0) return 'Сегодня'
  if (delta === 1) return 'Вчера'
  return iso.slice(8, 10) + '.' + iso.slice(5, 7)
}

function Stat({ value, unit, label }: { value: string; unit: string; label: string }) {
  return (
    <div className="stat">
      <div className="stat-value">
        {value} <span className="stat-unit">{unit}</span>
      </div>
      <div className="stat-label">{label}</div>
    </div>
  )
}

function MacroSummary({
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
    <div className="macro-summary-item">
      <div className="macro-summary-top">
        <span>{label}</span>
        <strong>
          {fmtInt(value)} <span>/ {fmtInt(target)} г</span>
        </strong>
      </div>
      <div className={`macro-bar macro-bar--${tone}`}>
        <span style={{ width: `${percent}%` }} />
      </div>
    </div>
  )
}
