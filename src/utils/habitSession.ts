import type { DailyReflection, Habit, HabitMark, HabitPlan } from '../types/apex';
import { getHabitMark, isDay, isHabitDue } from './behavior';
import { addDaysISO } from './date';

const SESSION_KEY = 'crown-habit-session';
const MINUTE = 60_000;
let sessionKey = SESSION_KEY;

export function setHabitSessionScope(scope: string) {
  sessionKey = scope ? `${SESSION_KEY}:${scope}` : SESSION_KEY;
}

export interface HabitSession {
  habitId: string;
  date: string;
  mode: HabitMark;
  duration: number;
  played: number;
  startedAt: number | null;
}

export function getHabitSessionTarget(session: HabitSession | null, today: string, habits: Habit[], reflections: Record<string, DailyReflection>) {
  if (!session || session.date < addDaysISO(today, -1) || session.date > today || reflections[session.date]) return undefined;
  return habits.find((habit): habit is Habit & { plan: HabitPlan } =>
    Boolean(habit.plan) && habit.id === session.habitId && isHabitDue(habit, session.date) && getHabitMark(habit, session.date) !== 'full');
}

export function startHabitSession(habitId: string, date: string, mode: HabitMark, minutes: number, now: number): HabitSession {
  return { habitId, date, mode, duration: (mode === 'minimum' ? Math.min(2, minutes) : minutes) * MINUTE, played: 0, startedAt: now };
}

export function elapsedHabitSession(session: HabitSession, now: number): number {
  const running = session.startedAt === null ? 0 : Math.max(0, now - session.startedAt);
  return Math.min(session.duration, session.played + running);
}

export function toggleHabitSession(session: HabitSession, now: number): HabitSession {
  const played = elapsedHabitSession(session, now);
  if (played >= session.duration) return { ...session, played, startedAt: null };
  return { ...session, played, startedAt: session.startedAt === null ? now : null };
}

export function readHabitSession(): HabitSession | null {
  try {
    const raw = window.sessionStorage.getItem(sessionKey);
    if (!raw) return null;
    const data = JSON.parse(raw) as Partial<HabitSession> | null;
    if (!data || typeof data.habitId !== 'string' || !isDay(data.date) || (data.mode !== 'full' && data.mode !== 'minimum')) return null;
    const { duration, played, startedAt } = data;
    if (typeof duration !== 'number' || !Number.isInteger(duration) || duration < MINUTE || duration > (data.mode === 'minimum' ? 2 : 180) * MINUTE) return null;
    if (typeof played !== 'number' || !Number.isFinite(played) || played < 0 || played > duration) return null;
    if (startedAt !== null && (typeof startedAt !== 'number' || !Number.isFinite(startedAt) || startedAt < 0)) return null;
    return { habitId: data.habitId, date: data.date, mode: data.mode, duration, played, startedAt };
  } catch {
    return null;
  }
}

export function writeHabitSession(session: HabitSession | null) {
  try {
    if (session) window.sessionStorage.setItem(sessionKey, JSON.stringify(session));
    else window.sessionStorage.removeItem(sessionKey);
  } catch {
    // The timer still works in memory when storage is unavailable.
  }
}
