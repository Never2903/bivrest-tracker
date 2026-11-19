import { useState, type FormEvent } from 'react';
import { BatteryCharging, ChevronDown, Leaf, Pause, Pencil, Plus } from 'lucide-react';
import { useApexStore } from '../../store/useApexStore';
import type { Habit } from '../../types/apex';
import { EFFORT_LABELS, getHabitTrajectory, hasHabitSpace, isHabitActive, MAX_ACTIVE_HABITS } from '../../utils/behavior';
import { formatShortRuDate, getLastNDays } from '../../utils/date';
import { useToday } from '../../utils/useToday';
import { AtlasHero, AtlasReadout } from '../layout/AtlasHero';
import { ConsistencyPanel } from './ConsistencyPanel';
import { HabitForm } from './HabitForm';
import { HabitTodayList } from './HabitTodayList';
import { EnergyChart, HabitHeatmap } from './ResourceCharts';

export function HabitsEnergyTracker() {
  const today = useToday();
  const habits = useApexStore((state) => state.habits);
  const pause = useApexStore((state) => state.pauseHabit);
  const save = useApexStore((state) => state.saveHabit);
  const notify = useApexStore((state) => state.showNotice);
  const [editing, setEditing] = useState<Habit | 'new' | null>(null);
  const active = habits.filter(isHabitActive);
  const archived = habits.filter((habit) => !isHabitActive(habit));
  const space = hasHabitSpace(habits);

  return (
    <div className="atlas-page">
      <AtlasHero title="Привычки и энергия" realm="midgard" eyebrow="Мидгард · Личный ритм"
        subtitle="Небольшие повторения, восстановление и наблюдения за самочувствием."
        aside={<AtlasReadout value={<>{active.length} <span>/ {MAX_ACTIVE_HABITS}</span></>} label="Активных привычек" />}>
        <button type="button" className="action action-primary" onClick={() => setEditing('new')}><Plus size={16} aria-hidden="true" /> Новая привычка</button>
      </AtlasHero>

      <div className="today-grid grid items-start gap-4 md:gap-5">
        <div className="atlas-habit-column">
          <HabitTodayList today={today} standalone />
          <section className="apex-card atlas-key-card panel" data-realm="midgard" aria-labelledby="wellbeing-title">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h2 className="section-title flex items-center gap-2" id="wellbeing-title"><BatteryCharging size={17} className="success-text" aria-hidden="true" /> Дневник самочувствия</h2>
              <time className="badge" dateTime={today}>{formatShortRuDate(today)}</time>
            </div>
            <WellbeingForm key={today} today={today} />
          </section>
        </div>
        <div className="atlas-habit-column">
          <ConsistencyPanel today={today} />
          <EnergyChart today={today} />
        </div>
      </div>

      <section className="apex-card panel" aria-labelledby="library-title">
        <header className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div><h2 className="section-title" id="library-title">Мои привычки</h2><p className="secondary mt-1 text-xs">{active.length ? 'Можно поставить привычку на паузу без потери истории.' : 'Начните с одной привычки. Вторую можно включить позже.'}</p></div>
          <span className="badge">{active.length} из {MAX_ACTIVE_HABITS} в работе</span>
        </header>
        {active.length > 0 && <ul>{active.map((habit) => {
          const plan = habit.plan!;
          const trajectory = getHabitTrajectory([habit], today);
          return (
            <li key={habit.id} className="quiet-border flex flex-wrap items-center gap-2 border-t py-3">
              <div className="min-w-[10rem] flex-1">
                <h3 className="row-title">{habit.title}</h3>
                <p className="secondary tabular mt-1 text-xs">{plan.expectedMinutes} мин · {EFFORT_LABELS[plan.energy].toLowerCase()} нагрузка · {trajectory.opportunities ? `${trajectory.completed} из ${trajectory.opportunities} повторений` : 'история только начинается'}</p>
              </div>
              <button className="action-icon" type="button" aria-label={`Настроить: ${habit.title}`} onClick={() => setEditing(habit)}><Pencil size={15} aria-hidden="true" /></button>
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
                  <button className="action action-small" type="button" onClick={() => setEditing(habit)}>Настроить</button>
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
      </section>
      <HabitHeatmap today={today} />
      {editing && <HabitForm habit={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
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
