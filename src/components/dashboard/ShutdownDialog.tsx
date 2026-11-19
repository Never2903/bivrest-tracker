import { useState, type FormEvent } from 'react';
import { MoonStar } from 'lucide-react';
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
  const carrying = unfinished.some((task) => decisions[task.id] === 'tomorrow');
  const completeCount = tasks.filter((task) => isIntentionalTask(task, date) && task.isCompleted).length;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (existing) { edit(date, win, next); onClose(); return; }
    const result = closeDay(date, decisions, win, next);
    if (result.ok) onClose();
    else setError(result.error);
  }

  return (
    <Dialog title={existing ? 'Редактировать итог дня' : 'Закрытие дня'} eyebrow={formatDayWithWeekday(date)} description={existing ? 'Задачи останутся там, куда вы их перенесли.' : 'Сохраните итог и оставьте незавершённому конкретное место.'} onClose={onClose}>
      <form onSubmit={submit} className="grid gap-4">
        <label className="field">Что получилось <span className="secondary font-normal">Необязательно</span>
          <textarea className="control" value={win} onChange={(event) => setWin(event.target.value)} placeholder={completeCount ? 'Какой результат стоит запомнить?' : 'Даже небольшое действие'} maxLength={500} />
        </label>
        {!existing && (unfinished.length ? (
          <fieldset className="inset p-3">
            <legend className="px-1 text-sm font-medium">Незавершённое · {unfinished.length}</legend>
            <p className="secondary mb-2 text-xs">По умолчанию задачи уйдут в список на потом, а не в завтрашний фокус.</p>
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
          </fieldset>
        ) : <p className="secondary text-sm">Открытых задач на сегодня нет.</p>)}
        <label className="field">Первый шаг на завтра
          <small>{carrying ? `Что начнёте ${formatDayWithWeekday(addDaysISO(date, 1)).toLowerCase()}?` : 'Оставьте короткую подсказку, если она нужна.'}</small>
          <input className="control" value={next} onChange={(event) => setNext(event.target.value)} required={carrying} placeholder="Например: открыть черновик и записать один вопрос" maxLength={240} />
        </label>
        {error && <p className="form-error text-sm" role="alert">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className="action action-quiet" onClick={onClose}>Отмена</button>
          <button type="submit" className="action action-primary"><MoonStar size={16} aria-hidden="true" /> {existing ? 'Сохранить изменения' : 'Сохранить и закрыть'}</button>
        </div>
      </form>
    </Dialog>
  );
}
