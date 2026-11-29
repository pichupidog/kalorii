import { useEffect, useState } from 'react'
import { useApp } from './store'
import type { Meal, TabId } from './types'
import { todayISO } from './lib/date'
import { TabBar } from './components/TabBar'
import { Onboarding } from './screens/Onboarding'
import { TodayScreen } from './screens/TodayScreen'
import { SleepScreen } from './screens/SleepScreen'
import { BodyScreen } from './screens/BodyScreen'
import { StatsScreen } from './screens/StatsScreen'
import { SettingsScreen } from './screens/SettingsScreen'
import { AddFoodSheet } from './screens/AddFoodSheet'
import { useReminderScheduler } from './lib/notifications'
import { useFastingTracker } from './lib/fastingTracker'
import { syncPush } from './lib/push'

export function App() {
  const state = useApp()
  const [tab, setTab] = useState<TabId>('today')
  const [date, setDate] = useState(todayISO())
  const [addingFood, setAddingFood] = useState<Meal | null>(null)

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const resolved =
        state.settings.theme === 'system' ? (media.matches ? 'dark' : 'light') : state.settings.theme
      document.documentElement.dataset.theme = resolved
      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute('content', resolved === 'dark' ? '#000000' : '#f2f2f7')
    }
    apply()
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [state.settings.theme])

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [tab, state.onboarded])

  useReminderScheduler(state.settings.notifications, state.onboarded)
  useFastingTracker(state.onboarded)

  // держим расписание на сервере в актуальном состоянии
  useEffect(() => {
    if (!state.onboarded) return
    const timer = window.setTimeout(() => {
      void syncPush(state.settings.notifications)
    }, 1200)
    return () => window.clearTimeout(timer)
  }, [state.settings.notifications, state.onboarded])

  if (!state.onboarded) {
    return (
      <div className="app">
        <Onboarding />
      </div>
    )
  }

  return (
    <div className="app">
      <main className="content" key={tab}>
        {tab === 'today' ? (
          <TodayScreen date={date} onDateChange={setDate} onAddFood={setAddingFood} />
        ) : null}
        {tab === 'sleep' ? <SleepScreen /> : null}
        {tab === 'weight' ? <BodyScreen /> : null}
        {tab === 'stats' ? <StatsScreen /> : null}
        {tab === 'settings' ? <SettingsScreen /> : null}
      </main>

      <TabBar tab={tab} onChange={setTab} />

      {addingFood ? (
        <AddFoodSheet date={date} meal={addingFood} onClose={() => setAddingFood(null)} />
      ) : null}
    </div>
  )
}
