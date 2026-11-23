import type { DailyCheckIn, DailyReflection, Habit, HabitChain, Skill, TaskBlock } from '../types/apex';
import { getTaskPlacement } from './behavior';
import { formatLocalISO, parseLocalDate } from './date';

export const FIMBULWINTER_THRESHOLD_DAYS = 3;
export const FIMBULWINTER_DISMISSED_KEY = 'crown-fimbulwinter-dismissed';
export const FIMBULWINTER_SEEN_KEY = 'crown-fimbulwinter-seen';
export const FIMBULWINTER_THAWED_KEY = 'crown-fimbulwinter-thawed';

export interface FimbulwinterInput {
  tasks: TaskBlock[];
  habits: Habit[];
  skills: Skill[];
  reflections: Record<string, DailyReflection>;
  checkIns: DailyCheckIn[];
  chains: HabitChain[];
  isDemo: boolean;
  today: string;
  preview?: boolean;
  dismissedDate?: string | null;
}

export interface FimbulwinterState {
  visible: boolean;
  isPreview: boolean;
  quietDays: number;
  lastActiveDate: string | null;
  overdueCount: number;
  hasActivityToday: boolean;
  realActive: boolean;
}

export function readFimbulwinterDate(key: string): string | null {
  try {
    return window.localStorage.getItem(key) || null;
  } catch {
    return null;
  }
}

export function writeFimbulwinterDate(key: string, date: string): void {
  try {
    window.localStorage.setItem(key, date);
  } catch {
    /* Ignore storage errors in private browsing or restricted contexts. */
  }
}

export function formatQuietDaysRu(days: number): string {
  const abs = Math.max(0, Math.round(days));
  const mod100 = abs % 100;
  const mod10 = abs % 10;
  const word = mod100 >= 11 && mod100 <= 14 ? 'дней' : mod10 === 1 ? 'день' : mod10 >= 2 && mod10 <= 4 ? 'дня' : 'дней';
  return `${abs} ${word} тишины`;
}

export function diffDaysISO(earlierISO: string, laterISO: string): number {
  const earlier = parseLocalDate(earlierISO).getTime();
  const later = parseLocalDate(laterISO).getTime();
  return Math.round((later - earlier) / 86_400_000);
}

export function toLocalISODate(value: string): string | null {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const dt = new Date(value);
  return Number.isNaN(dt.getTime()) ? null : formatLocalISO(dt);
}

export function evaluateFimbulwinter({
  tasks,
  habits,
  skills,
  reflections,
  checkIns,
  chains,
  isDemo,
  today,
  preview = false,
  dismissedDate = null,
}: FimbulwinterInput): FimbulwinterState {
  let hasActivityToday = false;
  let lastPastActivityDate: string | null = null;

  const recordDate = (raw?: string | null) => {
    if (!raw) return;
    const iso = toLocalISODate(raw);
    if (!iso || iso > today) return;
    if (iso === today) {
      hasActivityToday = true;
      return;
    }
    if (!lastPastActivityDate || iso > lastPastActivityDate) {
      lastPastActivityDate = iso;
    }
  };

  for (const task of tasks) {
    if (task.isCompleted) recordDate(task.completedOn ?? task.date);
    if (task.focusSessions) {
      for (const session of task.focusSessions) {
        if (session.seconds > 0) recordDate(session.date);
      }
    }
  }

  for (const habit of habits) {
    for (const date of habit.completedDates) recordDate(date);
    if (habit.minimumDates) {
      for (const date of habit.minimumDates) recordDate(date);
    }
  }

  for (const skill of skills) {
    for (const entry of skill.history) recordDate(entry.date);
  }

  for (const date of Object.keys(reflections)) {
    recordDate(date);
  }

  for (const checkIn of checkIns) {
    recordDate(checkIn.date);
  }

  for (const chain of chains) {
    for (const urge of chain.urges) recordDate(urge.at);
    for (const slip of chain.slips) recordDate(slip.at);
  }

  const overdueCount = tasks.filter(
    (task) => !task.isCompleted && getTaskPlacement(task) === 'day' && task.date < today,
  ).length;
  const realQuietDays = lastPastActivityDate ? diffDaysISO(lastPastActivityDate, today) : 0;
  const realActive =
    !isDemo
    && !reflections[today]
    && !hasActivityToday
    && lastPastActivityDate !== null
    && realQuietDays >= FIMBULWINTER_THRESHOLD_DAYS;

  if (preview) {
    return {
      visible: true,
      isPreview: true,
      quietDays: Math.max(realQuietDays, 4),
      lastActiveDate: lastPastActivityDate,
      overdueCount,
      hasActivityToday,
      realActive,
    };
  }

  return {
    visible: realActive && dismissedDate !== today,
    isPreview: false,
    quietDays: realQuietDays,
    lastActiveDate: lastPastActivityDate,
    overdueCount,
    hasActivityToday,
    realActive,
  };
}
