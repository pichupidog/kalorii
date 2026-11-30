import { useId } from 'react'
import type { DayStat } from '../lib/selectors'
import type { SleepDay } from '../lib/sleep'
import { formatDayShort } from '../lib/date'

interface WeightPoint {
  date: string
  kg: number
}

interface WeightChartProps {
  points: WeightPoint[]
  target?: number | null
  height?: number
}

const VIEW_W = 340

function smoothPath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return ''
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`
  let d = `M ${points[0].x} ${points[0].y}`
  for (let i = 1; i < points.length; i += 1) {
    const prev = points[i - 1]
    const cur = points[i]
    const midX = (prev.x + cur.x) / 2
    const midY = (prev.y + cur.y) / 2
    d += ` Q ${prev.x} ${prev.y} ${midX} ${midY}`
  }
  const last = points[points.length - 1]
  d += ` L ${last.x} ${last.y}`
  return d
}

export function WeightChart({ points, target, height = 180 }: WeightChartProps) {
  const gradientId = useId()
  const padTop = 14
  const padBottom = 22
  const padX = 6

  if (points.length === 0) {
    return <div className="chart-empty">Пока нет записей о весе</div>
  }

  const values = points.map((p) => p.kg)
  let lo = Math.min(...values)
  let hi = Math.max(...values)
  if (hi - lo < 1) {
    lo -= 0.6
    hi += 0.6
  }

  // Целевой вес показываем, только если он не уводит график далеко в сторону.
  const spread = hi - lo
  const showTarget =
    typeof target === 'number' &&
    target > 0 &&
    target >= lo - spread * 1.2 &&
    target <= hi + spread * 1.2
  if (showTarget) {
    lo = Math.min(lo, target as number)
    hi = Math.max(hi, target as number)
  }

  const span = hi - lo
  const min = lo - span * 0.12
  const max = hi + span * 0.12

  const innerW = VIEW_W - padX * 2
  const innerH = height - padTop - padBottom

  const x = (index: number) =>
    padX + (points.length === 1 ? innerW / 2 : (index / (points.length - 1)) * innerW)
  const y = (kg: number) => padTop + innerH - ((kg - min) / (max - min)) * innerH

  const coords = points.map((point, index) => ({ x: x(index), y: y(point.kg) }))
  const line = smoothPath(coords)
  const area = `${line} L ${coords[coords.length - 1].x} ${padTop + innerH} L ${coords[0].x} ${padTop + innerH} Z`

  const gridValues = [max - (max - min) * 0.08, (max + min) / 2, min + (max - min) * 0.08]
  const last = coords[coords.length - 1]

  return (
    <div className="chart">
      <svg
        viewBox={`0 0 ${VIEW_W} ${height}`}
        className="chart-svg"
        preserveAspectRatio="none"
        role="img"
        aria-label="График веса"
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.28" />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
          </linearGradient>
        </defs>

        {gridValues.map((value, index) => (
          <line
            key={index}
            x1={padX}
            x2={VIEW_W - padX}
            y1={y(value)}
            y2={y(value)}
            className="chart-grid"
            vectorEffect="non-scaling-stroke"
          />
        ))}

        {showTarget ? (
          <line
            x1={padX}
            x2={VIEW_W - padX}
            y1={y(target as number)}
            y2={y(target as number)}
            className="chart-target"
            vectorEffect="non-scaling-stroke"
          />
        ) : null}

        <path d={area} fill={`url(#${gradientId})`} stroke="none" />
        <path d={line} className="chart-line" vectorEffect="non-scaling-stroke" fill="none" />
        <circle cx={last.x} cy={last.y} r={4} className="chart-dot" />
      </svg>
      <div className="chart-x">
        <span>{formatDayShort(points[0].date)}</span>
        {points.length > 2 ? (
          <span>{formatDayShort(points[Math.floor(points.length / 2)].date)}</span>
        ) : null}
        <span>{formatDayShort(points[points.length - 1].date)}</span>
      </div>
    </div>
  )
}

interface KcalBarsProps {
  days: DayStat[]
  target: number
  height?: number
  showValues?: boolean
}

