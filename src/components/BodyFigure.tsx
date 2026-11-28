import { useId } from 'react'
import type { MeasureKey } from '../types'
import { formatCm, type LatestMeasure } from '../lib/measures'

interface BodyFigureProps {
  values: Record<MeasureKey, LatestMeasure | null>
}

/**
 * Прозрачная фигура человека с обхватами.
 * Силуэт — одна группа с общей прозрачностью: наложения частей не темнеют,
 * а градиент идёт в координатах рисунка, поэтому швов между частями не видно.
 */
export function BodyFigure({ values }: BodyFigureProps) {
  const gradientId = useId().replace(/:/g, '')

  const amount = (key: MeasureKey): string => {
    const item = values[key]
    return item ? formatCm(item.value) : '—'
  }

  const filled = (key: MeasureKey): boolean => Boolean(values[key])

  return (
    <div className="body-figure">
      <svg
        className="body-svg"
        viewBox="0 0 200 332"
        role="img"
        aria-label="Схема тела с обхватами в сантиметрах"
      >
        <defs>
          <linearGradient
            id={gradientId}
            x1="0"
            y1="14"
            x2="0"
            y2="320"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="var(--body-1)" />
            <stop offset="55%" stopColor="var(--body-2)" />
            <stop offset="100%" stopColor="var(--body-3)" />
          </linearGradient>
        </defs>

        <g className="body-silhouette" fill={`url(#${gradientId})`}>
          <circle cx="100" cy="31" r="16.5" />
          <line
            x1="100"
            y1="45"
            x2="100"
            y2="58"
            stroke={`url(#${gradientId})`}
            strokeWidth="14"
            strokeLinecap="round"
          />
          <path d="M100 54 C117 54 129 62 133 76 C137 95 129 121 125 146 C122 163 126 181 131 197 L131 212 L69 212 L69 197 C74 181 78 163 75 146 C71 121 63 95 67 76 C71 62 83 54 100 54 Z" />
          <line
            x1="76"
            y1="92"
            x2="46"
            y2="190"
            stroke={`url(#${gradientId})`}
            strokeWidth="14"
            strokeLinecap="round"
          />
          <line
            x1="124"
            y1="92"
            x2="154"
            y2="190"
            stroke={`url(#${gradientId})`}
            strokeWidth="14"
            strokeLinecap="round"
          />
          <line
            x1="88"
            y1="206"
            x2="84"
            y2="314"
            stroke={`url(#${gradientId})`}
            strokeWidth="24"
            strokeLinecap="round"
          />
          <line
            x1="112"
            y1="206"
            x2="116"
            y2="314"
            stroke={`url(#${gradientId})`}
            strokeWidth="24"
            strokeLinecap="round"
          />
        </g>

        <g className="body-text">
          <text x="100" y="96" textAnchor="middle" className="body-label">
            ГРУДЬ
          </text>
          <text
            x="100"
            y="114"
            textAnchor="middle"
            className={filled('chest') ? 'body-value' : 'body-value is-empty'}
          >
            {amount('chest')}
            {filled('chest') ? <tspan className="body-unit">{' см'}</tspan> : null}
          </text>

          <text x="100" y="146" textAnchor="middle" className="body-label">
            ТАЛИЯ
          </text>
          <text
            x="100"
            y="164"
            textAnchor="middle"
            className={filled('waist') ? 'body-value' : 'body-value is-empty'}
          >
            {amount('waist')}
            {filled('waist') ? <tspan className="body-unit">{' см'}</tspan> : null}
          </text>

          <text x="100" y="190" textAnchor="middle" className="body-label">
            БЁДРА
          </text>
          <text
            x="100"
            y="208"
            textAnchor="middle"
            className={filled('hips') ? 'body-value' : 'body-value is-empty'}
          >
            {amount('hips')}
            {filled('hips') ? <tspan className="body-unit">{' см'}</tspan> : null}
          </text>

          <line x1="44" y1="157" x2="48.5" y2="157" className="body-leader" />
          <circle cx="49.5" cy="157" r="1.8" className="body-dot" />

          <text x="39" y="134" textAnchor="end" className="body-label">
            БИЦЕПС
          </text>
          <text
            x="39"
            y="151"
            textAnchor="end"
            className={filled('biceps') ? 'body-value' : 'body-value is-empty'}
          >
            {amount('biceps')}
          </text>
        </g>
      </svg>
    </div>
  )
}
