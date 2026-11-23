import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, m, useReducedMotion } from 'framer-motion';
import { BatteryCharging, ChevronDown, Leaf, Pause, Pencil, Shield } from 'lucide-react';
import { buildCrownWorlds, findCrownNode } from '../../data/crownTree';
import { useApexStore } from '../../store/useApexStore';
import type { Habit, HabitMark, HabitPlan } from '../../types/apex';
import { EFFORT_LABELS, getHabitMark, getHabitTrajectory, getNextPlannedHabit, hasHabitSpace, isHabitActive, isHabitDue, isRecoveryOpportunity, MAX_ACTIVE_HABITS } from '../../utils/behavior';
import { formatShortRuDate, getLastNDays } from '../../utils/date';
import { getHabitSessionTarget, readHabitSession, startHabitSession, toggleHabitSession, writeHabitSession, type HabitSession } from '../../utils/habitSession';
import { useToday } from '../../utils/useToday';
import { ConsistencyPanel } from './ConsistencyPanel';
import { FettersDashboard } from './FettersDashboard';
import { GjallarhornDashboard } from './GjallarhornDashboard';
import { GJ_EASE } from './GjallarhornVisuals';
import { HabitForm } from './HabitForm';
import { HabitCompletion, HabitRun, type CompletedHabit } from './HabitRun';
import { EnergyChart, HabitHeatmap } from './ResourceCharts';
import './gjallarhorn.css';
import './fetters.css';

type PlannedHabit = Habit & { plan: HabitPlan };
type Scene = 'dashboard' | 'session' | 'completion';

const hasPlan = (habit: Habit): habit is PlannedHabit => Boolean(habit.plan);

