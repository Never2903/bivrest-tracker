import { useEffect, useRef, useState } from 'react';
import { Check, Pause, Play, Timer } from 'lucide-react';
import { useApexStore } from '../../store/useApexStore';
import type { TaskBlock } from '../../types/apex';
import { art } from '../skills/CrownVisuals';
import { Dialog } from '../ui/Dialog';

export function FocusTimerOverlay() {
  const id = useApexStore((state) => state.activeFocusTaskId);
  const task = useApexStore((state) => state.tasks.find((item) => item.id === id));
  const close = useApexStore((state) => state.setActiveFocusTask);
  return task ? <FocusTimer key={task.id} task={task} onClose={() => close(null)} /> : null;
}

function FocusTimer({ task, onClose }: { task: TaskBlock; onClose: () => void }) {
  const log = useApexStore((state) => state.logFocusSession);
  const complete = useApexStore((state) => state.toggleTaskComplete);
  const budget = Math.max(60, task.durationMinutes * 60);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [stored, setStored] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const finalized = useRef(false);
  const elapsed = Math.min(budget, stored + (startedAt === null ? 0 : Math.floor(Math.max(0, now - startedAt) / 1000)));
  const ended = elapsed >= budget;
  const running = startedAt !== null && !ended;
  const remaining = budget - elapsed;
  const clock = [Math.floor(remaining / 60), remaining % 60].map((number) => String(number).padStart(2, '0')).join(':');

  useEffect(() => {
    if (!running) return;
    const update = () => setNow(Date.now());
    const interval = window.setInterval(update, 250);
    document.addEventListener('visibilitychange', update);
    return () => { window.clearInterval(interval); document.removeEventListener('visibilitychange', update); };
  }, [running]);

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
      log(task.id, currentSeconds());
      if (markTask && !task.isCompleted) complete(task.id);
    }
    onClose();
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
        <button type="button" className="action action-quiet" onClick={() => finish(false)}>{elapsed ? 'Сохранить время и выйти' : 'Выйти'}</button>
      </div>
      <p className="secondary mt-4 text-center text-xs">Учитывается только время, когда таймер идёт. Окончание таймера само по себе не завершает задачу.</p>
    </Dialog>
  );
}
