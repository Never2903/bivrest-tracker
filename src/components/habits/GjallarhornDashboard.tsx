import type { ReactNode } from 'react';
import {
  BarChart3, Bell, CalendarDays, Check, ChevronLeft, ChevronRight, Clock3, Heart, Layers2, Pencil, Play, Plus, Sparkles, Zap,
} from 'lucide-react';
import type { Habit, HabitMark, HabitPlan, Skill } from '../../types/apex';
import { EFFORT_LABELS, formatHabitCue, getHabitMark, isRecoveryOpportunity } from '../../utils/behavior';
import { addDaysISO, getCurrentWeekDays, getWeekdayShort, parseLocalDate } from '../../utils/date';
import { Star } from '../skills/CrownVisuals';
import { GjallarhornArt, GjIdentity, GjRule, GjSigil, GjSkillProgress, HabitIcon, RuneIcon, gjArt } from './GjallarhornVisuals';

const dayLabel = new Intl.DateTimeFormat('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' });
const minuteLabel = new Intl.NumberFormat('ru-RU', { style: 'unit', unit: 'minute', unitDisplay: 'long' });

type PlannedHabit = Habit & { plan: HabitPlan };

interface DashboardProps {
  today: string;
  day: string;
  habits: Habit[];
  dayHabits: Habit[];
  next?: PlannedHabit;
  focus?: PlannedHabit;
  skill?: Skill;
  skillGroup?: string;
  icon?: string;
  closed: boolean;
  pendingTitle?: string;
  onSelectDay: (value: string) => void;
  onSelectHabit: (id: string) => void;
  onStart: (habit: PlannedHabit, mode: HabitMark) => void;
  onResume: () => void;
  onEdit: (habit: Habit | 'new', opener: HTMLButtonElement) => void;
  children: ReactNode;
}

