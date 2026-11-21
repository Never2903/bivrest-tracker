import { useState } from 'react';
import { CalendarDays, ChevronDown, Pin, Plus } from 'lucide-react';
import { useApexStore } from '../../store/useApexStore';
import { getTaskPlacement } from '../../utils/behavior';
import { formatDayWithWeekday, formatDurationRu } from '../../utils/date';
import { DynamicIcon } from '../ui/DynamicIcon';
import { CreateTaskModal } from '../timeline/CreateTaskModal';

export function PinnedActivityCard({ today }: { today: string }) {
  const spheres = useApexStore((state) => state.spheres);
  const pinned = useApexStore((state) => state.pinnedActivityId);
  const pin = useApexStore((state) => state.pinActivity);
  const tasks = useApexStore((state) => state.tasks);
  const [planning, setPlanning] = useState(false);
  const activity = spheres.find((sphere) => sphere.id === pinned);
  const next = activity && tasks.filter((task) => task.sphereId === activity.id && !task.isCompleted && getTaskPlacement(task) === 'day' && task.date >= today)
    .sort((first, second) => first.date.localeCompare(second.date) || (first.startTime ?? '24:00').localeCompare(second.startTime ?? '24:00'))[0];

  return (
    <section className="apex-card today-pinned" aria-label="Моё занятие">
      {activity && <div className="today-quick-card">
        <span className="today-tile brand-tile"><DynamicIcon name={activity.icon} size={19} aria-hidden="true" /></span>
        <div className="today-quick-copy">
          <h2 className="section-title">{activity.name}</h2>
          {next ? <p>{next.title}<span className="today-time"><CalendarDays size={14} aria-hidden="true" /> {formatDayWithWeekday(next.date)} · {next.startTime || 'гибкое время'} · {formatDurationRu(next.durationMinutes)}</span></p>
            : <p>Практика ещё не запланирована.</p>}
        </div>
        <button type="button" className="action today-quick-action" onClick={() => setPlanning(true)}><Plus size={15} aria-hidden="true" /> Запланировать занятие</button>
      </div>}
      <details className="disclosure today-disclosure">
        <summary><span><Pin size={16} aria-hidden="true" /> {activity ? 'Настроить занятие' : 'Закрепить занятие'}</span><ChevronDown size={16} aria-hidden="true" /></summary>
        <label className="field today-disclosure-body">Закреплённая сфера
          <select className="control" value={activity?.id ?? ''} onChange={(event) => pin(event.target.value || null)}>
            <option value="">Без закрепления</option>
            {spheres.map((sphere) => <option key={sphere.id} value={sphere.id}>{sphere.name}</option>)}
          </select>
        </label>
      </details>
      {planning && activity && <CreateTaskModal defaultDate={today} defaultSphereId={activity.id}
        defaultTitle={activity.id === 'english' ? 'Практика английского' : undefined}
        heading={activity.id === 'english' ? 'Занятие английским' : 'Запланировать занятие'} onClose={() => setPlanning(false)} />}
    </section>
  );
}
