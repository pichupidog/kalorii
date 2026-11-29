import { useEffect, useState } from 'react'
import { actions, useApp } from '../store'
import type { ReminderId } from '../types'
import {
  REMINDERS,
  currentPermission,
  ensurePermission,
  isStandalone,
  notificationsSupported,
  requestPermission,
  showReminder,
  type PermissionState,
} from '../lib/notifications'
import { downloadRemindersCalendar } from '../lib/calendar'
import {
  isPushSubscribed,
  sendTestPush,
  subscribePush,
  unsubscribePush,
} from '../lib/push'
import { WEEKDAY_LABELS } from '../lib/fasting'
import { Sheet } from '../components/Sheet'
import { Switch } from '../components/Controls'
import { Icon, type IconName } from '../components/Icon'

const REMINDER_ICONS: Record<ReminderId, IconName> = {
  breakfast: 'sunrise',
  snack: 'apple',
  lunch: 'sun',
  dinner: 'moon',
  weight: 'weight',
  measures: 'body',
}

function permissionLabel(permission: PermissionState): string {
  if (permission === 'granted') return 'разрешены'
  if (permission === 'denied') return 'запрещены'
  if (permission === 'unsupported') return 'не поддерживаются'
  return 'не выданы'
}

export function NotificationsScreen({ onClose }: { onClose: () => void }) {
  const state = useApp()
  const settings = state.settings.notifications
  const [permission, setPermission] = useState<PermissionState>(() => currentPermission())
  const [status, setStatus] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [swReady, setSwReady] = useState<boolean | null>(null)
  const [pushOn, setPushOn] = useState(() => isPushSubscribed())

  useEffect(() => {
    let alive = true
    navigator.serviceWorker
      ?.getRegistration()
      .then((registration) => {
        if (alive) setSwReady(Boolean(registration?.active))
      })
      .catch(() => {
        if (alive) setSwReady(false)
      })
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    if (!status) return
    const timer = window.setTimeout(() => setStatus(null), 4500)
    return () => window.clearTimeout(timer)
  }, [status])

  const ask = async () => {
    setBusy(true)
    const result = await requestPermission()
    setPermission(result)
    setBusy(false)
    setStatus(
      result === 'granted'
        ? 'Уведомления разрешены'
        : result === 'denied'
          ? 'Браузер запретил уведомления — включите их в настройках'
          : 'Разрешение не выдано',
    )
  }

  const test = async (id: ReminderId) => {
    const meta = REMINDERS.find((item) => item.id === id)
    if (!meta) return
    const config = settings.reminders[id]
    setBusy(true)
    const statePermission = await ensurePermission()
    setPermission(statePermission)
    if (statePermission !== 'granted') {
      setBusy(false)
      setStatus('Сначала разрешите уведомления')
      return
    }
    const result = await showReminder(
      meta,
      config.time,
      `${config.time} · проверка: так будет выглядеть напоминание`,
    )
    setBusy(false)
    setStatus(
      result.ok
        ? `Проверка: «${meta.label}» отправлено`
        : `Не удалось показать: ${result.reason ?? 'неизвестная ошибка'}`,
    )
  }

  const enabledCount = REMINDERS.filter((item) => settings.reminders[item.id].enabled).length

  const enablePush = async () => {
    setBusy(true)
    const result = await subscribePush(settings)
    setBusy(false)
    if (result.ok) {
      setPushOn(true)
      setStatus('Пуши подключены — проверьте кнопкой «Тест»')
    } else {
      setStatus(`Не удалось: ${result.reason ?? 'неизвестная ошибка'}`)
    }
  }

  const disablePush = async () => {
    setBusy(true)
    await unsubscribePush()
    setBusy(false)
    setPushOn(false)
    setStatus('Пуши отключены')
  }

  const testPush = async () => {
    setBusy(true)
    const result = await sendTestPush()
    setBusy(false)
    setStatus(result.ok ? 'Тестовый пуш отправлен' : `Не отправлен: ${result.reason ?? 'ошибка'}`)
  }

  return (
    <Sheet
      open
      title="Напоминания"
      onClose={onClose}
      leftAction={null}
      rightAction={
        <button type="button" className="link-btn link-btn--strong" onClick={onClose}>
          Готово
        </button>
      }
    >
      <div className="stack">
        {status ? (
          <div className="banner">
            <Icon name="check" size={16} strokeWidth={2.4} />
            <span>{status}</span>
          </div>
        ) : null}

        <section className="card">
          <div className="card-head">
            <h2 className="card-title">Разрешение</h2>
            <span className="pill">{permissionLabel(permission)}</span>
          </div>

          {permission === 'granted' ? (
            <p className="form-note">
              Уведомления разрешены. Проверьте любое напоминание кнопками в блоке «Проверка».
            </p>
          ) : (
            <>
              <button
                type="button"
                className="btn btn-primary btn-block"
                onClick={ask}
                disabled={busy || permission === 'unsupported'}
              >
                {busy ? 'Запрашиваем…' : 'Разрешить уведомления'}
              </button>
              <p className="form-note">
                {permission === 'denied'
                  ? 'Браузер уже запретил уведомления. На iPhone: Настройки → Уведомления → Калории → «Допускать уведомления».'
                  : 'Без разрешения напоминания не покажутся — сам список и время можно настроить уже сейчас.'}
              </p>
            </>
          )}
        </section>

        <section className="card">
          <div className="card-head">
            <h2 className="card-title">Пуши на телефон</h2>
            <span className="pill">{pushOn ? 'подключено' : 'выключено'}</span>
          </div>

          {pushOn ? (
            <>
              <p className="form-note">
                Сервер отправляет напоминания при закрытом приложении. Время берётся из списка ниже
                и обновляется автоматически.
              </p>
              <div className="form-actions">
                <button type="button" className="btn btn-ghost" disabled={busy} onClick={testPush}>
                  Тест
                </button>
                <button type="button" className="btn btn-ghost" disabled={busy} onClick={disablePush}>
                  Отключить
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="form-note">
                Приходит даже с закрытым приложением — на Android и на iPhone (если приложение
                добавлено на экран «Домой»). Нужен интернет у телефона.
              </p>
              <button
                type="button"
                className="btn btn-primary btn-block"
                disabled={busy}
                onClick={enablePush}
              >
                {busy ? 'Подключаем…' : 'Включить пуши'}
              </button>
            </>
          )}
        </section>

        <section className="card">
          <div className="reminder-master">
            <div className="reminder-main">
              <span className="reminder-title">Все напоминания</span>
              <span className="reminder-sub">
                включено {enabledCount} из {REMINDERS.length}
              </span>
            </div>
            <Switch
              checked={settings.enabled}
              onChange={actions.setNotificationsEnabled}
              label="Все напоминания"
            />
          </div>

          <div className="divider" />

          <div className={`reminders ${settings.enabled ? '' : 'is-disabled'}`}>
            {REMINDERS.map((meta) => {
              const config = settings.reminders[meta.id]
              return (
                <div className={`reminder-row ${config.enabled ? '' : 'is-off'}`} key={meta.id}>
                  <span className="reminder-icon">
                    <Icon name={REMINDER_ICONS[meta.id]} size={19} strokeWidth={1.8} />
                  </span>
                  <div className="reminder-main">
                    <span className="reminder-title">{meta.label}</span>
                    <span className="reminder-sub">{meta.hint}</span>
                    <div className="reminder-controls">
                      {meta.weekly ? (
                        <select
                          className="select select--compact"
                          value={config.weekday}
                          aria-label={`День недели для «${meta.label}»`}
                          onChange={(event) =>
                            actions.setReminder(meta.id, { weekday: Number(event.target.value) })
                          }
                        >
                          {WEEKDAY_LABELS.map((label, index) => (
                            <option key={label} value={index}>
                              {label}
                            </option>
                          ))}
                        </select>
                      ) : null}
                      <input
                        className="time-input time-input--compact"
                        type="time"
                        value={config.time}
                        aria-label={`Время для «${meta.label}»`}
                        onChange={(event) =>
                          actions.setReminder(meta.id, { time: event.target.value })
                        }
                      />
                    </div>
                  </div>
                  <Switch
                    checked={config.enabled}
                    onChange={(checked) => actions.setReminder(meta.id, { enabled: checked })}
                    label={meta.label}
                  />
                </div>
              )
            })}
          </div>
        </section>

        <section className="card">
          <div className="card-head">
            <h2 className="card-title">Проверка</h2>
            <span className="card-caption">дебаг: придёт сразу</span>
          </div>
          <div className="chips chips--wrap">
            {REMINDERS.map((meta) => (
              <button
                key={meta.id}
                type="button"
                className="chip"
                disabled={busy}
                onClick={() => void test(meta.id)}
              >
                {meta.label}
              </button>
            ))}
          </div>
          <p className="form-note">
            Уведомление показывается даже выключенным напоминанием — это проверка, а не отправка по
            расписанию.
          </p>
        </section>

        <section className="card">
          <div className="card-head">
            <h2 className="card-title">Диагностика</h2>
            <span className="card-caption">почему может не работать</span>
          </div>
          <div className="diag-list">
            <div className="diag-row">
              <span>Поддержка уведомлений</span>
              <strong>{notificationsSupported() ? 'есть' : 'нет'}</strong>
            </div>
            <div className="diag-row">
              <span>Разрешение</span>
              <strong>{permissionLabel(permission)}</strong>
            </div>
            <div className="diag-row">
              <span>Открыто с домашнего экрана</span>
              <strong>{isStandalone() ? 'да' : 'нет'}</strong>
            </div>
            <div className="diag-row">
              <span>Service worker</span>
              <strong>{swReady === null ? 'проверяем…' : swReady ? 'активен' : 'нет'}</strong>
            </div>
          </div>
          <p className="form-note">
            На iPhone уведомления из приложения приходят только у версии с домашнего экрана
            (iOS 16.4+) и только пока приложение открыто или недавно было открыто.
          </p>
        </section>

        <section className="card">
          <div className="card-head">
            <h2 className="card-title">Напоминания в Календаре</h2>
            <span className="card-caption">работают вне приложения</span>
          </div>
          <p className="form-note">
            Это способ получать напоминания, когда приложение закрыто: скачайте файл и откройте
            его на iPhone — события добавятся в «Календарь» и будут приходить системными
            уведомлениями. Время и дни берутся из настроек выше.
          </p>
          <button
            type="button"
            className="btn btn-primary btn-block"
            onClick={() => downloadRemindersCalendar(settings)}
          >
            Скачать напоминания (.ics)
          </button>
          <p className="form-note">
            Если поменяете время — скачайте файл заново. Старые события в календаре нужно будет
            удалить вручную.
          </p>
        </section>

        <p className="form-note">
          Уведомления внутри приложения — это лишь подсказка на экране. Полноценные «пуш»
          при закрытом приложении в веб-приложении невозможны без сервера, поэтому для
          надёжных напоминаний используйте календарь.
        </p>
      </div>
    </Sheet>
  )
}
