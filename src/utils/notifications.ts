import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { LocalNotifications, type LocalNotificationSchema } from '@capacitor/local-notifications';
import { StatusBar, Style } from '@capacitor/status-bar';
import { create } from 'zustand';
import type { ForgePlan, ScreenId, TaskBlock } from '../types/apex';
import { getNextForgeStep } from './forge';
import {
  buildMorningNotificationItems,
  buildTaskNotificationItems,
  buildTimerNotificationItem,
  DEFAULT_NOTIFICATION_PREFS,
  MORNING_NOTIFICATION_DAYS,
  MORNING_NOTIFICATION_ID_MIN,
  normalizeNotificationPrefs,
  NOTIFICATION_CHANNELS,
  TASK_NOTIFICATION_ID_MAX,
  TASK_NOTIFICATION_ID_MIN,
  TEST_NOTIFICATION_ID,
  TIMER_FOCUS_NOTIFICATION_ID,
  TIMER_HABIT_NOTIFICATION_ID,
  type NotificationPrefs,
  type PlannedNotification,
} from './notificationSchedule';

export type NotificationPermissionState = 'granted' | 'denied' | 'prompt' | 'unsupported';

const PREFS_KEY = 'crown-notification-prefs-v1';

function readStoredPrefs(): NotificationPrefs {
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return { ...DEFAULT_NOTIFICATION_PREFS };
    return normalizeNotificationPrefs(JSON.parse(raw) as unknown);
  } catch {
    return { ...DEFAULT_NOTIFICATION_PREFS };
  }
}

function writeStoredPrefs(prefs: NotificationPrefs) {
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch { /* Storage blocked or full. */ }
}

function initialWebPermission(): NotificationPermissionState {
  if (Capacitor.isNativePlatform()) return 'prompt';
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  if (Notification.permission === 'denied') return 'denied';
  return 'prompt';
}

export const useNotificationStore = create<{
  prefs: NotificationPrefs;
  permission: NotificationPermissionState;
  isNative: boolean;
}>(() => ({
  prefs: readStoredPrefs(),
  permission: initialWebPermission(),
  isNative: Capacitor.isNativePlatform(),
}));

let nativeInitialized = false;
let channelsReady = false;
let latestTasks: TaskBlock[] = [];
let latestForgePlans: ForgePlan[] = [];
let syncQueue: Promise<void> = Promise.resolve();

function toNativeSchema(item: PlannedNotification): LocalNotificationSchema {
  return {
    id: item.id,
    title: item.title,
    body: item.body,
    channelId: item.channelId,
    smallIcon: 'ic_stat_crown',
    schedule: {
      at: new Date(item.fireAtMs),
      allowWhileIdle: true,
    },
    extra: item.extra,
  };
}

function isManagedScheduleId(id: number): boolean {
  const isTaskId = id >= TASK_NOTIFICATION_ID_MIN && id <= TASK_NOTIFICATION_ID_MAX;
  const isMorningId = id >= MORNING_NOTIFICATION_ID_MIN && id < MORNING_NOTIFICATION_ID_MIN + MORNING_NOTIFICATION_DAYS;
  return isTaskId || isMorningId;
}

async function ensureChannels() {
  if (!Capacitor.isNativePlatform() || channelsReady) return;
  channelsReady = true;
  try {
    await LocalNotifications.createChannel({
      id: NOTIFICATION_CHANNELS.timers,
      name: 'Таймеры фокуса и отдыха',
      description: 'Сигнал о завершении фокус-блока, NSDR или привычки',
      importance: 4,
      vibration: true,
    });
    await LocalNotifications.createChannel({
      id: NOTIFICATION_CHANNELS.tasks,
      name: 'Задачи Плана дня',
      description: 'Напоминания перед началом запланированных слотов',
      importance: 4,
      vibration: true,
    });
    await LocalNotifications.createChannel({
      id: NOTIFICATION_CHANNELS.morning,
      name: 'Утренний настрой',
      description: 'Ежедневное мотивирующее уведомление по выбранному времени',
      importance: 3,
      vibration: true,
    });
  } catch { /* Channels unsupported or already exist. */ }
}

