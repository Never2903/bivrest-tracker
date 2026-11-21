import { useState, type FormEvent } from 'react';
import { ChevronDown, MoonStar } from 'lucide-react';
import { useApexStore } from '../../store/useApexStore';
import type { OpenLoopDecision } from '../../types/apex';
import { isIntentionalTask } from '../../utils/behavior';
import { addDaysISO, formatDayWithWeekday } from '../../utils/date';
import { Dialog } from '../ui/Dialog';

export function ShutdownDialog({ date, onClose }: { date: string; onClose: () => void }) {
  const tasks = useApexStore((state) => state.tasks);
  const existing = useApexStore((state) => state.reflections[date]);
  const closeDay = useApexStore((state) => state.closeDay);
  const edit = useApexStore((state) => state.editDayReflection);
  const [win, setWin] = useState(existing?.win ?? '');
  const [next, setNext] = useState(existing?.nextStep ?? '');
  const [decisions, setDecisions] = useState<Record<string, OpenLoopDecision>>({});
  const [error, setError] = useState('');
  const unfinished = tasks.filter((task) => isIntentionalTask(task, date) && !task.isCompleted);
  const carrying = unfinished.filter((task) => decisions[task.id] === 'tomorrow').length;
  const completeCount = tasks.filter((task) => isIntentionalTask(task, date) && task.isCompleted).length;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (existing) { edit(date, win, next); onClose(); return; }
    const result = closeDay(date, Object.fromEntries(unfinished.map((task) => [task.id, decisions[task.id] ?? 'backlog'])), win, next);
    if (result.ok) onClose();
    else setError(result.error);
  }

  return (
    <Dialog title={existing ? 'Редактировать итог дня' : 'Закрытие дня'} eyebrow={formatDayWithWeekday(date)} className="today-shutdown" onClose={onClose}>
      <form onSubmit={submit}>
        <div className="today-shutdown-fields">
          <label className="field">
            <span className="today-reflection-label"><span className="today-raven today-raven-muninn" aria-hidden="true" /><span>Что получилось <small>Мунин · Память</small></span></span>
            <textarea className="control" value={win} onChange={(event) => setWin(event.target.value)} placeholder={completeCount ? 'Какой результат стоит запомнить?' : 'Даже небольшое действие'} maxLength={500} />
          </label>
          {!existing && (unfinished.length ? (
            <details className="inset disclosure today-task-decisions">
              <summary><span>Незавершённое · {unfinished.length}<small className="secondary block">{carrying ? `На завтра: ${carrying} · На потом: ${unfinished.length - carrying}` : 'Все задачи уйдут в список «На потом»'}</small></span><ChevronDown size={16} aria-hidden="true" /></summary>
              <div className="grid gap-2">
                {unfinished.map((task) => (
                  <label key={task.id} className="quiet-border grid items-center gap-2 border-t py-2 first:border-t-0 sm:grid-cols-[minmax(0,1fr)_9rem]">
                    <span className="row-title">{task.title}</span>
                    <select className="control" value={decisions[task.id] ?? 'backlog'} onChange={(event) => setDecisions({ ...decisions, [task.id]: event.target.value as OpenLoopDecision })}>
                      <option value="backlog">На потом</option><option value="tomorrow">На завтра</option>
                    </select>
                  </label>
                ))}
              </div>
            </details>
          ) : <p className="secondary text-sm">Открытых задач на сегодня нет.</p>)}
          <label className="field">
            <span className="today-reflection-label"><span className="today-raven today-raven-huginn" aria-hidden="true" /><span>Первый шаг на завтра <small>Хугин · Мысль</small></span></span>
            <small>{carrying ? `Что начнёте ${formatDayWithWeekday(addDaysISO(date, 1)).toLowerCase()}?` : 'Оставьте короткую подсказку, если она нужна.'}</small>
            <input className="control" value={next} onChange={(event) => setNext(event.target.value)} required={carrying > 0} placeholder="Например: открыть черновик" maxLength={240} />
          </label>
          {error && <p className="form-error text-sm" role="alert">{error}</p>}
        </div>
        <div className="today-shutdown-actions">
          <button type="button" className="action action-quiet" onClick={onClose}>Отмена</button>
          <button type="submit" className="action action-primary"><MoonStar size={16} aria-hidden="true" /> {existing ? 'Сохранить изменения' : 'Сохранить и закрыть'}</button>
        </div>
      </form>
    </Dialog>
  );
}
