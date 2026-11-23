import { useId, useState, type FormEvent } from 'react';
import { m, useReducedMotion } from 'framer-motion';
import { Check, History, Link2, Pencil, Plus, TrendingUp, Zap } from 'lucide-react';
import { summarizeSkill } from '../../data/assistant';
import { useApexStore } from '../../store/useApexStore';
import type { Skill } from '../../types/apex';
import { formatFocus, sumFocusSeconds } from '../../utils/behavior';
import { formatDayWithWeekday, formatShortRuDate, getLastNDays } from '../../utils/date';
import { getSkillTierLabel, getSkillTrend, numberRu, progressPercent } from '../../utils/progress';
import { Dialog } from '../ui/Dialog';
import { MimirWellSigil } from '../ui/NorseSigils';
import { LevelUpMark, levelUpMeterStyle, useSkillLevelUp } from './SkillLevelUp';

export function SkillDetailModal({ skill, today, onClose, onEdit, readOnly = false }: { skill: Skill; today: string; onClose: () => void; onEdit?: () => void; readOnly?: boolean }) {
  const sphere = useApexStore((state) => state.spheres.find((item) => item.id === skill.sphereId));
  const tasks = useApexStore((state) => state.tasks);
  const reflections = useApexStore((state) => state.reflections);
  const toggleTask = useApexStore((state) => state.toggleTaskComplete);
  const log = useApexStore((state) => state.logSkillPractice);
  const openAssistant = useApexStore((state) => state.openAssistant);
  const milestone = useApexStore((state) => state.skillLevelUps.find((event) => event.skillId === skill.id));
  const levelUp = useSkillLevelUp('stats', milestone);
  const [text, setText] = useState('');
  const [points, setPoints] = useState(50);
  const [saved, setSaved] = useState('');
  const [showAll, setShowAll] = useState(false);
  const color = sphere?.color ?? '#67e8f9';
  const related = tasks.filter((task) => task.skillId === skill.id);
  const completed = related.filter((task) => task.isCompleted).length;
  const focus = sumFocusSeconds(related, new Set(getLastNDays(30, today)));
  const history = [...skill.history].reverse().sort((first, second) => second.date.localeCompare(first.date));
  const maxed = skill.level >= 100;
  const percent = maxed ? 100 : progressPercent(skill.currentXp, skill.xpToNextLevel);
  const label = [sphere?.name, getSkillTierLabel(skill.level), `Уровень ${skill.level}`].filter(Boolean).join(' · ');

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!text.trim() || points < 1 || points > 1000) return;
    log(skill.id, points, text.trim());
    setText('');
    setSaved(`Практика записана · +${points} XP`);
  }

  return (
    <Dialog title={skill.name} description={skill.description} eyebrow={label} drawer onClose={onClose}>
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {onEdit && <button type="button" className="action action-small" onClick={onEdit}><Pencil size={15} aria-hidden="true" /> Редактировать навык</button>}
          <button type="button" className="action action-small action-violet" onClick={() => openAssistant(summarizeSkill(skill.name, skill.description, skill.practiceMinutes ?? 25, today, skill))}><MimirWellSigil size={15} /> Разобрать с ИИ</button>
        </div>
        <section className="skill-stats-progress inset p-4" aria-label="Прогресс уровня">
          {levelUp && <LevelUpMark key={levelUp.id} event={levelUp} />}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="secondary">{maxed ? 'Максимальный уровень' : `Прогресс до уровня ${skill.level + 1}`}</span>
            <strong className="tabular">{numberRu.format(skill.currentXp)} / {numberRu.format(skill.xpToNextLevel)} XP</strong>
          </div>
          <div className="skill-track skill-level-meter mt-2" data-level-up={Boolean(levelUp)} role="progressbar" aria-label="Прогресс навыка"
            aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-valuetext={maxed ? 'Максимальный уровень' : undefined}>
            <span key={levelUp?.id} className="skill-level-meter-fill"
              style={{ width: `${percent}%`, backgroundColor: color, ...(levelUp && levelUpMeterStyle(levelUp.fromRatio, percent / 100, maxed)) }} />
          </div>
          <span className="sr-only" role="status">{levelUp ? `Новый уровень ${levelUp.toLevel}` : ''}</span>
        </section>
        <SkillChart skill={skill} today={today} color={color} />
        <dl className="grid grid-cols-3 gap-2">
          <div className="inset p-2.5"><dt className="secondary text-[11px]">Записей</dt><dd className="tabular mt-1 text-lg font-semibold">{history.length}</dd></div>
          <div className="inset p-2.5"><dt className="secondary text-[11px]">Задач готово</dt><dd className="tabular mt-1 text-lg font-semibold">{completed} <span className="secondary text-xs">/ {related.length}</span></dd></div>
          <div className="inset p-2.5"><dt className="secondary text-[11px]">По таймеру · 30 дн.</dt><dd className="tabular mt-1 text-sm font-semibold sm:text-lg">{formatFocus(focus)}</dd></div>
        </dl>
        {!readOnly && <section className="apex-card p-4" aria-labelledby="skill-practice-title">
          <h3 className="section-title mb-3 flex items-center gap-2" id="skill-practice-title"><Zap size={17} className="identity-text" aria-hidden="true" /> Записать практику</h3>
          <form className="grid gap-3" onSubmit={submit}>
            <label className="field">Что вы сделали?<textarea className="control" value={text} onChange={(event) => { setText(event.target.value); setSaved(''); }} placeholder="Например: пересказал диалог своими словами" maxLength={500} required /></label>
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div className="flex flex-wrap items-end gap-1.5">
                {[25, 50, 100].map((value) => <button type="button" key={value} className={`action action-small ${points === value ? 'action-violet' : ''}`} aria-pressed={points === value} onClick={() => setPoints(value)}>+{value}</button>)}
                <label className="field w-[66px]"><span className="sr-only">Количество XP</span><input className="control tabular min-h-[36px] px-1.5 text-center" type="number" min={1} max={1000} required value={points || ''} onChange={(event) => setPoints(Number(event.target.value))} /></label>
              </div>
              <button type="submit" className="action action-primary"><Plus size={16} aria-hidden="true" /> Начислить XP</button>
            </div>
            {saved && <div className="skill-stats-saved">
              <p className="success-text text-xs" role="status">{saved}</p>
              {levelUp && <LevelUpMark key={levelUp.id} event={levelUp} compact delay={110} />}
            </div>}
          </form>
        </section>}
        <section className="apex-card p-4" aria-labelledby="skill-tasks-title">
          <h3 className="section-title mb-2 flex items-center gap-2" id="skill-tasks-title"><Link2 size={17} className="brand-text" aria-hidden="true" /> Связанные задачи <span className="badge">{related.length}</span></h3>
          {related.length ? <ul>{related.map((task) => (
            <li key={task.id} className="quiet-border flex items-center gap-2 border-t py-2">
              {task.date === today && !reflections[today]
                ? <button type="button" className="check-action" aria-pressed={task.isCompleted} aria-label={`${task.isCompleted ? 'Снять отметку' : 'Отметить выполненным'}: ${task.title}`} onClick={() => toggleTask(task.id)}><span>{task.isCompleted && <Check size={13} aria-hidden="true" />}</span></button>
                : task.isCompleted && <Check size={15} className="success-text shrink-0" aria-hidden="true" />}
              <div className="min-w-0 flex-1"><p className="row-title">{task.title}</p><p className="secondary tabular text-[11px]">{formatDayWithWeekday(task.date)} · {task.isCompleted ? 'Готово' : `+${task.xpReward} XP`}</p></div>
            </li>
          ))}</ul> : <p className="secondary text-xs">Укажите этот навык при создании задачи, чтобы связать их.</p>}
        </section>
        <section className="apex-card p-4" aria-labelledby="skill-history-title">
          <h3 className="section-title mb-2 flex items-center gap-2" id="skill-history-title"><History size={17} className="brand-text" aria-hidden="true" /> История начислений <span className="badge">{history.length}</span></h3>
          {history.length ? <ul>{history.slice(0, showAll ? undefined : 8).map((entry, index) => (
            <li className="quiet-border grid grid-cols-[3.8rem_minmax(0,1fr)_auto] items-baseline gap-2 border-t py-2.5 text-xs" key={entry.sourceId ?? `${entry.date}-${index}`}>
              <time className="secondary" dateTime={entry.date}>{formatShortRuDate(entry.date)}</time><span className="break-words">{entry.source}</span><span className="success-text tabular shrink-0">+{numberRu.format(entry.xpGained)} XP</span>
            </li>
          ))}</ul> : <p className="secondary text-xs">Пока нет начислений.</p>}
          {history.length > 8 && <button type="button" className="action action-small mt-2" onClick={() => setShowAll(!showAll)}>{showAll ? 'Свернуть' : 'Вся история'}</button>}
        </section>
      </div>
    </Dialog>
  );
}

