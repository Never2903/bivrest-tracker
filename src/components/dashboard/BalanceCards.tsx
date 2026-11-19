import { useState } from 'react';
import { Clock3, PieChart } from 'lucide-react';
import { useApexStore } from '../../store/useApexStore';
import { formatFocus } from '../../utils/behavior';
import { formatDurationRu, getLastNDays } from '../../utils/date';
import { getSphereTime } from '../../utils/progress';

const periods = [{ label: 'Сегодня', days: 1 }, { label: 'Неделя', days: 7 }, { label: 'Месяц', days: 30 }];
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

export function BalanceRadarChart({ today }: { today: string }) {
  const spheres = useApexStore((state) => state.spheres);
  const tasks = useApexStore((state) => state.tasks);
  const [period, setPeriod] = useState(7);
  const entries = getSphereTime(spheres, tasks, getLastNDays(period, today));
  const radius = 83;
  const center = { x: 150, y: 111 };
  const point = (index: number, ratio: number) => {
    const angle = index * 2 * Math.PI / entries.length - Math.PI / 2;
    return { x: center.x + Math.cos(angle) * radius * ratio, y: center.y + Math.sin(angle) * radius * ratio };
  };
  const planRatio = (entry: typeof entries[number]) => entry.target ? Math.min(1, entry.planned / entry.target) : 0;
  const actualRatio = (entry: typeof entries[number]) => entry.target ? Math.min(1, entry.actual / 60 / entry.target) : 0;
  const polygon = (ratio: (entry: typeof entries[number]) => number) => entries.map((entry, index) => {
    const { x, y } = point(index, ratio(entry));
    return `${x},${y}`;
  }).join(' ');
  const totalFocus = entries.reduce((sum, entry) => sum + entry.actual, 0);
  const totalPlan = entries.reduce((sum, entry) => sum + entry.planned, 0);

  return (
    <section className="apex-card panel" aria-labelledby="radar-title">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="section-title flex items-center gap-2" id="radar-title"><PieChart size={17} className="brand-text" aria-hidden="true" /> Радар баланса</h3>
          <p className="secondary tabular mt-1 text-xs">План {formatDurationRu(totalPlan)} · По таймеру {formatFocus(totalFocus)}</p>
        </div>
        <div className="segmented" role="group" aria-label="Период радара баланса">{periods.map(({ label, days }) => <button type="button" key={days} aria-pressed={period === days} onClick={() => setPeriod(days)}>{label}</button>)}</div>
      </header>
      <div className="mt-4 grid items-center gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        {entries.length >= 3 && (totalPlan > 0 || totalFocus > 0) && (
          <div className="min-w-0">
            <svg viewBox="0 0 300 222" className="mx-auto block w-full max-w-[320px]" aria-hidden="true">
              {[.25, .5, .75, 1].map((ratio) => <polygon key={ratio} points={polygon(() => ratio)} fill="none" stroke="var(--control)" strokeDasharray={ratio < 1 ? '3 4' : undefined} />)}
              {entries.map(({ sphere }, index) => { const end = point(index, 1); return <line key={sphere.id} x1={center.x} y1={center.y} x2={end.x} y2={end.y} stroke="var(--line)" />; })}
              {totalPlan > 0 && <polygon points={polygon(planRatio)} fill="var(--brand-fill)" stroke="var(--chart-plan)" strokeWidth="1.4" strokeDasharray="4 3" />}
              {totalFocus > 0 && <polygon points={polygon(actualRatio)} fill="var(--done-fill)" stroke="var(--done)" strokeWidth="2" />}
              {entries.map(({ sphere }, index) => { const end = point(index, 1); return <circle key={sphere.id} cx={end.x} cy={end.y} r={3} fill={sphere.color}><title>{sphere.name}</title></circle>; })}
            </svg>
            <div className="secondary flex justify-center gap-3 text-[11px]"><span>Пунктир — план</span><span className="success-text">Зелёный — по таймеру</span></div>
          </div>
        )}
        <ul className="space-y-1.5">{entries.map(({ sphere, planned, actual, target }) => (
          <li className="inset px-3 py-2.5" key={sphere.id}>
            <div className="flex items-center gap-2"><span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: sphere.color }} /><span className="row-title flex-1">{sphere.name}</span></div>
            <p className="secondary tabular mt-1 text-[11px]">План {formatDurationRu(planned)} · Таймер {formatFocus(actual)} · Цель {target ? formatDurationRu(Math.round(target)) : '—'}</p>
            <div className="sample-bar mt-1.5" aria-hidden="true"><span className="progress-fill" style={{ width: `${target ? Math.min(100, actual / 60 / target * 100) : 0}%` }} /></div>
          </li>
        ))}</ul>
      </div>
      <p className="secondary mt-3 text-xs">Время по таймеру не включает задачи, отмеченные без замера.</p>
    </section>
  );
}
