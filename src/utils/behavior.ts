import type { DailyReflection, Effort, Habit, HabitCue, HabitMark, HabitPlan, HabitWindow, OpenLoopDecision, TaskBlock } from '../types/apex.ts';
import { addDaysISO, formatLocalISO, getLastNDays, minutesToTime, parseLocalDate, timeToMinutes } from './date.ts';

export const MAX_ACTIVE_HABITS = 3;
export const MAX_DAILY_PRIORITIES = 3;
export const BACKLOG_REVIEW_AT = 8;
export const EFFORT_LABELS: Record<Effort, string> = { low: 'Лёгкая', medium: 'Обычная', high: 'Высокая' };
export const ALL_DAYS = [1, 2, 3, 4, 5, 6, 0];
export const DAY_START = 6 * 60;
export const DAY_END = 24 * 60;

export type HabitDayState = 'off' | 'pending' | 'missed' | HabitMark;
export type ActionResult =
  | { ok: true; shiftedCount?: number; unscheduledCount?: number }
  | { ok: false; error: string };

export function isDay(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && formatLocalISO(parseLocalDate(value)) === value;
}

export function isEffort(value: unknown): value is Effort {
  return value === 'low' || value === 'medium' || value === 'high';
}

export function habitPlanError(plan: HabitPlan): string | null {
  if (!plan.identityStatement.trim()) return 'Запишите, каким человеком вы хотите становиться.';
  if (!plan.twoMinuteVersion.trim()) return 'Опишите действие, которое займёт не больше двух минут.';
  if (plan.cue.kind === 'anchor' ? !plan.cue.trigger.trim() : !/^([01]\d|2[0-3]):[0-5]\d$/.test(plan.cue.time) || !plan.cue.location.trim()) {
    return 'Укажите привычное действие или время и место.';
  }
  if (!Number.isInteger(plan.expectedMinutes) || plan.expectedMinutes < 1 || plan.expectedMinutes > 180 || !isEffort(plan.energy)) {
    return 'Укажите длительность от 1 до 180 минут и оцените усилие.';
  }
  if (!plan.weekdays.length || !plan.weekdays.every((day) => ALL_DAYS.includes(day))) return 'Выберите хотя бы один день недели.';
  return null;
}

export function isHabitActive(habit: Habit): boolean {
  return Boolean(habit.plan && habit.windows?.some((window) => !window.endsBefore));
}

export function hasHabitSpace(habits: Habit[], exceptId?: string): boolean {
  return habits.filter((habit) => habit.id !== exceptId && isHabitActive(habit)).length < MAX_ACTIVE_HABITS;
}

export function getHabitMark(habit: Habit, date: string): HabitMark | null {
  if (habit.completedDates.includes(date)) return 'full';
  return habit.minimumDates?.includes(date) ? 'minimum' : null;
}

export function formatHabitCue(cue: HabitCue): string {
  if (cue.kind === 'time') return `${cue.time} · ${cue.location.trim()}`;
  const anchor = cue.trigger.trim().replace(/^после\s+/i, '');
  return `После ${anchor}`;
}

export function windowOn(windows: HabitWindow[], date: string): HabitWindow | undefined {
  return windows.find((window) => window.startsOn <= date && (!window.endsBefore || date < window.endsBefore));
}

export function isHabitDue(habit: Habit, date: string): boolean {
  return windowOn(habit.windows ?? [], date)?.weekdays.includes(parseLocalDate(date).getDay()) ?? false;
}

export function pauseHabitWindows(habit: Habit, date: string): HabitWindow[] {
  const cutoff = getHabitMark(habit, date) ? addDaysISO(date, 1) : date;
  return (habit.windows ?? []).filter((window) => window.startsOn < cutoff).map((window) => (
    !window.endsBefore || window.endsBefore > cutoff ? { ...window, endsBefore: cutoff } : window
  ));
}

export function openHabitWindow(habit: Habit, date: string, weekdays: number[]): HabitWindow[] {
  const windows = habit.windows ?? [];
  const last = windows[windows.length - 1];
  const startsOn = last?.endsBefore && last.endsBefore > date ? last.endsBefore : date;
  return [...windows, { startsOn, weekdays }];
}

export function replaceHabitSchedule(habit: Habit, date: string, weekdays: number[]): HabitWindow[] {
  const windows = habit.windows ?? [];
  const current = windows[windows.length - 1];
  if (!current || current.endsBefore || (current.weekdays.length === weekdays.length && weekdays.every((day) => current.weekdays.includes(day)))) return windows;
  const cutoff = addDaysISO(date, 1);
  return [
    ...windows.filter((window) => window.startsOn < cutoff).map((window) => window.endsBefore ? window : { ...window, endsBefore: cutoff }),
    { startsOn: cutoff, weekdays },
  ];
}

