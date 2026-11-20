import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type RefObject } from 'react';
import { AnimatePresence, motion, useIsPresent, useReducedMotion } from 'framer-motion';
import { ChevronDown, ChevronLeft, ChevronRight, Clock3, Diamond, Target, X } from 'lucide-react';
import { useApexStore } from '../../store/useApexStore';
import { formatFocus } from '../../utils/behavior';
import {
  BIVREST_PERIODS, formatBivrestMinutes, getBivrestActivity, getBivrestDates, getBivrestEntries, getBivrestPlanGroups, getBivrestScale,
  type BivrestEntry, type BivrestPeriod,
} from '../../utils/bivrest';
import { formatShortRuDate } from '../../utils/date';
import { numberRu } from '../../utils/progress';
import { art, Star } from '../skills/CrownVisuals';
import { DynamicIcon } from '../ui/DynamicIcon';
import { BivrestGoalDialog, BivrestPlanDialog } from './BivrestDialogs';
import './bivrest.css';

const scores = { energy: 'Энергия', focus: 'Концентрация', stress: 'Напряжение' };
const formatScore = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 });
const minutes = formatBivrestMinutes;
const panelEase = [0.16, 1, 0.3, 1] as const;

interface BivrestFeedback {
  sphereId: string;
  kind: 'plan' | 'goal';
  revision: number;
}

