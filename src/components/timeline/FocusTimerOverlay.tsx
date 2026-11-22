import { useEffect, useRef, useState } from 'react';
import { Check, Maximize2, Minimize2, Pause, Play, Timer } from 'lucide-react';
import { useApexStore } from '../../store/useApexStore';
import type { TaskBlock } from '../../types/apex';
import { art } from '../skills/crownArt';
import { Dialog } from '../ui/Dialog';

const FOCUS_SESSION_KEY = 'crown-focus-session';

interface StoredFocusSession {
  taskId: string;
  startedAt: number | null;
  stored: number;
}

function readFocusSession(): StoredFocusSession | null {
  try {
    const raw = localStorage.getItem(FOCUS_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return null;
    const { taskId, startedAt, stored } = parsed as Record<string, unknown>;
    if (typeof taskId !== 'string' || !taskId) return null;
    if (startedAt !== null && (typeof startedAt !== 'number' || !Number.isFinite(startedAt))) return null;
    if (typeof stored !== 'number' || !Number.isFinite(stored) || stored < 0) return null;
    return { taskId, startedAt, stored };
  } catch {
    return null;
  }
}

function writeFocusSession(session: StoredFocusSession) {
  try {
    localStorage.setItem(FOCUS_SESSION_KEY, JSON.stringify(session));
  } catch { /* Storage full or blocked. */ }
}

function clearFocusSession() {
  try {
    localStorage.removeItem(FOCUS_SESSION_KEY);
  } catch { /* Storage blocked. */ }
}

function playFocusChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25];
    notes.forEach((freq, index) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = ctx.currentTime + index * 0.16;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.07, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.48);
    });
    window.setTimeout(() => { void ctx.close().catch(() => {}); }, 1200);
  } catch { /* Audio blocked or unsupported. */ }
}

export function FocusTimerOverlay() {
  const id = useApexStore((state) => state.activeFocusTaskId);
  const tasks = useApexStore((state) => state.tasks);
  const setActiveFocusTask = useApexStore((state) => state.setActiveFocusTask);
  const restored = useRef(false);

  useEffect(() => {
    if (restored.current || id) return;
    const saved = readFocusSession();
    if (!saved) {
      restored.current = true;
      return;
    }
    const target = tasks.find((item) => item.id === saved.taskId && !item.isCompleted);
    if (target) {
      restored.current = true;
      setActiveFocusTask(target.id);
    } else if (tasks.length > 0) {
      restored.current = true;
      clearFocusSession();
    }
  }, [id, setActiveFocusTask, tasks]);

  const task = tasks.find((item) => item.id === id);
  return task ? (
    <FocusTimer
      key={task.id}
      task={task}
      onClose={() => {
        clearFocusSession();
        setActiveFocusTask(null);
      }}
    />
  ) : null;
}

