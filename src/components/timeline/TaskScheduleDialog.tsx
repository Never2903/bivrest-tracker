import { useState, type FormEvent } from 'react';
import { Clock3, Save } from 'lucide-react';
import { useApexStore } from '../../store/useApexStore';
import type { Effort, TaskBlock } from '../../types/apex';
import { BACKLOG_REVIEW_AT, EFFORT_LABELS, findOpenSlot, formatShiftNotice, hasPrioritySpace, isInQueue } from '../../utils/behavior';
import { addDaysISO, getTodayISO } from '../../utils/date';
import { Dialog } from '../ui/Dialog';

export function TaskScheduleDialog({ task, defaultDate, startInPlan, onClose, onSaved }: { task: TaskBlock; defaultDate: string; startInPlan?: boolean; onClose: () => void; onSaved?: (placement: 'day' | 'backlog', date: string) => void }) {
  const today = getTodayISO();
  const tasks = useApexStore((state) => state.tasks);
  const reflections = useApexStore((state) => state.reflections);
  const spheres = useApexStore((state) => state.spheres);
  const skills = useApexStore((state) => state.skills);
  const edit = useApexStore((state) => state.editTask);
  const remove = useApexStore((state) => state.deleteTask);
  const queued = isInQueue(task, today);
  const startingDate = queued ? defaultDate : task.date >= today ? task.date : today;
  const [title, setTitle] = useState(task.title);
  const [placement, setPlacement] = useState<'day' | 'backlog'>(startInPlan || !queued ? 'day' : 'backlog');
  const [sphere, setSphere] = useState(task.sphereId);
  const [skill, setSkill] = useState(task.skillId ?? '');
  const [energy, setEnergy] = useState<Effort>(task.energy ?? 'medium');
  const [priority, setPriority] = useState(task.isBigThree);
  const [acknowledged, setAcknowledged] = useState(false);
  const [date, setDate] = useState(reflections[startingDate] ? addDaysISO(startingDate, 1) : startingDate);
  const [time, setTime] = useState(task.date === startingDate && startingDate >= today ? task.startTime ?? '' : '');
  const [minutes, setMinutes] = useState(String(task.durationMinutes));
  const [error, setError] = useState('');
  const [confirming, setConfirm] = useState(false);
  const reviewQueue = !task.isCompleted && placement === 'backlog' && !queued && tasks.filter((item) => isInQueue(item, today)).length >= BACKLOG_REVIEW_AT;
  const hasPriority = hasPrioritySpace(tasks, date, task.id);

  function submit(event: FormEvent) {
    event.preventDefault();
    const result = edit(task.id, { title, sphereId: sphere, skillId: skill || undefined, placement, energy, date, startTime: time || undefined, durationMinutes: Number(minutes), isBigThree: priority && hasPriority }, acknowledged);
    if (result.ok) {
      const shiftText = formatShiftNotice(result.shiftedCount, result.unscheduledCount);
      if (shiftText) useApexStore.getState().showNotice(shiftText);
      if (!task.isCompleted) onSaved?.(placement, date);
      onClose();
    }
    else setError(result.error);
  }

  return (
    <Dialog title="Редактировать задачу" description={task.isCompleted ? 'У завершённой записи можно уточнить название. Время и начисленный опыт не меняются.' : 'Уточните задачу или перенесите её — пересекающиеся задачи гибко сместятся. Записи таймера останутся.'} onClose={onClose}>
      <form className="grid gap-4" onSubmit={submit}>
        <label className="field">Название<input className="control" required maxLength={140} value={title} onChange={(event) => setTitle(event.target.value)} data-initial-focus /></label>
        {!task.isCompleted && <>
          <div className="segmented" role="group" aria-label="Расположение задачи">
            <button type="button" aria-pressed={placement === 'day'} onClick={() => setPlacement('day')}>В план</button>
            <button type="button" aria-pressed={placement === 'backlog'} onClick={() => setPlacement('backlog')}>На потом</button>
          </div>
          {placement === 'day' && <>
            <div className="grid grid-cols-2 gap-3">
              <label className="field">Дата<input type="date" className="control tabular" required min={today} value={date} onChange={(event) => setDate(event.target.value)} /></label>
              <label className="field">Время<input type="time" className="control tabular" value={time} onChange={(event) => setTime(event.target.value)} /></label>
            </div>
            <button type="button" className="action action-small justify-self-start" onClick={() => {
              const now = new Date();
              const slot = findOpenSlot(tasks.filter((item) => item.id !== task.id), date, Number(minutes), date === today ? Math.max(9 * 60, now.getHours() * 60 + now.getMinutes()) : 9 * 60);
              if (slot) { setTime(slot); setError(''); }
              else setError('Свободного интервала нет. Выберите другой день или оставьте время пустым.');
            }}><Clock3 size={15} aria-hidden="true" /> Найти свободный интервал</button>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-[var(--text)]" checked={priority && hasPriority} disabled={!hasPriority} onChange={(event) => setPriority(event.target.checked)} /> {hasPriority ? 'В приоритетах дня' : 'На этот день уже выбрано три приоритета'}</label>
          </>}
          <div className="grid grid-cols-2 gap-3">
            <label className="field">Длительность, мин<input type="number" className="control tabular" required min={5} max={480} value={minutes} onChange={(event) => setMinutes(event.target.value)} /></label>
            <label className="field">Нагрузка<select className="control" value={energy} onChange={(event) => setEnergy(event.target.value as Effort)}>{Object.entries(EFFORT_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
            <label className="field">Сфера<select className="control" value={sphere} onChange={(event) => { setSphere(event.target.value); setSkill(''); }}>{spheres.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
            <label className="field">Навык<select className="control" value={skill} onChange={(event) => setSkill(event.target.value)}><option value="">Без привязки</option>{skills.filter((item) => (!item.archived && item.sphereId === sphere) || item.id === skill).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          </div>
          {reviewQueue && <label className="inset flex items-start gap-2 p-3 text-xs"><input type="checkbox" className="mt-0.5 accent-[var(--text)]" checked={acknowledged} onChange={(event) => setAcknowledged(event.target.checked)} required /> Я проверил список на потом. Эту задачу стоит оставить.</label>}
        </>}
        {error && <p className="form-error text-sm" role="alert">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className="action action-quiet" onClick={onClose}>Отмена</button>
          <button type="submit" className="action action-primary" disabled={reviewQueue && !acknowledged}><Save size={16} aria-hidden="true" /> Сохранить изменения</button>
        </div>
        {!task.isCompleted && <div className="quiet-border border-t pt-2">
          {confirming ? <div className="flex flex-wrap items-center gap-2"><p className="secondary flex-1 text-xs">Задача и её история будут удалены.</p><button type="button" className="action action-small" onClick={() => setConfirm(false)}>Отмена</button><button type="button" className="action action-small action-danger" onClick={() => { remove(task.id); onClose(); }}>Подтвердить удаление</button></div> : <button type="button" className="action action-small action-quiet" onClick={() => setConfirm(true)}>Удалить задачу</button>}
        </div>}
      </form>
    </Dialog>
  );
}
