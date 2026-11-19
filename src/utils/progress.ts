import type { Habit, HabitMark, LifeSphere, Skill, TaskBlock } from '../types/apex';
import { completionDate, getTaskPlacement, sumFocusSeconds } from './behavior';
import { addDaysISO, getLastNDays, getTodayISO } from './date';

export function progressPercent(current: number, target: number): number {
  return Math.max(0, Math.min(100, Math.round(current / Math.max(1, target) * 100)));
}

export function getProfileRankTitle(level: number): string {
  if (level >= 25) return 'Apex Architect';
  if (level >= 18) return 'Grandmaster';
  if (level >= 14) return 'Strategist';
  if (level >= 10) return 'Operator';
  if (level >= 6) return 'Builder';
  if (level >= 3) return 'Contender';
  return 'Initiate';
}

export function getSkillTierLabel(level: number): string {
  if (level >= 15) return 'Эксперт';
  if (level >= 10) return 'Мастер';
  if (level >= 5) return 'Практик';
  return 'База';
}

export function getSkillTrend(skill: Skill, days: number, today = getTodayISO()) {
  const window = getLastNDays(days, today);
  const xpByDate = new Map<string, number>();
  for (const entry of skill.history) {
    if (entry.date < window[0] || entry.date > today) continue;
    xpByDate.set(entry.date, (xpByDate.get(entry.date) ?? 0) + entry.xpGained);
  }
  let total = 0;
  const points = window.map((date) => {
    const xp = xpByDate.get(date) ?? 0;
    total += xp;
    return { date, xp, accumulated: total };
  });
  return { total, points };
}

export function getActivityStreak(tasks: TaskBlock[], habits: Habit[], today: string): number {
  const marks = new Set<string>();
  tasks.forEach((task) => { const completed = completionDate(task); if (completed) marks.add(completed); });
  habits.forEach((habit) => { [...habit.completedDates, ...(habit.minimumDates ?? [])].forEach((day) => marks.add(day)); });
  let cursor = marks.has(today) ? today : addDaysISO(today, -1);
  let days = 0;
  while (marks.has(cursor) && days < marks.size) {
    days += 1;
    cursor = addDaysISO(cursor, -1);
  }
  return days;
}

export function getHabitReward(habit: Habit, mark: HabitMark): number {
  const full = habit.xpReward > 0 ? habit.xpReward : 25;
  return mark === 'full' ? full : Math.max(1, Math.round(full / 4));
}

export function getSphereTime(spheres: LifeSphere[], tasks: TaskBlock[], days: string[]) {
  const dates = new Set(days);
  const windowDays = days.length;
  return spheres.map((sphere) => {
    const related = tasks.filter((task) => task.sphereId === sphere.id);
    const planned = related.filter((task) => getTaskPlacement(task) === 'day' && dates.has(task.date)).reduce((total, task) => total + task.durationMinutes, 0);
    const actual = sumFocusSeconds(related, dates);
    return { sphere, planned, actual, target: sphere.targetHoursPerWeek * 60 * windowDays / 7 };
  });
}

export const numberRu = new Intl.NumberFormat('ru-RU');

