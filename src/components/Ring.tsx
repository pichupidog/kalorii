import type { ReactNode } from 'react'

interface RingProps {
  value: number
  max: number
  size?: number
  stroke?: number
  children?: ReactNode
}

export function Ring({ value, max, size = 224, stroke = 16, children }: RingProps) {
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0
  const over = max > 0 && value > max
  const center = size / 2

  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle
          cx={center}
          cy={center}
          r={radius}
          className="ring-track"
          fill="none"
          strokeWidth={stroke}
        />
        {ratio > 0 ? (
          <circle
            cx={center}
            cy={center}
            r={radius}
            className={over ? 'ring-progress is-over' : 'ring-progress'}
            fill="none"
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${circumference * ratio} ${circumference}`}
            transform={`rotate(-90 ${center} ${center})`}
          />
        ) : null}
      </svg>
      <div className="ring-content">{children}</div>
    </div>
  )
}
