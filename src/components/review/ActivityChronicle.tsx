import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useMemo, useState, type KeyboardEvent } from 'react';
import type { Habit, TaskBlock } from '../../types/apex';
import { CHRONICLE_WEEKS, getActivityChronicle, getChronicleWindowOffset, type ChronicleDay } from '../../utils/activityChronicle';
import { formatFocus } from '../../utils/behavior';
import { formatDayWithWeekday, formatShortRuDate, getWeekdayShort } from '../../utils/date';
import './activityChronicle.css';

const art = `${import.meta.env.BASE_URL}crown/`;
const weekAngle = 360 / CHRONICLE_WEEKS;
const plural = new Intl.PluralRules('ru');

function dayNoun(count: number) {
  const form = plural.select(count);
  return form === 'one' ? 'день' : form === 'few' ? 'дня' : 'дней';
}

function focusTime(seconds: number) {
  return seconds ? formatFocus(seconds) : '0 мин';
}

function focusMetric(seconds: number) {
  return focusTime(seconds).replace(/ (?=ч|мин)/g, '\u00a0');
}

function dayDetail(day: ChronicleDay) {
  const date = formatDayWithWeekday(day.date);
  if (day.future) return `${date} · предстоящий день`;
  return `${date} · задачи: ${day.tasks} · привычки: ${day.habits} · фокус: ${focusTime(day.focusSeconds)}`;
}

function point(angle: number, radius: number) {
  const radians = angle * Math.PI / 180;
  return [400 + radius * Math.sin(radians), 400 - radius * Math.cos(radians)];
}

function arcCell(start: number, end: number, inner: number, outer: number) {
  return `M${point(start, inner)} L${point(start, outer)} A${outer},${outer} 0 0 1 ${point(end, outer)} L${point(end, inner)} A${inner},${inner} 0 0 0 ${point(start, inner)} Z`;
}

const sectors = Array.from({ length: CHRONICLE_WEEKS }, (_, index) => {
  const start = index * weekAngle;
  const end = start + weekAngle;
  const [x, y] = point(start + weekAngle / 2, 320);
  return {
    x, y,
    divider: `M${point(start, 104)} L${point(start, 352)}`,
    hitArea: arcCell(start, end, 100, 348),
    outline: arcCell(start + 0.6, end - 0.6, 105, 296),
    cells: Array.from({ length: 7 }, (__, day) => {
      const inner = 108 + day * 26.8;
      return arcCell(start + 1.15, end - 1.15, inner, inner + 24);
    }),
  };
});

interface ActivityChronicleProps {
  tasks: TaskBlock[];
  habits: Habit[];
  today: string;
  weekOffset: number;
  earliestOffset: number;
  onSelectWeek: (offset: number) => void;
}

