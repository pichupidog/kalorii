import { useEffect } from 'react'
import { actions, getState } from '../store'
import { computeFasting } from './fasting'

/**
 * Ведёт учёт завершённых циклов голодания.
 * Цикл начинается при закрытии окна еды и считается завершённым,
 * когда окно открывается снова. Выключение голодания цикл не сохраняет.
 */
export function useFastingTracker(active: boolean): void {
  useEffect(() => {
    if (!active) return

    const check = () => {
      const state = getState()
      const fasting = state.settings.fasting

      if (!fasting.enabled) {
        if (fasting.activeStart) actions.clearFastingCycle()
        return
      }

      const now = new Date()
      const current = computeFasting(fasting, now)
      const plannedMs = current.fastMinutes * 60_000

      if (current.mode === 'fasting') {
        const scheduledStart = now.getTime() - current.progress * plannedMs
        if (!fasting.activeStart) {
          actions.startFastingCycle(scheduledStart, fasting.protocol)
        } else if (now.getTime() - fasting.activeStart > plannedMs + 3 * 3_600_000) {
          // приложение долго не открывалось — начинаем заново от планового времени
          actions.startFastingCycle(scheduledStart, fasting.protocol)
        }
        return
      }

      if (fasting.activeStart) {
        const endedAt = now.getTime() - current.progress * current.eatMinutes * 60_000
        const duration = endedAt - fasting.activeStart
        if (duration >= 30 * 60_000 && duration <= plannedMs + 6 * 3_600_000) {
          actions.completeFastingCycle(endedAt)
        } else {
          actions.clearFastingCycle()
        }
      }
    }

    check()
    const interval = window.setInterval(check, 60_000)
    const onVisible = () => {
      if (document.visibilityState === 'visible') check()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [active])
}