export function BivrestTracker({ today }: { today: string }) {
  const spheres = useApexStore((state) => state.spheres);
  const tasks = useApexStore((state) => state.tasks);
  const [period, setPeriod] = useState<BivrestPeriod>('week');
  const [selectedId, select] = useState<string>();
  const [hintId, setHint] = useState<string>();
  const [dialog, setDialog] = useState<'plan' | 'goal'>();
  const [page, setPage] = useState(0);
  const [width, setWidth] = useState(0);
  const [entered, setEntered] = useState(false);
  const [visible, setVisible] = useState(false);
  const [feedback, setFeedback] = useState<BivrestFeedback>();
  const reduceMotion = useReducedMotion();
  const tracker = useRef<HTMLElement>(null);
  const panel = useRef<HTMLElement>(null);
  const scrollToPanel = useRef(false);
  const scrollToChart = useRef(false);
  const panelId = useId();
  const dates = useMemo(() => getBivrestDates(period, today), [period, today]);
  const dateSet = useMemo(() => new Set(dates), [dates]);
  const entries = useMemo(() => getBivrestEntries(spheres, tasks, dates), [spheres, tasks, dates]);
  const selectedIndex = entries.findIndex((entry) => entry.sphere.id === selectedId);
  const selected = entries[selectedIndex];
  const compact = width > 0 && width < 850;
  const hasDetail = Boolean(selected) && (compact || dialog !== 'plan');
  const pageSize = width && width < 620 ? 2 : 4;
  const pageCount = Math.max(1, Math.ceil(entries.length / pageSize));
  const currentPage = selected ? Math.floor(selectedIndex / pageSize) : Math.min(page, pageCount - 1);
  const shown = entries.slice(currentPage * pageSize, (currentPage + 1) * pageSize);
  const range = dates.length > 1 ? `${formatShortRuDate(dates[0])} — ${formatShortRuDate(dates[dates.length - 1])}` : formatShortRuDate(today);
  const sum = entries.reduce((totals, entry) => ({ planned: totals.planned + entry.planned, target: totals.target + entry.target, actual: totals.actual + entry.actual }), { planned: 0, target: 0, actual: 0 });
  const scale = getBivrestScale(entries);

  useEffect(() => {
    const element = tracker.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const element = tracker.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => {
      setVisible(entry.isIntersecting);
      if (entry.intersectionRatio >= 0.16) setEntered(true);
    }, { threshold: 0.16 });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(undefined), 1100);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  function clearSelection(focus = false) {
    const trigger = focus ? tracker.current?.querySelector<HTMLButtonElement>('[aria-controls][aria-expanded="true"]') : null;
    scrollToPanel.current = false;
    scrollToChart.current = Boolean(trigger) && compact;
    setPage(currentPage);
    select(undefined);
    setHint(undefined);
    if (trigger) window.requestAnimationFrame(() => trigger.focus({ preventScroll: true }));
  }

  function revealChart() {
    if (!scrollToChart.current) return;
    scrollToChart.current = false;
    tracker.current?.scrollIntoView({ block: 'start', behavior: reduceMotion ? 'instant' : 'smooth' });
  }

  function revealPanel() {
    if (!scrollToPanel.current || !panel.current) return;
    scrollToPanel.current = false;
    panel.current.scrollIntoView({ block: 'start', behavior: reduceMotion ? 'instant' : 'smooth' });
  }

  function choose(entry: BivrestEntry, pointer: boolean) {
    if (entry.sphere.id === selectedId) { clearSelection(); return; }
    scrollToChart.current = false;
    scrollToPanel.current = pointer && compact;
    select(entry.sphere.id);
    setHint(undefined);
    if (scrollToPanel.current && (hasDetail || reduceMotion)) window.requestAnimationFrame(revealPanel);
  }

  function closeDialog(kind: 'plan' | 'goal', changed: boolean) {
    setDialog(undefined);
    if (changed && selectedId && !reduceMotion) {
      setFeedback((current) => ({ sphereId: selectedId, kind, revision: (current?.revision ?? 0) + 1 }));
    }
    const action = kind === 'plan' ? '.bivrest-primary' : '.bivrest-link';
    window.requestAnimationFrame(() => panel.current?.querySelector<HTMLButtonElement>(action)?.focus({ preventScroll: true }));
  }

  return (
    <section ref={tracker} className="bivrest" id="bivrest-tracker" aria-labelledby="bivrest-title" data-entered={entered} data-visible={visible && !dialog}>
      <header className="bivrest-header">
        <div className="bivrest-heading">
          <span className="bivrest-sigil" aria-hidden="true"><img src={art.ring} alt="" /><Star /></span>
          <h3 id="bivrest-title">Bivrest Tracker</h3>
        </div>
        <div className="bivrest-periods" role="group" aria-label="Период Bivrest Tracker" style={{ '--bivrest-period-index': BIVREST_PERIODS.findIndex(({ id }) => id === period) } as CSSProperties}>
          <span className="bivrest-period-highlight" aria-hidden="true" />
          {BIVREST_PERIODS.map(({ id, label }) => <button type="button" key={id} aria-pressed={period === id} onClick={() => { setPeriod(id); setHint(undefined); }}>{label}</button>)}
        </div>
        <p className="bivrest-totals" aria-live="polite"><span>План <strong key={sum.planned}>{minutes(sum.planned)}</strong></span><span>Цель <strong key={sum.target}>{sum.target ? minutes(sum.target) : '—'}</strong></span><span>По таймеру <strong key={sum.actual}>{formatFocus(sum.actual)}</strong></span><span className="sr-only">Период: {range}</span></p>
      </header>

      <div className="bivrest-layout" data-detail={hasDetail}>
        <div className="bivrest-chart">
          {shown.length ? <div className="bivrest-scene">
            <div className="bivrest-stage" aria-hidden="true" />
            <div className="bivrest-axis" aria-hidden="true">
              {scale.ticks.map((tick) => <div key={tick} className="bivrest-tick" data-baseline={tick === 0} style={{ bottom: `${tick / scale.ceiling * 100}%` }}>
                <span>{minutes(tick)}</span><Star className="bivrest-tick-star" />
              </div>)}
            </div>
            <div className="bivrest-series" role="group" aria-label="Сферы, план и время" style={{ '--bivrest-count': shown.length } as CSSProperties}>
              {shown.map((entry, index) => <BivrestColumn key={entry.sphere.id} entry={entry} ceiling={scale.ceiling} index={index} panelId={panelId}
                edge={shown.length === 1 ? 'only' : index === 0 ? 'start' : index === shown.length - 1 ? 'end' : 'middle'}
                active={hasDetail && entry.sphere.id === selected?.sphere.id}
                hint={entry.sphere.id === hintId && entry.sphere.id !== selected?.sphere.id}
                feedback={feedback?.sphereId === entry.sphere.id ? feedback : undefined}
                onChoose={(pointer) => choose(entry, pointer)} onHint={(visible) => setHint((current) => visible ? entry.sphere.id : current === entry.sphere.id ? undefined : current)} />)}
            </div>
          </div> : <p className="bivrest-empty">Добавьте сферу в настройках, чтобы начать отслеживание.</p>}
          <div className="bivrest-chart-footer">
            <div className="bivrest-legend" aria-label="Обозначения графика">
              <span><i className="bivrest-legend-plan" aria-hidden="true" /> План</span>
              <span><Diamond size={16} aria-hidden="true" /> Цель</span>
              {sum.actual > 0 && <span><i className="bivrest-legend-fact" aria-hidden="true" /> По таймеру</span>}
            </div>
            {pageCount > 1 && <div className="bivrest-pages" role="group" aria-label="Страницы сфер">
              <button type="button" disabled={currentPage === 0} aria-label="Предыдущие сферы" onClick={() => { clearSelection(); setPage(currentPage - 1); }}><ChevronLeft size={17} aria-hidden="true" /></button>
              <span aria-live="polite">{currentPage * pageSize + 1}–{currentPage * pageSize + shown.length} из {entries.length}</span>
              <button type="button" disabled={currentPage === pageCount - 1} aria-label="Следующие сферы" onClick={() => { clearSelection(); setPage(currentPage + 1); }}><ChevronRight size={17} aria-hidden="true" /></button>
            </div>}
          </div>
        </div>
        <div className="bivrest-panel-slot">
          <AnimatePresence initial={false} onExitComplete={revealChart}>
            {selected && hasDetail && <BivrestDetail
              key="selected-sphere" panel={panel} panelId={panelId} entry={selected} dates={dateSet}
              compact={compact} reduced={Boolean(reduceMotion)} onShown={revealPanel}
              feedback={feedback?.sphereId === selected.sphere.id ? feedback : undefined}
              onClose={() => clearSelection(true)} onPlan={() => setDialog('plan')} onGoal={() => setDialog('goal')} />}
          </AnimatePresence>
        </div>
      </div>

      <BivrestActivity dates={dateSet} range={range} />
      {selected && dialog === 'plan' && <BivrestPlanDialog key={selected.sphere.id} entry={selected} today={today} dates={dateSet} onClose={(changed) => closeDialog('plan', changed)} />}
      {selected && dialog === 'goal' && <BivrestGoalDialog key={selected.sphere.id} entry={selected} periodLength={dates.length} onClose={(changed) => closeDialog('goal', changed)} />}
    </section>
  );
}

