import { useState } from 'react';
import { CalendarDays, Languages, Plus } from 'lucide-react';
import { useApexStore } from '../../store/useApexStore';
import { completionDate, getTaskPlacement } from '../../utils/behavior';
import { formatDayWithWeekday, formatDurationRu, getCurrentWeekDays } from '../../utils/date';
import { CreateTaskModal } from '../timeline/CreateTaskModal';

export function EnglishActivityCard({ today }: { today: string }) {
  const activity = useApexStore((state) => state.spheres.find((sphere) => sphere.id === 'english'));
  const tasks = useApexStore((state) => state.tasks);
  const [isOpen, setOpen] = useState(false);
  if (!activity) return null;

  const days = new Set(getCurrentWeekDays(today));
  const english = tasks.filter((task) => task.sphereId === activity.id);
  const planned = english.filter((task) => getTaskPlacement(task) === 'day' && days.has(task.date)).length;
  const done = english.filter((task) => days.has(completionDate(task) ?? '')).length;
  const next = english.filter((task) => !task.isCompleted && getTaskPlacement(task) === 'day' && task.date >= today)
    .sort((first, second) => first.date.localeCompare(second.date) || (first.startTime ?? '24:00').localeCompare(second.startTime ?? '24:00'))[0];

  return (
    <section className="apex-card atlas-key-card panel flex flex-col gap-4" data-realm="asgard" aria-labelledby="english-heading">
      <div className="flex min-w-0 items-center gap-3">
        <span className="brand-tile grid h-11 w-11 shrink-0 place-items-center rounded-xl border"><Languages size={19} aria-hidden="true" /></span>
        <div className="min-w-0">
          <p className="eyebrow">Моё занятие</p>
          <h2 id="english-heading" className="section-title mt-0.5">{activity.name}</h2>
          <p className="secondary mt-1 text-xs">Разговорная практика, аудирование и чтение</p>
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-2">
        <div className="inset px-3 py-2.5"><dt className="secondary text-xs">В плане на неделю</dt><dd className="metric-number mt-1">{planned}</dd></div>
        <div className="inset px-3 py-2.5"><dt className="secondary text-xs">Занятий выполнено</dt><dd className="metric-number success-text mt-1">{done}</dd></div>
      </dl>
      {next && <p className="secondary tabular flex items-start gap-2 text-xs"><CalendarDays size={15} className="shrink-0" aria-hidden="true" /><span>{next.title} · {formatDayWithWeekday(next.date)} · {next.startTime || 'гибкое время'} · {formatDurationRu(next.durationMinutes)}</span></p>}
      <button type="button" className="action action-violet mt-auto self-start" onClick={() => setOpen(true)}><Plus size={16} aria-hidden="true" /> Запланировать занятие</button>
      {isOpen && <CreateTaskModal defaultDate={today} defaultSphereId={activity.id} defaultTitle="Практика английского" defaultDurationMinutes={30} heading="Занятие английским" onClose={() => setOpen(false)} />}
    </section>
  );
}
