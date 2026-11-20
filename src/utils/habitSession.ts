import type { HabitMark } from '../types/apex';
import { isDay } from './behavior';

const SESSION_KEY = 'crown-habit-session';
const MINUTE = 60_000;

export interface HabitSession {
  habitId: string;
  date: string;
  mode: HabitMark;
  duration: number;
  played: number;
  startedAt: number | null;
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
    const raw = window.sessionStorage.getItem(SESSION_KEY);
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
    if (session) window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else window.sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // The timer still works in memory when storage is unavailable.
  }
}