export function KcalBars({ days, target, height = 150, showValues = false }: KcalBarsProps) {
  const padTop = showValues ? 22 : 12
  const padBottom = 8
  const gap = 3

  if (days.length === 0) return <div className="chart-empty">Нет данных</div>

  const maxValue = Math.max(target, ...days.map((day) => day.kcal)) * 1.08
  const innerW = VIEW_W
  const barWidth = Math.max(2, (innerW - gap * (days.length - 1)) / days.length)
  const innerH = height - padTop - padBottom

  return (
    <div className="chart">
      <svg
        viewBox={`0 0 ${VIEW_W} ${height}`}
        className="chart-svg"
        preserveAspectRatio="none"
        role="img"
        aria-label="Калории по дням"
      >
        <line
          x1={0}
          x2={VIEW_W}
          y1={padTop + innerH - (target / maxValue) * innerH}
          y2={padTop + innerH - (target / maxValue) * innerH}
          className="chart-target"
          vectorEffect="non-scaling-stroke"
        />
        {days.map((day, index) => {
          const barHeight = day.kcal > 0 ? Math.max(3, (day.kcal / maxValue) * innerH) : 2
          const x = index * (barWidth + gap)
          const yPos = padTop + innerH - barHeight
          const isOver = day.kcal > target
          const classes = ['chart-bar']
          if (!day.logged) classes.push('is-empty')
          else if (isOver) classes.push('is-over')
          return <rect key={day.date} x={x} y={yPos} width={barWidth} height={barHeight} rx={2} className={classes.join(' ')} />
        })}
      </svg>
      <div className="chart-x">
        <span>{formatDayShort(days[0].date)}</span>
        <span>{formatDayShort(days[days.length - 1].date)}</span>
      </div>
    </div>
  )
}

interface SleepBarsProps {
  days: SleepDay[]
  goalMinutes?: number
  height?: number
}

/** Столбики длительности по дням с линией цели (сон, голодание). */
export function DurationBars({ days, goalMinutes = 480, height = 140 }: SleepBarsProps) {
  const padTop = 10
  const padBottom = 8
  const gap = 3

  if (days.length === 0) return <div className="chart-empty">Нет данных</div>

  const maxValue = Math.max(goalMinutes, ...days.map((day) => day.minutes)) * 1.12
  const barWidth = Math.max(2, (VIEW_W - gap * (days.length - 1)) / days.length)
  const innerH = height - padTop - padBottom

  return (
    <div className="chart">
      <svg
        viewBox={`0 0 ${VIEW_W} ${height}`}
        className="chart-svg"
        preserveAspectRatio="none"
        role="img"
        aria-label="Длительность сна по дням"
      >
        <line
          x1={0}
          x2={VIEW_W}
          y1={padTop + innerH - (goalMinutes / maxValue) * innerH}
          y2={padTop + innerH - (goalMinutes / maxValue) * innerH}
          className="chart-target"
          vectorEffect="non-scaling-stroke"
        />
        {days.map((day, index) => {
          const x = index * (barWidth + gap)
          if (!day.logged) {
            return (
              <rect
                key={day.date}
                x={x}
                y={padTop + innerH - 2}
                width={barWidth}
                height={2}
                rx={1}
                className="chart-bar chart-bar--sleep is-empty"
              />
            )
          }

          const night = day.nightMinutes ?? day.minutes
          const dayPart = day.dayMinutes ?? 0
          const nightHeight = night > 0 ? Math.max(2, (night / maxValue) * innerH) : 0
          const dayHeight = dayPart > 0 ? Math.max(2, (dayPart / maxValue) * innerH) : 0
          // дневной сон — нижняя часть столбика, ночной — над ним
          const dayY = padTop + innerH - dayHeight
          const nightY = dayY - nightHeight

          return (
            <g key={day.date}>
              {dayHeight > 0 ? (
                <rect
                  x={x}
                  y={dayY}
                  width={barWidth}
                  height={dayHeight}
                  rx={2}
                  className="chart-bar chart-bar--sleep-day"
                />
              ) : null}
              {nightHeight > 0 ? (
                <rect
                  x={x}
                  y={nightY}
                  width={barWidth}
                  height={nightHeight}
                  rx={2}
                  className="chart-bar chart-bar--sleep"
                />
              ) : null}
            </g>
          )
        })}
      </svg>
      <div className="chart-x">
        <span>{formatDayShort(days[0].date)}</span>
        <span>{formatDayShort(days[days.length - 1].date)}</span>
      </div>
    </div>
  )
}
