import type { MeasureKey } from '../types'
import { formatCm, type LatestMeasure } from '../lib/measures'

interface BodyFigureProps {
  values: Record<MeasureKey, LatestMeasure | null>
}

/**
 * Силуэт «руки в боки», обведённый по референсу (трассировка в вектор).
 * Заливка — сама линия: путь состоит из контуров штриха, поэтому
 * рисунок остаётся контурным, а тело «прозрачное».
 */
const BODY_PATHS = [
  'M 126.4 355.5 L 123.1 376.8 L 115.2 385.8 L 108.5 388.0 L 99.5 386.9 L 95.0 384.6 L 88.3 375.7 L 89.4 352.1 L 108.5 217.4 L 107.3 145.6 L 105.1 144.4 L 87.1 153.4 L 106.2 190.5 L 106.2 202.8 L 95.0 212.9 L 83.8 212.9 L 75.9 207.3 L 50.1 165.8 L 44.5 150.1 L 45.6 141.1 L 54.6 127.6 L 107.3 98.4 L 124.2 95.1 L 176.9 95.1 L 189.3 97.3 L 243.2 125.4 L 252.1 133.2 L 255.5 141.1 L 255.5 156.8 L 251.0 165.8 L 225.2 207.3 L 217.3 212.9 L 202.8 211.8 L 194.9 202.8 L 194.9 190.5 L 214.0 153.4 L 196.0 144.4 L 193.8 145.6 L 192.7 217.4 L 211.7 352.1 L 212.9 375.7 L 206.1 384.6 L 197.1 388.0 L 185.9 385.8 L 178.1 376.8 L 153.4 226.4 L 147.8 226.4 Z',
  'M 200.5 315.0 L 207.2 374.5 L 202.8 380.1 L 197.1 382.4 L 189.3 381.3 L 183.7 375.7 L 159.0 226.4 L 154.5 220.8 L 144.4 221.9 L 142.1 225.3 L 118.6 373.4 L 115.2 379.0 L 108.5 382.4 L 100.6 381.3 L 95.0 376.8 L 93.9 361.1 L 114.1 217.4 L 113.0 145.6 L 110.7 140.0 L 104.0 138.8 L 81.5 151.2 L 81.5 156.8 L 101.7 196.1 L 100.6 201.7 L 96.1 206.2 L 84.9 207.3 L 78.2 200.6 L 51.2 155.7 L 51.2 141.1 L 58.0 132.1 L 111.8 102.9 L 124.2 100.7 L 176.9 100.7 L 192.7 104.0 L 203.9 109.6 L 239.8 129.9 L 247.6 136.6 L 249.9 142.2 L 249.9 155.7 L 223.0 200.6 L 216.2 207.3 L 205.0 206.2 L 200.5 201.7 L 199.4 194.9 L 219.6 156.8 L 219.6 151.2 L 197.1 138.8 L 189.3 141.1 L 187.0 217.4 Z',
].join(' ')

const CX = 150

export function BodyFigure({ values }: BodyFigureProps) {
  const amount = (key: MeasureKey): string => {
    const item = values[key]
    return item ? formatCm(item.value) : '—'
  }

  const filled = (key: MeasureKey): boolean => Boolean(values[key])

  return (
    <div className="body-figure">
      <svg
        className="body-svg"
        viewBox="0 0 300 400"
        role="img"
        aria-label="Схема тела с обхватами в сантиметрах"
      >
        <path d={BODY_PATHS} className="body-shape" fillRule="evenodd" />
        <circle cx="152.5" cy="49" r="34.4" className="body-head" />

        <g className="body-text">
          <text x={CX} y="112" textAnchor="middle" className="body-label">
            ГРУДЬ
          </text>
          <text
            x={CX}
            y="130"
            textAnchor="middle"
            className={filled('chest') ? 'body-value' : 'body-value is-empty'}
          >
            {amount('chest')}
            {filled('chest') ? <tspan className="body-unit">{' см'}</tspan> : null}
          </text>

          <text x={CX} y="172" textAnchor="middle" className="body-label">
            ТАЛИЯ
          </text>
          <text
            x={CX}
            y="190"
            textAnchor="middle"
            className={filled('waist') ? 'body-value' : 'body-value is-empty'}
          >
            {amount('waist')}
            {filled('waist') ? <tspan className="body-unit">{' см'}</tspan> : null}
          </text>

          <line x1="225" y1="254" x2="203" y2="254" className="body-leader" />
          <circle cx="201" cy="254" r="1.7" className="body-dot" />

          <text x="228" y="242" textAnchor="start" className="body-label">
            БЁДРА
          </text>
          <text
            x="228"
            y="268"
            textAnchor="start"
            className={filled('hips') ? 'body-value' : 'body-value is-empty'}
          >
            {amount('hips')}
            {filled('hips') ? <tspan className="body-unit">{' см'}</tspan> : null}
          </text>

          <line x1="40" y1="140" x2="44" y2="140" className="body-leader" />
          <circle cx="45" cy="140" r="1.7" className="body-dot" />

          <text x="40" y="128" textAnchor="end" className="body-label">
            БИЦЕПС
          </text>
          <text
            x="40"
            y="154"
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
