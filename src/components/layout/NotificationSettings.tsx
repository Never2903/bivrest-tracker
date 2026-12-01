import { useState } from 'react';
import { Bell, ChevronDown, Send } from 'lucide-react';
import {
  requestNotificationPermission,
  sendTestNotification,
  updateNotificationPrefs,
  useNotificationStore,
} from '../../utils/notifications';
import {
  MORNING_MESSAGES,
  MORNING_MOOD_META,
  TASK_LEAD_OPTIONS,
  type MorningMood,
  type TaskLeadMinutes,
} from '../../utils/notificationSchedule';

const permissionLabel: Record<string, string> = {
  granted: 'Разрешены',
  denied: 'Запрещены в системе',
  prompt: 'Требуется разрешение',
  unsupported: 'Не поддерживаются',
};

export function NotificationSettings() {
  const { prefs, permission, isNative } = useNotificationStore();
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const previewSample = MORNING_MESSAGES[prefs.morningMood][0];

  async function handleGrant() {
    setBusy(true);
    setFeedback(null);
    try {
      const next = await requestNotificationPermission();
      if (next === 'granted') {
        setFeedback({ ok: true, text: 'Разрешение получено — уведомления активны.' });
      } else if (next === 'denied') {
        setFeedback({
          ok: false,
          text: isNative
            ? 'Отклонено. Включите уведомления для Crona в настройках Android.'
            : 'Уведомления заблокированы в настройках браузера.',
        });
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleTest() {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await sendTestNotification();
      setFeedback({ ok: res.ok, text: res.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="disclosure quiet-border border-b pb-2">
      <summary className="section-title">
        <span className="flex items-center gap-2"><Bell size={17} aria-hidden="true" /> Уведомления</span>
        <ChevronDown className="subtle" size={16} aria-hidden="true" />
      </summary>
      <div className="grid gap-3 py-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="secondary text-xs" role="status">
            {isNative ? 'Android' : 'Браузер'} · {permissionLabel[permission] ?? permission}
          </p>
          {permission !== 'granted' && permission !== 'unsupported' && (
            <button
              type="button"
              className="action action-primary action-small"
              disabled={busy}
              onClick={() => { void handleGrant(); }}
            >
              Разрешить уведомления
            </button>
          )}
        </div>

        <label className="inset flex cursor-pointer items-center justify-between gap-3 p-3 text-sm">
          <span>
            <span className="row-title block">Включить уведомления</span>
            <span className="secondary text-xs">Общий переключатель напоминаний и таймеров</span>
          </span>
          <input
            type="checkbox"
            className="h-5 w-5 accent-[var(--text)]"
            checked={prefs.enabled}
            onChange={(event) => updateNotificationPrefs({ enabled: event.target.checked })}
          />
        </label>

        <div className={`grid gap-2.5 ${!prefs.enabled ? 'opacity-55' : ''}`}>
          <label className="inset flex cursor-pointer items-center justify-between gap-3 p-3 text-sm">
            <span>
              <span className="row-title block">Таймеры фокуса, NSDR и привычек</span>
              <span className="secondary text-xs">Сигнал об окончании сессии, даже если приложение свёрнуто</span>
            </span>
            <input
              type="checkbox"
              className="h-5 w-5 accent-[var(--text)]"
              disabled={!prefs.enabled}
              checked={prefs.timersEnabled}
              onChange={(event) => updateNotificationPrefs({ timersEnabled: event.target.checked })}
            />
          </label>

          <div className="inset grid gap-2.5 p-3">
            <label className="flex cursor-pointer items-center justify-between gap-3 text-sm">
              <span>
                <span className="row-title block">Задачи из Плана дня</span>
                <span className="secondary text-xs">Напоминания о слотах по расписанию на 7 дней вперёд</span>
              </span>
              <input
                type="checkbox"
                className="h-5 w-5 accent-[var(--text)]"
                disabled={!prefs.enabled}
                checked={prefs.tasksEnabled}
                onChange={(event) => updateNotificationPrefs({ tasksEnabled: event.target.checked })}
              />
            </label>
            {prefs.tasksEnabled && (
              <label className="field">
                Напоминать за
                <select
                  className="control"
                  disabled={!prefs.enabled}
                  value={prefs.taskLeadMinutes}
                  onChange={(event) =>
                    updateNotificationPrefs({ taskLeadMinutes: Number(event.target.value) as TaskLeadMinutes })
                  }
                >
                  {TASK_LEAD_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </label>
            )}
          </div>

          <div className="inset grid gap-2.5 p-3">
            <label className="flex cursor-pointer items-center justify-between gap-3 text-sm">
              <span>
                <span className="row-title block">Утренняя мотивация</span>
                <span className="secondary text-xs">Ежедневное утреннее сообщение по вашему выбору</span>
              </span>
              <input
                type="checkbox"
                className="h-5 w-5 accent-[var(--text)]"
                disabled={!prefs.enabled}
                checked={prefs.morningEnabled}
                onChange={(event) => updateNotificationPrefs({ morningEnabled: event.target.checked })}
              />
            </label>

            {prefs.morningEnabled && (
              <div className="grid gap-2.5 sm:grid-cols-[9rem_minmax(0,1fr)]">
                <label className="field">
                  Время утра
                  <input
                    type="time"
                    className="control tabular"
                    disabled={!prefs.enabled}
                    value={prefs.morningTime}
                    onChange={(event) => {
                      if (event.target.value) updateNotificationPrefs({ morningTime: event.target.value });
                    }}
                  />
                </label>
                <label className="field">
                  Стиль сообщений
                  <select
                    className="control"
                    disabled={!prefs.enabled}
                    value={prefs.morningMood}
                    onChange={(event) =>
                      updateNotificationPrefs({ morningMood: event.target.value as MorningMood })
                    }
                  >
                    {(Object.keys(MORNING_MOOD_META) as MorningMood[]).map((moodKey) => (
                      <option key={moodKey} value={moodKey}>
                        {MORNING_MOOD_META[moodKey].label}
                      </option>
                    ))}
                  </select>
                </label>
                <p className="secondary text-xs sm:col-span-2">
                  Пример: <strong>{previewSample.title}</strong> — «{previewSample.body}»
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="action action-small"
            disabled={busy}
            onClick={() => { void handleTest(); }}
          >
            <Send size={14} aria-hidden="true" /> Тестовое уведомление
          </button>
          {!isNative && (
            <span className="secondary text-xs">
              Расписание и утренние пуши в фоне работают в Android-версии (APK).
            </span>
          )}
        </div>

        {feedback && (
          <p className={`text-xs ${feedback.ok ? 'success-text' : 'form-error'}`} role="status">
            {feedback.text}
          </p>
        )}
      </div>
    </details>
  );
}