export async function refreshNotificationPermission(): Promise<NotificationPermissionState> {
  if (!Capacitor.isNativePlatform()) {
    const web = initialWebPermission();
    useNotificationStore.setState({ permission: web });
    return web;
  }
  try {
    const { display } = await LocalNotifications.checkPermissions();
    const mapped: NotificationPermissionState =
      display === 'granted' ? 'granted' : display === 'denied' ? 'denied' : 'prompt';
    useNotificationStore.setState({ permission: mapped });
    return mapped;
  } catch {
    useNotificationStore.setState({ permission: 'unsupported' });
    return 'unsupported';
  }
}

export async function requestNotificationPermission(): Promise<NotificationPermissionState> {
  if (!Capacitor.isNativePlatform()) {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      useNotificationStore.setState({ permission: 'unsupported' });
      return 'unsupported';
    }
    try {
      const res = await Notification.requestPermission();
      const mapped: NotificationPermissionState = res === 'granted' ? 'granted' : res === 'denied' ? 'denied' : 'prompt';
      useNotificationStore.setState({ permission: mapped });
      return mapped;
    } catch {
      return 'denied';
    }
  }

  try {
    await ensureChannels();
    const { display } = await LocalNotifications.requestPermissions();
    const mapped: NotificationPermissionState =
      display === 'granted' ? 'granted' : display === 'denied' ? 'denied' : 'prompt';
    useNotificationStore.setState({ permission: mapped });
    if (mapped === 'granted') {
      void syncScheduledNotifications(latestTasks, latestForgePlans);
    }
    return mapped;
  } catch {
    return 'denied';
  }
}

export function updateNotificationPrefs(patch: Partial<NotificationPrefs>) {
  const current = useNotificationStore.getState().prefs;
  const next = normalizeNotificationPrefs({ ...current, ...patch });
  writeStoredPrefs(next);
  useNotificationStore.setState({ prefs: next });
  void syncScheduledNotifications(latestTasks, latestForgePlans);
}

export function initNativePlatform(onNavigate: (screen: ScreenId) => void) {
  if (!Capacitor.isNativePlatform() || nativeInitialized) return;
  nativeInitialized = true;

  void StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
  void StatusBar.setBackgroundColor({ color: '#050c15' }).catch(() => {});
  void ensureChannels();
  void refreshNotificationPermission();

  void LocalNotifications.addListener('localNotificationActionPerformed', (event) => {
    const extra = event.notification.extra as { screen?: unknown } | undefined;
    const screen = extra?.screen;
    if (
      screen === 'dashboard'
      || screen === 'skills'
      || screen === 'forge'
      || screen === 'timeline'
      || screen === 'habits'
      || screen === 'review'
    ) {
      onNavigate(screen);
    }
  });

  void CapApp.addListener('appStateChange', ({ isActive }) => {
    if (!isActive) return;
    void refreshNotificationPermission().then((perm) => {
      if (perm === 'granted') {
        void syncScheduledNotifications(latestTasks, latestForgePlans);
      }
    });
  });

  void CapApp.addListener('backButton', ({ canGoBack }) => {
    const openDialog = document.querySelector<HTMLDialogElement>('dialog[open]');
    if (openDialog) {
      openDialog.close();
      return;
    }
    if (canGoBack) {
      window.history.back();
      return;
    }
    void CapApp.minimizeApp();
  });
}

export function syncScheduledNotifications(tasks: TaskBlock[], forgePlans: ForgePlan[]) {
  latestTasks = tasks;
  latestForgePlans = forgePlans;
  if (!Capacitor.isNativePlatform()) return Promise.resolve();

  syncQueue = syncQueue
    .then(async () => {
      const { prefs, permission } = useNotificationStore.getState();
      await ensureChannels();

      const pending = await LocalNotifications.getPending();
      const managedIds = pending.notifications
        .map((n) => n.id)
        .filter((id) => isManagedScheduleId(id));

      if (managedIds.length > 0) {
        await LocalNotifications.cancel({ notifications: managedIds.map((id) => ({ id })) });
      }

      if (permission !== 'granted' || !prefs.enabled) return;

      const nextStepTitle = forgePlans
        .filter((plan) => !plan.archived)
        .map((plan) => getNextForgeStep(plan)?.step.title)
        .find(Boolean);

      const nowMs = Date.now();
      const planned = [
        ...buildTaskNotificationItems(tasks, prefs, nowMs),
        ...buildMorningNotificationItems(prefs, nowMs, { nextStepTitle }),
      ];

      if (planned.length > 0) {
        await LocalNotifications.schedule({
          notifications: planned.map(toNativeSchema),
        });
      }
    })
    .catch(() => {});

  return syncQueue;
}

