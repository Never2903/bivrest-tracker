import type { DailyCheckIn, Habit, LifeSphere, Skill, TaskBlock } from '../types/apex';
import { completionDate, getTaskPlacement, sumFocusSeconds } from './behavior';
import { formatDurationRu, formatLocalISO, getCurrentWeekDays, getLastNDays, parseLocalDate } from './date';
import { getSphereTime } from './progress';

export const BIVREST_PERIODS = [
  { id: 'day', label: 'Сегодня' },
  { id: 'week', label: 'Неделя' },
  { id: 'month', label: 'Месяц' },
] as const;

export type BivrestPeriod = typeof BIVREST_PERIODS[number]['id'];

export function getBivrestDates(period: BivrestPeriod, today: string): string[] {
  if (period === 'day') return [today];
  if (period === 'week') return getCurrentWeekDays(today);
  const date = parseLocalDate(today);
  const last = new Date(date.getFullYear(), date.getMonth() + 1, 0);
  return getLastNDays(last.getDate(), formatLocalISO(last));
}

export function getBivrestGoal(planned: number, target: number) {
  const minutes = Math.max(0, Math.round(target));
  return { target: minutes, percent: minutes ? Math.round(planned * 100 / minutes) : null, remaining: Math.max(0, minutes - planned) };
}

export const formatBivrestMinutes = (value: number) => value > 0 ? formatDurationRu(Math.round(value)) : '0ч';

export function getBivrestEntries(spheres: LifeSphere[], tasks: TaskBlock[], dates: string[]) {
  return getSphereTime(spheres, tasks, dates).map(({ sphere, planned, actual, target }) => ({ sphere, planned, actual, ...getBivrestGoal(planned, target) }));
}

export type BivrestEntry = ReturnType<typeof getBivrestEntries>[number];

export function getBivrestScale(entries: BivrestEntry[]) {
  const peak = entries.reduce((maximum, entry) => Math.max(maximum, entry.planned, entry.target, entry.actual / 60), 0);
  const desired = Math.max(5, peak / 3);
  const step = [5, 10, 15, 30, 60, 120, 180, 300, 600, 1200, 1800, 3000, 6000].find((amount) => amount >= desired) ?? Math.ceil(desired / 6000) * 6000;
  const ceiling = Math.max(step * 2, peak * 1.12);
  return { ceiling, ticks: Array.from({ length: Math.floor(ceiling / step) + 1 }, (_, index) => index * step) };
}

export function getBivrestPlanGroups(tasks: TaskBlock[], skills: Skill[], sphereId: string, dates: Set<string>) {
  const groups = new Map<string, { title: string; planned: number; actual: number; icon?: string }>();
  for (const task of tasks) {
    if (task.sphereId !== sphereId) continue;
    const planned = getTaskPlacement(task) === 'day' && dates.has(task.date) ? task.durationMinutes : 0;
    const actual = sumFocusSeconds([task], dates);
    if (!planned && !actual) continue;
    const title = task.title.trim();
    const key = title.toLocaleLowerCase('ru');
    const previous = groups.get(key);
    if (previous) {
      previous.planned += planned;
      previous.actual += actual;
    } else groups.set(key, { title, planned, actual, icon: skills.find((skill) => skill.id === task.skillId)?.icon });
  }
  return [...groups.values()].sort((first, second) => second.planned - first.planned || second.actual - first.actual || first.title.localeCompare(second.title, 'ru'));
}

export function getBivrestActivity(tasks: TaskBlock[], habits: Habit[], checkIns: DailyCheckIn[], skills: Skill[], dates: Set<string>) {
  const checkInsInPeriod = checkIns.filter((entry) => dates.has(entry.date));
  const scaleFields = ['energy', 'focus', 'stress'] as const;
  const scales = scaleFields.map((key) => {
    const ratings = checkInsInPeriod.flatMap((entry) => typeof entry[key] === 'number' ? [entry[key]] : []);
    return { key, count: ratings.length, average: ratings.length ? ratings.reduce((total, rating) => total + rating, 0) / ratings.length : null };
  });
  let full = 0;
  let minimum = 0;
  for (const habit of habits) {
    const marked = new Set(habit.completedDates.filter((date) => dates.has(date)));
    full += marked.size;
    minimum += new Set(habit.minimumDates?.filter((date) => dates.has(date) && !marked.has(date))).size;
  }
  let xp = 0;
  let skillCount = 0;
  for (const skill of skills) {
    const records = skill.history.filter((record) => dates.has(record.date));
    if (records.length) skillCount += 1;
    xp += records.reduce((total, record) => total + record.xpGained, 0);
  }
  const planned = tasks.filter((task) => getTaskPlacement(task) === 'day' && dates.has(task.date)).length;
  const completed = tasks.filter((task) => dates.has(completionDate(task) ?? '')).length;
  return { planned, completed, full, minimum, scales, xp, skillCount };
}