export function GjallarhornDashboard({
  today, day, habits, dayHabits, next, focus, skill, skillGroup, icon, closed, pendingTitle,
  onSelectDay, onSelectHabit, onStart, onResume, onEdit, children,
}: DashboardProps) {
  const isToday = day === today;
  const week = getCurrentWeekDays(day);
  const markedDays = new Set(week.filter((date) => date <= today && habits.some((habit) => getHabitMark(habit, date))));
  const completeCount = dayHabits.filter((habit) => getHabitMark(habit, day)).length;
  const focusMark = focus && getHabitMark(focus, day);
  const recovering = focus && isToday && !focusMark && !closed && isRecoveryOpportunity(focus, day);
  const canStart = isToday && !closed && focus && focusMark !== 'full';
  const dayName = isToday ? 'Сегодня' : dayLabel.format(parseLocalDate(day));
  const glyph = <HabitIcon skill={skill} fallback={icon} />;

  return <div className="gj-dashboard">
    <header className="gj-page-heading">
      <div className="gj-page-name"><GjSigil /><div><h1 data-gj-heading tabIndex={-1}>Гьяллархорн</h1><p>Панель привычек</p></div>
        <img className="gj-title-weave" src={gjArt.weave} alt="" />
      </div>
      <button type="button" className="gj-button gj-add" onClick={(event) => onEdit('new', event.currentTarget)}><Plus aria-hidden="true" /> Добавить привычку</button>
    </header>

    {pendingTitle && <div className="gj-active-run"><Clock3 size={20} aria-hidden="true" /><span>Открытая сессия · <strong>{pendingTitle}</strong></span>
      <button type="button" className="gj-text-button" onClick={onResume}>Продолжить</button></div>}

    <section className="gj-hero" aria-label={isToday ? 'Привычка в фокусе' : 'Привычка выбранного дня'}>
      <div className="gj-hero-content" key={focus?.id ?? 'empty'}>
        <p className="gj-hero-label">{focus ? recovering ? 'Возврат к привычке' : focus.id === next?.id ? 'Следующая привычка' : 'Привычка в фокусе' : isToday ? 'Ваш следующий шаг' : dayName}</p>
        <div className="gj-hero-name"><RuneIcon>{glyph}</RuneIcon>
          <div><h2>{focus?.title ?? (habits.length ? 'День без привычек' : 'Начните с малого')}</h2>
            <p>{focus ? `${formatHabitCue(focus.plan.cue)} · ${minuteLabel.format(focus.plan.expectedMinutes)}` : habits.length ? 'Выберите другой день или настройте расписание.' : 'Выберите действие, которое хочется повторять.'}</p></div>
          {focus && <button type="button" className="gj-icon-button" onClick={(event) => onEdit(focus, event.currentTarget)}
            aria-label={`Настроить: ${focus.title}`}><Pencil size={18} aria-hidden="true" /></button>}
        </div>
        <div className="gj-hero-actions">
          {focus && canStart ? <>
            <button type="button" className="gj-button gj-primary" onClick={() => onStart(focus, recovering ? 'minimum' : 'full')}>
              <Play fill="currentColor" aria-hidden="true" /> {recovering ? 'Начать с минимума' : focusMark === 'minimum' ? 'Полная версия' : 'Начать'}
            </button>
            {focusMark !== 'minimum' && <button type="button" className="gj-button gj-minimum" onClick={() => onStart(focus, recovering ? 'full' : 'minimum')}
              aria-label={recovering ? undefined : `Начать минимум: ${focus.plan.twoMinuteVersion}`}>{recovering ? 'Полная версия' : focus.plan.twoMinuteVersion}</button>}
          </> : focusMark === 'full' || focusMark === 'minimum'
            ? <span className="gj-status-pill"><Check size={20} aria-hidden="true" /> {focusMark === 'minimum' ? 'Минимум выполнен' : 'Выполнено'}</span>
            : !habits.length
              ? <button type="button" className="gj-button gj-primary" onClick={(event) => onEdit('new', event.currentTarget)}><Plus aria-hidden="true" /> Создать первую привычку</button>
              : !isToday ? <button type="button" className="gj-button" onClick={() => onSelectDay(today)}>К сегодняшнему дню</button>
                : closed ? <span className="gj-status-pill">День закрыт</span> : null}
        </div>
        {recovering && <p className="gj-recovery">После пропуска достаточно короткой версии.</p>}
      </div>
      <GjallarhornArt icon={glyph} />
    </section>

    <GjRule star />
    {focus && <div className="gj-recipe-grid" key={focus.id}>
      <section className="gj-recipe" aria-label="План привычки">
        <dl className="gj-recipe-lines">
          <RecipeLine icon={<Bell />} label="Сигнал" text={formatHabitCue(focus.plan.cue)} />
          <RecipeLine icon={<Heart />} label="Что поможет начать" text={focus.plan.enjoyablePairing || '—'} />
          <RecipeLine icon={<Play />} label="Действие" text={focus.plan.action ?? focus.title} />
          <RecipeLine icon={<Layers2 />} label="Минимум" text={focus.plan.twoMinuteVersion} />
          <RecipeLine icon={<Sparkles />} label="Награда" text={focus.plan.reward || 'Отметка о выполнении'} />
        </dl>
        <dl className="gj-recipe-meta">
          <div><RuneIcon round><Zap /></RuneIcon><div><dt>Длительность</dt><dd>{minuteLabel.format(focus.plan.expectedMinutes)}</dd></div></div>
          <div><RuneIcon round><BarChart3 /></RuneIcon><div><dt>Нагрузка</dt><dd>{EFFORT_LABELS[focus.plan.energy]}</dd></div></div>
        </dl>
      </section>
      <GjIdentity statement={focus.plan.identityStatement} />
    </div>}

    <section className="gj-day-ribbon" aria-label="Привычки на выбранную дату">
      <div className="gj-day-summary">
        <CalendarDays aria-hidden="true" /><div><h2>{dayName} <span>· {completeCount} из {dayHabits.length}</span></h2>
          {!isToday && <button type="button" className="gj-text-button" onClick={() => onSelectDay(today)}>На сегодня</button>}</div>
      </div>
      {dayHabits.length ? <ul className="gj-day-items">
        {dayHabits.map((habit) => {
          const mark = getHabitMark(habit, day);
          const isNext = isToday && habit.id === next?.id && !closed;
          const label = mark === 'full' ? 'Выполнено' : mark === 'minimum' ? 'Минимум' : isNext ? 'Далее' : day < today || closed ? 'Без отметки' : isToday ? 'Позже' : 'Запланировано';
          return <li key={habit.id}><button type="button" onClick={() => onSelectHabit(habit.id)} disabled={!habit.plan}
            aria-pressed={habit.id === focus?.id} data-done={Boolean(mark)}>
            <RuneIcon round tone={mark ? 'mint' : isNext ? 'gold' : 'dim'}>{mark ? <Check /> : isNext ? <Play /> : <Clock3 />}</RuneIcon>
            <span><strong>{habit.title}</strong><small>{label}</small></span>
          </button></li>;
        })}
      </ul> : <p className="gj-day-empty">На эту дату нет запланированных повторений.</p>}
    </section>

    <div className="gj-week" aria-label="Созвездие недели">
      <div className="gj-week-stars">
        <h2><Star /> Созвездие недели</h2>
        <div className="gj-star-line" aria-hidden="true">{week.map((date) => <span key={date} data-lit={markedDays.has(date)}><Star /></span>)}</div>
        <p aria-live="polite"><strong>{markedDays.size}</strong> из 7 дней с отметкой</p>
      </div>
      {skill && <GjSkillProgress skill={skill} group={skillGroup} />}
    </div>

    <div className="gj-week-nav" role="group" aria-label="Дни недели">
      <button type="button" className="gj-icon-button" aria-label="Предыдущая неделя" onClick={() => onSelectDay(addDaysISO(day, -7))}><ChevronLeft aria-hidden="true" /></button>
      <div className="gj-week-days">{week.map((date) => <button type="button" key={date} aria-pressed={date === day} aria-current={date === today ? 'date' : undefined}
        aria-label={dayLabel.format(parseLocalDate(date))} onClick={() => onSelectDay(date)}><span>{getWeekdayShort(date)}</span> {parseLocalDate(date).getDate()}</button>)}</div>
      <button type="button" className="gj-icon-button" aria-label="Следующая неделя" onClick={() => onSelectDay(addDaysISO(day, 7))}><ChevronRight aria-hidden="true" /></button>
    </div>
    {children}
  </div>;
}

function RecipeLine({ icon, label, text }: { icon: ReactNode; label: string; text: string }) {
  return <div><dt><span aria-hidden="true">{icon}</span>{label}</dt><dd>{text}</dd></div>;
}
