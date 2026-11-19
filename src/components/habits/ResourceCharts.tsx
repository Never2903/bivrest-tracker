import { Activity, CalendarRange } from 'lucide-react';
import { useApexStore } from '../../store/useApexStore';
import { getHabitMark } from '../../utils/behavior';
import { formatShortRuDate, getLastNDays, getWeekdayShort } from '../../utils/date';

export function EnergyChart({ today }: { today: string }) {
  const checkIns = useApexStore((state) => state.checkIns);
  const readings = new Map(checkIns.map((entry) => [entry.date, entry.energy]));
  const days = getLastNDays(7, today);
  const observed = days.filter((date) => readings.get(date) !== undefined).length;

  return (
    <section className="apex-card panel" aria-labelledby="energy-history-title">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div><h2 className="section-title flex items-center gap-2" id="energy-history-title"><Activity size={17} className="brand-text" aria-hidden="true" /> Энергия за 7 дней</h2><p className="secondary mt-1 text-xs">Самооценка · заполнено {observed} из 7 дней</p></div>
        <span className="badge">1–10</span>
      </div>
      <ol className="mt-4 grid grid-cols-7 gap-1.5 sm:gap-2.5">
        {days.map((date) => {
          const value = readings.get(date);
          return (
            <li key={date} className="min-w-0 text-center" aria-label={`${formatShortRuDate(date)}: ${value ?? 'нет отметки'}`}>
              <span className="tabular mb-1 block text-xs font-semibold" aria-hidden="true">{value ?? '—'}</span>
              <div className="inset relative h-24 overflow-hidden sm:h-32" aria-hidden="true">
                {value !== undefined && <span className="progress-fill absolute inset-x-0 bottom-0 rounded-t-md" style={{ height: `${value * 10}%` }} />}
              </div>
              <span className="secondary mt-2 block text-[11px]" aria-hidden="true">{getWeekdayShort(date)}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export function HabitHeatmap({ today }: { today: string }) {
  const habits = useApexStore((state) => state.habits);
  const days = getLastNDays(91, today);
  const counts = days.map((date) => ({ date, count: habits.filter((habit) => getHabitMark(habit, date)).length }));
  const total = counts.reduce((sum, day) => sum + day.count, 0);

  return (
    <section className="apex-card panel" aria-labelledby="habit-heatmap-title">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="section-title flex items-center gap-2" id="habit-heatmap-title"><CalendarRange size={17} className="success-text" aria-hidden="true" /> Тепловая карта привычек</h2>
        <span className="badge">91 день · {total} отметок</span>
      </header>
      <div className="habit-heatmap mt-4" aria-hidden="true">{counts.map(({ date, count }) => <span className="habit-heatmap-cell" key={date} data-count={Math.min(3, count)} data-today={date === today} title={`${formatShortRuDate(date)} · отметок: ${count}`} />)}</div>
      <div className="secondary mt-3 flex flex-wrap items-center justify-between gap-1 text-xs"><span>{formatShortRuDate(days[0])}</span><span>Оттенок показывает число отметок за день</span><span>{formatShortRuDate(today)}</span></div>
    </section>
  );
}
