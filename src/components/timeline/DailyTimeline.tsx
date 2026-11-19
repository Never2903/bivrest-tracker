import { useState } from 'react';
import { CalendarDays, CalendarPlus, Check, ChevronDown, ChevronLeft, ChevronRight, Flag, Inbox, LayoutList, Pencil, Play, Plus } from 'lucide-react';
import { useApexStore } from '../../store/useApexStore';
import type { TaskBlock } from '../../types/apex';
import { BACKLOG_REVIEW_AT, EFFORT_LABELS, getPlanningHistory, isInQueue, isIntentionalTask, sumFocusSeconds, formatFocus, findOpenSlot } from '../../utils/behavior';
import { addDaysISO, formatDayWithWeekday, formatDurationRu, getCurrentWeekDays, getWeekdayShort, parseLocalDate } from '../../utils/date';
import { useToday } from '../../utils/useToday';
import { AtlasHero } from '../layout/AtlasHero';
import { CreateTaskModal } from './CreateTaskModal';
import { TaskScheduleDialog } from './TaskScheduleDialog';
import { TimelineGrid } from './TimelineGrid';

function orderTasks(first: TaskBlock, second: TaskBlock) {
  return (first.startTime ?? '24:00').localeCompare(second.startTime ?? '24:00');
}

export function DailyTimeline() {
  const today = useToday();
  const tasks = useApexStore((state) => state.tasks);
  const spheres = useApexStore((state) => state.spheres);
  const reflections = useApexStore((state) => state.reflections);
  const schedule = useApexStore((state) => state.scheduleTask);
  const notify = useApexStore((state) => state.showNotice);
  const [selectedDate, setDate] = useState<string | null>(null);
  const [view, setView] = useState<'day' | 'queue'>('day');
  const [adding, setAdding] = useState(false);
  const [defaultTime, setDefaultTime] = useState('');
  const [editing, setEditing] = useState<{ task: TaskBlock; startInPlan?: boolean } | null>(null);
  const [sphere, setSphere] = useState('');
  const date = selectedDate ?? today;
  const day = tasks.filter((task) => isIntentionalTask(task, date)).sort(orderTasks);
  const queue = tasks.filter((task) => isInQueue(task, today));
  const queueItems = queue.filter((task) => !sphere || task.sphereId === sphere);
  const history = getPlanningHistory(tasks, addDaysISO(today, -29), today, today);
  const todayFocus = sumFocusSeconds(tasks, new Set([date]));
  const plannedMinutes = day.reduce((sum, task) => sum + task.durationMinutes, 0);
  const locked = date < today || Boolean(reflections[date]);
  const markedDays = new Set(tasks.filter((task) => isIntentionalTask(task, task.date)).map((task) => task.date));

  function putOnDay(id: string, time: string) {
    const result = schedule(id, date, time);
    if (!result.ok) notify(result.error);
    else setView('day');
  }

  function quickPlace(task: TaskBlock) {
    const now = new Date();
    const start = date === today ? Math.max(9 * 60, now.getHours() * 60 + now.getMinutes()) : 9 * 60;
    const slot = locked ? null : findOpenSlot(tasks, date, task.durationMinutes, start);
    if (slot) putOnDay(task.id, slot);
    else setEditing({ task, startInPlan: true });
  }

  const timeline = <TimelineGrid tasks={day} spheres={spheres} locked={locked} onMove={(task) => setEditing({ task })} onSchedule={putOnDay} onCreate={(time) => { setDefaultTime(time); setAdding(true); }} />;

  return (
    <div className="atlas-page">
      <AtlasHero title="План дня" realm="asgard" eyebrow="Асгард · Расписание" subtitle="Расставьте задачи по времени. Всё без даты останется в списке «На потом».">
        <button type="button" className="action action-primary" onClick={() => { setDefaultTime(''); setAdding(true); }}><Plus size={16} aria-hidden="true" /> Создать задачу</button>
      </AtlasHero>

      <section className="apex-card atlas-plan-tools panel" aria-label="Настройки плана">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="segmented" role="group" aria-label="Раздел плана">
            <button type="button" aria-pressed={view === 'day'} onClick={() => setView('day')}><span className="flex items-center gap-1.5"><CalendarDays size={14} aria-hidden="true" /> День</span></button>
            <button type="button" aria-pressed={view === 'queue'} onClick={() => setView('queue')}><span className="flex items-center gap-1.5"><Inbox size={14} aria-hidden="true" /> На потом <span className="tabular">· {queue.length}</span></span></button>
          </div>
          <div className="atlas-date-controls">
            <button type="button" className="action-icon" aria-label="Предыдущий день" onClick={() => setDate(addDaysISO(date, -1))}><ChevronLeft size={18} aria-hidden="true" /></button>
            <label className="sr-only" htmlFor="timeline-date">Дата плана</label>
            <input id="timeline-date" type="date" className="control tabular max-w-[9.6rem]" value={date} onChange={(event) => { if (event.target.value) setDate(event.target.value); }} />
            <button type="button" className="action-icon" aria-label="Следующий день" onClick={() => setDate(addDaysISO(date, 1))}><ChevronRight size={18} aria-hidden="true" /></button>
            {date !== today && <button type="button" className="action action-quiet action-small atlas-date-today" onClick={() => setDate(null)}>Сегодня</button>}
          </div>
        </div>
        <div className="atlas-week" role="group" aria-label="Дни недели">
          {getCurrentWeekDays(date).map((day) => (
            <button key={day} type="button" aria-label={`${formatDayWithWeekday(day)}${day === today ? ', сегодня' : ''}${markedDays.has(day) ? ', есть задачи' : ''}`}
              aria-current={day === today ? 'date' : undefined} aria-pressed={day === date} data-marked={markedDays.has(day)} onClick={() => setDate(day)}>
              <span>{getWeekdayShort(day)}</span><time dateTime={day}>{parseLocalDate(day).getDate()}</time>
            </button>
          ))}
        </div>
      </section>

      <div className="atlas-plan-grid" data-view={view}>
        {view === 'day' && timeline}
        {view === 'queue' ? <section className="apex-card panel" aria-labelledby="queue-title">
          <header className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div><h2 id="queue-title" className="section-title flex items-center gap-2"><Inbox size={17} className="brand-text" aria-hidden="true" /> Задачи на потом</h2><p className="secondary mt-1 text-xs">Без даты или перенесены из прошлых дней.</p></div>
            <span className="badge">{queue.length}</span>
          </header>
          <label className="field mb-3">Сфера<select className="control" value={sphere} onChange={(event) => setSphere(event.target.value)}><option value="">Все сферы</option>{spheres.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          {queue.length >= BACKLOG_REVIEW_AT && <p className="inset secondary mb-3 p-2.5 text-xs">В списке {queue.length} задач. Проверьте, какие всё ещё нужны.</p>}
          {queueItems.length ? <ul aria-label="Задачи на потом" className="space-y-2 lg:max-h-[31rem] lg:overflow-y-auto">
            {queueItems.map((task) => <li key={task.id} className="inset p-3" draggable onDragStart={(event) => { event.dataTransfer.setData('application/x-apex-task', task.id); event.dataTransfer.effectAllowed = 'move'; }}>
              <p className="row-title">{task.title}</p>
              <p className="secondary tabular mt-1 text-[11px]">{formatDurationRu(task.durationMinutes)} · <span className="identity-text">+{task.xpReward} XP</span></p>
              <div className="mt-2 flex flex-wrap gap-1.5"><button type="button" className="action action-small" aria-label={`На день: ${task.title}`} onClick={() => quickPlace(task)}><CalendarPlus size={14} aria-hidden="true" /> На день</button><button type="button" className="action-icon action-quiet" aria-label={`Редактировать задачу: ${task.title}`} onClick={() => setEditing({ task })}><Pencil size={15} aria-hidden="true" /></button></div>
            </li>)}
          </ul> : <p className="inset secondary p-3 text-sm">{sphere ? 'В этой сфере нет задач на потом.' : 'Список на потом пуст.'}</p>}
        </section> : <div className="min-w-0 space-y-4">
          <section className="apex-card atlas-key-card panel" data-realm="asgard" aria-labelledby="day-plan-heading">
            <header className="mb-4 flex flex-wrap items-start justify-between gap-2">
              <div><p className="eyebrow mb-1">{reflections[date] ? 'День закрыт' : formatDayWithWeekday(date)}</p><h2 className="section-title" id="day-plan-heading">Задачи дня</h2></div>
              <div className="flex flex-wrap gap-1.5"><span className="badge">В плане {formatDurationRu(plannedMinutes)}</span><span className="badge">По таймеру {formatFocus(todayFocus)}</span></div>
            </header>
            {day.length ? <ul aria-label="Задачи дня">{day.map((task) => <TaskRow key={task.id} task={task} today={today} locked={locked} onMove={() => setEditing({ task })} />)}</ul>
            : <div className="inset secondary flex items-center gap-3 px-4 py-4 text-sm"><LayoutList size={17} className="shrink-0" aria-hidden="true" />{locked ? 'В плане этого дня нет задач.' : 'День свободен. Добавьте один конкретный блок или оставьте место для отдыха.'}</div>}
          </section>
          <details className="disclosure apex-card px-4 sm:px-6">
            <summary><span className="section-title">История планирования</span><ChevronDown className="subtle" size={16} aria-hidden="true" /></summary>
            <div className="grid gap-3 pb-4 pt-1 text-sm sm:grid-cols-2">
              <div className="inset p-3"><p className="secondary text-xs">За последние 30 дней</p><p className="tabular mt-0.5 font-semibold">{history.rate === null ? 'Пока нет данных' : `${history.completed} из ${history.total} завершено в срок · ${history.rate}%`}</p></div>
              <div className="inset p-3"><p className="secondary text-xs">По таймеру за 30 дней</p><p className="tabular mt-0.5 font-semibold">{formatFocus(sumFocusSeconds(tasks, new Set(Array.from({ length: 30 }, (_, offset) => addDaysISO(today, -offset)))))}</p></div>
              <p className="secondary text-xs sm:col-span-2">Считаются истёкшие даты и уже выполненные задачи. Перенос после закрытия дня не стирает первоначальный план. Длительность по таймеру считается отдельно.</p>
            </div>
          </details>
        </div>}
        {view === 'queue' && <div className="atlas-queue-calendar">{timeline}</div>}
      </div>
      {editing && <TaskScheduleDialog task={editing.task} startInPlan={editing.startInPlan} defaultDate={date < today ? today : date} onClose={() => setEditing(null)} onSaved={(placement, selected) => {
        setView(placement === 'day' ? 'day' : 'queue');
        if (placement === 'day') setDate(selected);
      }} />}
      {adding && <CreateTaskModal defaultDate={date} defaultStartTime={defaultTime} defaultPlacement={view === 'queue' && !defaultTime ? 'backlog' : 'day'} onClose={() => setAdding(false)} onCreated={(task) => {
        if (task.placement === 'day') { setDate(task.date); setView('day'); } else setView('queue');
      }} />}
    </div>
  );
}

function TaskRow({ task, today, locked, onMove }: { task: TaskBlock; today: string; locked?: boolean; onMove: () => void }) {
  const sphere = useApexStore((state) => state.spheres.find((item) => item.id === task.sphereId));
  const complete = useApexStore((state) => state.toggleTaskComplete);
  const priority = useApexStore((state) => state.toggleBigThree);
  const focus = useApexStore((state) => state.setActiveFocusTask);
  const actionable = !locked && task.date === today;

  return (
    <li className="quiet-border flex flex-wrap items-center gap-2 border-t py-2.5 sm:flex-nowrap">
      <div className="flex w-14 shrink-0 flex-col pl-0.5">
        <span className="tabular text-sm font-medium">{task.startTime ?? '—'}</span>
        <span className="secondary tabular text-[11px]">{formatDurationRu(task.durationMinutes)}</span>
      </div>
      <div className="min-w-[7rem] flex-1">
        <p className={`row-title ${task.isCompleted ? 'secondary' : ''}`}>{task.title}</p>
        <p className="secondary mt-0.5 text-xs">{[sphere?.name, task.energy ? `${EFFORT_LABELS[task.energy].toLowerCase()} нагрузка` : '', task.isCompleted ? 'готово' : ''].filter(Boolean).join(' · ')} {!task.isCompleted && <span className="identity-text whitespace-nowrap">· +{task.xpReward} XP</span>}</p>
      </div>
      <div className="ml-auto flex shrink-0 items-center gap-0.5">
        {actionable && <button type="button" className="check-action" aria-pressed={task.isCompleted} aria-label={`${task.isCompleted ? 'Снять отметку' : 'Отметить выполненным'}: ${task.title}`} onClick={() => complete(task.id)}><span>{task.isCompleted && <Check size={13} strokeWidth={2.6} aria-hidden="true" />}</span></button>}
        {!task.isCompleted && !locked && <button type="button" className={`action-icon action-quiet ${task.isBigThree ? 'identity-text' : ''}`} aria-pressed={task.isBigThree} aria-label={`Приоритет: ${task.title}`} title="Приоритет дня" onClick={() => priority(task.id)}><Flag size={16} aria-hidden="true" /></button>}
        {actionable && !task.isCompleted && <button type="button" className="action-icon action-quiet" aria-label={`Таймер: ${task.title}`} onClick={() => focus(task.id)}><Play size={16} aria-hidden="true" /></button>}
        <button type="button" className="action-icon action-quiet" aria-label={`Редактировать задачу: ${task.title}`} title="Редактировать задачу" onClick={onMove}><Pencil size={16} aria-hidden="true" /></button>
        {task.isCompleted && !actionable && <span className="badge badge-done"><Check size={13} aria-hidden="true" /> Готово</span>}
      </div>
    </li>
  );
}