function previousOpportunity(habit: Habit, date: string): string | null {
  const windows = habit.windows ?? [];
  const todayWindow = windowOn(windows, date);
  if (!todayWindow) return null;
  let cursor = addDaysISO(date, -1);
  let index = windows.indexOf(todayWindow);
  while (index >= 0) {
    const window = windows[index];
    for (let offset = 0; offset < 7 && cursor >= window.startsOn; offset += 1, cursor = addDaysISO(cursor, -1)) {
      if (window.weekdays.includes(parseLocalDate(cursor).getDay())) return cursor;
    }
    if (index === 0 || windows[index - 1].endsBefore !== window.startsOn) break;
    cursor = addDaysISO(window.startsOn, -1);
    index -= 1;
  }
  return null;
}

export function isRecoveryOpportunity(habit: Habit, date: string): boolean {
  if (!isHabitDue(habit, date)) return false;
  const previous = previousOpportunity(habit, date);
  return previous !== null && !getHabitMark(habit, previous);
}

export function getHabitTodayState(habit: Habit, date: string): 'off' | 'ready' | 'recovery' | HabitMark {
  if (!isHabitDue(habit, date)) return 'off';
  return getHabitMark(habit, date) ?? (isRecoveryOpportunity(habit, date) ? 'recovery' : 'ready');
}

export function getNextPlannedHabit(habits: Habit[], date: string): (Habit & { plan: HabitPlan }) | undefined {
  const ready = habits.filter((habit): habit is Habit & { plan: HabitPlan } =>
    Boolean(habit.plan) && isHabitDue(habit, date) && !getHabitMark(habit, date));
  return ready.find((habit) => isRecoveryOpportunity(habit, date)) ?? ready[0];
}

export function getHabitTrajectory(habits: Habit[], today: string, days = 30, end = today) {
  let full = 0;
  let minimum = 0;
  let missed = 0;
  let recoveryChances = 0;
  let recovered = 0;
  const points = getLastNDays(days, end).map((date) => {
    const states = habits.map((habit): HabitDayState => {
      const due = isHabitDue(habit, date);
      if (!due || date > today) return 'off';
      const mark = getHabitMark(habit, date);
      if (!mark && date === today) return 'pending';
      if (isRecoveryOpportunity(habit, date)) {
        recoveryChances += 1;
        if (mark) recovered += 1;
      }
      if (mark === 'full') full += 1;
      else if (mark === 'minimum') minimum += 1;
      else missed += 1;
      return mark ?? 'missed';
    });
    const logged = states.filter((state) => state === 'full' || state === 'minimum').length;
    const observed = logged + states.filter((state) => state === 'missed').length;
    return { date, logged, observed, pending: states.includes('pending'), states };
  });
  const completed = full + minimum;
  const opportunities = completed + missed;
  return {
    points, full, minimum, completed, opportunities, recovered, recoveryChances,
    consistencyRate: opportunities ? Math.round(completed * 100 / opportunities) : null,
    recoveryRate: recoveryChances ? Math.round(recovered * 100 / recoveryChances) : null,
  };
}

export function getTaskPlacement(task: TaskBlock): 'day' | 'backlog' {
  return task.placement ?? (task.startTime || task.isBigThree || task.isCompleted ? 'day' : 'backlog');
}

export function isIntentionalTask(task: TaskBlock, date: string): boolean {
  return task.date === date && getTaskPlacement(task) === 'day';
}

export function isInQueue(task: TaskBlock, today: string): boolean {
  return !task.isCompleted && (getTaskPlacement(task) === 'backlog' || task.date < today);
}

export function hasPrioritySpace(tasks: TaskBlock[], date: string, exceptId?: string): boolean {
  return tasks.filter((task) => task.id !== exceptId && task.isBigThree && isIntentionalTask(task, date)).length < MAX_DAILY_PRIORITIES;
}

export function enforcePriorityCap(tasks: TaskBlock[]): TaskBlock[] {
  const counts = new Map<string, number>();
  return tasks.map((task) => {
    if (!task.isBigThree || getTaskPlacement(task) !== 'day') return task.isBigThree ? { ...task, isBigThree: false } : task;
    const count = counts.get(task.date) ?? 0;
    if (count >= MAX_DAILY_PRIORITIES) return { ...task, isBigThree: false };
    counts.set(task.date, count + 1);
    return task;
  });
}

