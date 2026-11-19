import { useState, type FormEvent } from 'react';
import { CalendarDays, ChevronDown, Clock3 } from 'lucide-react';
import { useApexStore } from '../../store/useApexStore';
import type { Effort, SkillDraft, SphereId, TaskBlock } from '../../types/apex';
import { BACKLOG_REVIEW_AT, EFFORT_LABELS, findOpenSlot, getPlanningHistory, hasPrioritySpace, isInQueue, sumFocusSeconds, formatFocus } from '../../utils/behavior';
import { addDaysISO, formatDurationRu, getTodayISO } from '../../utils/date';
import { Dialog } from '../ui/Dialog';

interface TaskFormProps {
  defaultDate?: string;
  defaultStartTime?: string;
  defaultSphereId?: SphereId;
  linkedSkill?: SkillDraft;
  defaultTitle?: string;
  defaultDurationMinutes?: number;
  defaultPriority?: boolean;
  defaultPlacement?: 'day' | 'backlog';
  heading?: string;
  onClose: () => void;
  onCreated?: (task: TaskBlock) => void;
}

const durations = [15, 25, 30, 45, 60, 90];

export function CreateTaskModal({
  defaultDate, defaultStartTime = '', defaultSphereId, linkedSkill, defaultTitle = '',
  defaultDurationMinutes = 30, defaultPriority = false, defaultPlacement = 'day', heading = 'Новая задача', onClose, onCreated,
}: TaskFormProps) {
  const today = getTodayISO();
  const tasks = useApexStore((state) => state.tasks);
  const spheres = useApexStore((state) => state.spheres);
  const skills = useApexStore((state) => state.skills);
  const reflections = useApexStore((state) => state.reflections);
  const addTask = useApexStore((state) => state.addTask);
  const initialDate = defaultDate && defaultDate >= today ? defaultDate : today;
  const initialSphere = defaultSphereId ?? spheres[0]?.id ?? '';
  const [title, setTitle] = useState(defaultTitle);
  const [sphere, setSphere] = useState(initialSphere);
  const [skillId, setSkillId] = useState(skills.find((skill) => !skill.archived && skill.sphereId === initialSphere)?.id ?? '');
  const [minutes, setMinutes] = useState(String(defaultDurationMinutes));
  const [energy, setEnergy] = useState<Effort>('medium');
  const [date, setDate] = useState(reflections[initialDate] ? addDaysISO(initialDate, 1) : initialDate);
  const [time, setTime] = useState(defaultStartTime);
  const [priority, setPriority] = useState(defaultPriority);
  const [placement, setPlacement] = useState(defaultPlacement);
  const [acknowledged, setAcknowledged] = useState(false);
  const [error, setError] = useState('');
  const queueCount = tasks.filter((task) => isInQueue(task, today)).length;
  const reviewQueue = placement === 'backlog' && queueCount >= BACKLOG_REVIEW_AT;
  const history = getPlanningHistory(tasks, addDaysISO(today, -29), today, today);
  const hasPriority = hasPrioritySpace(tasks, date);

  function submit(event: FormEvent) {
    event.preventDefault();
    const result = addTask({ title, sphereId: sphere, skillId: linkedSkill?.id ?? (skillId || undefined), durationMinutes: Number(minutes), energy, placement, date: placement === 'day' ? date : today, startTime: placement === 'day' ? time : undefined, isBigThree: priority && placement === 'day' }, acknowledged, linkedSkill);
    if (!result.ok) { setError(result.error); return; }
    onCreated?.(result.task);
    onClose();
  }

  return (
    <Dialog title={heading} description="Сделайте первый шаг конкретным: сколько времени и усилий он займёт?" onClose={onClose}>
      <form className="grid gap-4" onSubmit={submit}>
        <label className="field">Название<input className="control" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={140} placeholder="Например: написать первый абзац" required data-initial-focus /></label>
        <div className="segmented" role="group" aria-label="Куда добавить">
          <button type="button" aria-pressed={placement === 'day'} onClick={() => { setPlacement('day'); setError(''); }}>В план</button>
          <button type="button" aria-pressed={placement === 'backlog'} onClick={() => { setPlacement('backlog'); setError(''); }}>На потом</button>
        </div>
        {placement === 'day' && (
          <div className="grid gap-2">
            <div className="grid grid-cols-2 gap-3">
              <label className="field">Дата<input className="control tabular" type="date" min={today} required value={date} onChange={(event) => { setDate(event.target.value); if (!hasPrioritySpace(tasks, event.target.value)) setPriority(false); }} /></label>
              <label className="field">Время <span className="secondary font-normal">Необязательно</span><input className="control tabular" type="time" value={time} onChange={(event) => setTime(event.target.value)} /></label>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-1">
              <p className="secondary text-xs">Без времени задача останется в гибком плане дня.</p>
              <button type="button" className="action action-quiet action-small" onClick={() => {
                const now = new Date();
                const earliest = date === today ? Math.max(9 * 60, now.getHours() * 60 + now.getMinutes()) : 9 * 60;
                const slot = findOpenSlot(tasks, date, Number(minutes), earliest);
                if (slot) { setTime(slot); setError(''); } else setError('Свободного интервала нет. Выберите другой день или оставьте гибкое время.');
              }}><Clock3 size={14} aria-hidden="true" /> Свободный интервал</button>
            </div>
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <label className="field">Длительность, мин<input className="control tabular" type="number" min={5} max={480} step={1} required value={minutes} onChange={(event) => setMinutes(event.target.value)} /></label>
          <label className="field">Нагрузка<select className="control" value={energy} onChange={(event) => setEnergy(event.target.value as Effort)}>{Object.entries(EFFORT_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
        </div>
        <div className="flex flex-wrap gap-1.5" aria-label="Быстрый выбор длительности">{durations.map((value) => <button type="button" key={value} className="choice-token tabular" aria-pressed={Number(minutes) === value} onClick={() => setMinutes(String(value))}>{formatDurationRu(value)}</button>)}</div>
        {placement === 'day' && <label className="flex min-h-10 items-center gap-2 text-sm"><input type="checkbox" className="accent-[var(--text)]" checked={priority && hasPriority} disabled={!hasPriority} onChange={(event) => setPriority(event.target.checked)} /> {hasPriority ? 'Один из трёх приоритетов дня' : 'На этот день уже выбрано три приоритета'}</label>}
        {linkedSkill ? <p className="inset secondary px-3 py-2 text-xs">Навык: <strong>{linkedSkill.name}</strong></p> : <details className="disclosure quiet-border border-y">
          <summary className="text-sm font-medium"><span>Сфера и навык{defaultSphereId ? ` · ${spheres.find((item) => item.id === sphere)?.name ?? ''}` : ''}</span><ChevronDown className="subtle" size={16} aria-hidden="true" /></summary>
          <div className="grid gap-3 pb-4 sm:grid-cols-2">
            <label className="field">Сфера<select className="control" value={sphere} onChange={(event) => { setSphere(event.target.value); setSkillId(skills.find((skill) => !skill.archived && skill.sphereId === event.target.value)?.id ?? ''); }}>{spheres.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
            <label className="field">Навык<select className="control" value={skillId} onChange={(event) => setSkillId(event.target.value)}><option value="">Без привязки</option>{skills.filter((skill) => !skill.archived && skill.sphereId === sphere).map((skill) => <option key={skill.id} value={skill.id}>{skill.name}</option>)}</select></label>
          </div>
        </details>}
        {history.total > 0 && <p className="inset secondary tabular px-3 py-2 text-xs">За 30 дней в срок: {history.completed} из {history.total} запланированных. {sumFocusSeconds(tasks, new Set([today])) > 0 && `Сегодня по таймеру: ${formatFocus(sumFocusSeconds(tasks, new Set([today])))}.`}</p>}
        {reviewQueue && <fieldset className="inset p-3 text-sm">
          <p className="font-medium">На потом уже отложено {queueCount} задач.</p>
          <details className="disclosure"><summary className="secondary text-xs"><span>Посмотреть последние задачи</span><ChevronDown size={14} aria-hidden="true" /></summary><ul className="secondary mb-2 list-disc pl-4 text-xs">{tasks.filter((task) => isInQueue(task, today)).slice(-5).map((task) => <li key={task.id} className="break-words">{task.title}</li>)}</ul></details>
          <label className="flex items-start gap-2"><input className="mt-1 accent-[var(--text)]" type="checkbox" checked={acknowledged} onChange={(event) => setAcknowledged(event.target.checked)} required /> Я проверил список. Эту задачу стоит оставить.</label>
        </fieldset>}
        {error && <p className="form-error text-sm" role="alert">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className="action action-quiet" onClick={onClose}>Отмена</button>
          <button type="submit" className="action action-primary" disabled={reviewQueue && !acknowledged}><CalendarDays size={16} aria-hidden="true" /> {placement === 'day' ? 'Добавить в план' : 'Сохранить на потом'}</button>
        </div>
      </form>
    </Dialog>
  );
}
