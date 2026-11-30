import type { ReactNode } from 'react'

export type IconName =
  | 'today'
  | 'weight'
  | 'body'
  | 'stats'
  | 'foods'
  | 'settings'
  | 'plus'
  | 'minus'
  | 'chevronLeft'
  | 'chevronRight'
  | 'chevronDown'
  | 'close'
  | 'check'
  | 'trash'
  | 'search'
  | 'pencil'
  | 'flame'
  | 'arrowUp'
  | 'arrowDown'
  | 'moon'
  | 'sun'
  | 'sunrise'
  | 'coffee'
  | 'apple'
  | 'sparkle'
  | 'export'
  | 'import'
  | 'refresh'
  | 'calendar'
  | 'bell'
  | 'timer'
  | 'drop'

const shapes: Record<IconName, ReactNode> = {
  today: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </>
  ),
  weight: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <path d="M7.5 15.2a4.5 4.5 0 0 1 9 0" />
      <path d="M12 12.6l1.9-1.9" />
    </>
  ),
  stats: <path d="M5 20v-7M12 20V5M19 20v-4" />,
  body: (
    <>
      <circle cx="12" cy="4.9" r="2.3" />
      <path d="M7.6 20v-5.1c0-2.7 1.9-4.4 4.4-4.4s4.4 1.7 4.4 4.4V20" />
    </>
  ),
  foods: (
    <>
      <path d="M12 8.2c-3.6 0-6.2 2.7-6.2 6.4 0 3.9 2.9 6.6 6.2 6.6s6.2-2.7 6.2-6.6c0-3.7-2.6-6.4-6.2-6.4Z" />
      <path d="M12 8.2c0-2.6 1.7-4.2 4-4.2" />
    </>
  ),
  settings: (
    <>
      <path d="M4 8h6M16 8h4M4 16h4M14 16h6" />
      <circle cx="13" cy="8" r="2.2" />
      <circle cx="11" cy="16" r="2.2" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  chevronLeft: <path d="M14.5 5.5 8 12l6.5 6.5" />,
  chevronRight: <path d="M9.5 5.5 16 12l-6.5 6.5" />,
  chevronDown: <path d="M5.5 9.5 12 16l6.5-6.5" />,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  check: <path d="M4.5 12.5 9.5 17.5 19.5 6.5" />,
  trash: (
    <>
      <path d="M4 7h16" />
      <path d="M9.5 7V4.8h5V7" />
      <path d="M6.5 7 7.4 20h9.2L17.5 7" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="M16 16l5 5" />
    </>
  ),
  pencil: (
    <>
      <path d="M4 20h4L20 8l-4-4L4 16v4Z" />
      <path d="M14.5 5.5 18.5 9.5" />
    </>
  ),
  flame: (
    <>
      <path d="M12 3c2.8 3.6 6 5.8 6 9.6a6 6 0 0 1-12 0c0-2 1-3.4 2.2-4.4.2 2 1.1 3 2.1 3.2-.4-3 .6-6 1.7-8.4Z" />
    </>
  ),
  arrowUp: <path d="M12 19V5M6 11l6-6 6 6" />,
  arrowDown: <path d="M12 5v14M6 13l6 6 6-6" />,
  moon: <path d="M20.5 14.3A8.5 8.5 0 1 1 9.7 3.5a7 7 0 0 0 10.8 10.8Z" />,
  sun: (
    <>
      <circle cx="12" cy="12" r="4.2" />
      <path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4" />
    </>
  ),
  sunrise: (
    <>
      <path d="M3 18h18" />
      <path d="M7 14.5a5 5 0 0 1 10 0" />
      <path d="M12 3v3M5.6 7.6 7 9M18.4 7.6 17 9M2 12h2M20 12h2" />
    </>
  ),
  coffee: (
    <>
      <path d="M4 8h12v5.5a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V8Z" />
      <path d="M16 9.5h1.8a2.2 2.2 0 0 1 0 4.4H16" />
      <path d="M4 21h12" />
    </>
  ),
  apple: (
    <>
      <path d="M12 8.5c-3.2 0-5.6 2.4-5.6 5.8 0 3.5 2.6 6 5.6 6s5.6-2.5 5.6-6c0-3.4-2.4-5.8-5.6-5.8Z" />
      <path d="M12 8.5c0-2.4 1.6-3.9 3.7-3.9" />
    </>
  ),
  sparkle: (
    <>
      <path d="M12 3.5l1.9 5.1 5.1 1.9-5.1 1.9L12 17.5l-1.9-5.1L5 10.5l5.1-1.9L12 3.5Z" />
      <path d="M18.5 16.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2Z" />
    </>
  ),
  export: (
    <>
      <path d="M12 16V4M7.5 8.5 12 4l4.5 4.5" />
      <path d="M4 14v4.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V14" />
    </>
  ),
  import: (
    <>
      <path d="M12 4v12M7.5 11.5 12 16l4.5-4.5" />
      <path d="M4 14v4.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V14" />
    </>
  ),
  refresh: (
    <>
      <path d="M20 12a8 8 0 1 1-2.6-5.9" />
      <path d="M20.5 4.5v5h-5" />
    </>
  ),
  calendar: (
    <>
      <rect x="3.5" y="5" width="17" height="16" rx="3.5" />
      <path d="M3.5 10h17M8.5 3v4M15.5 3v4" />
    </>
  ),
  bell: (
    <>
      <path d="M18 8.5a6 6 0 0 0-12 0c0 6.6-2.5 8.5-2.5 8.5h17S18 15.1 18 8.5Z" />
      <path d="M13.7 20.5a2 2 0 0 1-3.4 0" />
    </>
  ),
  timer: (
    <>
      <circle cx="12" cy="13.5" r="7.5" />
      <path d="M12 10v3.7l2.4 1.5" />
      <path d="M9.5 2.5h5" />
    </>
  ),
  drop: (
    <path d="M12 3.2c3.1 3.9 5.4 6.6 5.4 9.6a5.4 5.4 0 0 1-10.8 0c0-3 2.3-5.7 5.4-9.6Z" />
  ),
}

interface IconProps {
  name: IconName
  size?: number
  className?: string
  strokeWidth?: number
}

export function Icon({ name, size = 24, className, strokeWidth = 1.8 }: IconProps) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {shapes[name]}
    </svg>
  )
}
