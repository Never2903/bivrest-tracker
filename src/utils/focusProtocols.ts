import type { TaskBlock } from '../types/apex';

export const FOCUS_SESSION_KEY = 'crown-focus-session';

export function discardFocusTaskSession(tasks: Pick<TaskBlock, 'id'>[]) {
  try {
    const raw = localStorage.getItem(FOCUS_SESSION_KEY);
    const id: unknown = raw ? JSON.parse(raw)?.taskId : null;
    if (tasks.some((task) => task.id === id)) localStorage.removeItem(FOCUS_SESSION_KEY);
  } catch { /* Storage is unavailable or the session cannot be read. */ }
}

export type FocusPresetId = 'task' | 'pomodoro' | 'deep' | 'ultradian';

export interface FocusPreset {
  id: FocusPresetId;
  label: string;
  shortLabel: string;
  workMinutes: number | null;
  breakMinutes: number;
  longBreakMinutes: number;
  roundsBeforeLongBreak: number;
  hint: string;
}

export const FOCUS_PRESETS: readonly FocusPreset[] = [
  {
    id: 'task',
    label: 'По задаче',
    shortLabel: 'Задача',
    workMinutes: null,
    breakMinutes: 5,
    longBreakMinutes: 15,
    roundsBeforeLongBreak: 2,
    hint: 'Длительность берётся из задачи в плане',
  },
  {
    id: 'pomodoro',
    label: 'Помодоро',
    shortLabel: '25 / 5',
    workMinutes: 25,
    breakMinutes: 5,
    longBreakMinutes: 15,
    roundsBeforeLongBreak: 4,
    hint: '25 мин работы · 5 мин отдыха (15 мин после 4 раунда)',
  },
  {
    id: 'deep',
    label: 'Глубокий блок',
    shortLabel: '50 / 10',
    workMinutes: 50,
    breakMinutes: 10,
    longBreakMinutes: 15,
    roundsBeforeLongBreak: 2,
    hint: '50 мин работы · 10 мин перезагрузки для сложной задачи',
  },
  {
    id: 'ultradian',
    label: 'Ультрадианный',
    shortLabel: '90 / 20',
    workMinutes: 90,
    breakMinutes: 20,
    longBreakMinutes: 20,
    roundsBeforeLongBreak: 1,
    hint: '90 мин глубокого фокуса · 20 мин глубокого отдыха (NSDR)',
  },
];

export type RestActivityId = 'sigh' | 'eyes' | 'walk' | 'nsdr' | 'silence' | 'nap';

export interface BreathingPhase {
  label: string;
  seconds: number;
}

export interface RestActivity {
  id: RestActivityId;
  title: string;
  shortTitle: string;
  category: 'short' | 'long';
  defaultMinutes: number;
  durationOptions?: readonly number[];
  summary: string;
  steps: readonly string[];
  breathing?: {
    label: string;
    phases: readonly BreathingPhase[];
  };
}

