import type { FastingSession } from '../types'
import { computeFastingStats, formatDuration } from '../lib/fasting'
import { fmtInt, pluralRu } from '../lib/calc'
import { humanDay, toISODate } from '../lib/date'
import { DurationBars } from '../components/Charts'
import { EmptyState } from '../components/Controls'

function hours(minutes: number): string {
  return String(Math.round((minutes / 60) * 10) / 10).replace('.', ',')
}

/** Подробная статистика по завершённым циклам голодания. */
export function FastingStatsView({
  sessions,
  goalMinutes,
}: {
  sessions: FastingSession[]
  goalMinutes: number
}) {
  const stats = computeFastingStats(sessions, 14)

  if (stats.total === 0) {
    return (
      <section className="card">
        <EmptyState
          title="Пока нет завершённых циклов"
          text="Цикл засчитается, когда закончится голодание и откроется окно еды. Если выключить голодание посреди цикла, он не сохранится."
        />
      </section>
    )
  }

  return (
    <>
      <div className="stat-grid">
        <div className="stat">
          <div className="stat-value">
            {fmtInt(stats.last30)}{' '}
            <span className="stat-unit">{pluralRu(stats.last30, 'цикл', 'цикла', 'циклов')}</span>
          </div>
          <div className="stat-label">за 30 дней</div>
        </div>
        <div className="stat">
          <div className="stat-value">
            {hours(stats.avgMinutes)} <span className="stat-unit">ч</span>
          </div>
          <div className="stat-label">средний голод</div>
        </div>
        <div className="stat">
          <div className="stat-value">
            {stats.avgPercent} <span className="stat-unit">%</span>
          </div>
          <div className="stat-label">выполнение плана</div>
        </div>
        <div className="stat">
          <div className="stat-value">
            {hours(stats.longestMinutes)} <span className="stat-unit">ч</span>
          </div>
          <div className="stat-label">самый долгий</div>
        </div>
      </div>

      <section className="card">
        <div className="card-head">
          <h2 className="card-title">Серия</h2>
          <span className="card-caption">дней подряд с завершённым циклом</span>
        </div>
        <div className="fasting-streak">
          <div className="fasting-streak-item">
            <span className="fasting-streak-value">{stats.streak}</span>
            <span className="fasting-streak-label">сейчас</span>
          </div>
          <div className="fasting-streak-item">
            <span className="fasting-streak-value">{stats.bestStreak}</span>
            <span className="fasting-streak-label">лучшая</span>
          </div>
          <div className="fasting-streak-item">
            <span className="fasting-streak-value">{stats.total}</span>
            <span className="fasting-streak-label">всего циклов</span>
          </div>
        </div>
      </section>

      <section className="card">
        <div className="card-head">
          <h2 className="card-title">Последние 14 дней</h2>
          <span className="card-caption">цель {formatDuration(goalMinutes)}</span>
        </div>
        <DurationBars days={stats.days} goalMinutes={goalMinutes} height={130} />
        <div className="chart-legend">
          <span className="legend-item">
            <span className="legend-dot legend-dot--sleep" /> голод
          </span>
          <span className="legend-item">
            <span className="legend-line" /> цель
          </span>
        </div>
      </section>

      <section className="card">
        <div className="card-head">
          <h2 className="card-title">Циклы</h2>
          <span className="card-caption">последние {stats.recent.length}</span>
        </div>
        <div className="fasting-sessions">
          {stats.recent.map((session) => {
            const percent = Math.round(
              (session.actualMinutes / Math.max(1, session.plannedMinutes)) * 100,
            )
            return (
              <div className="fasting-session" key={session.id}>
                <span className="fasting-session-main">
                  <span className="fasting-session-date">
                    {humanDay(toISODate(new Date(session.endedAt)))}
                  </span>
                  <span className="fasting-session-sub">
                    {session.protocol} · план {formatDuration(session.plannedMinutes)}
                  </span>
                </span>
                <span className="fasting-session-value">
                  {formatDuration(session.actualMinutes)}
                  <span
                    className={`fasting-session-percent ${percent >= 95 ? 'is-ok' : 'is-short'}`}
                  >
                    {percent}%
                  </span>
                </span>
              </div>
            )
          })}
        </div>
      </section>

      <p className="form-note">
        Цикл считается завершённым, когда открывается окно еды. Дни без цикла в серию не идут.
      </p>
    </>
  )
}
