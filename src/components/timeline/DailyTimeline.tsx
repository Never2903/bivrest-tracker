import { useState } from 'react';
import { CalendarDays, CalendarPlus, Check, ChevronDown, ChevronLeft, ChevronRight, Flag, Hammer, Inbox, Layers, LayoutList, Pencil, Play, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useApexStore } from '../../store/useApexStore';
import type { Effort, TaskBlock } from '../../types/apex';
import { BACKLOG_REVIEW_AT, EFFORT_LABELS, findOpenSlot, formatShiftNotice, getPlanningHistory, getTaskPlacement, isInQueue, isIntentionalTask, sumFocusSeconds, formatFocus, taskTimeError } from '../../utils/behavior';
import { addDaysISO, formatDayWithWeekday, formatDurationRu, formatShortRuDate, getCurrentWeekDays, getWeekdayShort, parseLocalDate } from '../../utils/date';
import { getNextForgeStep } from '../../utils/forge';
import { useToday } from '../../utils/useToday';
import { ForgeBadgeLink, ForgeSlotModal } from '../forge/ForgeSlotModal';
import { AtlasHero } from '../layout/AtlasHero';
import { CreateTaskModal } from './CreateTaskModal';
import { TaskScheduleDialog } from './TaskScheduleDialog';
import { TimelineGrid } from './TimelineGrid';

const TEMPLATES_KEY = 'crown-day-templates';

interface DayTemplateBlock {
  title: string;
  startTime?: string;
  durationMinutes: number;
  energy: Effort;
  sphereId?: string;
  sphereIndex?: number;
}

interface DayTemplate {
  id: string;
  name: string;
  builtin?: boolean;
  blocks: DayTemplateBlock[];
}

const DEFAULT_TEMPLATES: DayTemplate[] = [
  {
    id: 'builtin-deep',
    name: 'Глубокий фокус',
    builtin: true,
    blocks: [
      { title: 'Глубокая работа (блок 1)', startTime: '09:30', durationMinutes: 90, energy: 'high', sphereIndex: 0 },
      { title: 'Разбор задач и сообщений', startTime: '11:30', durationMinutes: 45, energy: 'medium', sphereIndex: 0 },
      { title: 'Движение и восстановление', startTime: '18:00', durationMinutes: 45, energy: 'low', sphereIndex: 1 },
    ],
  },
  {
    id: 'builtin-balanced',
    name: 'Сбалансированный день',
    builtin: true,
    blocks: [
      { title: 'Главный приоритет дня', startTime: '10:00', durationMinutes: 60, energy: 'high', sphereIndex: 0 },
      { title: 'Обучение и чтение', startTime: '14:00', durationMinutes: 45, energy: 'medium', sphereIndex: 2 },
      { title: 'Практика языка или хобби', startTime: '19:00', durationMinutes: 30, energy: 'low', sphereIndex: 4 },
    ],
  },
];

function readCustomTemplates(): DayTemplate[] {
  try {
    const raw = localStorage.getItem(TEMPLATES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as DayTemplate[]).filter((item) => item && typeof item.id === 'string' && typeof item.name === 'string' && Array.isArray(item.blocks)) : [];
  } catch {
    return [];
  }
}

function writeCustomTemplates(templates: DayTemplate[]) {
  try {
    localStorage.setItem(TEMPLATES_KEY, JSON.stringify(templates));
  } catch { /* Storage full or blocked. */ }
}

function orderTasks(first: TaskBlock, second: TaskBlock) {
  return (first.startTime ?? '24:00').localeCompare(second.startTime ?? '24:00');
}

