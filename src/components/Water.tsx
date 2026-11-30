import { useId } from 'react'

const JUG_BODY =
  'M44 26 C34 30 26 40 26 52 L26 132 C26 146 32 152 46 152 L74 152 C88 152 94 146 94 132 L94 52 C94 40 86 30 76 26 Z'
const JUG_NECK = 'M44 26 L44 14 Q44 8 50 8 L70 8 Q76 8 76 14 L76 26'
const JUG_SPOUT = 'M44 14 Q33 12 34 4'
const JUG_HANDLE = 'M94 54 C112 60 112 110 94 116'

/** Кувшин, который наполняется по мере выпитых стаканов. */
export function WaterPitcher({ ratio }: { ratio: number }) {
  const clamped = Math.min(1, Math.max(0, ratio))
  const offset = (1 - clamped) * 120
  const percent = Math.round(clamped * 100)

  return (
    <svg
      className="pitcher"
      viewBox="0 0 120 170"
      role="img"
      aria-label={`Кувшин заполнен на ${percent}%`}
    >
      <defs>
        <clipPath id="jug-clip">
          <path d={JUG_BODY} />
        </clipPath>
        <linearGradient id="jug-water" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--water-light)" />
          <stop offset="60%" stopColor="var(--water)" />
          <stop offset="100%" stopColor="var(--water-deep)" />
        </linearGradient>
      </defs>

      <g clipPath="url(#jug-clip)">
        <g className="pitcher-water" style={{ transform: `translateY(${offset.toFixed(1)}px)` }}>
          <rect x="26" y="32" width="68" height="120" fill="url(#jug-water)" opacity="0.92" />

          <g className="wave wave--a">
            <path
              d="M0 32 Q 15 24 30 32 T 60 32 T 90 32 T 120 32 T 150 32 T 180 32 T 210 32 T 240 32 L 240 50 L 0 50 Z"
              fill="var(--water-light)"
              opacity="0.6"
            />
          </g>
          <g className="wave wave--b">
            <path
              d="M0 32 Q 18 39 36 32 T 72 32 T 108 32 T 144 32 T 180 32 T 216 32 T 252 32 L 252 50 L 0 50 Z"
              fill="var(--water-light)"
              opacity="0.32"
            />
          </g>

          <circle className="bubble" cx="48" cy="120" r="2.8" />
          <circle className="bubble bubble--2" cx="66" cy="106" r="2" />
          <circle className="bubble bubble--3" cx="56" cy="92" r="1.5" />
        </g>
      </g>

      <path
        d={JUG_BODY}
        fill="none"
        stroke="var(--water-line)"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path d={JUG_HANDLE} fill="none" stroke="var(--water-line)" strokeWidth="5" strokeLinecap="round" />
      <path d={JUG_NECK} fill="none" stroke="var(--water-line)" strokeWidth="3" strokeLinecap="round" />
      <path d={JUG_SPOUT} fill="none" stroke="var(--water-line)" strokeWidth="4" strokeLinecap="round" />
    </svg>
  )
}

/** Стакан: заполняется водой при выпитом объёме. */
export function WaterGlass({ filled }: { filled: boolean }) {
  const clipId = useId().replace(/:/g, '')

  return (
    <svg className="glass" viewBox="0 0 40 58" aria-hidden="true">
      <defs>
        <clipPath id={clipId}>
          <path d="M8.5 6 H31.5 L28.5 50 Q 20 55 11.5 50 Z" />
        </clipPath>
        <linearGradient id={`${clipId}-fill`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--water-light)" />
          <stop offset="100%" stopColor="var(--water)" />
        </linearGradient>
      </defs>

      <g clipPath={`url(#${clipId})`}>
        <g className="glass-water" style={{ transform: filled ? 'translateY(0px)' : 'translateY(50px)' }}>
          <rect x="0" y="6" width="40" height="50" fill={`url(#${clipId}-fill)`} opacity="0.9" />
        </g>
      </g>

      <path
        d="M8.5 6 H31.5 L28.5 50 Q 20 55 11.5 50 Z"
        fill="none"
        stroke="var(--water-line)"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      <path
        d="M12.5 11 L14 42"
        stroke="rgba(255,255,255,0.6)"
        strokeWidth="2"
        strokeLinecap="round"
        opacity={filled ? 1 : 0}
        style={{ transition: 'opacity .3s ease' }}
      />
    </svg>
  )
}
