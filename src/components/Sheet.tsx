import { useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

interface SheetProps {
  open: boolean
  title?: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  leftLabel?: string
  leftAction?: ReactNode
  rightAction?: ReactNode
  variant?: 'full' | 'bottom'
  hideHead?: boolean
}

export function Sheet({
  open,
  title = '',
  onClose,
  children,
  footer,
  leftLabel = 'Отмена',
  leftAction,
  rightAction,
  variant = 'full',
  hideHead = false,
}: SheetProps) {
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previous
    }
  }, [open, onClose])

  if (!open) return null

  return createPortal(
    <div className={`sheet-layer sheet-layer--${variant}`}>
      <div className="sheet-backdrop" onClick={onClose} />
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title}>
        <div className="sheet-grabber" />
        {hideHead ? null : (
          <header className="sheet-head">
            <div className="sheet-head-side">
              {leftAction !== undefined ? (
                leftAction
              ) : (
                <button type="button" className="link-btn" onClick={onClose}>
                  {leftLabel}
                </button>
              )}
            </div>
            <h2 className="sheet-title">{title}</h2>
            <div className="sheet-head-side sheet-head-side--right">{rightAction}</div>
          </header>
        )}
        <div className="sheet-body">{children}</div>
        {footer ? <footer className="sheet-foot">{footer}</footer> : null}
      </div>
    </div>,
    document.body,
  )
}
