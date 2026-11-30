import { useState, type FormEvent } from 'react';
import { CalendarDays, ChevronDown, Clock3 } from 'lucide-react';
import { useApexStore } from '../../store/useApexStore';
import type { Effort, SkillDraft, SphereId, TaskBlock } from '../../types/apex';
import { BACKLOG_REVIEW_AT, EFFORT_LABELS, findOpenSlot, formatShiftNotice, getPlanningHistory, hasPrioritySpace, isInQueue, sumFocusSeconds, formatFocus } from '../../utils/behavior';
import { addDaysISO, formatDurationRu, getTodayISO } from '../../utils/date';
import { GungnirControl, GungnirDialog } from '../ui/GungnirDialog';
import { useGungnirClose } from '../ui/useGungnirClose';
import './taskCreate.css';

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
  const { closing, leaving, finish } = useGungnirClose();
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
  const focusSeconds = history.total > 0 ? sumFocusSeconds(tasks, new Set([today])) : 0;
  const hasPriority = hasPrioritySpace(tasks, date);

  function close() {
    finish(onClose);
  }

  function suggestTime() {
    const now = new Date();
    const earliest = date === today ? Math.max(9 * 60, now.getHours() * 60 + now.getMinutes()) : 9 * 60;
    const slot = findOpenSlot(tasks, date, Number(minutes), earliest);
    if (!slot) {
      setError('Свободного интервала нет. Выберите другой день или оставьте гибкое время.');
      return;
    }
    setTime(slot);
    setError('');
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (closing.current) return;
    const inPlan = placement === 'day';
    const result = addTask({
      title, sphereId: sphere, skillId: linkedSkill?.id ?? (skillId || undefined), durationMinutes: Number(minutes),
      energy, placement, date: inPlan ? date : today, startTime: inPlan ? time : undefined, isBigThree: priority && inPlan,
    }, acknowledged, linkedSkill);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    const shiftText = formatShiftNotice(result.shiftedCount, result.unscheduledCount);
    if (shiftText) useApexStore.getState().showNotice(shiftText);
    finish(() => {
      onCreated?.(result.task);
      onClose();
    });
  }

  return (
    <GungnirDialog title={heading} eyebrow={linkedSkill ? 'Иггдрасиль' : 'План'}
      description="Запишите первый шаг и оцените, сколько времени он займёт."
      className="task-create-dialog" leaving={leaving} onClose={close}>
      <form className="gungnir-form" onSubmit={submit} onChange={() => { if (error) setError(''); }}>
        <div className="gungnir-fields">
          <label className="field">Название
            <GungnirControl>
              <input className="control" value={title} onChange={(event) => setTitle(event.target.value)}
                maxLength={140} placeholder="Например: написать первый абзац" required data-initial-focus />
            </GungnirControl>
          </label>
          <div className="segmented task-create-placement" role="group" aria-label="Куда добавить">
            <button type="button" aria-pressed={placement === 'day'} onClick={() => { setPlacement('day'); setError(''); }}>В план</button>
            <button type="button" aria-pressed={placement === 'backlog'} onClick={() => { setPlacement('backlog'); setError(''); }}>На потом</button>
          </div>
          {placement === 'day' && (
            <div className="task-create-schedule">
              <div className="task-create-pair">
                <label className="field">Дата
                  <GungnirControl>
                    <input className="control tabular" type="date" min={today} required value={date} onChange={(event) => {
                      setDate(event.target.value);
                      if (!hasPrioritySpace(tasks, event.target.value)) setPriority(false);
                    }} />
                  </GungnirControl>
                </label>
                <label className="field">Время
                  <GungnirControl><input className="control tabular" type="time" value={time} onChange={(event) => setTime(event.target.value)} /></GungnirControl>
                </label>
              </div>
              <div className="task-create-schedule-foot">
                <p>Без времени — в гибкий план; при пересечении соседние задачи сместятся.</p>
                <button type="button" className="action action-quiet action-small" onClick={suggestTime}><Clock3 size={15} aria-hidden="true" /> Свободный интервал</button>
              </div>
            </div>
          )}
          <div className="task-create-pair">
            <label className="field">Длительность, мин
              <GungnirControl>
                <input className="control tabular" type="number" min={5} max={480} step={1} required inputMode="numeric"
                  value={minutes} onChange={(event) => setMinutes(event.target.value)} />
              </GungnirControl>
            </label>
            <label className="field">Нагрузка
              <GungnirControl select>
                <select className="control" value={energy} onChange={(event) => setEnergy(event.target.value as Effort)}>
                  {Object.entries(EFFORT_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                </select>
              </GungnirControl>
            </label>
          </div>
          <div className="task-create-durations" role="group" aria-label="Быстрый выбор длительности">
            {durations.map((value) => <button type="button" key={value} className="choice-token tabular" aria-pressed={Number(minutes) === value}
              onClick={() => { setMinutes(String(value)); setError(''); }}>{formatDurationRu(value)}</button>)}
          </div>
          {placement === 'day' && <label className="task-create-priority">
            <input type="checkbox" checked={priority && hasPriority} disabled={!hasPriority} onChange={(event) => setPriority(event.target.checked)} />
            <span>{hasPriority ? 'Один из трёх приоритетов дня' : 'На этот день уже выбрано три приоритета'}</span>
          </label>}
          {linkedSkill ? <p className="task-create-context">Навык <strong>{linkedSkill.name}</strong></p> : (
            <details className="gungnir-disclosure disclosure border-y">
              <summary><span>Сфера и навык{defaultSphereId ? ` · ${spheres.find((item) => item.id === sphere)?.name ?? ''}` : ''}</span><ChevronDown size={16} aria-hidden="true" /></summary>
              <div className="gungnir-disclosure-body task-create-pair">
                <label className="field">Сфера
                  <GungnirControl select>
                    <select className="control" value={sphere} onChange={(event) => {
                      setSphere(event.target.value);
                      setSkillId(skills.find((skill) => !skill.archived && skill.sphereId === event.target.value)?.id ?? '');
                    }}>
                      {spheres.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                    </select>
                  </GungnirControl>
                </label>
                <label className="field">Навык
                  <GungnirControl select>
                    <select className="control" value={skillId} onChange={(event) => setSkillId(event.target.value)}>
                      <option value="">Без привязки</option>
                      {skills.filter((skill) => !skill.archived && skill.sphereId === sphere).map((skill) => <option key={skill.id} value={skill.id}>{skill.name}</option>)}
                    </select>
                  </GungnirControl>
                </label>
              </div>
            </details>
          )}
          {history.total > 0 && <p className="task-create-context tabular">
            За 30 дней в срок · <strong>{history.completed} из {history.total}</strong> запланированных.
            {focusSeconds > 0 && ` Сегодня по таймеру · ${formatFocus(focusSeconds)}.`}
          </p>}
          {reviewQueue && <fieldset className="task-create-context">
            <legend>На потом уже отложено {queueCount} задач</legend>
            <details className="disclosure">
              <summary><span>Посмотреть последние задачи</span><ChevronDown size={14} aria-hidden="true" /></summary>
              <ul className="mb-2 list-disc pl-4">{tasks.filter((task) => isInQueue(task, today)).slice(-5).map((task) => <li key={task.id} className="break-words">{task.title}</li>)}</ul>
            </details>
            <label className="flex items-start gap-2">
              <input className="mt-1" type="checkbox" checked={acknowledged} onChange={(event) => setAcknowledged(event.target.checked)} required />
              Я проверил список. Эту задачу стоит оставить.
            </label>
          </fieldset>}
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
        <footer className="gungnir-footer">
          <button type="button" className="action action-quiet" onClick={close}>Отмена</button>
          <button type="submit" className="action action-primary" disabled={reviewQueue && !acknowledged}>
            <CalendarDays size={16} aria-hidden="true" /> {placement === 'day' ? 'Добавить в план' : 'Сохранить на потом'}
          </button>
        </footer>
      </form>
    </GungnirDialog>
  );
}
