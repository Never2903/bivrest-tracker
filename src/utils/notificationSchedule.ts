import type { ScreenId, TaskBlock } from '../types/apex.ts';
import { getTaskPlacement } from './behavior.ts';
import { addDaysISO, formatLocalISO, parseLocalDate, timeToMinutes } from './date.ts';

export type MorningMood = 'norse' | 'focus' | 'gentle';
export type TaskLeadMinutes = 0 | 5 | 10 | 15 | 30;

export interface NotificationPrefs {
  enabled: boolean;
  timersEnabled: boolean;
  tasksEnabled: boolean;
  taskLeadMinutes: TaskLeadMinutes;
  morningEnabled: boolean;
  morningTime: string; // HH:MM
  morningMood: MorningMood;
}

export const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = {
  enabled: true,
  timersEnabled: true,
  tasksEnabled: true,
  taskLeadMinutes: 10,
  morningEnabled: true,
  morningTime: '08:30',
  morningMood: 'norse',
};

export const NOTIFICATION_CHANNELS = {
  timers: 'crown_timers',
  tasks: 'crown_tasks',
  morning: 'crown_morning',
} as const;

export const TIMER_FOCUS_NOTIFICATION_ID = 1001;
export const TIMER_HABIT_NOTIFICATION_ID = 1002;
export const TASK_NOTIFICATION_ID_MIN = 2000;
export const TASK_NOTIFICATION_ID_MAX = 2099;
export const MAX_SCHEDULED_TASKS = 40;
export const MORNING_NOTIFICATION_ID_MIN = 3000;
export const MORNING_NOTIFICATION_DAYS = 14;
export const TEST_NOTIFICATION_ID = 9001;

export const TASK_LEAD_OPTIONS: readonly { value: TaskLeadMinutes; label: string }[] = [
  { value: 0, label: 'Точно в начало' },
  { value: 5, label: 'За 5 мин' },
  { value: 10, label: 'За 10 мин' },
  { value: 15, label: 'За 15 мин' },
  { value: 30, label: 'За 30 мин' },
];

export const MORNING_MOOD_META: Record<MorningMood, { label: string; description: string }> = {
  norse: {
    label: 'Скандинавский настрой',
    description: 'Образы кузницы, Иггдрасиля и ясного пути без спешки',
  },
  focus: {
    label: 'Фокус на главном',
    description: 'Короткий ориентир на приоритет дня и ритм глубокой работы',
  },
  gentle: {
    label: 'Мягкий старт',
    description: 'Спокойная поддержка и вход через один маленький шаг',
  },
};

export interface MorningTemplate {
  title: string;
  body: string;
}