function BivrestColumn({ entry, ceiling, index, edge, active, hint, feedback, panelId, onChoose, onHint }: {
  entry: BivrestEntry; ceiling: number; index: number; edge: string; active: boolean; hint: boolean; feedback?: BivrestFeedback; panelId: string;
  onChoose: (pointer: boolean) => void; onHint: (visible: boolean) => void;
}) {
  const hintId = useId();
  const { sphere, planned, target, actual, remaining, percent } = entry;
  const asHeight = (value: number) => `${value * 100 / ceiling}%`;
  const style = {
    '--bivrest-color': sphere.color, '--bivrest-plan': asHeight(planned), '--bivrest-target': asHeight(target), '--bivrest-actual': asHeight(actual / 60),
    '--bivrest-peak': Math.max(planned, target, actual / 60) / ceiling, '--bivrest-order': index,
  } as CSSProperties;
  return (
    <div className="bivrest-column" data-edge={edge} data-active={active} data-peek={hint} style={style}>
      <button type="button" className="bivrest-scope" aria-label={`Сфера ${sphere.name}: план ${minutes(planned)}, цель ${target ? minutes(target) : 'не задана'}, по таймеру ${actual ? formatFocus(actual) : 'нет записей'}`}
        aria-expanded={active} aria-controls={active ? panelId : undefined} aria-describedby={hint ? hintId : undefined}
        onClick={(event) => onChoose(event.detail > 0)} onPointerMove={(event) => { if (event.pointerType === 'mouse' && !hint && !active) onHint(true); }} onPointerLeave={() => onHint(false)}
        onFocus={(event) => { if (event.currentTarget.matches(':focus-visible')) onHint(true); }} onBlur={() => onHint(false)}
        onKeyDown={(event) => { if (event.key === 'Escape') onHint(false); }}>
        <span className="bivrest-bars" aria-hidden="true">
          {target > 0 && <span className="bivrest-target" data-unfilled={planned === 0}><Diamond className="bivrest-target-mark" size={19} strokeWidth={1.35} /></span>}
          <span className="bivrest-fill" data-empty={planned <= 0}>
            {planned > 0 && <span className="bivrest-light-channel" />}
            <Star className="bivrest-tip" />
          </span>
          {actual > 0 && <span className="bivrest-actual" />}
          {planned > 0 && <Star className="bivrest-base-star" />}
          {feedback && <span key={feedback.revision} className="bivrest-confirm" data-kind={feedback.kind} />}
        </span>
        <span className="bivrest-caption">
          <span className="bivrest-dot" aria-hidden="true" />
          <strong>{sphere.name}</strong>
          <span className="bivrest-caption-value">План <b>{minutes(planned)}</b><span> · </span>Цель {target ? minutes(target) : '—'}</span>
          <span className="bivrest-caption-progress"><span className="bivrest-rate">{percent === null ? 'Без цели' : `${percent}%`}</span>{percent !== null && <span title="До цели">{minutes(remaining)}</span>}</span>
        </span>
      </button>
      <div className="bivrest-tooltip" role="tooltip" aria-hidden={!hint} id={hintId}>
        <strong>{sphere.name}</strong>
        <dl>
          <div><dt>План</dt><dd>{minutes(planned)}</dd></div><div><dt>Цель</dt><dd>{target ? minutes(target) : '—'}</dd></div>
          <div><dt>До цели</dt><dd>{target ? minutes(remaining) : '—'}</dd></div><div><dt>По таймеру</dt><dd>{actual ? formatFocus(actual) : 'Нет записей'}</dd></div>
        </dl>
      </div>
    </div>
  );
}

