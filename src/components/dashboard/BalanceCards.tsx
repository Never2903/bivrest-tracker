import { Clock3 } from 'lucide-react';
import { useApexStore } from '../../store/useApexStore';
import { formatDurationRu } from '../../utils/date';
import { getSphereTime } from '../../utils/progress';

const freeTimeLimit = 18 * 60;

export function DayAllocationBar({ today }: { today: string }) {
  const spheres = useApexStore((state) => state.spheres);
  const tasks = useApexStore((state) => state.tasks);
  const blocks = getSphereTime(spheres, tasks, [today]).filter((entry) => entry.planned > 0);
  const planned = blocks.reduce((sum, entry) => sum + entry.planned, 0);
  const free = Math.max(0, freeTimeLimit - planned);
  const denominator = Math.max(freeTimeLimit, planned);

  return (
    <section className="apex-card panel" aria-labelledby="allocation-title">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="section-title flex items-center gap-2" id="allocation-title"><Clock3 size={17} className="brand-text" aria-hidden="true" /> Баланс времени суток</h3>
        <p className="secondary tabular text-xs">В плане <strong className="text-[var(--text)]">{formatDurationRu(planned)}</strong> · Без блоков <strong className="success-text">{formatDurationRu(free)}</strong></p>
      </header>
      <div className="inset mt-3 flex h-4 overflow-hidden p-[2px]" aria-hidden="true">
        {blocks.map(({ sphere, planned: minutes }) => <div key={sphere.id} className="h-full border-r border-[var(--surface)]" style={{ width: `${minutes * 100 / denominator}%`, backgroundColor: sphere.color }} />)}
      </div>
      <ul className="secondary tabular mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
        {blocks.map(({ sphere, planned: minutes }) => <li key={sphere.id} className="flex items-center gap-1.5"><span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: sphere.color }} />{sphere.name} · {formatDurationRu(minutes)}</li>)}
        <li className="subtle">Окно планирования 06:00–24:00</li>
      </ul>
    </section>
  );
}