export const MORNING_MESSAGES: Record<MorningMood, MorningTemplate[]> = {
  norse: [
    { title: 'Рассвет над Асгардом', body: 'Назови один главный приоритет дня — всё остальное подстроится.' },
    { title: 'Горн Нидавеллира тёплый', body: 'Один спокойный блок работы сегодня ценнее десяти отложенных планов.' },
    { title: 'Корни Иггдрасиля крепнут', body: 'Даже 20 минут честной практики двигают твой уровень вперёд.' },
    { title: 'Источник Мимира ждёт ясной мысли', body: 'Начни с самого важного дела, пока утро не разобрали мелкие сообщения.' },
    { title: 'Нить Норн в твоих руках', body: 'Убери лишнее и сделай первый удар молота по главной задаче.' },
    { title: 'Путь через Биврёст', body: 'Держи баланс между делом, движением и восстановлением — марафон выигрывает ритм.' },
    { title: 'Серебро утра', body: 'Выбери один шаг из Кузницы или Плана дня и доведи его до результата.' },
    { title: 'Зов Гьяллархорна', body: 'Малая привычка на 2 минуты запускает импульс на весь день.' },
    { title: 'Твёрдая рука мастера', body: 'Не пытайся сделать всё сразу — сделай чисто то, что намечено на сегодня.' },
    { title: 'Огонь в кузнице ровный', body: 'Собери 1–2 глубоких слота фокуса сегодня — и вечер будет спокойным.' },
    { title: 'Свежий ветер фьорда', body: 'Перенеси всё лишнее в «На потом» и оставь только реальный план дня.' },
    { title: 'Камень и ремесло', body: 'Мастерство складывается из дней, когда ты просто открываешь задачу и начинаешь.' },
    { title: 'Спокойная сила', body: 'Один завершённый шаг важнее идеального расписания на бумаге.' },
    { title: 'Новый виток атласа', body: 'Открой «Сегодня» и задай тон дню за пару минут.' },
  ],
  focus: [
    { title: 'Главный фокус утра', body: 'Определи 1–3 приоритета дня до того, как откроешь чаты.' },
    { title: 'Первый слот дня', body: 'Запусти таймер на 25 минут по самой важной задаче — этого хватит для разгона.' },
    { title: 'Минимум шума, максимум результата', body: 'Закрой один ключевой шаг раньше обеда, и день уже сложился.' },
    { title: 'Ритм глубокой работы', body: 'Оставь уведомления в стороне на один сфокусированный блок.' },
    { title: 'Чистый контракт дня', body: 'Выбери одну задачу, без которой день не будет засчитан, и начни с неё.' },
    { title: 'Проверка курса', body: 'Сверь План дня: если что-то мешает главному, смести второстепенное.' },
    { title: 'Один шаг в Кузнице', body: 'Продвинь свой комплексный план хотя бы на один завершённый слот.' },
    { title: 'Энергия утра', body: 'Сложную интеллектуальную задачу проще всего решить в первые два часа.' },
    { title: 'Ясность вместо суеты', body: 'Три понятных дела на сегодня лучше длинного списка из двадцати пунктов.' },
    { title: 'Таймер ждёт старта', body: 'Не жди идеального настроения — отмерь первый короткий отрезок.' },
    { title: 'Законченный результат', body: 'Доведи начатый блок до видимого артефакта, даже небольшого.' },
    { title: 'Управляй своим вниманием', body: 'Загляни в расписание дня и закрепи время под важную работу.' },
    { title: 'Точность удара', body: 'Сделай сначала то, что даёт 80% прогресса по твоей цели.' },
    { title: 'Утренний чек-ин', body: 'Оцени энергию и выбери нагрузку дня по силам.' },
  ],
  gentle: [
    { title: 'Доброе утро в Crona', body: 'Начни с одного спокойного шага на 2–5 минут — этого уже достаточно.' },
    { title: 'Без спешки и перегруза', body: 'Выбери сегодня только то, что действительно по силам.' },
    { title: 'Мягкий вход в день', body: 'Маленькая привычка и глоток воды зададут ровный тон без давления.' },
    { title: 'Твой темп важнее гонки', body: 'Даже короткая сессия сегодня поддерживает живую серию.' },
    { title: 'Тёплое напоминание', body: 'Оставь место в расписании для паузы и дыхания между делами.' },
    { title: 'Один посильный шаг', body: 'Если задач много, смело перенеси лишнее в «На потом».' },
    { title: 'Бережное внимание к себе', body: 'Отметь своё самочувствие в чек-ине и подстрой план под реальную энергию.' },
    { title: 'Маленькая победа', body: 'Сделай самое простое дело из плана, чтобы почувствовать опору.' },
    { title: 'Тишина перед стартом', body: 'Сделай три глубоких вдоха и выбери, с чего хочется начать.' },
    { title: 'День — не экзамен', body: 'Пусть сегодня будет пара честных шагов и нормальный отдых вечером.' },
    { title: 'Гибкий маршрут', body: 'План дня легко сдвигается под жизнь — главное не терять заботу о себе.' },
    { title: 'Шаг за шагом', body: 'Не нужно видеть всю лестницу целиком, достаточно первой ступени.' },
    { title: 'Спокойное утро', body: 'Открой Crona на минуту, чтобы выбрать ориентир дня без тревоги.' },
    { title: 'Рядом с тобой в ритме', body: 'Любой небольшой прогресс сегодня — уже достойный результат.' },
  ],
};