export function HabitsEnergyTracker() {
  const today = useToday();
  const habits = useApexStore((state) => state.habits);
  const skills = useApexStore((state) => state.skills);
  const spheres = useApexStore((state) => state.spheres);
  const layout = useApexStore((state) => state.crownLayout);
  const reflections = useApexStore((state) => state.reflections);
  const habitFocusRequested = useApexStore((state) => state.habitFocusRequested);
  const notify = useApexStore((state) => state.showNotice);
  const [editing, setEditing] = useState<Habit | 'new' | null>(null);
  const [mode, setMode] = useState<'gjallarhorn' | 'fetters'>(() => (window.location.hash === '#fetters' ? 'fetters' : 'gjallarhorn'));
  const [selectedDay, setSelectedDay] = useState<string>();
  const [selectedHabit, setSelectedHabit] = useState<string>();
  const [initial] = useState(() => {
    const saved = readHabitSession();
    if (!habitFocusRequested) return { session: saved, open: false };
    if (getHabitSessionTarget(saved, today, habits, reflections)) return { session: saved, open: true };
    const next = reflections[today] ? undefined : getNextPlannedHabit(habits, today);
    if (!next) return { session: saved, open: false };
    const mode = isRecoveryOpportunity(next, today) ? 'minimum' : 'full';
    return { session: startHabitSession(next.id, today, mode, next.plan.expectedMinutes, Date.now()), open: true };
  });
  const [session, setSession] = useState(initial.session);
  const [scene, setScene] = useState<Scene>(initial.open ? 'session' : 'dashboard');
  const [completion, setCompletion] = useState<CompletedHabit>();
  const reduced = useReducedMotion();
  const page = useRef<HTMLDivElement>(null);
  const formOpener = useRef<HTMLButtonElement>();
  const moveFocus = useRef(initial.open);
  const finishedSession = useRef<HabitSession>();
  const day = selectedDay ?? today;
  const dayHabits = habits.filter((habit) => (habit.plan && isHabitDue(habit, day)) || getHabitMark(habit, day));
  const planned = dayHabits.filter(hasPlan);
  const next = getNextPlannedHabit(planned, day);
  const focus = planned.find((habit) => habit.id === selectedHabit) ?? next ?? planned[0];
  const runHabit = getHabitSessionTarget(session, today, habits, reflections);
  const shownHabit = scene === 'session' ? runHabit : focus;
  const skill = shownHabit?.skillId ? skills.find((item) => item.id === shownHabit.skillId) : undefined;
  const sphere = spheres.find((item) => item.id === shownHabit?.sphereId);
  const worlds = useMemo(() => buildCrownWorlds(skills, layout), [skills, layout]);
  const skillGroup = findCrownNode(worlds, skill?.id)?.world.title ?? sphere?.name;
  const view = scene === 'session' && (!runHabit || !session) ? 'dashboard' : scene;

  useEffect(() => {
    if (initial.open) writeHabitSession(initial.session);
  }, [initial]);

  useEffect(() => {
    function openLinkedMode() {
      const { hash } = window.location;
      if (hash !== '#fetters' && hash !== '#gjallarhorn') return;
      setMode(hash === '#fetters' ? 'fetters' : 'gjallarhorn');
      setScene('dashboard');
    }
    openLinkedMode();
    window.addEventListener('hashchange', openLinkedMode);
    return () => window.removeEventListener('hashchange', openLinkedMode);
  }, []);

  useEffect(() => {
    if (!session || runHabit) return;
    setSession(null);
    writeHabitSession(null);
    setScene('dashboard');
  }, [session, runHabit]);

  function changeSession(value: HabitSession | null) {
    setSession(value);
    writeHabitSession(value);
  }

  function openScene(value: Scene) {
    moveFocus.current = true;
    setScene(value);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function chooseDay(value: string) {
    setSelectedDay(value === today ? undefined : value);
    setSelectedHabit(undefined);
  }

  function begin(habit: PlannedHabit, mark: HabitMark) {
    if (day !== today || reflections[today] || !isHabitDue(habit, today) || getHabitMark(habit, today) === 'full') return;
    if (runHabit && session) {
      if (runHabit.id !== habit.id) notify('Открыта другая сессия. Завершите её или вернитесь к привычкам.');
    } else changeSession(startHabitSession(habit.id, day, mark, habit.plan.expectedMinutes, Date.now()));
    openScene('session');
  }

  function finish() {
    if (!session || !runHabit || finishedSession.current === session) return;
    finishedSession.current = session;
    const state = useApexStore.getState();
    const current = state.habits.find((habit) => habit.id === runHabit.id);
    if (!current?.plan || state.reflections[session.date] || !isHabitDue(current, session.date)) {
      changeSession(null);
      notify('Эта сессия больше не доступна для отметки.');
      openScene('dashboard');
      return;
    }
    const previous = getHabitMark(current, session.date);
    changeSession(null);
    setSelectedHabit(undefined);
    if (previous === session.mode || previous === 'full') {
      notify('Отметка за этот день уже сохранена.');
      openScene('dashboard');
      return;
    }
    state.recordHabit(current.id, session.date, session.mode);
    setCompletion({ habitId: current.id, date: session.date, title: current.title, identity: current.plan.identityStatement, reward: current.plan.reward, previous, mark: session.mode });
    openScene('completion');
  }

  function undo() {
    if (!completion) return;
    const state = useApexStore.getState();
    const habit = state.habits.find((item) => item.id === completion.habitId);
    if (habit && !state.reflections[completion.date] && getHabitMark(habit, completion.date) === completion.mark) {
      state.recordHabit(completion.habitId, completion.date, completion.previous);
    }
    setCompletion(undefined);
    openScene('dashboard');
  }

  function edit(habit: Habit | 'new', opener: HTMLButtonElement) {
    formOpener.current = opener;
    setEditing(habit);
  }

  return <div ref={page} className="gj-page" id="gjallarhorn" data-view={view} data-mode={mode}>
    {view === 'dashboard' && (
      <div className="gj-mode-switch">
        <div className="gj-mode-tabs" role="group" aria-label="Раздел привычек">
          <button
            type="button"
            data-mode="gjallarhorn"
            aria-pressed={mode === 'gjallarhorn'}
            onClick={() => setMode('gjallarhorn')}
          >
            <Leaf size={15} aria-hidden="true" /> Гьяллархорн
          </button>
          <button
            type="button"
            data-mode="fetters"
            aria-pressed={mode === 'fetters'}
            onClick={() => setMode('fetters')}
          >
            <Shield size={15} aria-hidden="true" /> Оковы
          </button>
        </div>
      </div>
    )}
    <AnimatePresence mode="wait" initial={false}>
      <m.div key={view === 'dashboard' ? `${view}-${mode}` : view} className="gj-scene"
        variants={{ enter: { opacity: 0, y: 8, pointerEvents: 'none' }, shown: { opacity: 1, y: 0, pointerEvents: 'auto' }, leave: { opacity: 0, y: -5, pointerEvents: 'none' } }}
        initial={reduced ? false : 'enter'} animate="shown" exit="leave" transition={{ duration: reduced ? 0 : .24, ease: GJ_EASE }}
        onAnimationComplete={(value) => {
          if (value !== 'shown' || !moveFocus.current) return;
          moveFocus.current = false;
          page.current?.querySelector<HTMLElement>('[data-gj-heading]')?.focus({ preventScroll: true });
        }}>
        {view === 'session' && runHabit && session ? <HabitRun habit={runHabit} session={session} skill={skill} skillGroup={skillGroup} icon={sphere?.icon}
          onBack={() => openScene('dashboard')} onToggle={() => changeSession(toggleHabitSession(session, Date.now()))}
          onMinimum={() => changeSession(startHabitSession(runHabit.id, session.date, 'minimum', runHabit.plan.expectedMinutes, Date.now()))}
          onFinish={finish} onCancel={() => { changeSession(null); openScene('dashboard'); }} />
          : view === 'completion' && completion ? <HabitCompletion completion={completion} onBack={() => { setCompletion(undefined); openScene('dashboard'); }} onUndo={undo} />
            : mode === 'fetters'
              ? <FettersDashboard />
              : <GjallarhornDashboard today={today} day={day} habits={habits} dayHabits={dayHabits} next={next} focus={focus}
                skill={skill} skillGroup={skillGroup} icon={sphere?.icon} closed={Boolean(reflections[day])} pendingTitle={runHabit?.title}
                onSelectDay={chooseDay} onSelectHabit={setSelectedHabit} onStart={begin} onResume={() => openScene('session')} onEdit={edit}>
                <HabitSupport today={today} habits={habits} onEdit={edit} />
              </GjallarhornDashboard>}
      </m.div>
    </AnimatePresence>
    {editing && <HabitForm habit={editing === 'new' ? undefined : editing} onClose={() => {
      setEditing(null);
      window.requestAnimationFrame(() => (formOpener.current?.isConnected ? formOpener.current : page.current?.querySelector<HTMLButtonElement>('.gj-add'))?.focus({ preventScroll: true }));
    }} />}
  </div>;
}

function HabitSupport({ today, habits, onEdit }: { today: string; habits: Habit[]; onEdit: (habit: Habit, opener: HTMLButtonElement) => void }) {
  const pause = useApexStore((state) => state.pauseHabit);
  const save = useApexStore((state) => state.saveHabit);
  const notify = useApexStore((state) => state.showNotice);
  const active = habits.filter(isHabitActive);
  const archived = habits.filter((habit) => !isHabitActive(habit));
  const space = hasHabitSpace(habits);

  return (
    <div className="gj-support">
      <details className="gj-disclosure gj-support-card">
        <summary><span>Мои привычки <small>{active.length} из {MAX_ACTIVE_HABITS} в работе</small></span><ChevronDown aria-hidden="true" size={20} /></summary>
        <div className="gj-support-body">
        {active.length > 0 && <ul>{active.filter(hasPlan).map((habit) => {
          const trajectory = getHabitTrajectory([habit], today);
          return (
            <li key={habit.id} className="gj-library-row">
              <div className="min-w-[10rem] flex-1">
                <h3 className="row-title">{habit.title}</h3>
                <p className="secondary tabular mt-1 text-xs">{habit.plan.expectedMinutes} мин · {EFFORT_LABELS[habit.plan.energy].toLowerCase()} нагрузка · {trajectory.opportunities ? `${trajectory.completed} из ${trajectory.opportunities} повторений` : 'история только начинается'}</p>
              </div>
              <button className="action-icon" type="button" aria-label={`Настроить: ${habit.title}`} onClick={(event) => onEdit(habit, event.currentTarget)}><Pencil size={15} aria-hidden="true" /></button>
              <button className="action-icon" type="button" aria-label={`Пауза: ${habit.title}`} onClick={() => pause(habit.id)}><Pause size={15} aria-hidden="true" /></button>
            </li>
          );
        })}</ul>}
        {archived.length > 0 && <details className="disclosure quiet-border border-t">
          <summary className="secondary text-sm"><span>На потом и на паузе · {archived.length}</span><ChevronDown size={16} aria-hidden="true" /></summary>
          <ul className="grid gap-2">
            {archived.map((habit) => {
              const marks = habit.completedDates.length + (habit.minimumDates?.length ?? 0);
              return (
                <li key={habit.id} className="inset flex flex-wrap items-center gap-2 p-3">
                  <div className="min-w-[10rem] flex-1"><h3 className="row-title">{habit.title}</h3><p className="secondary mt-1 text-xs">{habit.plan ? 'На паузе' : 'Нужно задать подсказку и минимум'}{marks ? ` · отметок: ${marks}` : ''}</p>
                    {marks > 0 && <details className="disclosure mt-1"><summary className="secondary text-xs"><span>Сохранённые отметки</span><ChevronDown size={13} aria-hidden="true" /></summary><p className="secondary break-words text-xs">{[...habit.completedDates, ...(habit.minimumDates ?? [])].sort().reverse().slice(0, 15).map(formatShortRuDate).join(', ')}</p></details>}
                  </div>
                  <button className="action action-small" type="button" onClick={(event) => onEdit(habit, event.currentTarget)}>Настроить</button>
                  {habit.plan && space && <button className="action action-small" type="button" onClick={() => {
                    if (!habit.plan) return;
                    const result = save({ title: habit.title, sphereId: habit.sphereId, plan: habit.plan, active: true }, habit.id);
                    if (!result.ok) notify(result.error);
                  }}><Leaf size={14} aria-hidden="true" /> Возобновить</button>}
                </li>
              );
            })}
          </ul>
        </details>}
        {!habits.length && <p className="gj-muted">Добавьте привычку, чтобы настроить её расписание.</p>}
        </div>
      </details>
      <details className="gj-disclosure gj-support-card">
        <summary><span>История и самочувствие</span><ChevronDown aria-hidden="true" size={20} /></summary>
        <div className="gj-support-body gj-insights">
          <div className="gj-insight-column">
            <ConsistencyPanel today={today} />
            <HabitHeatmap today={today} />
          </div>
          <div className="gj-insight-column">
            <section className="apex-card panel" aria-labelledby="wellbeing-title">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <h2 className="section-title flex items-center gap-2" id="wellbeing-title"><BatteryCharging size={17} className="success-text" aria-hidden="true" /> Дневник самочувствия</h2>
                <time className="badge" dateTime={today}>{formatShortRuDate(today)}</time>
              </div>
              <WellbeingForm key={today} today={today} />
            </section>
            <EnergyChart today={today} />
          </div>
        </div>
      </details>
    </div>
  );
}

const ratings = [
  { key: 'energy', label: 'Энергия' }, { key: 'focus', label: 'Концентрация' }, { key: 'stress', label: 'Напряжение' },
] as const;

function WellbeingForm({ today }: { today: string }) {
  const entries = useApexStore((state) => state.checkIns);
  const save = useApexStore((state) => state.upsertCheckIn);
  const existing = entries.find((entry) => entry.date === today);
  const [draft, setDraft] = useState(existing ?? { date: today, note: '', energy: undefined, focus: undefined, stress: undefined });
  const [saved, setSaved] = useState(false);
  const recentDays = new Set(getLastNDays(7, today));
  const recent = entries.filter((entry) => recentDays.has(entry.date)).sort((first, second) => second.date.localeCompare(first.date));

  function submit(event: FormEvent) {
    event.preventDefault();
    save({ ...draft, note: draft.note.trim() });
    setSaved(true);
  }

  return (
    <div className="pb-5 pt-1">
      <p className="secondary mb-3 text-sm">Необязательная самооценка. Пустая шкала остаётся пустой, даже если добавить заметку.</p>
      <form className="grid gap-3" onSubmit={submit}>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {ratings.map(({ key, label }) => <label className="field" key={key}>{label}
            <select className="control tabular" value={draft[key] ?? ''} onChange={(event) => { setSaved(false); setDraft({ ...draft, [key]: event.target.value ? Number(event.target.value) : undefined }); }}>
              <option value="">Не отмечено</option>
              {Array.from({ length: 10 }, (_, index) => <option key={index + 1} value={index + 1}>{index + 1} из 10</option>)}
            </select>
          </label>)}
        </div>
        <label className="field">Заметка<textarea className="control" placeholder="Что заметили сегодня?" maxLength={800} value={draft.note} onChange={(event) => { setSaved(false); setDraft({ ...draft, note: event.target.value }); }} /></label>
        <div className="flex items-center gap-3"><button type="submit" className="action">Сохранить запись</button><span role="status" className="success-text text-xs">{saved ? 'Запись сохранена' : ''}</span></div>
      </form>
      {recent.length > 0 && <div className="mt-4">
        <h3 className="section-title mb-2">Последние 7 дней · {recent.length} записей</h3>
        <ul>{recent.map((entry) => <li key={entry.date} className="quiet-border grid gap-1 border-t py-2 text-sm"><time className="secondary text-xs" dateTime={entry.date}>{formatShortRuDate(entry.date)}</time><p className="secondary tabular text-xs">{ratings.map(({ key, label }) => `${label}: ${entry[key] ?? '—'}`).join(' · ')}</p>{entry.note && <p className="break-words">{entry.note}</p>}</li>)}</ul>
      </div>}
    </div>
  );
}
