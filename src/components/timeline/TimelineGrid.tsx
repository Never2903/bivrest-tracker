import { useState, type DragEvent } from 'react';
import { CalendarDays, Check, Clock3, GripVertical, Plus } from 'lucide-react';
import type { LifeSphere, TaskBlock } from '../../types/apex';
import { DAY_END, DAY_START } from '../../utils/behavior';
import { minutesToTime, timeToMinutes } from '../../utils/date';

const hours = Array.from({ length: (DAY_END - DAY_START) / 60 }, (_, index) => DAY_START + 60 * index);

export function TimelineGrid({ tasks, spheres, locked, onMove, onCreate, onSchedule }: {
  tasks: TaskBlock[];
  spheres: LifeSphere[];
  locked: boolean;
  onMove: (task: TaskBlock) => void;
  onCreate: (time: string) => void;
  onSchedule: (id: string, time: string) => void;
}) {
  const [dropTime, setDropTime] = useState<string | null>(null);
  const byHour = new Map<number, TaskBlock[]>();
  const dayTasks = tasks.filter((task) => task.startTime);
  for (const task of dayTasks) {
    const time = Math.max(DAY_START, Math.min(DAY_END - 60, Math.floor(timeToMinutes(task.startTime!) / 60) * 60));
    byHour.set(time, [...(byHour.get(time) ?? []), task]);
  }

  function drop(event: DragEvent, time: string) {
    const id = event.dataTransfer.getData('application/x-apex-task');
    if (!id || locked) return;
    event.preventDefault();
    event.stopPropagation();
    onSchedule(id, time);
    setDropTime(null);
  }

  return (
    <section className="apex-card panel" aria-labelledby="timeline-grid-title">
      <header className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="section-title flex items-center gap-2" id="timeline-grid-title"><CalendarDays size={17} className="brand-text" aria-hidden="true" /> Таймлайн дня</h2>
          <p className="secondary mt-1 text-xs">{locked ? 'Распределение блоков по часам' : 'Выберите час или перетащите задачу на свободное время'}</p>
        </div>
        <span className="badge"><Clock3 size={13} aria-hidden="true" /> 06:00–24:00</span>
      </header>
      <ol className="timeline-board" aria-label="Часы дня">
        {hours.map((hour) => {
          const time = minutesToTime(hour);
          const blocks = byHour.get(hour) ?? [];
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
                {blocks.map((task) => {
                  const color = spheres.find((item) => item.id === task.sphereId)?.color ?? 'var(--brand)';
                  return (
                    <button type="button" key={task.id} disabled={task.isCompleted} className="timeline-block flex min-h-10 items-center gap-2 px-2.5 py-1.5 text-left" style={{ '--task-color': color } as React.CSSProperties}
                      draggable={!locked && !task.isCompleted} onDragStart={(event) => { event.dataTransfer.setData('application/x-apex-task', task.id); event.dataTransfer.effectAllowed = 'move'; }}
                      aria-label={`Открыть блок: ${task.title}`} onClick={() => onMove(task)}>
                      {task.isCompleted ? <Check size={14} className="success-text shrink-0" aria-hidden="true" /> : <GripVertical size={14} className="subtle shrink-0" aria-hidden="true" />}
                      <span className="min-w-0 flex-1 break-words text-xs font-semibold">{task.title}</span>
                      <span className="secondary tabular shrink-0 text-[11px]">{task.startTime}–{minutesToTime(timeToMinutes(task.startTime!) + task.durationMinutes)}</span>
                    </button>
                  );
                })}
                {!blocks.length && !locked && <button type="button" className="timeline-add secondary flex min-h-8 items-center justify-center rounded-md" aria-label={`Добавить блок на ${time}`} onClick={() => onCreate(time)}><Plus size={15} aria-hidden="true" /></button>}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