function SkillChart({ skill, today, color }: { skill: Skill; today: string; color: string }) {
  const id = useId();
  const reducedMotion = useReducedMotion();
  const [period, setPeriod] = useState(30);
  const [hovered, setHovered] = useState<number | null>(null);
  const { total, points } = getSkillTrend(skill, period, today);
  const width = 440;
  const height = 132;
  const max = Math.max(1, total);
  const pad = 12;
  const toX = (index: number) => pad + index * (width - pad * 2) / (points.length - 1);
  const toY = (value: number) => height - pad - value / max * (height - pad * 2);
  // Both date ranges share the same vertices, including every daily point.
  const intervals = (7 - 1) * (30 - 1);
  const line = Array.from({ length: intervals + 1 }, (_, step) => {
    const index = step * (points.length - 1) / intervals;
    const left = Math.floor(index);
    const first = points[left].accumulated;
    const next = points[Math.min(left + 1, points.length - 1)].accumulated;
    return `${toX(index).toFixed(2)},${toY(first + (next - first) * (index - left)).toFixed(2)}`;
  }).join(' ');
  const current = hovered === null ? undefined : points[hovered];
  const chartTransition = { duration: reducedMotion ? 0 : .43, ease: [.22, .7, .25, 1] as const };
  const hasXP = total > 0;
  return (
    <section className="apex-card p-4" aria-labelledby={id}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div><h3 className="section-title flex items-center gap-2" id={id}><TrendingUp size={17} className="brand-text" aria-hidden="true" /> Динамика навыка</h3><p className="secondary tabular mt-1 text-xs">За {period} дней · <strong className="success-text">+{numberRu.format(total)} XP</strong></p></div>
        <div className="segmented" role="group" aria-label="Период динамики">
          {[7, 30].map((days) => <button key={days} type="button" aria-pressed={period === days} onClick={() => { setPeriod(days); setHovered(null); }}>{days} дн.</button>)}
        </div>
      </div>
      <div className="relative mt-3">
        <svg className="mx-auto block w-full" viewBox={`0 0 ${width} ${height}`} role="img"
          aria-label={hasXP ? `Накопленный прирост за период: ${total} XP` : 'За этот период нет начислений XP.'} onPointerLeave={() => setHovered(null)}>
          <defs><linearGradient id={`${id}-fill`} x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity=".28" /><stop offset="100%" stopColor={color} stopOpacity="0" /></linearGradient></defs>
          {[0, .25, .5, .75, 1].map((part) => <line key={part} x1={pad} x2={width - pad} y1={toY(part * max)} y2={toY(part * max)} stroke="var(--line)" strokeDasharray="4 3" />)}
          <m.polygon initial={false} animate={{ points: `${pad},${toY(0)} ${line} ${width - pad},${toY(0)}`, opacity: hasXP ? 1 : 0 }}
            transition={chartTransition} fill={`url(#${id}-fill)`} />
          <m.polyline initial={false} animate={{ points: line, opacity: hasXP ? 1 : 0 }} transition={chartTransition}
            fill="none" stroke={color} strokeWidth={2.6} strokeLinejoin="round" />
          {hasXP && current && hovered !== null && <circle cx={toX(hovered)} cy={toY(current.accumulated)} r={4} fill={color} />}
          {hasXP && points.map((point, index) => <rect key={point.date} x={Math.max(0, toX(index) - (width - pad * 2) / (points.length - 1) / 2)} y={0} width={(width - pad * 2) / (points.length - 1)} height={height} fill="transparent" onPointerEnter={() => setHovered(index)}><title>{formatShortRuDate(point.date)}: +{point.xp} XP</title></rect>)}
        </svg>
        <m.p initial={false} animate={{ opacity: hasXP ? 0 : 1 }} transition={chartTransition} aria-hidden="true"
          className="secondary pointer-events-none absolute inset-0 flex items-center justify-center px-3 text-center text-xs">За этот период нет начислений XP.</m.p>
      </div>
      <div className="secondary tabular flex justify-between gap-2 text-[11px]"><span>{formatShortRuDate(points[0].date)}</span><span>{hasXP && current && `${formatShortRuDate(current.date)} · +${numberRu.format(current.xp)} XP`}</span><span>{formatShortRuDate(today)}</span></div>
    </section>
  );
}
