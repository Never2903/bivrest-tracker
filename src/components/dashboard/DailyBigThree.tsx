import { useState } from 'react';
import { Check, Flag, Play, Plus, X } from 'lucide-react';
import { useApexStore } from '../../store/useApexStore';
import type { TaskBlock } from '../../types/apex';
import { EFFORT_LABELS, MAX_DAILY_PRIORITIES } from '../../utils/behavior';
import { formatDurationRu } from '../../utils/date';
import { CreateTaskModal } from '../timeline/CreateTaskModal';
import { Star } from '../skills/CrownVisuals';

export function DailyBigThree({ today, priorities, closed }: { today: string; priorities: TaskBlock[]; closed: boolean }) {
  const [creating, setCreating] = useState(false);
  const spheres = useApexStore((state) => state.spheres);
  const toggle = useApexStore((state) => state.toggleTaskComplete);
  const togglePriority = useApexStore((state) => state.toggleBigThree);
  const focus = useApexStore((state) => state.setActiveFocusTask);
  const navigate = useApexStore((state) => state.setActiveScreen);
  const done = priorities.filter((task) => task.isCompleted).length;
  const full = priorities.length >= MAX_DAILY_PRIORITIES;

  return (
    <section className="apex-card panel flex flex-col" aria-labelledby="priority-heading">
      <header className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="section-title flex items-center gap-2" id="priority-heading"><Flag size={16} className="identity-text" aria-hidden="true" /> Приоритеты дня</h2>
          <p className="secondary mt-1 text-xs">До трёх главных задач</p>
        </div>
        <div className="flex items-center gap-2 pt-1.5" aria-label={`${done} из ${priorities.length} приоритетов выполнено`}>
          {Array.from({ length: MAX_DAILY_PRIORITIES }, (_, index) => <span key={index} className="count-dot" data-done={index < done} aria-hidden="true" />)}
        </div>
      </header>
      {priorities.length === 0 ? (
        <div className="inset atlas-priority-empty"><Star /><div><p className="row-title">{closed ? 'План завершён' : 'Первый ориентир'}</p><p className="secondary mt-1 text-xs">{closed ? 'На сегодня больше ничего не запланировано.' : 'Начните с одного дела, которое важнее остальных.'}</p></div></div>
      ) : (
        <ul className="mb-3">
          {priorities.map((task) => (
            <li key={task.id} className="quiet-border flex items-center gap-1.5 border-b py-2.5 first:border-t sm:gap-2.5">
              <button type="button" className="check-action" aria-pressed={task.isCompleted} disabled={closed}
                aria-label={`${task.isCompleted ? 'Снять отметку' : 'Отметить выполненным'}: ${task.title}`} onClick={() => toggle(task.id)}>
                <span>{task.isCompleted && <Check size={13} strokeWidth={2.6} aria-hidden="true" />}</span>
              </button>
              <div className="min-w-0 flex-1">
                <p className={`row-title ${task.isCompleted ? 'secondary' : ''}`}>{task.title}</p>
                <p className="secondary tabular mt-0.5 text-xs">
                  {task.isCompleted ? 'Готово' : [task.startTime || 'Гибкое время', formatDurationRu(task.durationMinutes), task.energy ? `${EFFORT_LABELS[task.energy].toLowerCase()} нагрузка` : spheres.find((sphere) => sphere.id === task.sphereId)?.name].filter(Boolean).join(' · ')}
                  {!task.isCompleted && <span className="identity-text ml-2 whitespace-nowrap">+{task.xpReward} XP</span>}
                </p>
              </div>
              {!task.isCompleted && !closed && <button type="button" className="action-icon action-quiet" aria-label={`Таймер: ${task.title}`} onClick={() => focus(task.id)}><Play size={16} aria-hidden="true" /></button>}
              {!closed && <button type="button" className="action-icon action-quiet" aria-label={`Убрать из приоритетов: ${task.title}`} onClick={() => togglePriority(task.id)}><X size={16} aria-hidden="true" /></button>}
            </li>
          ))}
        </ul>
      )}
      <footer className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-1.5">
        <p className="secondary text-xs">{closed ? 'История сохранена' : `${priorities.length} из ${MAX_DAILY_PRIORITIES} выбрано`}</p>
        {closed || full ? (
          <button type="button" className="action action-small action-quiet" onClick={() => navigate('timeline')}>Открыть план</button>
        ) : (
          <button type="button" className="action action-small" onClick={() => setCreating(true)}><Plus size={15} aria-hidden="true" /> Выбрать приоритет</button>
        )}
      </footer>
      {creating && <CreateTaskModal defaultDate={today} defaultPriority heading="Приоритет дня" onClose={() => setCreating(false)} />}
    </section>
  );
}