export function ActivityChronicle({ tasks, habits, today, weekOffset, earliestOffset, onSelectWeek }: ActivityChronicleProps) {
  const windowOffset = getChronicleWindowOffset(weekOffset);
  const period = useMemo(() => getActivityChronicle(tasks, habits, today, windowOffset), [tasks, habits, today, windowOffset]);
  const selectedWeek = period.weeks[weekOffset - windowOffset + CHRONICLE_WEEKS - 1];
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const selectedDay = selectedWeek.days.find((day) => day.date === selectedDate);
  const range = (week: typeof selectedWeek) => `${formatShortRuDate(week.days[0].date)} — ${formatShortRuDate(week.days[6].date)}`;

  function selectWeek(offset: number) {
    setSelectedDate(null);
    onSelectWeek(offset);
  }

  function onSectorKey(event: KeyboardEvent<SVGGElement>, offset: number) {
    const first = Math.max(earliestOffset, period.weeks[0].offset);
    switch (event.key) {
      case 'Enter':
      case ' ':
        event.preventDefault();
        selectWeek(offset);
        return;
      case 'ArrowLeft':
      case 'ArrowUp':
        offset = Math.max(first, offset - 1);
        break;
      case 'ArrowRight':
      case 'ArrowDown':
        offset = Math.min(windowOffset, offset + 1);
        break;
      case 'Home':
        offset = first;
        break;
      case 'End':
        offset = windowOffset;
        break;
      default:
        return;
    }
    event.preventDefault();
    event.currentTarget.ownerSVGElement?.querySelector<SVGGElement>(`[data-week-offset="${offset}"]`)?.focus();
    selectWeek(offset);
  }

  return (
    <section className="activity-chronicle" aria-labelledby="chronicle-title">
      <header className="chronicle-header">
        <div className="chronicle-heading">
          <img src={`${art}chronicle-ouroboros.webp`} alt="" width="840" height="840" />
          <div>
            <h1 id="chronicle-title">Летопись активности</h1>
            <p className="chronicle-rule-label">12 недель</p>
          </div>
        </div>
        <dl className="chronicle-metrics chronicle-edge">
          <div><dt>Активных дней</dt><dd>{period.activeDays}</dd></div>
          <div><dt>Фокус за 12 нед.</dt><dd className="chronicle-focus">{focusMetric(period.totalFocus)}</dd></div>
          <div><dt>Лучшая серия</dt><dd className="chronicle-streak">{period.bestStreak} <span>{dayNoun(period.bestStreak)}</span></dd></div>
        </dl>
      </header>

      <div className="chronicle-body">
        <div className="chronicle-wheel">
          <img className="chronicle-serpent" src={`${art}chronicle-ouroboros.webp`} alt="" width="840" height="840" />
          <svg className="chronicle-chart" viewBox="0 0 800 800" role="group" aria-label="Карта активности по неделям">
            {period.weeks.map((week, index) => {
              const sector = sectors[index];
              const selected = week.offset === weekOffset;
              const available = week.offset >= earliestOffset;
              return (
                <g key={week.offset} className="chronicle-sector" role="button"
                  aria-pressed={selected} aria-disabled={!available || undefined}
                  aria-label={`Неделя ${week.number}, ${range(week)}, активных дней: ${week.active}`}
                  tabIndex={selected ? 0 : -1} data-week-offset={week.offset}
                  onClick={() => { if (available) selectWeek(week.offset); }}
                  onKeyDown={(event) => onSectorKey(event, week.offset)}>
                  <path className="chronicle-sector-hit" d={sector.hitArea} />
                  <path className="chronicle-spoke" d={sector.divider} />
                  {week.days.map((day, dayIndex) => (
                    <path key={day.date} className="chronicle-cell" d={sector.cells[dayIndex]} data-level={day.level} data-future={day.future} aria-hidden="true">
                      <title>{dayDetail(day)}</title>
                    </path>
                  ))}
                  <path className="chronicle-sector-outline" d={sector.outline} />
                  {selected && <rect className="chronicle-week-marker" x={sector.x - 26} y={sector.y - 20} width="52" height="40" rx="8" />}
                  <text className="chronicle-week-number" x={sector.x} y={sector.y} dominantBaseline="central" textAnchor="middle">{week.number}</text>
                </g>
              );
            })}
          </svg>
          <div className="chronicle-medallion" role="img" aria-label={`${period.share}% активных дней из ${period.elapsedDays}`}>
            <img src={`${art}chronicle-medallion.webp`} alt="" width="320" height="320" />
            <div aria-hidden="true"><strong>{period.share}%</strong><span>доля активных<br />дней</span></div>
          </div>
        </div>

        <div className="chronicle-side">
          <section className="chronicle-week" aria-labelledby="chronicle-week-title">
            <div className="chronicle-week-plaque chronicle-edge">
              <button type="button" aria-label="Предыдущий сектор" disabled={weekOffset <= earliestOffset} onClick={() => selectWeek(weekOffset - 1)}><ChevronLeft size={22} aria-hidden="true" /></button>
              <h2 id="chronicle-week-title">Неделя {selectedWeek.number}</h2>
              <button type="button" aria-label="Следующий сектор" disabled={weekOffset >= 0} onClick={() => selectWeek(weekOffset + 1)}><ChevronRight size={22} aria-hidden="true" /></button>
            </div>
            <div className="chronicle-week-panel chronicle-edge">
              <p className="chronicle-week-score chronicle-rule-label" aria-live="polite">
                {selectedWeek.active} из {selectedWeek.elapsed} {selectedWeek.elapsed === 1 ? 'дня' : 'дней'}
                <span className="sr-only"> · {range(selectedWeek)}</span>
              </p>
              <div className="chronicle-week-days" role="group" aria-label="Дни выбранной недели">
                {selectedWeek.days.map((day) => (
                  <button type="button" key={day.date} title={dayDetail(day)} aria-label={dayDetail(day)}
                    aria-pressed={selectedDay?.date === day.date} onClick={() => setSelectedDate(selectedDay?.date === day.date ? null : day.date)}>
                    <span>{getWeekdayShort(day.date)}</span>
                    <span className="chronicle-day-mark" data-level={day.level} data-future={day.future} />
                  </button>
                ))}
              </div>
              <p className="chronicle-day-detail" aria-live="polite">{selectedDay ? dayDetail(selectedDay) : range(selectedWeek)}</p>
            </div>
          </section>

          <section className="chronicle-summary chronicle-edge" aria-labelledby="chronicle-summary-title">
            <header><img src={`${art}chronicle-knot.webp`} alt="" width="192" height="192" /><h2 id="chronicle-summary-title">Сводка недели</h2></header>
            <dl className="chronicle-metrics">
              <div><dt>Задачи</dt><dd>{selectedWeek.totals.tasks}</dd></div>
              <div><dt>Привычки</dt><dd>{selectedWeek.totals.habits}</dd></div>
              <div><dt>Фокус</dt><dd className="chronicle-focus">{focusMetric(selectedWeek.totals.focusSeconds)}</dd></div>
            </dl>
          </section>
        </div>
      </div>

      <div className="chronicle-legend chronicle-edge" aria-label="Шкала интенсивности активности">
        <span className="chronicle-legend-label">Интенсивность</span>
        <span className="chronicle-legend-range">
          <span className="chronicle-day-mark" data-level="0" aria-hidden="true" /> Нет
          <span className="chronicle-day-mark" data-level="1" aria-hidden="true" />
          <span className="chronicle-day-mark" data-level="2" aria-hidden="true" />
          <span className="chronicle-day-mark" data-level="3" aria-hidden="true" />
          <span className="chronicle-day-mark" data-level="4" aria-hidden="true" /> Высокая
        </span>
      </div>
    </section>
  );
}
