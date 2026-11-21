import { useEffect, useRef, useState } from 'react';
import { ArrowRight, BarChart3, CalendarDays, Check, ChevronDown, Clock3, MoonStar, NotebookPen, Pencil, Play, Plus, Sprout, Sun } from 'lucide-react';
import { useApexStore } from '../../store/useApexStore';
import type { TaskBlock } from '../../types/apex';
import { getNextPlannedHabit, isIntentionalTask, isRecoveryOpportunity } from '../../utils/behavior';
import { addDaysISO, formatDayWithWeekday, formatDurationRu, timeToMinutes } from '../../utils/date';
import { getHabitSessionTarget, readHabitSession } from '../../utils/habitSession';
import { useToday } from '../../utils/useToday';
import { HabitTodayList } from '../habits/HabitTodayList';
import { ConsistencyPanel } from '../habits/ConsistencyPanel';
import { art, Star } from '../skills/CrownVisuals';
import { CreateTaskModal } from '../timeline/CreateTaskModal';
import { DailyBigThree } from './DailyBigThree';
import { PinnedActivityCard } from './PinnedActivityCard';
import { ShutdownDialog } from './ShutdownDialog';
import { DayAllocationBar } from './BalanceCards';
import { BivrestTracker } from './BivrestTracker';
import { ProfileLevelCard } from './ProfileLevelCard';
import './today.css';

const shortcuts = [
  { screen: 'skills', title: 'Дерево навыков' },
  { screen: 'habits', title: 'Привычки и энергия' },
  { screen: 'review', title: 'Итоги недели' },
] as const;

function nextTask(tasks: TaskBlock[], currentMinute: number) {
  const remaining = tasks.filter((task) => !task.isCompleted);
  const scheduled = remaining.filter((task) => task.startTime)
    .sort((first, second) => (first.startTime ?? '').localeCompare(second.startTime ?? ''));
  const flexible = remaining.filter((task) => !task.startTime);
  const upcoming = scheduled.find((task) => task.startTime && timeToMinutes(task.startTime) + task.durationMinutes > currentMinute);
  return upcoming ?? flexible.find((task) => task.isBigThree) ?? flexible[0] ?? scheduled[0];
}

function localMinute() {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
}