export function DailyTimeline() {
  const today = useToday();
  const tasks = useApexStore((state) => state.tasks);
  const spheres = useApexStore((state) => state.spheres);
  const reflections = useApexStore((state) => state.reflections);
  const forgePlans = useApexStore((state) => state.forgePlans);
  const schedule = useApexStore((state) => state.scheduleTask);
  const addTask = useApexStore((state) => state.addTask);
  const notify = useApexStore((state) => state.showNotice);
  const [selectedDate, setDate] = useState<string | null>(null);
  const [view, setView] = useState<'day' | 'queue'>('day');
  const [adding, setAdding] = useState(false);
  const [addingFromForge, setAddingFromForge] = useState(false);
  const [defaultTime, setDefaultTime] = useState('');
  const [editing, setEditing] = useState<{ task: TaskBlock; startInPlan?: boolean } | null>(null);
  const [sphere, setSphere] = useState('');
  const [customTemplates, setCustomTemplates] = useState<DayTemplate[]>(readCustomTemplates);
  const date = selectedDate ?? today;
  const day = tasks.filter((task) => isIntentionalTask(task, date)).sort(orderTasks);
  const queue = tasks.filter((task) => isInQueue(task, today));
  const queueItems = queue.filter((task) => !sphere || task.sphereId === sphere);
  const overdueTasks = tasks.filter((task) => !task.isCompleted && getTaskPlacement(task) === 'day' && task.date < today);
  const history = getPlanningHistory(tasks, addDaysISO(today, -29), today, today);
  const todayFocus = sumFocusSeconds(tasks, new Set([date]));
  const plannedMinutes = day.reduce((sum, task) => sum + task.durationMinutes, 0);
  const locked = date < today || Boolean(reflections[date]);
  const markedDays = new Set(tasks.filter((task) => isIntentionalTask(task, task.date)).map((task) => task.date));
  const templates = [...DEFAULT_TEMPLATES, ...customTemplates];
  const nextForgeEntry = (() => {
    for (const plan of forgePlans) {
      if (plan.archived) continue;
      const found = getNextForgeStep(plan);
      if (found) return { plan, ...found };
    }
    return undefined;
  })();

  function putOnDay(id: string, time: string) {
    const result = schedule(id, date, time);
    if (!result.ok) notify(result.error);
    else {
      setView('day');
      const shiftText = formatShiftNotice(result.shiftedCount, result.unscheduledCount);
      if (shiftText) notify(shiftText);
    }
  }

  function changeDuration(id: string, durationMinutes: number) {
    const target = tasks.find((item) => item.id === id);
    if (!target) return;
    const result = schedule(id, target.date, target.startTime, 'day', durationMinutes);
    if (!result.ok) notify(result.error);
    else {
      const shiftText = formatShiftNotice(result.shiftedCount, result.unscheduledCount);
      if (shiftText) notify(shiftText);
    }
  }

  function rolloverOverdue() {
    if (!overdueTasks.length || locked || date !== today) return;
    let moved = 0;
    for (const task of overdueTasks) {
      const currentTasks = useApexStore.getState().tasks;
      const slot = findOpenSlot(currentTasks, today, task.durationMinutes, 9 * 60);
      const result = schedule(task.id, today, slot ?? undefined, 'day');
      if (result.ok) moved += 1;
    }
    if (moved) notify(`Перенесено на сегодня: ${moved}`);
  }

  function applyTemplate(template: DayTemplate) {
    if (locked || date < today) {
      notify('Шаблон можно применить только к открытому дню.');
      return;
    }
    let addedCount = 0;
    for (const block of template.blocks) {
      const currentTasks = useApexStore.getState().tasks;
      const chosenSphere = spheres.find((item) => item.id === block.sphereId) ?? spheres[block.sphereIndex ?? 0] ?? spheres[0];
      if (!chosenSphere) continue;
      const preferredTime = block.startTime && !taskTimeError(currentTasks, date, block.startTime, block.durationMinutes)
        ? block.startTime
        : findOpenSlot(currentTasks, date, block.durationMinutes, 9 * 60) ?? undefined;
      const result = addTask({
        title: block.title,
        sphereId: chosenSphere.id,
        date,
        startTime: preferredTime,
        durationMinutes: block.durationMinutes,
        energy: block.energy,
        isBigThree: false,
        placement: 'day',
      });
      if (result.ok) addedCount += 1;
    }
    if (addedCount) {
      setView('day');
      notify(`Шаблон «${template.name}»: добавлено ${addedCount}`);
    } else {
      notify('Не нашлось свободных слотов для шаблона.');
    }
  }

  function saveDayAsTemplate() {
    if (!day.length) return;
    const created: DayTemplate = {
      id: `tpl-${Date.now().toString(36)}`,
      name: `День ${formatShortRuDate(date)} (${day.length})`,
      blocks: day.map((task) => ({
        title: task.title,
        startTime: task.startTime,
        durationMinutes: task.durationMinutes,
        energy: task.energy ?? 'medium',
        sphereId: task.sphereId,
      })),
    };
    const next = [...customTemplates.slice(-5), created];
    setCustomTemplates(next);
    writeCustomTemplates(next);
    notify(`Сохранено как шаблон «${created.name}»`);
  }

  function removeTemplate(id: string) {
    const next = customTemplates.filter((item) => item.id !== id);
    setCustomTemplates(next);
    writeCustomTemplates(next);
  }

  function quickPlace(task: TaskBlock) {
    const now = new Date();
    const start = date === today ? Math.max(9 * 60, now.getHours() * 60 + now.getMinutes()) : 9 * 60;
    const slot = locked ? null : findOpenSlot(tasks, date, task.durationMinutes, start);
    if (slot) putOnDay(task.id, slot);
    else setEditing({ task, startInPlan: true });
  }

  const timeline = (
    <TimelineGrid
      tasks={day}
      spheres={spheres}
      locked={locked}
      onMove={(task) => setEditing({ task })}
      onSchedule={putOnDay}
      onDurationChange={changeDuration}
      onCreate={(time) => { setDefaultTime(time); setAdding(true); }}
    />
  );

  return (
    <div className="atlas-page">
      <AtlasHero title="План дня" realm="asgard" eyebrow="Асгард · Расписание" subtitle="Расставьте задачи по времени. При перестановке одной задачи соседние гибко смещаются, а всё без даты останется в списке «На потом».">
        <button type="button" className="action action-primary" onClick={() => { setDefaultTime(''); setAdding(true); }}><Plus size={16} aria-hidden="true" /> Создать задачу</button>
        {!locked && nextForgeEntry && (
          <button type="button" className="action" onClick={() => setAddingFromForge(true)}>
            <Hammer size={15} aria-hidden="true" /> Слот из Кузницы
          </button>
        )}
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

      {date === today && !locked && overdueTasks.length > 0 && (
        <section className="apex-card flex flex-wrap items-center justify-between gap-2 p-3 sm:px-4" role="status">
          <p className="text-sm">Есть незавершённые задачи с прошлых дней: <strong>{overdueTasks.length}</strong></p>
          <button type="button" className="action action-small action-primary" onClick={rolloverOverdue}>
            <RotateCcw size={14} aria-hidden="true" /> Перенести на сегодня
          </button>
        </section>
      )}

      {!locked && (
        <details className="disclosure apex-card px-4 sm:px-6">
          <summary><span className="flex items-center gap-2 text-sm font-medium"><Layers size={15} className="brand-text" aria-hidden="true" /> Шаблоны дня</span><ChevronDown className="subtle" size={16} aria-hidden="true" /></summary>
          <div className="flex flex-wrap items-center gap-2 pb-4 pt-1">
            {templates.map((template) => (
              <div key={template.id} className="inline-flex items-center gap-1">
                <button type="button" className="action action-small" onClick={() => applyTemplate(template)}>
                  <Plus size={13} aria-hidden="true" /> {template.name}
                </button>
                {!template.builtin && (
                  <button type="button" className="action-icon action-quiet h-8 w-8" aria-label={`Удалить шаблон «${template.name}»`} onClick={() => removeTemplate(template.id)}>
                    <Trash2 size={13} aria-hidden="true" />
                  </button>
                )}
              </div>
            ))}
            {day.length > 0 && (
              <button type="button" className="action action-small action-quiet ml-auto" onClick={saveDayAsTemplate}>
                Сохранить день как шаблон
              </button>
            )}
          </div>
        </details>
      )}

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
      {addingFromForge && nextForgeEntry && (
        <ForgeSlotModal
          plan={nextForgeEntry.plan}
          stage={nextForgeEntry.stage}
          step={nextForgeEntry.step}
          defaultDate={date}
          onClose={() => setAddingFromForge(false)}
          onScheduled={(firstDate) => {
            setDate(firstDate);
            setView('day');
          }}
        />
      )}
    </div>
  );
}

