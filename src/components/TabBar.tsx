import type { TabId } from '../types'
import { Icon, type IconName } from './Icon'

export const TABS: { id: TabId; label: string; icon: IconName }[] = [
  { id: 'today', label: 'Сегодня', icon: 'today' },
  { id: 'sleep', label: 'Сон', icon: 'moon' },
  { id: 'weight', label: 'Вес', icon: 'weight' },
  { id: 'stats', label: 'Статистика', icon: 'stats' },
  { id: 'settings', label: 'Ещё', icon: 'settings' },
]

interface TabBarProps {
  tab: TabId
  onChange: (tab: TabId) => void
}

export function TabBar({ tab, onChange }: TabBarProps) {
  return (
    <nav className="tabbar" aria-label="Основные разделы">
      {TABS.map((item) => (
        <button
          key={item.id}
          type="button"
          className={`tab ${item.id === tab ? 'is-active' : ''}`}
          onClick={() => onChange(item.id)}
          aria-current={item.id === tab ? 'page' : undefined}
        >
          <Icon name={item.icon} size={25} strokeWidth={item.id === tab ? 2.1 : 1.7} />
          <span className="tab-label">{item.label}</span>
        </button>
      ))}
    </nav>
  )
}
