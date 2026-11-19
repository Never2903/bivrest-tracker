import { Check, CornerDownRight, Leaf, RotateCcw } from 'lucide-react';
import { useApexStore } from '../../store/useApexStore';
import type { Habit } from '../../types/apex';
import { EFFORT_LABELS, getHabitTodayState, isHabitDue } from '../../utils/behavior';
import { getHabitReward } from '../../utils/progress';

const cueText = (habit: Habit) => {
  const cue = habit.plan?.cue;
  if (!cue) return '';
  return cue.kind === 'anchor' ? `После ${cue.trigger.toLowerCase()}` : `${cue.time} · ${cue.location}`;
};

export function HabitTodayList({ today, standalone = false }: { today: string; standalone?: boolean }) {
  const habits = useApexStore((state) => state.habits);
  const skills = useApexStore((state) => state.skills);
  const record = useApexStore((state) => state.recordHabit);
  const closed = useApexStore((state) => Boolean(state.reflections[today]));
  const navigate = useApexStore((state) => state.setActiveScreen);
  const due = habits.filter((habit) => isHabitDue(habit, today) && habit.plan);
  const recovery = due.filter((habit) => getHabitTodayState(habit, today) === 'recovery');

  return (
    <section className="apex-card atlas-key-card panel" data-realm="midgard" aria-labelledby="habits-today-heading">
      <div className="mb-4 flex items-start justify-between gap-2">
        <div>
          {!standalone && <p className="eyebrow mb-1">Практика</p>}
          <h2 className="section-title" id="habits-today-heading">Привычки сегодня</h2>
        </div>
        <span className="brand-tile grid h-9 w-9 shrink-0 place-items-center rounded-xl border"><Leaf size={16} aria-hidden="true" /></span>
      </div>
      {due.length === 0 && <p className="inset secondary px-3 py-3 text-sm">{habits.length ? 'На сегодня нет запланированных повторений.' : 'Начните с одной привычки и маленького действия.'}</p>}
      {recovery.length > 0 && !closed && <p className="inset secondary mb-3 flex items-start gap-2 px-3 py-2.5 text-xs"><RotateCcw className="mt-0.5 shrink-0" size={13} aria-hidden="true" /><span>После пропуска достаточно вернуться к маленькому шагу.</span></p>}
      <ul className="grid gap-2.5">
        {due.map((habit) => {
          const plan = habit.plan!;
          const status = getHabitTodayState(habit, today);
          const marked = status === 'full' || status === 'minimum';
          const recovering = status === 'recovery' && !closed;
          const hasSkill = skills.some((skill) => skill.id === habit.skillId || (!skill.archived && skill.sphereId === habit.sphereId));
          return (
            <li key={habit.id} className={`rounded-xl border p-3 ${recovering ? 'border-[var(--control)] bg-[var(--inset)]' : 'quiet-border'}`}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="row-title">{habit.title}</h3>
                  <p className="secondary tabular mt-0.5 break-words text-xs">{cueText(habit)} · {plan.expectedMinutes} мин · {EFFORT_LABELS[plan.energy].toLowerCase()} нагрузка</p>
                </div>
                {recovering && <span className="badge">Возврат</span>}
                {marked && <span className="badge badge-done"><Check size={12} aria-hidden="true" />{status === 'full' ? 'Полностью' : '2 минуты'}</span>}
              </div>
              <p className="identity-text mt-2 break-words text-xs">{plan.identityStatement}</p>
              {hasSkill && !marked && !closed && <p className="secondary tabular mt-1 text-[11px]">Полная версия +{getHabitReward(habit, 'full')} XP · короткая +{getHabitReward(habit, 'minimum')} XP</p>}
              {plan.enjoyablePairing && !marked && !closed && <p className="secondary mt-1 break-words text-xs">Вместе с приятным: {plan.enjoyablePairing}</p>}
              {!marked && !closed && <p className="secondary mt-2 flex items-start gap-1.5 text-xs"><CornerDownRight size={13} className="mt-0.5 shrink-0" aria-hidden="true" /><span className="min-w-0 break-words">Минимум: {plan.twoMinuteVersion}</span></p>}
              <div className="mt-2 flex flex-wrap items-center gap-1.5" role="group" aria-label={habit.title}>
                {!closed && !marked && <>
                  <button type="button" className={`action action-small ${recovering ? '' : 'action-primary'}`} onClick={() => record(habit.id, today, 'full')}><Check size={14} aria-hidden="true" /> Выполнено</button>
                  <button type="button" className={`action action-small ${recovering ? 'action-primary order-first' : 'action-quiet'}`} onClick={() => record(habit.id, today, 'minimum')}>{recovering ? 'Отметить 2 минуты' : '2 минуты'}</button>
                </>}
                {marked && !closed && <>
                  {status === 'minimum' && <button type="button" className="action action-small" onClick={() => record(habit.id, today, 'full')}>Отметить полностью</button>}
                  <button type="button" className="action action-small action-quiet" onClick={() => record(habit.id, today, null)}>Снять отметку</button>
                </>}
              </div>
              <span className="sr-only" role="status">{marked ? `${habit.title}: ${status === 'minimum' ? 'короткая версия' : 'полное выполнение'} записано.` : ''}</span>
            </li>
          );
        })}
      </ul>
      {!standalone && <div className="mt-3 flex justify-end"><button type="button" className="action action-small action-quiet" onClick={() => navigate('habits')}>{habits.length ? 'Настроить привычки' : 'Добавить привычку'}</button></div>}
    </section>
  );
}
