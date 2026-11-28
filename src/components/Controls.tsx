import { useEffect, useId, useRef, useState, type ReactNode } from 'react'

interface SegmentOption<T extends string> {
  id: T
  label: string
}

interface SegmentedProps<T extends string> {
  value: T
  options: SegmentOption<T>[]
  onChange: (value: T) => void
  ariaLabel?: string
}

export function Segmented<T extends string>({ value, options, onChange, ariaLabel }: SegmentedProps<T>) {
  return (
    <div className="segmented" role="tablist" aria-label={ariaLabel}>
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          role="tab"
          aria-selected={option.id === value}
          className={option.id === value ? 'is-active' : ''}
          onClick={() => onChange(option.id)}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

interface FieldProps {
  label: string
  hint?: string
  children: ReactNode
  htmlFor?: string
}

export function Field({ label, hint, children, htmlFor }: FieldProps) {
  return (
    <label className="field" htmlFor={htmlFor}>
      <span className="field-label">{label}</span>
      {children}
      {hint ? <span className="field-hint">{hint}</span> : null}
    </label>
  )
}

interface DecimalInputProps {
  value: number | null
  onChange: (value: number | null) => void
  placeholder?: string
  suffix?: string
  min?: number
  max?: number
  autoFocus?: boolean
  id?: string
  align?: 'left' | 'right'
}

export function DecimalInput({
  value,
  onChange,
  placeholder,
  suffix,
  min,
  max,
  autoFocus,
  id,
  align = 'left',
}: DecimalInputProps) {
  const format = (input: number | null) => (input === null ? '' : String(input).replace('.', ','))
  const [text, setText] = useState(() => format(value))
  const lastValue = useRef(value)

  useEffect(() => {
    if (value !== lastValue.current) {
      lastValue.current = value
      setText(format(value))
    }
  }, [value])

  const commit = (raw: string) => {
    setText(raw)
    const parsed = Number.parseFloat(raw.replace(',', '.'))
    const next = Number.isFinite(parsed) ? parsed : null
    lastValue.current = next
    onChange(next)
  }

  const handleBlur = () => {
    if (value === null) return
    let next = value
    if (min !== undefined) next = Math.max(min, next)
    if (max !== undefined) next = Math.min(max, next)
    if (next !== value) {
      lastValue.current = next
      setText(format(next))
      onChange(next)
    } else {
      setText(format(value))
    }
  }

  return (
    <div className={`input-wrap input-wrap--${align}`}>
      <input
        id={id}
        className="input"
        type="text"
        inputMode="decimal"
        enterKeyHint="done"
        autoComplete="off"
        autoFocus={autoFocus}
        value={text}
        placeholder={placeholder}
        onChange={(event) => commit(event.target.value)}
        onBlur={handleBlur}
      />
      {suffix ? (
        <span className="input-suffix" aria-hidden="true">
          {suffix}
        </span>
      ) : null}
    </div>
  )
}

interface TextInputProps {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  autoFocus?: boolean
  id?: string
  maxLength?: number
}

export function TextInput({ value, onChange, placeholder, autoFocus, id, maxLength }: TextInputProps) {
  return (
    <div className="input-wrap">
      <input
        id={id}
        className="input"
        type="text"
        enterKeyHint="done"
        autoComplete="off"
        value={value}
        placeholder={placeholder}
        autoFocus={autoFocus}
        maxLength={maxLength}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  )
}

interface SwitchProps {
  checked: boolean
  onChange: (checked: boolean) => void
  label: string
}

export function Switch({ checked, onChange, label }: SwitchProps) {
  const id = useId()
  return (
    <span className="switch">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        aria-label={label}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span className="switch-track" aria-hidden="true" />
    </span>
  )
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <h3 className="section-title">{children}</h3>
}

export function EmptyState({
  icon,
  title,
  text,
}: {
  icon?: ReactNode
  title: string
  text?: string
}) {
  return (
    <div className="empty">
      {icon ? <div className="empty-icon">{icon}</div> : null}
      <div className="empty-title">{title}</div>
      {text ? <div className="empty-text">{text}</div> : null}
    </div>
  )
}