export interface PlannedNotification {
  id: number;
  title: string;
  body: string;
  fireAtMs: number;
  channelId: (typeof NOTIFICATION_CHANNELS)[keyof typeof NOTIFICATION_CHANNELS];
  extra: {
    screen: ScreenId;
    taskId?: string;
  };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export function isValidTimeHHMM(value: unknown): value is string {
  return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export function normalizeNotificationPrefs(raw: unknown): NotificationPrefs {
  if (!isRecord(raw)) return { ...DEFAULT_NOTIFICATION_PREFS };
  const lead = raw.taskLeadMinutes;
  const taskLeadMinutes: TaskLeadMinutes =
    lead === 0 || lead === 5 || lead === 10 || lead === 15 || lead === 30
      ? lead
      : DEFAULT_NOTIFICATION_PREFS.taskLeadMinutes;
  const mood = raw.morningMood;
  const morningMood: MorningMood =
    mood === 'norse' || mood === 'focus' || mood === 'gentle'
      ? mood
      : DEFAULT_NOTIFICATION_PREFS.morningMood;

  return {
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : DEFAULT_NOTIFICATION_PREFS.enabled,
    timersEnabled: typeof raw.timersEnabled === 'boolean' ? raw.timersEnabled : DEFAULT_NOTIFICATION_PREFS.timersEnabled,
    tasksEnabled: typeof raw.tasksEnabled === 'boolean' ? raw.tasksEnabled : DEFAULT_NOTIFICATION_PREFS.tasksEnabled,
    taskLeadMinutes,
    morningEnabled: typeof raw.morningEnabled === 'boolean' ? raw.morningEnabled : DEFAULT_NOTIFICATION_PREFS.morningEnabled,
    morningTime: isValidTimeHHMM(raw.morningTime) ? raw.morningTime : DEFAULT_NOTIFICATION_PREFS.morningTime,
    morningMood,
  };
}

function localDateTimeMs(dateISO: string, timeHHMM: string): number {
  const dt = parseLocalDate(dateISO);
  const minutes = timeToMinutes(timeHHMM);
  dt.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
  return dt.getTime();
}

export function buildTaskNotificationItems(
  tasks: TaskBlock[],
  prefs: NotificationPrefs,
  nowMs: number,
): PlannedNotification[] {
  if (!prefs.enabled || !prefs.tasksEnabled) return [];
  const todayISO = formatLocalISO(new Date(nowMs));
  const horizonISO = addDaysISO(todayISO, 7);
  const leadMs = prefs.taskLeadMinutes * 60_000;
  const minFireMs = nowMs + 5_000;

  const candidates: Array<{ task: TaskBlock; fireAtMs: number }> = [];
  for (const task of tasks) {
    if (task.isCompleted || getTaskPlacement(task) !== 'day' || !task.startTime) continue;
    if (task.date < todayISO || task.date > horizonISO) continue;
    const startMs = localDateTimeMs(task.date, task.startTime);
    const fireAtMs = startMs - leadMs;
    if (fireAtMs <= minFireMs) continue;
    candidates.push({ task, fireAtMs });
  }

  candidates.sort((a, b) => a.fireAtMs - b.fireAtMs || a.task.id.localeCompare(b.task.id));

  return candidates.slice(0, MAX_SCHEDULED_TASKS).map(({ task, fireAtMs }, idx) => {
    const title = prefs.taskLeadMinutes === 0
      ? `Пора начать · ${task.startTime}`
      : `Через ${prefs.taskLeadMinutes} мин · ${task.startTime}`;
    return {
      id: TASK_NOTIFICATION_ID_MIN + idx,
      title,
      body: task.title,
      fireAtMs,
      channelId: NOTIFICATION_CHANNELS.tasks,
      extra: {
        screen: 'timeline',
        taskId: task.id,
      },
    };
  });
}

export function buildMorningNotificationItems(
  prefs: NotificationPrefs,
  nowMs: number,
  options?: { nextStepTitle?: string },
): PlannedNotification[] {
  if (!prefs.enabled || !prefs.morningEnabled || !isValidTimeHHMM(prefs.morningTime)) return [];
  const todayISO = formatLocalISO(new Date(nowMs));
  const minFireMs = nowMs + 10_000;
  const firstCandidateMs = localDateTimeMs(todayISO, prefs.morningTime);
  const startDayOffset = firstCandidateMs > minFireMs ? 0 : 1;

  const pool = MORNING_MESSAGES[prefs.morningMood];
  const items: PlannedNotification[] = [];

  for (let i = 0; i < MORNING_NOTIFICATION_DAYS; i += 1) {
    const dateISO = addDaysISO(todayISO, startDayOffset + i);
    const fireAtMs = localDateTimeMs(dateISO, prefs.morningTime);
    const template = pool[i % pool.length];
    const body =
      i === 0 && options?.nextStepTitle
        ? `${template.body} Следующий шаг в Кузнице: ${options.nextStepTitle}`
        : template.body;

    items.push({
      id: MORNING_NOTIFICATION_ID_MIN + i,
      title: template.title,
      body,
      fireAtMs,
      channelId: NOTIFICATION_CHANNELS.morning,
      extra: {
        screen: 'dashboard',
      },
    });
  }

  return items;
}

export function buildTimerNotificationItem(
  id: number,
  endsAtMs: number,
  title: string,
  body: string,
  nowMs: number,
): PlannedNotification | null {
  if (!Number.isFinite(endsAtMs) || endsAtMs <= nowMs + 1_000) return null;
  return {
    id,
    title,
    body,
    fireAtMs: Math.round(endsAtMs),
    channelId: NOTIFICATION_CHANNELS.timers,
    extra: {
      screen: id === TIMER_HABIT_NOTIFICATION_ID ? 'habits' : 'timeline',
    },
  };
}
