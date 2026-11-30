import { useState, type CSSProperties, type DragEvent } from 'react';
import { ArrowUpDown, CalendarDays, Check, Clock3, GripVertical, Hammer, Minus, Plus } from 'lucide-react';
import type { LifeSphere, TaskBlock } from '../../types/apex';
import { DAY_END, DAY_START } from '../../utils/behavior';
import { minutesToTime, timeToMinutes } from '../../utils/date';

const hours = Array.from({ length: (DAY_END - DAY_START) / 60 }, (_, index) => DAY_START + 60 * index);

export function TimelineGrid({ tasks, spheres, locked, onMove, onCreate, onSchedule, onDurationChange }: {
  tasks: TaskBlock[];
  spheres: LifeSphere[];
  locked: boolean;
  onMove: (task: TaskBlock) => void;
  onCreate: (time: string) => void;
  onSchedule: (id: string, time: string) => void;
  onDurationChange?: (id: string, durationMinutes: number) => void;
}) {
  const [dropTime, setDropTime] = useState<string | null>(null);
  const [movingTaskId, setMovingTaskId] = useState<string | null>(null);
  const byHour = new Map<number, TaskBlock[]>();
  const dayTasks = tasks.filter((task) => task.startTime);
  for (const task of dayTasks) {
    const time = Math.max(DAY_START, Math.min(DAY_END - 60, Math.floor(timeToMinutes(task.startTime!) / 60) * 60));
    byHour.set(time, [...(byHour.get(time) ?? []), task]);
  }
  const movingTask = !locked && movingTaskId ? dayTasks.find((task) => task.id === movingTaskId && !task.isCompleted) : undefined;

  function drop(event: DragEvent, time: string) {
    const id = event.dataTransfer.getData('application/x-apex-task');
    if (!id || locked) return;
    event.preventDefault();
    event.stopPropagation();
    onSchedule(id, time);
    setDropTime(null);
    setMovingTaskId(null);
  }

  return (
    <section className="apex-card panel" aria-labelledby="timeline-grid-title">
      <header className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="section-title flex items-center gap-2" id="timeline-grid-title"><CalendarDays size={17} className="brand-text" aria-hidden="true" /> Таймлайн дня</h2>
          <p className="secondary mt-1 text-xs">{locked ? 'Распределение блоков по часам' : 'Перетащите блок, нажмите стрелку или ±15м — пересекающиеся задачи гибко сместятся'}</p>
        </div>
        <span className="badge"><Clock3 size={13} aria-hidden="true" /> 06:00–24:00</span>
      </header>
      {movingTask && (
        <div className="inset mb-3 flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs" role="status">
          <span className="min-w-0 flex-1 truncate">Перенос «{movingTask.title}» — выберите час ниже (соседние блоки сместятся)</span>
          <button type="button" className="action action-small action-quiet" onClick={() => setMovingTaskId(null)}>Отмена</button>
        </div>
      )}
      <ol className="timeline-board" aria-label="Часы дня">
        {hours.map((hour) => {
          const time = minutesToTime(hour);
          const blocks = byHour.get(hour) ?? [];
          const hasCompletedCollision = blocks.some((b) => b.id !== movingTask?.id && b.isCompleted);
          const canMoveHere = Boolean(
            movingTask &&
            !locked &&
            !hasCompletedCollision &&
            !(blocks.length === 1 && blocks[0].id === movingTask.id && movingTask.startTime === time),
          );
          return (
            <li key={hour} className="timeline-slot" data-drop={time === dropTime} data-booked={blocks.length > 0}
              onDragOver={(event) => {
                if (locked || !event.dataTransfer.types.includes('application/x-apex-task')) return;
                event.preventDefault();
                event.dataTransfer.dropEffect = 'move';
                setDropTime(time);
              }} onDragLeave={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDropTime((current) => current === time ? null : current);
              }} onDrop={(event) => drop(event, time)}>
              <time className="timeline-hour secondary tabular" dateTime={time}>{time}</time>
              <div className="grid min-w-0 content-start gap-1.5 py-1.5">
                {time === dropTime && blocks.length > 0 && (
                  <p className="brand-text text-[11px] font-medium">Поставить на {time} · остальные сместятся</p>
                )}
                {blocks.map((task) => {
                  const color = spheres.find((item) => item.id === task.sphereId)?.color ?? 'var(--brand)';
                  const isMoving = movingTask?.id === task.id;
                  if (task.isCompleted || locked) {
                    return (
                      <button type="button" key={task.id} disabled={task.isCompleted} className="timeline-block flex min-h-11 items-center gap-2 px-2.5 py-1.5 text-left" style={{ '--task-color': color } as CSSProperties}
                        aria-label={`Открыть блок: ${task.title}`} onClick={() => onMove(task)}>
                        {task.isCompleted ? <Check size={14} className="success-text shrink-0" aria-hidden="true" /> : <GripVertical size={14} className="subtle shrink-0" aria-hidden="true" />}
                        <span className="min-w-0 flex-1 break-words text-xs font-semibold">{task.title}</span>
                        <span className="secondary tabular shrink-0 text-[11px]">{task.startTime}–{minutesToTime(timeToMinutes(task.startTime!) + task.durationMinutes)}</span>
                      </button>
                    );
                  }
                  return (
                    <div key={task.id} className={`timeline-block flex min-h-11 items-center gap-1 px-2 py-1 ${isMoving ? 'ring-1 ring-[var(--brand)]' : ''}`} style={{ '--task-color': color } as CSSProperties}
                      draggable onDragStart={(event) => { event.dataTransfer.setData('application/x-apex-task', task.id); event.dataTransfer.effectAllowed = 'move'; }}>
                      <button type="button" className={`action-icon action-quiet h-8 w-8 shrink-0 ${isMoving ? 'brand-text' : ''}`}
                        aria-pressed={isMoving} aria-label={`Переместить по сетке: ${task.title}`} title="Перенести на другой час"
                        onClick={() => setMovingTaskId(isMoving ? null : task.id)}>
                        <ArrowUpDown size={14} aria-hidden="true" />
                      </button>
                      <button type="button" className="min-w-0 flex-1 py-1 text-left" aria-label={`Открыть блок: ${task.title}`} onClick={() => onMove(task)}>
                        <span className="flex items-center gap-1 break-words text-xs font-semibold">
                          {task.forgeLink && <Hammer size={11} className="brand-text shrink-0" aria-hidden="true" />}
                          <span className="min-w-0 break-words">{task.title}</span>
                        </span>
                        <span className="secondary tabular block text-[11px]">{task.startTime}–{minutesToTime(timeToMinutes(task.startTime!) + task.durationMinutes)}</span>
                      </button>
                      {onDurationChange && (
                        <div className="flex shrink-0 items-center gap-0.5">
                          <button type="button" className="action-icon action-quiet h-8 w-8" disabled={task.durationMinutes <= 15}
                            aria-label={`Уменьшить длительность «${task.title}» на 15 мин`} title="-15 мин"
                            onClick={() => onDurationChange(task.id, Math.max(15, task.durationMinutes - 15))}>
                            <Minus size={13} aria-hidden="true" />
                          </button>
                          <button type="button" className="action-icon action-quiet h-8 w-8" disabled={task.durationMinutes >= 480}
                            aria-label={`Увеличить длительность «${task.title}» на 15 мин`} title="+15 мин"
                            onClick={() => onDurationChange(task.id, Math.min(480, task.durationMinutes + 15))}>
                            <Plus size={13} aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
                {blocks.length > 0 && canMoveHere && movingTask && (
                  <button
                    type="button"
                    className="timeline-add flex min-h-8 items-center justify-center gap-1 rounded-md border border-dashed border-[var(--brand)] text-xs text-[var(--brand)] opacity-100"
                    onClick={() => {
                      onSchedule(movingTask.id, time);
                      setMovingTaskId(null);
                    }}
                  >
                    Сюда · {time} (со сдвигом)
                  </button>
                )}
                {!blocks.length && !locked && (
                  <button
                    type="button"
                    className={`timeline-add secondary flex min-h-9 items-center justify-center gap-1 rounded-md text-xs ${movingTask ? 'border border-dashed border-[var(--brand)] text-[var(--brand)]' : ''}`}
                    aria-label={movingTask ? `Перенести «${movingTask.title}» на ${time}` : `Добавить блок на ${time}`}
                    onClick={() => {
                      if (movingTask) {
                        onSchedule(movingTask.id, time);
                        setMovingTaskId(null);
                      } else {
                        onCreate(time);
                      }
                    }}
                  >
                    {movingTask ? <>Сюда · {time}</> : <Plus size={15} aria-hidden="true" />}
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
