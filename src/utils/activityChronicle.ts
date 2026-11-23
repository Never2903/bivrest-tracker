import type { Habit, TaskBlock } from '../types/apex';
import { completionDate } from './behavior';
import { addDaysISO, getWeekStartISO } from './date';

export const CHRONICLE_WEEKS = 12;

interface ActivityTotals {
  tasks: number;
  habits: number;
  focusSeconds: number;
}

export interface ChronicleDay extends ActivityTotals {
  date: string;
  future: boolean;
  level: 0 | 1 | 2 | 3 | 4;
}

function emptyTotals(): ActivityTotals {
  return { tasks: 0, habits: 0, focusSeconds: 0 };
}

function getActivityLevel(score: number): ChronicleDay['level'] {
  if (score >= 6) return 4;
  if (score >= 4) return 3;
  if (score >= 2) return 2;
  return score > 0 ? 1 : 0;
}

export function getChronicleWindowOffset(selectedWeekOffset: number) {
  return -Math.floor(Math.abs(selectedWeekOffset) / CHRONICLE_WEEKS) * CHRONICLE_WEEKS || 0;
}

export function getActivityChronicle(tasks: TaskBlock[], habits: Habit[], today: string, windowOffset = 0) {
  const endMonday = addDaysISO(getWeekStartISO(today), windowOffset * 7);
  const first = addDaysISO(endMonday, (1 - CHRONICLE_WEEKS) * 7);
  const endSunday = addDaysISO(endMonday, 6);
  const last = endSunday < today ? endSunday : today;
  const inWindow = (date: string) => first <= date && date <= last;
  const daily = new Map<string, ActivityTotals & { minimums: number }>();

  function getDay(date: string) {
    let totals = daily.get(date);
    if (!totals) {
      totals = { ...emptyTotals(), minimums: 0 };
      daily.set(date, totals);
    }
    return totals;
  }

  for (const task of tasks) {
    const done = completionDate(task);
    if (done && inWindow(done)) getDay(done).tasks += 1;
    for (const session of task.focusSessions ?? []) {
      if (inWindow(session.date) && session.seconds > 0) getDay(session.date).focusSeconds += session.seconds;
    }
  }
  for (const habit of habits) {
    const full = new Set(habit.completedDates);
    for (const date of full) {
      if (inWindow(date)) getDay(date).habits += 1;
    }
    for (const date of new Set(habit.minimumDates ?? [])) {
      if (inWindow(date) && !full.has(date)) getDay(date).minimums += 1;
    }
  }

  let activeDays = 0;
  let elapsedDays = 0;
  let totalFocus = 0;
  let streak = 0;
  let bestStreak = 0;
  const weeks = Array.from({ length: CHRONICLE_WEEKS }, (_, index) => {
    const totals = emptyTotals();
    let active = 0;
    let elapsed = 0;
    const days = Array.from({ length: 7 }, (_, dayIndex): ChronicleDay => {
      const date = addDaysISO(first, index * 7 + dayIndex);
      const future = date > today;
      const { tasks, habits, focusSeconds, minimums } = daily.get(date) ?? { ...emptyTotals(), minimums: 0 };
      const score = tasks + habits + minimums * 0.5 + (focusSeconds >= 1200 ? 1 : focusSeconds > 0 ? 0.5 : 0);
      const level = getActivityLevel(score);
      totals.tasks += tasks;
      totals.habits += habits + minimums;
      totals.focusSeconds += focusSeconds;
      if (!future) {
        elapsed += 1;
        if (level > 0) active += 1;
        streak = level > 0 ? streak + 1 : 0;
        bestStreak = Math.max(bestStreak, streak);
      }
      return { date, future, level, tasks, habits: habits + minimums, focusSeconds };
    });
    activeDays += active;
    elapsedDays += elapsed;
    totalFocus += totals.focusSeconds;
    return { number: index + 1, offset: windowOffset + index + 1 - CHRONICLE_WEEKS, days, active, elapsed, totals };
  });

  return { weeks, activeDays, elapsedDays, totalFocus, bestStreak, share: elapsedDays ? Math.round(activeDays / elapsedDays * 100) : 0 };
}