function FocusTimer({ task, onClose }: { task: TaskBlock; onClose: () => void }) {
  const log = useApexStore((state) => state.logFocusSession);
  const complete = useApexStore((state) => state.toggleTaskComplete);
  const budget = Math.max(60, task.durationMinutes * 60);
  const [initialSession] = useState<StoredFocusSession | null>(() => {
    const saved = readFocusSession();
    return saved?.taskId === task.id ? saved : null;
  });
  const [startedAt, setStartedAt] = useState<number | null>(() => initialSession?.startedAt ?? null);
  const [stored, setStored] = useState(() => initialSession?.stored ?? 0);
  const [now, setNow] = useState(() => Date.now());
  const [minimized, setMinimized] = useState(false);
  const finalized = useRef(false);
  const baseTitle = useRef(document.title);
  const elapsed = Math.min(budget, stored + (startedAt === null ? 0 : Math.floor(Math.max(0, now - startedAt) / 1000)));
  const ended = elapsed >= budget;
  const running = startedAt !== null && !ended;
  const remaining = budget - elapsed;
  const clock = [Math.floor(remaining / 60), remaining % 60].map((number) => String(number).padStart(2, '0')).join(':');
  const chimePlayed = useRef(ended);

  useEffect(() => {
    if (finalized.current) return;
    writeFocusSession({ taskId: task.id, startedAt, stored });
  }, [startedAt, stored, task.id]);

  useEffect(() => {
    if (!running) return;
    const update = () => setNow(Date.now());
    const interval = window.setInterval(update, 250);
    document.addEventListener('visibilitychange', update);
    return () => { window.clearInterval(interval); document.removeEventListener('visibilitychange', update); };
  }, [running]);

  useEffect(() => {
    const originalTitle = baseTitle.current;
    if (running) {
      document.title = `${clock} · ${task.title}`;
    } else {
      document.title = originalTitle;
    }
    return () => {
      document.title = originalTitle;
    };
  }, [clock, running, task.title]);

  useEffect(() => {
    if (!ended || chimePlayed.current) return;
    chimePlayed.current = true;
    playFocusChime();
    try {
      if ('Notification' in window && Notification.permission === 'granted') {
        new Notification('Крона · Время вышло', { body: task.title });
      }
    } catch { /* Notification unsupported. */ }
  }, [ended, task.title]);

  function currentSeconds() {
    return Math.min(budget, stored + (startedAt === null ? 0 : Math.floor(Math.max(0, Date.now() - startedAt) / 1000)));
  }

  function pauseOrStart() {
    if (running) { setStored(currentSeconds()); setStartedAt(null); }
    else {
      const stamp = Date.now();
      setNow(stamp);
      setStartedAt(stamp);
    }
  }

  function finish(markTask: boolean) {
    if (!finalized.current) {
      finalized.current = true;
      clearFocusSession();
      log(task.id, currentSeconds());
      if (markTask && !task.isCompleted) complete(task.id);
    }
    onClose();
  }

  if (minimized) {
    return (
      <aside
        className="apex-card fixed bottom-20 right-3 z-40 flex max-w-[calc(100vw-1.5rem)] items-center gap-2.5 px-3 py-2 shadow-lg sm:bottom-5 sm:right-5"
        aria-label="Свёрнутый таймер фокуса"
      >
        <Timer size={16} className={running ? 'brand-text shrink-0 animate-pulse' : 'subtle shrink-0'} aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold">{task.title}</p>
          <p className="secondary tabular text-xs">{ended ? 'Время вышло' : clock}</p>
        </div>
        {!ended && (
          <button
            type="button"
            className="action-icon"
            onClick={pauseOrStart}
            aria-label={running ? 'Пауза' : 'Продолжить'}
          >
            {running ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
          </button>
        )}
        <button
          type="button"
          className="action-icon action-quiet"
          onClick={() => setMinimized(false)}
          aria-label="Развернуть таймер"
        >
          <Maximize2 size={16} aria-hidden="true" />
        </button>
      </aside>
    );
  }

  return (
    <Dialog title="Время для одной задачи" eyebrow="Фокус" description={task.title} onClose={() => finish(false)}>
      <div className="py-3 text-center">
        <div className="atlas-timer-face" data-running={running}>
          <img src={art.ring} alt="" />
          <Timer size={20} aria-hidden="true" />
          <p className="atlas-timer-clock" role="timer" aria-label="Осталось времени">{clock}</p>
        </div>
        <p className="secondary text-sm" role="status">{ended ? 'Время вышло. Отметьте задачу, если она готова.' : running ? 'Таймер идёт' : elapsed ? 'Пауза' : 'Запустите таймер, когда будете готовы.'}</p>
        <div className="sample-bar mx-auto my-5 max-w-56" aria-hidden="true"><span className="progress-fill" style={{ width: `${elapsed * 100 / budget}%` }} /></div>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        {!ended && <button type="button" className="action action-primary" onClick={pauseOrStart} data-initial-focus>{running ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}{running ? 'Пауза' : elapsed ? 'Продолжить' : 'Начать'}</button>}
        {!task.isCompleted && <button type="button" className="action" onClick={() => finish(true)}><Check size={16} aria-hidden="true" /> Задача готова</button>}
        <button type="button" className="action action-quiet" onClick={() => setMinimized(true)}><Minimize2 size={16} aria-hidden="true" /> Свернуть</button>
        <button type="button" className="action action-quiet" onClick={() => finish(false)}>{elapsed ? 'Сохранить время и выйти' : 'Выйти'}</button>
      </div>
      <p className="secondary mt-4 text-center text-xs">Учитывается только время, когда таймер идёт. Сессия сохраняется при обновлении страницы.</p>
    </Dialog>
  );
}
