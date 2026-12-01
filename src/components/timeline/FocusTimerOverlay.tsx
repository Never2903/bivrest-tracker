import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Coffee, Maximize2, Minimize2, Pause, Play, RotateCcw, Timer, Wind } from 'lucide-react';
import { useApexStore, type ActiveRestSession } from '../../store/useApexStore';
import type { TaskBlock } from '../../types/apex';
import {
  FOCUS_PRESETS,
  getBreakMinutes,
  getBreathingCue,
  getFocusPreset,
  getRecommendedRestActivity,
  getRestActivity,
  getWorkMinutes,
  isFocusPresetId,
  isRestActivityId,
  readPreferredFocusPreset,
  REST_ACTIVITIES,
  writePreferredFocusPreset,
  type FocusPresetId,
  type RestActivityId,
} from '../../utils/focusProtocols';
import { art } from '../skills/crownArt';
import { cancelFocusTimerNotification, scheduleFocusTimerNotification } from '../../utils/notifications';
import { Dialog } from '../ui/Dialog';
import './focusTimer.css';

const FOCUS_SESSION_KEY = 'crown-focus-session';

interface StoredFocusSession {
  taskId: string | null;
  phase: 'work' | 'break';
  preset: FocusPresetId;
  round: number;
  activityId: RestActivityId;
  durationSeconds: number;
  startedAt: number | null;
  stored: number;
  workLoggedForRound: boolean;
}

function readFocusSession(): StoredFocusSession | null {
  try {
    const raw = localStorage.getItem(FOCUS_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return null;
    const record = parsed as Record<string, unknown>;
    const taskId = record.taskId === null ? null : typeof record.taskId === 'string' && record.taskId ? record.taskId : undefined;
    if (taskId === undefined) return null;
    const phase = record.phase === 'break' ? 'break' : 'work';
    if (phase === 'work' && taskId === null) return null;
    const { startedAt, stored } = record;
    if (startedAt !== null && (typeof startedAt !== 'number' || !Number.isFinite(startedAt))) return null;
    if (typeof stored !== 'number' || !Number.isFinite(stored) || stored < 0) return null;
    const preset = isFocusPresetId(record.preset) ? record.preset : 'task';
    const round = typeof record.round === 'number' && Number.isInteger(record.round) && record.round >= 1 ? record.round : 1;
    const activityId = isRestActivityId(record.activityId) ? record.activityId : 'sigh';
    const durationSeconds =
      typeof record.durationSeconds === 'number' && Number.isFinite(record.durationSeconds) && record.durationSeconds > 0
        ? Math.round(record.durationSeconds)
        : 0;
    return {
      taskId,
      phase,
      preset,
      round,
      activityId,
      durationSeconds,
      startedAt,
      stored,
      workLoggedForRound: Boolean(record.workLoggedForRound),
    };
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

function playFocusChime(kind: 'work' | 'rest') {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const isRest = kind === 'rest';
    const notes = isRest ? [392, 493.88, 587.33] : [523.25, 659.25];
    const spacing = isRest ? 0.2 : 0.16;
    const attack = isRest ? 0.08 : 0.03;
    const peakGain = isRest ? 0.045 : 0.07;
    const release = isRest ? 0.95 : 0.45;
    notes.forEach((freq, index) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = ctx.currentTime + index * spacing;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(peakGain, start + attack);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + release);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + release + 0.05);
    });
    window.setTimeout(() => { void ctx.close().catch(() => {}); }, isRest ? 1800 : 1200);
  } catch { /* Audio blocked or unsupported. */ }
}

export function FocusTimerOverlay() {
  const id = useApexStore((state) => state.activeFocusTaskId);
  const restSession = useApexStore((state) => state.activeRestSession);
  const tasks = useApexStore((state) => state.tasks);
  const setActiveFocusTask = useApexStore((state) => state.setActiveFocusTask);
  const openRestTimer = useApexStore((state) => state.openRestTimer);
  const closeRestTimer = useApexStore((state) => state.closeRestTimer);
  const restored = useRef(false);

  useEffect(() => {
    if (restored.current || id || restSession) return;
    const saved = readFocusSession();
    if (!saved) {
      restored.current = true;
      return;
    }
    if (saved.taskId) {
      const target = tasks.find((item) => item.id === saved.taskId && !item.isCompleted);
      if (target) {
        restored.current = true;
        setActiveFocusTask(target.id);
      } else if (tasks.length > 0) {
        restored.current = true;
        clearFocusSession();
      }
      return;
    }
    if (saved.phase === 'break') {
      restored.current = true;
      openRestTimer(
        saved.activityId,
        saved.durationSeconds > 0 ? Math.max(1, Math.round(saved.durationSeconds / 60)) : undefined,
      );
      return;
    }
    restored.current = true;
    clearFocusSession();
  }, [id, openRestTimer, restSession, setActiveFocusTask, tasks]);

  const task = id ? tasks.find((item) => item.id === id) : undefined;
  if (!task && !restSession) return null;

  const timerKey = task
    ? `task:${task.id}`
    : `rest:${restSession?.activityId ?? 'nsdr'}:${restSession?.minutes ?? 'default'}`;

  return (
    <FocusTimer
      key={timerKey}
      task={task}
      initialRest={task ? null : restSession}
      onClose={() => {
        clearFocusSession();
        if (id) setActiveFocusTask(null);
        if (restSession) closeRestTimer();
      }}
    />
  );
}

