import { useState, type FormEvent } from 'react';
import { ArrowUpRight, Award, BarChart3, Check, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { useApexStore } from '../../store/useApexStore';
import { completionDate, formatFocus, getHabitTrajectory, getPlanningHistory, sumFocusSeconds } from '../../utils/behavior';
import { addDaysISO, formatDurationRu, formatShortRuDate, getCurrentWeekDays, getWeekStartISO } from '../../utils/date';
import { getSkillTrend, getSphereTime, numberRu } from '../../utils/progress';
import { useToday } from '../../utils/useToday';
import { ConsistencyPanel } from '../habits/ConsistencyPanel';
import { AtlasHero } from '../layout/AtlasHero';
import { ProgressRing } from '../ui/ProgressRing';
import { ActivityChronicle } from './ActivityChronicle';

const EARLIEST_WEEK = -52;

export function WeeklyReview() {
  const today = useToday();
  const tasks = useApexStore((state) => state.tasks);
  const habits = useApexStore((state) => state.habits);
  const spheres = useApexStore((state) => state.spheres);
  const skills = useApexStore((state) => state.skills);
  const reflections = useApexStore((state) => state.reflections);
  const navigate = useApexStore((state) => state.setActiveScreen);
  const [weekOffset, setWeekOffset] = useState(0);
  const first = getWeekStartISO(addDaysISO(today, weekOffset * 7));
  const weekDays = getCurrentWeekDays(first);
  const last = weekDays[6] < today ? weekDays[6] : today;
  const week = new Set(weekDays.filter((day) => day <= today));
  const planning = getPlanningHistory(tasks, first, last, today);
  const complete = tasks.filter((task) => week.has(completionDate(task) ?? ''));
  const habitHistory = getHabitTrajectory(habits, today, week.size, last);
  const focus = sumFocusSeconds(tasks, week);
  const daysClosed = weekDays.filter((day) => reflections[day]);
  const balance = getSphereTime(spheres, tasks, [...week]);
  const topSkills = skills.map((skill) => ({ skill, xp: getSkillTrend(skill, week.size, last).total }))
    .filter((entry) => entry.xp > 0).sort((firstSkill, secondSkill) => secondSkill.xp - firstSkill.xp).slice(0, 3);

  return (
    <div className="atlas-page">
      <ActivityChronicle tasks={tasks} habits={habits} today={today} weekOffset={weekOffset} earliestOffset={EARLIEST_WEEK} onSelectWeek={setWeekOffset} />
      <AtlasHero title="Итоги недели" headingLevel={2} realm="alfheim" eyebrow={<><time dateTime={first}>{formatShortRuDate(first)}</time> — <time dateTime={weekDays[6]}>{formatShortRuDate(weekDays[6])}</time></>}
        subtitle="Сверьте планы с тем, что получилось, и выберите один следующий шаг.">
        <div className="flex items-center gap-1.5" role="group" aria-label="Выбор недели">
          <button type="button" className="action-icon" aria-label="Предыдущая неделя" disabled={weekOffset <= EARLIEST_WEEK} onClick={() => setWeekOffset((value) => value - 1)}>
            <ChevronLeft size={18} aria-hidden="true" />
          </button>
          <button type="button" className="action action-small" aria-pressed={weekOffset === 0} onClick={() => setWeekOffset(0)}>
            {weekOffset === 0 ? 'Эта неделя' : weekOffset === -1 ? 'Прошлая' : `${Math.abs(weekOffset)} нед. назад`}
          </button>
          <button type="button" className="action-icon" aria-label="Следующая неделя" disabled={weekOffset >= 0} onClick={() => setWeekOffset((value) => Math.min(0, value + 1))}>
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        </div>
      </AtlasHero>
      <section className="apex-card atlas-week-metrics" aria-label="Показатели недели">
        <dl className="metric-strip">
          <div><dt className="secondary text-xs">Завершено в срок</dt><dd className="metric-number mt-1">{planning.rate === null ? '—' : `${planning.rate}%`}</dd><dd className="secondary mt-1 text-xs">{planning.total ? `${planning.completed} из ${planning.total} задач` : 'Нет закрытых планов'}</dd></div>
          <div><dt className="secondary text-xs">По таймеру</dt><dd className="metric-number mt-1">{formatFocus(focus)}</dd><dd className="secondary mt-1 text-xs">{focus ? 'Записанное время' : 'Нет записей'}</dd></div>
          <div><dt className="secondary text-xs">Повторения</dt><dd className="metric-number mt-1">{habitHistory.opportunities ? habitHistory.completed : '—'}</dd><dd className="secondary mt-1 text-xs">{habitHistory.opportunities ? `${habitHistory.minimum} коротких` : 'Нет данных'}</dd></div>
        </dl>
      </section>
      <div className="today-grid grid items-start gap-4 md:gap-5">
        <section className="apex-card panel" aria-labelledby="weekly-spheres-title">
          <h2 className="section-title flex items-center gap-2" id="weekly-spheres-title"><BarChart3 size={17} className="brand-text" aria-hidden="true" /> Время по сферам</h2>
          <p className="secondary mb-3 mt-1 text-xs">Записи таймера отдельно от плана</p>
          <ul className="space-y-3">{balance.map(({ sphere, planned, actual, target }) => (
            <li key={sphere.id}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1"><span className="row-title flex items-center gap-2"><span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: sphere.color }} />{sphere.name}</span><span className="secondary tabular text-[11px]">План {formatDurationRu(planned)} · Таймер {formatFocus(actual)}</span></div>
              <div className="sample-bar mt-1.5" aria-hidden="true"><span className="progress-fill" style={{ width: `${target ? Math.min(100, actual / 60 / target * 100) : 0}%` }} /></div>
            </li>
          ))}</ul>
        </section>
        <section className="apex-card atlas-key-card panel" data-realm="alfheim" aria-labelledby="weekly-skills-title">
          <h2 className="section-title flex items-center gap-2" id="weekly-skills-title"><Award size={17} className="identity-text" aria-hidden="true" /> Топ-3 навыка</h2>
          <p className="secondary mb-3 mt-1 text-xs">По приросту XP за выбранную неделю</p>
          {topSkills.length ? <ol>{topSkills.map(({ skill, xp }, index) => <li key={skill.id} className="quiet-border flex items-center gap-2 border-t py-2.5"><ProgressRing size={36} value={skill.currentXp / Math.max(1, skill.xpToNextLevel) * 100}><span className="tabular text-xs">{index + 1}</span></ProgressRing><div className="min-w-0 flex-1"><p className="row-title">{skill.name}</p><p className="secondary tabular text-[11px]">Уровень {skill.level}</p></div><span className="success-text tabular shrink-0 text-xs">+{numberRu.format(xp)} XP</span></li>)}</ol> : <p className="inset secondary p-3 text-sm">Пока нет начислений XP за эту неделю.</p>}
          <button type="button" className="action action-quiet action-small mt-2" onClick={() => navigate('skills')}>Дерево навыков <ArrowUpRight size={14} aria-hidden="true" /></button>
        </section>
      </div>
      <div className="today-grid grid items-start gap-4 md:gap-5">
        <section className="apex-card panel" aria-labelledby="wins-title">
          <div className="mb-3 flex items-center justify-between gap-3"><h2 className="section-title" id="wins-title">Маленькие результаты</h2><span className="badge">{complete.length} задач</span></div>
          {complete.length ? <ul>{[...complete].sort((firstTask, secondTask) => (completionDate(secondTask) ?? '').localeCompare(completionDate(firstTask) ?? '')).slice(0, 5).map((task) => <li key={task.id} className="quiet-border flex items-center gap-2.5 border-t py-2.5 text-sm"><Check size={16} aria-hidden="true" className="success-text shrink-0" /><span className="min-w-0 flex-1 break-words">{task.title}</span><time dateTime={completionDate(task)} className="secondary shrink-0 text-xs">{formatShortRuDate(completionDate(task) ?? task.date)}</time></li>)}</ul>
            : <p className="secondary mb-2 text-sm">Здесь появятся выполненные задачи. Короткие версии привычек уже учитываются в повторениях.</p>}
          {daysClosed.length > 0 && <details className="disclosure quiet-border border-t"><summary className="text-sm"><span>Итоги дней · {daysClosed.length}</span><ChevronDown className="subtle" size={16} aria-hidden="true" /></summary><ul className="grid gap-2">{[...daysClosed].reverse().map((day) => <li key={day} className="inset p-3 text-sm"><time dateTime={day} className="eyebrow">{formatShortRuDate(day)}</time><p className="mt-1 break-words">{reflections[day].win || 'День закрыт'}</p>{reflections[day].nextStep && <p className="secondary mt-1 break-words text-xs">Следующий шаг: {reflections[day].nextStep}</p>}</li>)}</ul></details>}
          <button type="button" className="action action-quiet action-small mt-2" onClick={() => navigate('timeline')}>Открыть план <ArrowUpRight size={14} aria-hidden="true" /></button>
        </section>
        <ReflectionForm key={first} weekStart={first} />
      </div>
      <details className="disclosure apex-card px-4 sm:px-6">
        <summary className="section-title"><span>Последние 30 дней привычек</span><ChevronDown size={16} className="subtle" aria-hidden="true" /></summary>
        <div className="pb-4"><ConsistencyPanel today={today} embedded /></div>
      </details>
    </div>
  );
}

function NornKnot() {
  return (
    <svg viewBox="0 0 28 28" width="24" height="24" className="brand-text shrink-0" fill="none" aria-hidden="true">
      <path
        d="M14 4.2C17.4 9.9 18.8 15.2 17.5 19.6C16.7 22.1 14 23.2 11.4 22.2C8.8 21.2 7.8 18.1 9.5 15.5C11.9 11.9 16.9 9.5 22.8 9.2C19.6 14.9 15.4 18.4 10.9 19.6C7.8 20.4 5.2 18.5 5.2 15.5C5.2 11.6 8.6 8.3 14 4.2Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <circle cx="14" cy="14.5" r="2.2" stroke="currentColor" strokeWidth="1.3" opacity=".8" />
    </svg>
  );
}

function ReflectionForm({ weekStart }: { weekStart: string }) {
  const existing = useApexStore((state) => state.weeklyReviews[weekStart]);
  const update = useApexStore((state) => state.updateWeeklyReview);
  const [wins, setWins] = useState(existing?.wins ?? '');
  const [reason, setReason] = useState(existing?.imbalanceReason ?? '');
  const [next, setNext] = useState(existing?.nextWeekFocus ?? '');
  const [saved, setSaved] = useState(false);

  const wovenCount = [wins, reason, next].filter((text) => Boolean(text.trim())).length;

  function submit(event: FormEvent) {
    event.preventDefault();
    update(weekStart, { wins: wins.trim(), imbalanceReason: reason.trim(), nextWeekFocus: next.trim() });
    setSaved(true);
  }

  return (
    <section className="apex-card atlas-key-card panel" data-realm="asgard" aria-labelledby="weekly-note-title">
      <header className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <NornKnot />
          <div>
            <h2 id="weekly-note-title" className="section-title">Нить Норн</h2>
            <p className="secondary text-xs">Прошлое, настоящее и грядущее недели</p>
          </div>
        </div>
        <span className="badge tabular">{wovenCount} / 3 нитей</span>
      </header>
      <form onSubmit={submit} className="grid gap-3">
        <div className="inset grid gap-1.5 border-l-2 border-l-[var(--done)] p-3">
          <p className="eyebrow success-text">Урд · Что было</p>
          <label className="field">
            Что сработало на этой неделе?
            <textarea
              className="control mt-1"
              maxLength={700}
              value={wins}
              onChange={(event) => { setWins(event.target.value); setSaved(false); }}
              placeholder="Один конкретный результат"
            />
          </label>
        </div>

        <div className="inset grid gap-1.5 border-l-2 border-l-[var(--brand)] p-3">
          <p className="eyebrow brand-text">Верданди · Что есть</p>
          <label className="field">
            Что мешало начать или сбивало ритм?
            <textarea
              className="control mt-1"
              maxLength={700}
              value={reason}
              onChange={(event) => { setReason(event.target.value); setSaved(false); }}
              placeholder="Наблюдение, а не оценка себя"
            />
          </label>
        </div>

        <div className="inset grid gap-1.5 border-l-2 border-l-[var(--identity)] p-3">
          <p className="eyebrow identity-text">Скульд · Что будет</p>
          <label className="field">
            Один следующий шаг на грядущую неделю
            <input
              className="control mt-1"
              maxLength={240}
              value={next}
              onChange={(event) => { setNext(event.target.value); setSaved(false); }}
              placeholder="Что попробовать на следующей неделе?"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button type="submit" className="action action-primary">Вплести в летопись</button>
          <span role="status" className="success-text text-xs">{saved ? 'Нить сохранена' : ''}</span>
        </div>
      </form>
    </section>
  );
}