export async function scheduleFocusTimerNotification(
  endsAtMs: number,
  phase: 'work' | 'break',
  label: string,
) {
  if (!Capacitor.isNativePlatform()) return;
  const { prefs, permission } = useNotificationStore.getState();
  await cancelFocusTimerNotification();
  if (permission !== 'granted' || !prefs.enabled || !prefs.timersEnabled) return;

  const title = phase === 'break' ? 'Крона · Перерыв завершён' : 'Крона · Время фокуса вышло';
  const item = buildTimerNotificationItem(TIMER_FOCUS_NOTIFICATION_ID, endsAtMs, title, label, Date.now());
  if (!item) return;

  try {
    await ensureChannels();
    await LocalNotifications.schedule({ notifications: [toNativeSchema(item)] });
  } catch { /* Ignore scheduling failure on unsupported devices. */ }
}

export async function cancelFocusTimerNotification() {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await LocalNotifications.cancel({ notifications: [{ id: TIMER_FOCUS_NOTIFICATION_ID }] });
  } catch { /* Ignore if not scheduled. */ }
}

export async function scheduleHabitTimerNotification(endsAtMs: number, habitTitle: string) {
  if (!Capacitor.isNativePlatform()) return;
  const { prefs, permission } = useNotificationStore.getState();
  await cancelHabitTimerNotification();
  if (permission !== 'granted' || !prefs.enabled || !prefs.timersEnabled) return;

  const item = buildTimerNotificationItem(
    TIMER_HABIT_NOTIFICATION_ID,
    endsAtMs,
    'Крона · Привычка завершена',
    habitTitle,
    Date.now(),
  );
  if (!item) return;

  try {
    await ensureChannels();
    await LocalNotifications.schedule({ notifications: [toNativeSchema(item)] });
  } catch { /* Ignore scheduling failure. */ }
}

export async function cancelHabitTimerNotification() {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await LocalNotifications.cancel({ notifications: [{ id: TIMER_HABIT_NOTIFICATION_ID }] });
  } catch { /* Ignore if not scheduled. */ }
}

export async function sendTestNotification(): Promise<{ ok: boolean; message: string }> {
  const permission = await requestNotificationPermission();
  if (permission !== 'granted') {
    return {
      ok: false,
      message: permission === 'unsupported'
        ? 'Уведомления не поддерживаются в этом браузере.'
        : 'Разрешите уведомления в настройках приложения.',
    };
  }

  if (Capacitor.isNativePlatform()) {
    try {
      await ensureChannels();
      await LocalNotifications.schedule({
        notifications: [
          {
            id: TEST_NOTIFICATION_ID,
            title: 'Крона · Проверка связи',
            body: 'Уведомления настроены! Таймеры, План дня и утренний настрой работают.',
            channelId: NOTIFICATION_CHANNELS.timers,
            smallIcon: 'ic_stat_crown',
            schedule: {
              at: new Date(Date.now() + 3_000),
              allowWhileIdle: true,
            },
            extra: { screen: 'dashboard' },
          },
        ],
      });
      return { ok: true, message: 'Тестовое уведомление придёт через 3 секунды.' };
    } catch {
      return { ok: false, message: 'Не удалось запланировать уведомление на устройстве.' };
    }
  }

  try {
    new Notification('Крона · Проверка связи', {
      body: 'Уведомления в браузере работают.',
    });
    return { ok: true, message: 'Тестовое уведомление отправлено.' };
  } catch {
    return { ok: false, message: 'Браузер заблокировал показ уведомления.' };
  }
}