export const REST_ACTIVITIES: readonly RestActivity[] = [
  {
    id: 'sigh',
    title: 'Физиологический вздох',
    shortTitle: 'Вздох',
    category: 'short',
    defaultMinutes: 2,
    durationOptions: [2, 5],
    summary: 'Быстро сбрасывает напряжение без телефона за 1–2 минуты.',
    steps: [
      'Сделайте уверенный вдох носом.',
      'Сразу доберите ещё немного воздуха коротким довдохом.',
      'Плавно и долго выдохните через рот, расслабляя плечи.',
    ],
    breathing: {
      label: 'Ритм физиологического вздоха',
      phases: [
        { label: 'Вдох носом', seconds: 2.5 },
        { label: 'Довдох', seconds: 1 },
        { label: 'Длинный выдох', seconds: 5.5 },
      ],
    },
  },
  {
    id: 'eyes',
    title: 'Расфокус и взгляд вдаль',
    shortTitle: 'Взгляд вдаль',
    category: 'short',
    defaultMinutes: 5,
    summary: 'Снимает зрительное утомление по правилу 20–20–20 и разгружает рабочую память.',
    steps: [
      'Отведите взгляд от экрана к окну или самой дальней точке комнаты.',
      'Опустите плечи и слегка разомкните челюсть.',
      'Не берите телефон до мягкого сигнала завершения.',
    ],
  },
  {
    id: 'walk',
    title: 'Вода и разминка',
    shortTitle: 'Разминка',
    category: 'short',
    defaultMinutes: 5,
    summary: 'Возвращает тонус телу между подходами к задаче.',
    steps: [
      'Встаньте из-за стола и выпейте несколько глотков воды.',
      'Медленно потяните шею, грудной отдел и кисти рук.',
      'Пройдитесь 2–3 минуты в спокойном темпе без экрана.',
    ],
  },
  {
    id: 'nsdr',
    title: 'NSDR · Глубокий отдых',
    shortTitle: 'NSDR',
    category: 'long',
    defaultMinutes: 10,
    durationOptions: [10, 15, 20],
    summary: 'Non-Sleep Deep Rest: глубокое восстановление внимания без сна.',
    steps: [
      'Откиньтесь в кресле или прилягте и закройте глаза.',
      'Сделайте 3 длинных выдоха, отпуская вес тела.',
      'Медленно переводите внимание от стоп вверх к лицу, расслабляя каждую зону.',
      'Оставайтесь в покое до мягкого сигнала колокольчика в конце.',
    ],
  },
  {
    id: 'silence',
    title: 'Тишина / прогулка',
    shortTitle: 'Тишина',
    category: 'long',
    defaultMinutes: 10,
    durationOptions: [10, 15, 20],
    summary: 'Передышка без новостей, музыки и подкастов для закрепления усвоенного.',
    steps: [
      'Отложите телефон и отойдите от рабочего места.',
      'Побудьте в тишине или пройдитесь спокойным шагом.',
      'Позвольте мыслям блуждать без цели и контроля.',
    ],
  },
  {
    id: 'nap',
    title: 'Короткий сон (Power Nap)',
    shortTitle: 'Power Nap',
    category: 'long',
    defaultMinutes: 15,
    durationOptions: [15, 20],
    summary: 'Лёгкая дневная перезагрузка до 20 минут без тяжёлой инерции сна.',
    steps: [
      'Приглушите свет и примите удобное положение.',
      'Не старайтесь уснуть силой — достаточно закрыть глаза и отдохнуть.',
      'Доверьтесь мягкому сигналу пробуждения по истечении времени.',
    ],
  },
];

const FOCUS_PRESET_KEY = 'crown-focus-preset';

export function isFocusPresetId(value: unknown): value is FocusPresetId {
  return value === 'task' || value === 'pomodoro' || value === 'deep' || value === 'ultradian';
}

export function isRestActivityId(value: unknown): value is RestActivityId {
  return value === 'sigh' || value === 'eyes' || value === 'walk' || value === 'nsdr' || value === 'silence' || value === 'nap';
}

export function getFocusPreset(id: FocusPresetId): FocusPreset {
  return FOCUS_PRESETS.find((item) => item.id === id) ?? FOCUS_PRESETS[0];
}

export function getRestActivity(id: RestActivityId): RestActivity {
  return REST_ACTIVITIES.find((item) => item.id === id) ?? REST_ACTIVITIES[0];
}

export function getWorkMinutes(presetId: FocusPresetId, taskDurationMinutes?: number): number {
  const preset = getFocusPreset(presetId);
  if (preset.workMinutes !== null) return preset.workMinutes;
  return Math.max(1, Math.round(taskDurationMinutes ?? 25));
}

export function getBreakMinutes(presetId: FocusPresetId, completedRounds: number): number {
  const preset = getFocusPreset(presetId);
  if (completedRounds > 0 && completedRounds % preset.roundsBeforeLongBreak === 0) {
    return preset.longBreakMinutes;
  }
  return preset.breakMinutes;
}

export function getRecommendedRestActivity(breakMinutes: number): RestActivityId {
  return breakMinutes >= 10 ? 'nsdr' : 'sigh';
}

export function getBreathingCue(phases: readonly BreathingPhase[], elapsedSeconds: number): BreathingPhase {
  const total = phases.reduce((sum, phase) => sum + phase.seconds, 0);
  if (total <= 0) return phases[0];
  let cursor = ((elapsedSeconds % total) + total) % total;
  for (const phase of phases) {
    if (cursor < phase.seconds) return phase;
    cursor -= phase.seconds;
  }
  return phases[phases.length - 1];
}

export function readPreferredFocusPreset(): FocusPresetId {
  try {
    const raw = window.localStorage.getItem(FOCUS_PRESET_KEY);
    return isFocusPresetId(raw) ? raw : 'task';
  } catch {
    return 'task';
  }
}

export function writePreferredFocusPreset(id: FocusPresetId): void {
  try {
    window.localStorage.setItem(FOCUS_PRESET_KEY, id);
  } catch { /* Storage full or blocked. */ }
}