export function CommandCenter() {
  const today = useToday();
  const tasks = useApexStore((state) => state.tasks);
  const habits = useApexStore((state) => state.habits);
  const reflections = useApexStore((state) => state.reflections);
  const navigate = useApexStore((state) => state.setActiveScreen);
  const focus = useApexStore((state) => state.setActiveFocusTask);
  const startHabit = useApexStore((state) => state.openHabitFocus);
  const [dialog, setDialog] = useState<'priority' | 'closing'>();
  const [minute, setMinute] = useState(localMinute);
  const progress = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const refresh = () => setMinute(localMinute());
    const interval = window.setInterval(refresh, 30_000);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);

  useEffect(() => {
    let frame = 0;
    function openTracker() {
      if (window.location.hash !== '#bivrest-tracker' || !progress.current) return;
      progress.current.open = true;
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => document.getElementById('bivrest-tracker')?.scrollIntoView());
    }
    openTracker();
    window.addEventListener('hashchange', openTracker);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('hashchange', openTracker);
    };
  }, []);

  const reflection = reflections[today];
  const previous = reflections[addDaysISO(today, -1)];
  const day = tasks.filter((task) => isIntentionalTask(task, today));
  const priorities = day.filter((task) => task.isBigThree);
  const completedPriorities = priorities.filter((task) => task.isCompleted).length;
  const done = day.filter((task) => task.isCompleted).length;
  const total = day.length + (reflection ? reflection.movedToBacklog + reflection.movedToTomorrow : 0);
  const next = reflection ? undefined : nextTask(day, minute);
  const hasPassed = next?.startTime && timeToMinutes(next.startTime) + next.durationMinutes <= minute;
  const session = readHabitSession();
  const runningHabit = getHabitSessionTarget(session, today, habits, reflections);
  const habit = runningHabit ?? (!reflection ? getNextPlannedHabit(habits, today) : undefined);
  const recovery = habit && !runningHabit && isRecoveryOpportunity(habit, today);

  return (
    <div className="atlas-page today-page">
      <header className="today-hero apex-card" data-closed={Boolean(reflection)}>
        <div className="today-fjord" aria-hidden="true" />
        <div className="today-hero-content">
          <div className="today-heading">
            <p className="atlas-kicker"><Star /><time dateTime={today}>{formatDayWithWeekday(today)}</time></p>
            <h1 className="screen-title">Сегодня</h1>
            <p className="today-count tabular">{total ? <><strong>{done} из {total}</strong> задач выполнено</> : 'Задач в плане пока нет'}</p>
          </div>
          <div className="today-next">
            {next ? <>
              <p className="eyebrow">{hasPassed ? 'Осталось по плану' : 'Ближайшее дело'}</p>
              <h2>{next.title}</h2>
              <p className="today-time tabular"><Clock3 size={15} aria-hidden="true" /> {next.startTime || 'Гибкое время'} · {formatDurationRu(next.durationMinutes)}</p>
            </> : <>
              <p className="eyebrow today-day-state">{reflection ? <MoonStar size={15} aria-hidden="true" /> : <Sun size={15} aria-hidden="true" />}
                {reflection ? 'День закрыт' : day.length ? 'План выполнен' : 'Первый ориентир'}
              </p>
              <p className="today-next-note">{reflection ? 'Итог дня сохранён.' : day.length ? 'Все задачи на сегодня выполнены.' : 'Добавьте одно дело, с которого хотите начать.'}</p>
            </>}
            <div className="today-actions">
              {next ? <button type="button" className="action action-primary" onClick={() => focus(next.id)}><Play size={16} aria-hidden="true" /> Открыть таймер</button>
                : reflection || day.length ? <button type="button" className="action" onClick={() => setDialog('closing')}>{reflection ? 'Изменить итог' : 'Подвести итог'}</button>
                  : <button type="button" className="action action-primary" onClick={() => setDialog('priority')}><Plus size={16} aria-hidden="true" /> Добавить приоритет</button>}
              <button type="button" className="action action-quiet today-plan" onClick={() => navigate('timeline')}><CalendarDays size={15} aria-hidden="true" /> Весь план</button>
            </div>
          </div>
        </div>
      </header>

      <section className="apex-card today-thread" aria-labelledby="today-thread-title">
        <h2 id="today-thread-title" className="section-title">Нить дня</h2>
        <ol>
          <li>
            <span className="today-thread-node" aria-hidden="true" />
            <span className="eyebrow">Вчера</span>
            <p>{previous?.nextStep || 'Без подсказки'}</p>
          </li>
          <li aria-current="step">
            <span className="today-thread-node" aria-hidden="true"><img src={art.weave} alt="" /></span>
            <span className="eyebrow">Сегодня</span>
            <p>{reflection ? 'День завершён' : priorities.length ? `Приоритеты · ${completedPriorities}/${priorities.length}` : 'Выберите главное'}</p>
          </li>
          <li>
            <span className="today-thread-node" aria-hidden="true" />
            <span className="eyebrow">Завтра</span>
            <p>{reflection?.nextStep || (reflection ? 'Шаг ещё не записан' : 'После закрытия дня')}</p>
          </li>
        </ol>
      </section>

      <div className="today-work">
        <DailyBigThree priorities={priorities} closed={Boolean(reflection)} onAdd={() => setDialog('priority')} showAdd={day.length > 0} />
        <div className="today-daily">
          <section aria-labelledby="today-habit-title" className="apex-card today-quick-card">
            <span className="today-tile brand-tile"><Sprout size={19} aria-hidden="true" /></span>
            <div className="today-quick-copy">
              <h2 className="section-title" id="today-habit-title">Ближайшая привычка</h2>
              <p>{habit?.title ?? (reflection ? 'День закрыт' : 'На сегодня нет ожидающих повторений')}</p>
              {habit && <p className="secondary text-xs">{runningHabit ? 'Сессия открыта' : recovery ? `Минимум · ${formatDurationRu(Math.min(2, habit.plan.expectedMinutes))}` : formatDurationRu(habit.plan.expectedMinutes)}</p>}
            </div>
            <button type="button" className="action today-quick-action" onClick={habit ? startHabit : () => navigate('habits')}>
              {habit ? <Play size={14} aria-hidden="true" /> : <ArrowRight size={14} aria-hidden="true" />}
              {runningHabit ? 'К таймеру' : habit ? 'Начать' : 'К привычкам'}
            </button>
          </section>
          <section className="apex-card today-quick-card" aria-labelledby="shutdown-title">
            <span className="today-tile brand-tile">{reflection ? <Check size={19} className="success-text" aria-hidden="true" /> : <MoonStar size={19} aria-hidden="true" />}</span>
            <div className="today-quick-copy">
              <h2 className="section-title" id="shutdown-title">{reflection ? 'Итог дня' : 'Закрытие дня'}</h2>
              <p>{reflection ? reflection.win || 'Итог сохранён' : 'Подведите итог и разберите оставшиеся дела.'}</p>
            </div>
            <button type="button" className="action today-quick-action" onClick={() => setDialog('closing')}>
              {reflection ? <><Pencil size={14} aria-hidden="true" /> Изменить итог</> : <>Закрыть день <ArrowRight size={14} aria-hidden="true" /></>}
            </button>
          </section>
        </div>
      </div>

      <PinnedActivityCard today={today} />
      <details ref={progress} className="disclosure apex-card today-disclosure">
        <summary><span><BarChart3 size={17} aria-hidden="true" /> Прогресс и баланс</span><ChevronDown size={17} aria-hidden="true" /></summary>
        <div className="today-disclosure-body grid gap-4">
          <ProfileLevelCard today={today} />
          <DayAllocationBar today={today} />
          <BivrestTracker today={today} />
        </div>
      </details>

      <details className="disclosure apex-card today-disclosure">
        <summary><span><NotebookPen size={17} aria-hidden="true" /> Привычки сегодня и история</span><ChevronDown size={17} aria-hidden="true" /></summary>
        <div className="today-disclosure-body today-grid grid items-start gap-4"><HabitTodayList today={today} /><ConsistencyPanel today={today} /></div>
      </details>

      <nav className="today-shortcuts" aria-label="Ваши маршруты">
        {shortcuts.map(({ screen, title }) => <button key={screen} type="button" className="action action-quiet" onClick={() => navigate(screen)}>{title} <ArrowRight size={14} aria-hidden="true" /></button>)}
      </nav>
      {dialog === 'priority' && <CreateTaskModal defaultDate={today} defaultPriority heading="Приоритет дня" onClose={() => setDialog(undefined)} />}
      {dialog === 'closing' && <ShutdownDialog key={today} date={today} onClose={() => setDialog(undefined)} />}
    </div>
  );
}