function BivrestDetail({ panel, panelId, entry, dates, compact, reduced, feedback, onShown, onClose, onPlan, onGoal }: {
  panel: RefObject<HTMLElement>; panelId: string; entry: BivrestEntry; dates: Set<string>; compact: boolean; reduced: boolean;
  feedback?: BivrestFeedback;
  onShown: () => void; onClose: () => void; onPlan: () => void; onGoal: () => void;
}) {
  const present = useIsPresent();
  const hidden = compact ? { opacity: 0, height: 0, y: 8 } : { opacity: 0, x: 16, y: 5 };
  return (
    <motion.div className="bivrest-panel-motion" ref={(element) => { if (element) element.inert = !present; }}
      initial={reduced ? false : hidden}
      animate={{ opacity: 1, height: 'auto', x: 0, y: 0 }}
      exit={hidden}
      onAnimationComplete={() => { if (present) onShown(); }}
      transition={{ duration: reduced ? 0 : 0.32, ease: panelEase }}>
      <aside ref={panel} className="bivrest-detail" id={panelId} aria-label={`Сфера: ${entry.sphere.name}`} style={{ '--bivrest-color': entry.sphere.color } as CSSProperties}
        onKeyDown={(event) => { if (event.key === 'Escape') onClose(); }}>
        {feedback && <span className="bivrest-panel-confirm" key={feedback.revision} aria-hidden="true" />}
        <BivrestSpherePanel key={entry.sphere.id} entry={entry} dates={dates} onClose={onClose} onPlan={onPlan} onGoal={onGoal} />
      </aside>
    </motion.div>
  );
}