export function completionDate(task: TaskBlock): string | undefined {
  return task.isCompleted ? task.completedOn ?? task.date : undefined;
}

export function findOpenSlot(tasks: TaskBlock[], date: string, duration: number, earliest = 9 * 60): string | null {
  if (taskTimeError(tasks, date, undefined, duration) || !Number.isFinite(earliest)) return null;
  for (let minutes = Math.max(DAY_START, Math.ceil(earliest / 15) * 15); minutes + duration <= DAY_END; minutes += 15) {
    const time = minutesToTime(minutes);
    if (!taskTimeError(tasks, date, time, duration)) return time;
  }
  return null;
}

export function taskTimeError(tasks: TaskBlock[], date: string, time: string | undefined, duration: number, exceptId?: string): string | null {
  if (!isDay(date) || !Number.isInteger(duration) || duration < 5 || duration > 480) return 'Укажите дату и длительность от 5 до 480 минут.';
  if (!time) return null;
  const start = timeToMinutes(time);
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time) || start < DAY_START || start + duration > DAY_END) return 'Блок должен целиком помещаться между 06:00 и 24:00.';
  if (tasks.some((task) => {
    if (task.id === exceptId || !task.startTime || !isIntentionalTask(task, date)) return false;
    const taskStart = timeToMinutes(task.startTime);
    return start < taskStart + task.durationMinutes && start + duration > taskStart;
  })) return 'Это время уже занято. Выберите свободный интервал.';
  return null;
}

interface TimeInterval {
  start: number;
  end: number;
}

function insertIntervalSorted(intervals: TimeInterval[], item: TimeInterval): void {
  let idx = intervals.length;
  for (let i = 0; i < intervals.length; i += 1) {
    if (item.start < intervals[i].start) {
      idx = i;
      break;
    }
  }
  intervals.splice(idx, 0, item);
}

function earliestFit(desiredStart: number, duration: number, occupied: TimeInterval[]): number | null {
  let cursor = Math.max(DAY_START, desiredStart);
  for (const interval of occupied) {
    if (cursor + duration <= interval.start) break;
    if (cursor < interval.end && cursor + duration > interval.start) {
      cursor = Math.max(cursor, interval.end);
    }
  }
  return cursor + duration <= DAY_END ? cursor : null;
}

export function resolveFlexibleDaySchedule(
  tasks: TaskBlock[],
  date: string,
  target: { id?: string; startTime: string; durationMinutes: number },
):
  | { ok: true; shifted: Map<string, string | undefined>; shiftedCount: number; unscheduledCount: number }
  | { ok: false; error: string } {
  if (!isDay(date) || !Number.isInteger(target.durationMinutes) || target.durationMinutes < 5 || target.durationMinutes > 480) {
    return { ok: false, error: 'Укажите дату и длительность от 5 до 480 минут.' };
  }
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(target.startTime)) {
    return { ok: false, error: 'Блок должен целиком помещаться между 06:00 и 24:00.' };
  }
  const targetStart = timeToMinutes(target.startTime);
  const targetEnd = targetStart + target.durationMinutes;
  if (targetStart < DAY_START || targetEnd > DAY_END) {
    return { ok: false, error: 'Блок должен целиком помещаться между 06:00 и 24:00.' };
  }

  const dayScheduled = tasks
    .map((task, index) => ({ task, index }))
    .filter(({ task }) => task.id !== target.id && Boolean(task.startTime) && isIntentionalTask(task, date));

  const completedIntervals: TimeInterval[] = [];
  const movable: Array<{ task: TaskBlock; index: number; start: number }> = [];

  for (const entry of dayScheduled) {
    const start = timeToMinutes(entry.task.startTime!);
    const end = start + entry.task.durationMinutes;
    if (entry.task.isCompleted) {
      if (targetStart < end && targetEnd > start) {
        return { ok: false, error: 'Это время занято завершённой задачей.' };
      }
      insertIntervalSorted(completedIntervals, { start, end });
    } else {
      movable.push({ task: entry.task, index: entry.index, start });
    }
  }

  const occupied: TimeInterval[] = [...completedIntervals];
  insertIntervalSorted(occupied, { start: targetStart, end: targetEnd });

  movable.sort((a, b) => a.start - b.start || a.index - b.index);

  const shifted = new Map<string, string | undefined>();
  let shiftedCount = 0;
  let unscheduledCount = 0;

  for (const item of movable) {
    const placed = earliestFit(item.start, item.task.durationMinutes, occupied);
    if (placed === null) {
      shifted.set(item.task.id, undefined);
      unscheduledCount += 1;
    } else {
      insertIntervalSorted(occupied, { start: placed, end: placed + item.task.durationMinutes });
      if (placed !== item.start) {
        shifted.set(item.task.id, minutesToTime(placed));
        shiftedCount += 1;
      }
    }
  }

  return { ok: true, shifted, shiftedCount, unscheduledCount };
}

