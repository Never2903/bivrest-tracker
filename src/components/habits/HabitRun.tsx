import { useEffect, useId, useState } from 'react';
import { ArrowLeft, Check, Layers2, Pause, Play, Sparkles, Square } from 'lucide-react';
import type { Habit, HabitMark, HabitPlan, Skill } from '../../types/apex';
import { formatHabitCue } from '../../utils/behavior';
import { elapsedHabitSession, type HabitSession } from '../../utils/habitSession';
import { cancelHabitTimerNotification, scheduleHabitTimerNotification } from '../../utils/notifications';
import { GjIdentity, GjRule, GjSkillProgress, HabitIcon, RuneIcon } from './GjallarhornVisuals';

interface RunProps {
  habit: Habit & { plan: HabitPlan };
  session: HabitSession;
  skill?: Skill;
  skillGroup?: string;
  icon?: string;
  onBack: () => void;
  onToggle: () => void;
  onMinimum: () => void;
  onFinish: () => void;
  onCancel: () => void;
}

export function HabitRun({ habit, session, skill, skillGroup, icon, onBack, onToggle, onMinimum, onFinish, onCancel }: RunProps) {
  const [now, setNow] = useState(Date.now);
  const gradient = useId();
  const elapsed = elapsedHabitSession(session, now);
  const running = session.startedAt !== null && elapsed < session.duration;
  const ended = elapsed === session.duration;
  const seconds = Math.ceil((session.duration - elapsed) / 1000);
  const clock = [Math.floor(seconds / 60), seconds % 60].map((value) => String(value).padStart(2, '0')).join(':');
  const isMinimum = session.mode === 'minimum';
  const ratio = elapsed / session.duration;

  useEffect(() => {
    if (!running || session.startedAt === null) {
      void cancelHabitTimerNotification();
      return;
    }
    const endsAtMs = session.startedAt + Math.max(0, session.duration - session.played);
    void scheduleHabitTimerNotification(endsAtMs, habit.title);
    return () => {
      void cancelHabitTimerNotification();
    };
  }, [habit.title, running, session.duration, session.played, session.startedAt]);

  useEffect(() => {
    setNow(Date.now());
    if (!running) return;
    const update = () => setNow(Date.now());
    const tick = window.setInterval(update, 200);
    document.addEventListener('visibilitychange', update);
    return () => {
      window.clearInterval(tick);
      document.removeEventListener('visibilitychange', update);
    };
  }, [running, session]);

  return <div className="gj-run">
    <header className="gj-run-header">
      <button type="button" className="gj-back" onClick={onBack}><ArrowLeft size={22} aria-hidden="true" /> Привычки</button>
      <div className="gj-run-title">
        <RuneIcon><HabitIcon skill={skill} fallback={icon} /></RuneIcon>
        <div><h1 tabIndex={-1} data-gj-heading>{habit.title}</h1><p>{formatHabitCue(habit.plan.cue)}</p></div>
      </div>
    </header>
    <GjRule />
    <div className="gj-run-grid">
      <section className="gj-run-main" aria-label="Таймер привычки">
        <div className="gj-dial" data-running={running}>
          <svg viewBox="0 0 400 400" className="gj-dial-svg" aria-hidden="true">
            <defs><linearGradient id={gradient} x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stopColor="#e0faff" /><stop offset="100%" stopColor="#6acbf6" /></linearGradient></defs>
            <circle className="gj-dial-track" cx="200" cy="200" r="180" />
            <circle className="gj-dial-elapsed" cx="200" cy="200" r="180" pathLength="1" stroke={`url(#${gradient})`}
              strokeDasharray="1" strokeDashoffset={1 - Math.max(.001, ratio)} transform="rotate(-90 200 200)" />
          </svg>
          <div className="gj-dial-info">
            <HabitIcon skill={skill} fallback={icon} />
            <span className="gj-clock" role="timer" aria-label="Осталось времени">{clock}</span>
            <span className="gj-clock-label">{ended ? 'Время вышло' : running ? `Осталось из ${session.duration / 60_000} мин` : 'Таймер на паузе'}</span>
            <span className="gj-current-action">{isMinimum ? habit.plan.twoMinuteVersion : habit.plan.action ?? habit.title}</span>
          </div>
        </div>
        <div className="gj-run-actions">
          {!ended && <button type="button" className="gj-button gj-primary" onClick={onToggle}>
            {running ? <Pause fill="currentColor" aria-hidden="true" /> : <Play fill="currentColor" aria-hidden="true" />} {running ? 'Пауза' : 'Продолжить'}
          </button>}
          <button type="button" className={`gj-button${ended ? ' gj-primary' : ''}`} onClick={onFinish}>
            <Square size={19} fill="currentColor" aria-hidden="true" /> {isMinimum ? 'Отметить минимум' : 'Завершить'}
          </button>
        </div>
        {!isMinimum && <button type="button" className="gj-switch-min" onClick={onMinimum}>
          <Layers2 aria-hidden="true" /> <span>Перейти к минимуму</span><em>{habit.plan.twoMinuteVersion}</em>
        </button>}
        <button type="button" className="gj-text-button gj-cancel-run" onClick={onCancel}>Отменить сессию</button>
      </section>
      <aside className="gj-run-aside">
        <GjIdentity statement={habit.plan.identityStatement} />
        {skill && <><GjRule /><GjSkillProgress skill={skill} group={skillGroup} expanded /></>}
        {habit.plan.reward && <><GjRule /><section className="gj-reward-reminder">
          <RuneIcon tone="lilac"><Sparkles /></RuneIcon>
          <div><h2>После действия</h2><p>{habit.plan.reward}</p></div>
        </section></>}
      </aside>
    </div>
  </div>;
}

export interface CompletedHabit {
  habitId: string;
  date: string;
  title: string;
  identity: string;
  reward?: string;
  mark: HabitMark;
  previous: HabitMark | null;
}

export function HabitCompletion({ completion, onBack, onUndo }: { completion: CompletedHabit; onBack: () => void; onUndo: () => void }) {
  return <section className="gj-complete">
    <div className="gj-complete-sigil"><RuneIcon round tone="mint"><Check /></RuneIcon></div>
    <p>{completion.mark === 'minimum' ? 'Короткая версия записана' : 'Выполнение записано'}</p>
    <h1 data-gj-heading tabIndex={-1}>{completion.title}</h1>
    {completion.reward && <div className="gj-complete-reward"><RuneIcon round tone="lilac"><Sparkles /></RuneIcon><div><h2>Ваша награда</h2><p>{completion.reward}</p></div></div>}
    <GjIdentity statement={completion.identity} />
    <div className="gj-complete-actions"><button type="button" className="gj-button gj-primary" onClick={onBack}>К привычкам</button>
      <button type="button" className="gj-text-button" onClick={onUndo}>Отменить отметку</button></div>
  </section>;
}