function BivrestSpherePanel({ entry, dates, onClose, onPlan, onGoal }: { entry: BivrestEntry; dates: Set<string>; onClose: () => void; onPlan: () => void; onGoal: () => void }) {
  const tasks = useApexStore((state) => state.tasks);
  const skills = useApexStore((state) => state.skills);
  const groups = useMemo(() => getBivrestPlanGroups(tasks, skills, entry.sphere.id, dates), [tasks, skills, entry.sphere.id, dates]);
  const planned = groups.filter((item) => item.planned > 0);
  const measuredOnly = groups.filter((item) => !item.planned && item.actual > 0);
  return (
    <>
      <header className="bivrest-detail-header"><h4><span className="bivrest-dot" aria-hidden="true" />{entry.sphere.name}</h4><button type="button" className="bivrest-close" aria-label="Закрыть сведения о сфере" onClick={onClose}><X size={24} strokeWidth={1.6} aria-hidden="true" /></button></header>
      <div className="bivrest-detail-progress">
        <p><strong>{minutes(entry.planned)}{entry.target ? ` из ${minutes(entry.target)}` : ' в плане'}</strong><span className="bivrest-rate">{entry.percent === null ? 'Без цели' : `${entry.percent}%`}</span></p>
        {entry.percent !== null && <div className="bivrest-gauge" role="progressbar" aria-label="Покрытие цели планом" aria-valuenow={Math.min(entry.percent, 100)} aria-valuemin={0} aria-valuemax={100} aria-valuetext={`${entry.percent}%`}><span style={{ width: `${Math.min(entry.percent, 100)}%` }} /></div>}
      </div>
      <dl className="bivrest-detail-facts">
        <div><dt><Target size={21} aria-hidden="true" /> До цели</dt><dd>{entry.target ? minutes(entry.remaining) : 'Цель не задана'}</dd></div>
        <div><dt><Clock3 size={21} aria-hidden="true" /> По таймеру</dt><dd data-empty={!entry.actual}>{entry.actual ? formatFocus(entry.actual) : 'Нет записей'}</dd></div>
      </dl>
      <div className="bivrest-detail-activities">
        <h5>В плане</h5>
        {planned.length ? <ul>{planned.map((item) => <li key={item.title}><DynamicIcon name={item.icon ?? entry.sphere.icon} size={19} aria-hidden="true" /><div><span>{item.title}</span>{item.actual > 0 && <small>Таймер: {formatFocus(item.actual)}</small>}</div><strong>{minutes(item.planned)}</strong></li>)}</ul>
          : <p className="bivrest-muted">В этом периоде занятий нет.</p>}
        {measuredOnly.length > 0 && <details className="disclosure bivrest-measured"><summary><span>Записи таймера вне плана</span><ChevronDown size={15} aria-hidden="true" /></summary><ul>{measuredOnly.map((item) => <li key={item.title}><Clock3 size={17} aria-hidden="true" /><span>{item.title}</span><strong>{formatFocus(item.actual)}</strong></li>)}</ul></details>}
      </div>
      <footer className="bivrest-detail-actions"><button type="button" className="bivrest-primary" onClick={onPlan}>Добавить в план</button><button type="button" className="bivrest-link" onClick={onGoal}>Изменить цель</button></footer>
    </>
  );
}

function BivrestActivity({ dates, range }: { dates: Set<string>; range: string }) {
  const tasks = useApexStore((state) => state.tasks);
  const habits = useApexStore((state) => state.habits);
  const checkIns = useApexStore((state) => state.checkIns);
  const skills = useApexStore((state) => state.skills);
  const activity = useMemo(() => getBivrestActivity(tasks, habits, checkIns, skills, dates), [tasks, habits, checkIns, skills, dates]);
  return (
    <details className="bivrest-activity disclosure">
      <summary><span>Остальные показатели <small>{range}</small></span><ChevronDown size={18} aria-hidden="true" /></summary>
      <div className="bivrest-activity-grid">
        <div><h4>Задачи</h4><p><strong>{activity.completed}</strong> завершено</p><small>В расписании периода: {activity.planned}</small></div>
        <div><h4>Привычки</h4><p><strong>{activity.full + activity.minimum}</strong> отметок</p><small>Полных: {activity.full} · Коротких: {activity.minimum}</small></div>
        <div><h4>Самооценка</h4><dl>{activity.scales.map(({ key, count, average }) => <div key={key}><dt>{scores[key]}</dt><dd title={`Оценок: ${count}`}>{average === null ? '—' : `${formatScore.format(average)}/10`}</dd></div>)}</dl></div>
        <div><h4>Прогресс навыков</h4><p><strong>{numberRu.format(activity.xp)}</strong> XP</p><small>Навыков с записями: {activity.skillCount}</small></div>
      </div>
      <p className="bivrest-muted">Расписание и записи таймера считаются отдельно. Цель недели пересчитывается пропорционально длине периода.</p>
    </details>
  );
}