export function applyFlexibleShift(tasks: TaskBlock[], shifted: Map<string, string | undefined>): TaskBlock[] {
  if (!shifted.size) return tasks;
  return tasks.map((task) => (shifted.has(task.id) ? { ...task, startTime: shifted.get(task.id) } : task));
}

export function formatShiftNotice(shiftedCount = 0, unscheduledCount = 0): string | null {
  if (shiftedCount > 0 && unscheduledCount > 0) {
    return `Сдвинуто задач: ${shiftedCount} · в гибкое время: ${unscheduledCount}`;
  }
  if (shiftedCount > 0) {
    return `Сдвинуто задач по времени: ${shiftedCount}`;
  }
  if (unscheduledCount > 0) {
    return `Переведено в гибкое время дня: ${unscheduledCount}`;
  }
  return null;
}

export function sumFocusSeconds(tasks: TaskBlock[], dates: Set<string>): number {
  return tasks.reduce((sum, task) => sum + (task.focusSessions ?? []).reduce((seconds, session) => (
    dates.has(session.date) ? seconds + session.seconds : seconds
  ), 0), 0);
}

export function formatFocus(seconds: number): string {
  if (!seconds) return '—';
  const minutes = Math.floor(seconds / 60);
  if (!minutes) return '< 1 мин';
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return hours ? `${hours} ч${rest ? ` ${rest} мин` : ''}` : `${minutes} мин`;
}

export function getPlanningHistory(tasks: TaskBlock[], first: string, last: string, today: string) {
  let total = 0;
  let completed = 0;
  let plannedMinutes = 0;
  for (const task of tasks) {
    const doneOn = completionDate(task);
    if (getTaskPlacement(task) === 'day' && first <= task.date && task.date <= last && (task.date < today || (doneOn && doneOn <= today))) {
      total += 1;
      plannedMinutes += task.durationMinutes;
      if (doneOn && doneOn <= task.date) completed += 1;
    }
    for (const snapshot of task.deferredPlans ?? []) {
      if (snapshot.date >= first && snapshot.date <= last && snapshot.date < today && !isIntentionalTask(task, snapshot.date)) {
        total += 1;
        plannedMinutes += snapshot.durationMinutes;
      }
    }
  }
  return { total, completed, plannedMinutes, rate: total ? Math.round(completed * 100 / total) : null };
}

export function moveTask(task: TaskBlock, date: string, placement: 'day' | 'backlog', startTime?: string, preservePlan = false): TaskBlock {
  const leavingDay = getTaskPlacement(task) === 'day' && (task.date !== date || placement === 'backlog');
  const deferredPlans = (task.deferredPlans ?? []).filter((snapshot) => placement !== 'day' || snapshot.date !== date);
  if (preservePlan && leavingDay && !deferredPlans.some((snapshot) => snapshot.date === task.date)) {
    deferredPlans.push({ date: task.date, durationMinutes: task.durationMinutes });
  }
  return { ...task, date, placement, startTime: placement === 'day' ? startTime : undefined, isBigThree: placement === 'day' && task.isBigThree, deferredPlans };
}

export function resolveDay(tasks: TaskBlock[], date: string, decisions: Record<string, OpenLoopDecision>, win: string, nextStep: string, closedAt: string): { tasks: TaskBlock[]; reflection: DailyReflection } {
  const tomorrow = addDaysISO(date, 1);
  let movedToTomorrow = 0;
  let movedToBacklog = 0;
  const nextTasks = tasks.map((task) => {
    if (task.isCompleted || !isIntentionalTask(task, date)) return task;
    if (decisions[task.id] === 'tomorrow') {
      movedToTomorrow += 1;
      return { ...moveTask(task, tomorrow, 'day', undefined, true), isBigThree: false };
    }
    movedToBacklog += 1;
    return moveTask(task, date, 'backlog', undefined, true);
  });
  return { tasks: nextTasks, reflection: { date, win: win.trim(), nextStep: nextStep.trim(), closedAt, movedToTomorrow, movedToBacklog } };
}
