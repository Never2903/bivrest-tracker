import { ChevronDown } from 'lucide-react';
import { useApexStore } from '../../store/useApexStore';
import { getHabitTrajectory } from '../../utils/behavior';
import { formatShortRuDate } from '../../utils/date';

export function ConsistencyPanel({ today, embedded }: { today: string; embedded?: boolean }) {
  const habits = useApexStore((state) => state.habits);
  const { points, full, minimum, opportunities, completed, recoveryChances, recovered, consistencyRate, recoveryRate } = getHabitTrajectory(habits, today);

  return (
    <section className={embedded ? 'pt-3' : 'apex-card panel'} aria-label="Динамика привычек">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div><p className="eyebrow mb-1">Последние 30 дней</p><h2 className="section-title">Регулярность, а не серия</h2></div>
        {full + minimum > 0 && <p className="secondary text-xs">{full} полностью · {minimum} коротких</p>}
      </div>
      <dl className="quiet-border mb-4 grid grid-cols-2 divide-x divide-[var(--line)] rounded-xl border">
        <div className="p-3">
          <dt className="secondary text-xs">Регулярность</dt>
          <dd className="tabular mt-1 text-2xl font-semibold">{consistencyRate === null ? '—' : `${consistencyRate}%`}</dd>
          <dd className="secondary mt-1 text-xs">{opportunities ? `${completed} из ${opportunities} повторений` : 'Пока нет закрытых дней'}</dd>
        </div>
        <div className="p-3">
          <dt className="secondary text-xs">Возврат после пропуска</dt>
          <dd className="tabular mt-1 text-2xl font-semibold">{recoveryRate === null ? '—' : `${recoveryRate}%`}</dd>
          <dd className="secondary mt-1 text-xs">{recoveryChances ? `${recovered} из ${recoveryChances} в следующий подход` : 'Пока нет случаев для подсчёта'}</dd>
        </div>
      </dl>
      <div className="trajectory" aria-hidden="true">
        {points.map((point) => <span key={point.date} className="trajectory-cell" title={`${formatShortRuDate(point.date)} · ${point.observed ? `${point.logged} из ${point.observed}` : point.pending ? 'день ещё открыт' : 'нет данных'}`} data-state={!point.observed ? (point.pending ? 'empty' : 'off') : point.logged === point.observed && !point.pending ? 'all' : point.logged ? 'some' : 'empty'} />)}
      </div>
      <div className="secondary tabular mt-2 flex justify-between text-[11px]"><span>{formatShortRuDate(points[0].date)}</span><span>{formatShortRuDate(today)}</span></div>
      <details className="disclosure quiet-border mt-2 border-t">
        <summary className="secondary text-xs"><span>Как считаются показатели</span><ChevronDown size={14} aria-hidden="true" /></summary>
        <p className="secondary pb-2 text-xs leading-relaxed">Учитываются только дни по расписанию после активации привычки. Полная и короткая версии вносят по одному повторению. Сегодня без отметки ещё не считается пропуском. Возврат — отметка в следующий запланированный день после пропуска. Пауза начинает новый цикл, а старые отметки без расписания остаются в архиве.</p>
        <table className="tabular w-full text-left text-xs">
          <caption className="sr-only">Регулярность по датам</caption>
          <thead><tr className="quiet-border secondary border-b"><th scope="col" className="py-2">Дата</th><th scope="col">Отмечено</th><th scope="col">Без отметки</th></tr></thead>
          <tbody>{points.map((point) => <tr key={point.date} className="quiet-border border-b"><th scope="row" className="py-1.5 font-normal">{formatShortRuDate(point.date)}</th><td>{point.observed ? point.logged : '—'}</td><td>{point.observed ? point.observed - point.logged : point.pending ? 'День открыт' : 'Нет данных'}</td></tr>)}</tbody>
        </table>
      </details>
    </section>
  );
}