function TaskRow({ task, today, locked, onMove }: { task: TaskBlock; today: string; locked?: boolean; onMove: () => void }) {
  const sphere = useApexStore((state) => state.spheres.find((item) => item.id === task.sphereId));
  const complete = useApexStore((state) => state.toggleTaskComplete);
  const priority = useApexStore((state) => state.toggleBigThree);
  const focus = useApexStore((state) => state.setActiveFocusTask);
  const navigate = useApexStore((state) => state.setActiveScreen);
  const actionable = !locked && task.date === today;

  return (
    <li className="quiet-border flex flex-wrap items-center gap-2 border-t py-2.5 sm:flex-nowrap">
      <div className="flex w-14 shrink-0 flex-col pl-0.5">
        <span className="tabular text-sm font-medium">{task.startTime ?? '—'}</span>
        <span className="secondary tabular text-[11px]">{formatDurationRu(task.durationMinutes)}</span>
      </div>
      <div className="min-w-[7rem] flex-1">
        <p className={`row-title ${task.isCompleted ? 'secondary' : ''}`}>{task.title}</p>
        <p className="secondary mt-0.5 flex flex-wrap items-center gap-1.5 text-xs">
          <span>{[sphere?.name, task.energy ? `${EFFORT_LABELS[task.energy].toLowerCase()} нагрузка` : '', task.isCompleted ? 'готово' : ''].filter(Boolean).join(' · ')}</span>
          {!task.isCompleted && <span className="identity-text whitespace-nowrap">· +{task.xpReward} XP</span>}
          {task.forgeLink && <ForgeBadgeLink onOpen={() => navigate('forge')} />}
        </p>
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
