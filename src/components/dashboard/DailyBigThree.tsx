import { useRef } from 'react';
import { Check, Ellipsis, Flag, Play, Plus } from 'lucide-react';
import { useApexStore } from '../../store/useApexStore';
import type { TaskBlock } from '../../types/apex';
import { EFFORT_LABELS, MAX_DAILY_PRIORITIES } from '../../utils/behavior';
import { formatDurationRu } from '../../utils/date';
import { Star } from '../skills/CrownVisuals';

export function DailyBigThree({ priorities, closed, onAdd, showAdd }: {
  priorities: TaskBlock[];
  closed: boolean;
  onAdd: () => void;
  showAdd: boolean;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const spheres = useApexStore((state) => state.spheres);
  const toggle = useApexStore((state) => state.toggleTaskComplete);
  const togglePriority = useApexStore((state) => state.toggleBigThree);
  const focus = useApexStore((state) => state.setActiveFocusTask);
  const full = priorities.length >= MAX_DAILY_PRIORITIES;

  return (
    <section className="apex-card panel flex flex-col" aria-labelledby="priority-heading">
      <header className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 ref={heading} tabIndex={-1} className="section-title flex items-center gap-2" id="priority-heading"><Flag size={16} className="identity-text" aria-hidden="true" /> Приоритеты дня</h2>
          {!priorities.length && <p className="secondary mt-1 text-xs">До трёх главных задач</p>}
        </div>
      </header>
      {priorities.length === 0 ? (
        <div className="inset atlas-priority-empty"><Star /><p className="secondary text-sm">{closed ? 'В итоге дня нет завершённых приоритетов.' : 'Здесь появятся дела, которые вы отметите как приоритеты.'}</p></div>
      ) : (
        <ul>
          {priorities.map((task) => (
            <li key={task.id} className="quiet-border today-priority-row">
              <button type="button" className="check-action" aria-pressed={task.isCompleted} disabled={closed}
                aria-label={`${task.isCompleted ? 'Снять отметку' : 'Отметить выполненным'}: ${task.title}`} onClick={() => toggle(task.id)}>
                <span>{task.isCompleted && <Check size={13} strokeWidth={2.6} aria-hidden="true" />}</span>
              </button>
              <div className="today-priority-copy">
                <p className={`row-title ${task.isCompleted ? 'secondary' : ''}`}>{task.title}</p>
                <p className="secondary tabular mt-0.5 text-xs">
                  {task.isCompleted ? 'Готово' : [task.startTime || 'Гибкое время', formatDurationRu(task.durationMinutes), task.energy ? `${EFFORT_LABELS[task.energy].toLowerCase()} нагрузка` : spheres.find((sphere) => sphere.id === task.sphereId)?.name].filter(Boolean).join(' · ')}
                  {!task.isCompleted && <span className="identity-text ml-2 whitespace-nowrap">+{task.xpReward} XP</span>}
                </p>
              </div>
              {!closed && <div className="today-priority-actions">
                {!task.isCompleted && <button type="button" className="action action-quiet today-priority-timer" aria-label={`Таймер: ${task.title}`} onClick={() => focus(task.id)}><Play size={14} aria-hidden="true" /> Таймер</button>}
                <details className="today-row-options" onBlur={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
                }} onKeyDown={(event) => {
                  if (event.key !== 'Escape' || !event.currentTarget.open) return;
                  event.currentTarget.open = false;
                  event.currentTarget.querySelector('summary')?.focus();
                }}>
                  <summary className="action-icon action-quiet" aria-label={`Действия: ${task.title}`}><Ellipsis size={19} aria-hidden="true" /></summary>
                  <button type="button" className="action" onClick={() => {
                    togglePriority(task.id);
                    heading.current?.focus({ preventScroll: true });
                  }}>Убрать из приоритетов</button>
                </details>
              </div>}
            </li>
          ))}
        </ul>
      )}
      {!closed && !full && showAdd && <button type="button" className="action self-start mt-3" onClick={onAdd}><Plus size={15} aria-hidden="true" /> Добавить приоритет</button>}
    </section>
  );
}