function FocusTimer({
  task,
  initialRest,
  onClose,
}: {
  task?: TaskBlock;
  initialRest?: ActiveRestSession | null;
  onClose: () => void;
}) {
  const log = useApexStore((state) => state.logFocusSession);
  const complete = useApexStore((state) => state.toggleTaskComplete);
  const showNotice = useApexStore((state) => state.showNotice);

  const [initialSession] = useState<StoredFocusSession | null>(() => {
    const saved = readFocusSession();
    if (task) return saved?.taskId === task.id ? saved : null;
    return saved && saved.taskId === null && saved.phase === 'break' ? saved : null;
  });

  const [preset, setPreset] = useState<FocusPresetId>(() => initialSession?.preset ?? readPreferredFocusPreset());
  const [phase, setPhase] = useState<'work' | 'break'>(() => initialSession?.phase ?? (task ? 'work' : 'break'));
  const [round, setRound] = useState<number>(() => initialSession?.round ?? 1);
  const [activityId, setActivityId] = useState<RestActivityId>(
    () => initialSession?.activityId ?? initialRest?.activityId ?? 'nsdr',
  );
  const [durationSeconds, setDurationSeconds] = useState<number>(() => {
    if (initialSession && initialSession.durationSeconds > 0) return initialSession.durationSeconds;
    const startPhase = initialSession?.phase ?? (task ? 'work' : 'break');
    if (startPhase === 'work') {
      const startPreset = initialSession?.preset ?? readPreferredFocusPreset();
      return getWorkMinutes(startPreset, task?.durationMinutes) * 60;
    }
    const startActivity = getRestActivity(initialSession?.activityId ?? initialRest?.activityId ?? 'nsdr');
    return (initialRest?.minutes ?? startActivity.defaultMinutes) * 60;
  });
  const [startedAt, setStartedAt] = useState<number | null>(() => initialSession?.startedAt ?? null);
  const [stored, setStored] = useState(() => initialSession?.stored ?? 0);
  const [now, setNow] = useState(() => Date.now());
  const [minimized, setMinimized] = useState(false);
  const finalized = useRef(false);
  const roundLogged = useRef(Boolean(initialSession?.workLoggedForRound));
  const baseTitle = useRef(document.title);

  const budget = Math.max(60, durationSeconds);
  const elapsedMsExact = stored * 1000 + (startedAt === null ? 0 : Math.max(0, now - startedAt));
  const elapsedExactSeconds = Math.min(budget, elapsedMsExact / 1000);
  const elapsed = Math.min(budget, Math.floor(elapsedExactSeconds));
  const ended = elapsed >= budget;
  const running = startedAt !== null && !ended;
  const remaining = Math.max(0, budget - elapsed);
  const clock = [Math.floor(remaining / 60), remaining % 60].map((number) => String(number).padStart(2, '0')).join(':');
  const chimePlayed = useRef(ended);

  const presetObj = getFocusPreset(preset);
  const activity = getRestActivity(activityId);
  const recommendedBreakMin = getBreakMinutes(preset, round);
  const recommendedActivityId = getRecommendedRestActivity(recommendedBreakMin);
  const recommendedActivity = getRestActivity(recommendedActivityId);
  const breathingCue =
    phase === 'break' && activity.breathing && running
      ? getBreathingCue(activity.breathing.phases, elapsedExactSeconds)
      : null;

  const currentSeconds = useCallback(() => {
    return Math.min(
      budget,
      stored + (startedAt === null ? 0 : Math.floor(Math.max(0, Date.now() - startedAt) / 1000)),
    );
  }, [budget, startedAt, stored]);

  const commitCurrentWorkSeconds = useCallback((seconds: number) => {
    if (!task || roundLogged.current || seconds < 1) return;
    roundLogged.current = true;
    log(task.id, seconds);
    writeFocusSession({
      taskId: task.id,
      phase,
      preset,
      round,
      activityId,
      durationSeconds: budget,
      startedAt: null,
      stored: seconds,
      workLoggedForRound: true,
    });
  }, [activityId, budget, log, phase, preset, round, task]);

  useEffect(() => {
    if (finalized.current) return;
    writeFocusSession({
      taskId: task?.id ?? null,
      phase,
      preset,
      round,
      activityId,
      durationSeconds: budget,
      startedAt,
      stored,
      workLoggedForRound: roundLogged.current,
    });
  }, [activityId, budget, phase, preset, round, startedAt, stored, task?.id]);

  useEffect(() => {
    if (!running || startedAt === null) {
      void cancelFocusTimerNotification();
      return;
    }
    const endsAtMs = startedAt + Math.max(0, budget - stored) * 1000;
    const label = phase === 'break' ? activity.title : (task?.title ?? 'Фокус-сессия');
    void scheduleFocusTimerNotification(endsAtMs, phase, label);
    return () => {
      void cancelFocusTimerNotification();
    };
  }, [activity.title, budget, phase, running, startedAt, stored, task?.title]);

  useEffect(() => {
    if (!running) return;
    const update = () => setNow(Date.now());
    const interval = window.setInterval(update, 200);
    document.addEventListener('visibilitychange', update);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', update);
    };
  }, [running]);

  useEffect(() => {
    const originalTitle = baseTitle.current;
    if (running) {
      document.title = `${clock} · ${phase === 'break' ? activity.shortTitle : (task?.title ?? 'Фокус')}`;
    } else {
      document.title = originalTitle;
    }
    return () => {
      document.title = originalTitle;
    };
  }, [activity.shortTitle, clock, phase, running, task?.title]);

  useEffect(() => {
    if (!ended) return;
    if (phase === 'work') {
      commitCurrentWorkSeconds(budget);
    }
    if (chimePlayed.current) return;
    chimePlayed.current = true;
    playFocusChime(phase === 'break' ? 'rest' : 'work');
    try {
      if ('Notification' in window && Notification.permission === 'granted') {
        new Notification(
          phase === 'break' ? 'Крона · Перерыв завершён' : 'Крона · Время вышло',
          { body: phase === 'break' ? activity.title : (task?.title ?? 'Фокус-сессия') },
        );
      }
    } catch { /* Notification unsupported. */ }
  }, [activity.title, budget, commitCurrentWorkSeconds, ended, phase, task?.title]);

  function pauseOrStart() {
    if (running) {
      setStored(currentSeconds());
      setStartedAt(null);
      return;
    }
    const stamp = Date.now();
    setNow(stamp);
    setStartedAt(stamp);
  }

  function choosePreset(nextPreset: FocusPresetId) {
    if (phase !== 'work' || running || elapsed > 0) return;
    writePreferredFocusPreset(nextPreset);
    setPreset(nextPreset);
    setDurationSeconds(getWorkMinutes(nextPreset, task?.durationMinutes) * 60);
  }

  function switchToBreak(overrideMinutes?: number, overrideActivity?: RestActivityId) {
    if (phase === 'work') {
      commitCurrentWorkSeconds(currentSeconds());
    }
    const breakMinutes = overrideMinutes ?? getBreakMinutes(preset, round);
    const nextActivity = overrideActivity ?? getRecommendedRestActivity(breakMinutes);
    chimePlayed.current = false;
    setPhase('break');
    setActivityId(nextActivity);
    setDurationSeconds(breakMinutes * 60);
    setStored(0);
    setStartedAt(null);
  }

  function startNextWorkRound(incrementRound: boolean) {
    if (!task) return;
    if (incrementRound) {
      setRound((value) => value + 1);
    }
    roundLogged.current = false;
    chimePlayed.current = false;
    setPhase('work');
    setDurationSeconds(getWorkMinutes(preset, task.durationMinutes) * 60);
    setStored(0);
    setStartedAt(null);
  }

  function chooseRestActivity(nextId: RestActivityId) {
    if (running || elapsed > 0) return;
    setActivityId(nextId);
    setDurationSeconds(getRestActivity(nextId).defaultMinutes * 60);
  }

  function chooseRestDuration(minutes: number) {
    if (running || elapsed > 0) return;
    setDurationSeconds(minutes * 60);
  }

  function extendRest(minutes: number) {
    const stamp = Date.now();
    chimePlayed.current = false;
    setNow(stamp);
    setDurationSeconds(minutes * 60);
    setStored(0);
    setStartedAt(stamp);
  }

  function finish(markTask: boolean) {
    if (!finalized.current) {
      finalized.current = true;
      if (phase === 'work') {
        commitCurrentWorkSeconds(currentSeconds());
      }
      clearFocusSession();
      if (markTask && task && !task.isCompleted) {
        complete(task.id);
      } else if (!task && phase === 'break' && ended) {
        showNotice('Перерыв завершён');
      }
    }
    onClose();
  }

  if (minimized) {
    return (
      <aside
        className="apex-card fixed bottom-20 right-3 z-40 flex max-w-[calc(100vw-1.5rem)] items-center gap-2.5 px-3 py-2 shadow-lg sm:bottom-5 sm:right-5"
        aria-label={phase === 'break' ? 'Свёрнутый таймер отдыха' : 'Свёрнутый таймер фокуса'}
      >
        {phase === 'break' ? (
          <Wind size={16} className={running ? 'success-text shrink-0 animate-pulse' : 'subtle shrink-0'} aria-hidden="true" />
        ) : (
          <Timer size={16} className={running ? 'brand-text shrink-0 animate-pulse' : 'subtle shrink-0'} aria-hidden="true" />
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold">
            {phase === 'break' ? `Отдых · ${activity.shortTitle}` : (task?.title ?? 'Фокус')}
          </p>
          <p className="secondary tabular text-xs">
            {ended ? (phase === 'break' ? 'Отдых завершён' : 'Время вышло') : clock}
          </p>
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

  const dialogEyebrow =
    phase === 'break'
      ? (task ? `Перерыв · раунд ${round}` : 'Восстановление')
      : (preset === 'task' ? 'Фокус' : `Фокус · ${presetObj.label} · раунд ${round}`);
  const dialogTitle = phase === 'break' ? activity.title : 'Время для одной задачи';
  const dialogDescription = phase === 'break' ? (task ? `Задача: ${task.title}` : activity.summary) : task?.title;

  const statusText =
    phase === 'work' && ended
      ? 'Раунд завершён. Время фокуса сохранено — сделайте перерыв или завершите задачу.'
      : phase === 'break' && ended
        ? (task ? 'Перерыв завершён. Можно вернуться к задаче.' : 'Время отдыха вышло.')
        : running
          ? (phase === 'break' ? 'Время отдыха' : 'Таймер идёт')
          : elapsed > 0
            ? 'Пауза'
            : (phase === 'break' ? 'Выберите формат отдыха и запустите таймер.' : 'Запустите таймер, когда будете готовы.');

  const showExitButton = !(phase === 'break' && ended && !task);

  return (
    <Dialog title={dialogTitle} eyebrow={dialogEyebrow} description={dialogDescription} onClose={() => finish(false)}>
      {task && (
        <div className="segmented focus-phase-switch" role="group" aria-label="Режим таймера">
          <button
            type="button"
            aria-pressed={phase === 'work'}
            onClick={() => { if (phase !== 'work') startNextWorkRound(roundLogged.current); }}
          >
            Фокус
          </button>
          <button
            type="button"
            aria-pressed={phase === 'break'}
            onClick={() => { if (phase !== 'break') switchToBreak(); }}
          >
            Отдых
          </button>
        </div>
      )}

      {phase === 'work' && !running && elapsed === 0 && (
        <div className="focus-preset-block">
          <div className="focus-preset-row" role="group" aria-label="Ритм сессии">
            {FOCUS_PRESETS.map((item) => (
              <button
                key={item.id}
                type="button"
                className="focus-preset-btn"
                aria-pressed={preset === item.id}
                onClick={() => choosePreset(item.id)}
              >
                <span>{item.label}</span>
                <span className="focus-preset-meta">
                  {item.id === 'task' ? `${task?.durationMinutes ?? 25}м` : item.shortLabel}
                </span>
              </button>
            ))}
          </div>
          <p className="secondary text-center text-xs">{presetObj.hint}</p>
        </div>
      )}

      <div className="py-2 text-center">
        <div className="atlas-timer-face" data-running={running} data-phase={phase}>
          <img src={art.ring} alt="" />
          {phase === 'break' ? <Wind size={20} aria-hidden="true" /> : <Timer size={20} aria-hidden="true" />}
          <p className="atlas-timer-clock" role="timer" aria-label="Осталось времени">{clock}</p>
          {breathingCue && <p className="focus-breath-cue" aria-live="off">{breathingCue.label}</p>}
        </div>
        <p className="secondary text-sm" role="status">{statusText}</p>
        <div className="sample-bar mx-auto my-4 max-w-56" aria-hidden="true">
          <span
            className={phase === 'break' ? 'progress-fill focus-bar-rest' : 'progress-fill'}
            style={{ width: `${Math.min(100, elapsed * 100 / budget)}%` }}
          />
        </div>

        {phase === 'work' && ended && (
          <div className="focus-transition-card">
            <p><strong>Рекомендуемый отдых · {recommendedBreakMin} мин:</strong> {recommendedActivity.title}</p>
            <small>{recommendedActivity.summary}</small>
          </div>
        )}

        {phase === 'break' && !running && elapsed === 0 && (
          <div className="focus-rest-controls">
            <div className="focus-rest-chips" role="group" aria-label="Активность отдыха">
              {REST_ACTIVITIES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="focus-rest-chip"
                  aria-pressed={activityId === item.id}
                  onClick={() => chooseRestActivity(item.id)}
                >
                  {item.shortTitle}
                </button>
              ))}
            </div>
            {activity.durationOptions && (
              <div className="focus-duration-pills" role="group" aria-label="Длительность отдыха">
                {activity.durationOptions.map((minutes) => (
                  <button
                    key={minutes}
                    type="button"
                    className="focus-duration-pill"
                    aria-pressed={Math.round(budget / 60) === minutes}
                    onClick={() => chooseRestDuration(minutes)}
                  >
                    {minutes} мин
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {phase === 'break' && !ended && (
          <section className="focus-protocol-card" aria-label={activity.title}>
            <h3>{activity.title}</h3>
            <p className="focus-protocol-summary">{activity.summary}</p>
            <ol className="focus-protocol-steps">
              {activity.steps.map((step) => <li key={step}>{step}</li>)}
            </ol>
          </section>
        )}
      </div>

      <div className="mt-2 flex flex-wrap justify-center gap-2">
        {!ended && (
          <button type="button" className="action action-primary" onClick={pauseOrStart} data-initial-focus>
            {running ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
            {running ? 'Пауза' : elapsed ? 'Продолжить' : 'Начать'}
          </button>
        )}

        {phase === 'work' && ended && (
          <>
            <button
              type="button"
              className="action action-primary"
              onClick={() => switchToBreak(recommendedBreakMin, recommendedActivityId)}
            >
              <Coffee size={16} aria-hidden="true" /> Начать отдых · {recommendedBreakMin} мин
            </button>
            <button type="button" className="action" onClick={() => startNextWorkRound(true)}>
              <RotateCcw size={16} aria-hidden="true" /> Следующий раунд
            </button>
          </>
        )}

        {phase === 'break' && ended && task && (
          <button type="button" className="action action-primary" onClick={() => startNextWorkRound(true)}>
            <Play size={16} aria-hidden="true" /> Следующий раунд · {round + 1}
          </button>
        )}

        {phase === 'break' && ended && !task && (
          <>
            <button type="button" className="action" onClick={() => extendRest(5)}>
              <RotateCcw size={16} aria-hidden="true" /> Ещё 5 мин
            </button>
            <button type="button" className="action action-primary" onClick={() => finish(false)}>
              <Check size={16} aria-hidden="true" /> Готово
            </button>
          </>
        )}

        {task && !task.isCompleted && (
          <button type="button" className="action" onClick={() => finish(true)}>
            <Check size={16} aria-hidden="true" /> Задача готова
          </button>
        )}

        {!ended && (
          <button type="button" className="action action-quiet" onClick={() => setMinimized(true)}>
            <Minimize2 size={16} aria-hidden="true" /> Свернуть
          </button>
        )}

        {showExitButton && (
          <button type="button" className="action action-quiet" onClick={() => finish(false)}>
            {task && phase === 'work' && elapsed > 0 && !roundLogged.current ? 'Сохранить время и выйти' : 'Выйти'}
          </button>
        )}
      </div>

      <p className="secondary mt-4 text-center text-xs">
        {phase === 'break'
          ? 'Перерыв не попадает в рабочую статистику. Таймер сохраняется при обновлении страницы.'
          : 'Учитывается только чистое рабочее время. Сессия сохраняется при обновлении страницы.'}
      </p>
    </Dialog>
  );
}
