import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { buildCrownWorlds, crownPrerequisite, findCrownSkill, getCrownSkillSphere } from '../../data/crownTree';
import { useApexStore } from '../../store/useApexStore';
import type { Effort, SkillDraft } from '../../types/apex';
import { findOpenSlot, isDay, isEffort } from '../../utils/behavior';
import { formatBivrestMinutes, getBivrestGoal, type BivrestEntry } from '../../utils/bivrest';
import { addDaysISO } from '../../utils/date';
import { Dialog } from '../ui/Dialog';

const regularDurations = [5, 10, 15, 20, 25, 30, 45, 60, 90, 120];
const format = formatBivrestMinutes;
const exitDuration = 205;

interface ActivityOption {
  id: string;
  title: string;
  minutes: number;
  effort: Effort;
  skillId?: string;
  draft?: SkillDraft;
}

function useBivrestDismiss(color: string, onClose: (changed: boolean) => void) {
  const [closing, setClosing] = useState(false);
  const timer = useRef<number>();
  useEffect(() => () => window.clearTimeout(timer.current), []);

  function dismiss(changed = false) {
    if (timer.current !== undefined) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      onClose(changed);
      return;
    }
    setClosing(true);
    timer.current = window.setTimeout(() => onClose(changed), exitDuration);
  }

  return {
    closing, dismiss,
    className: closing ? 'bivrest-dialog bivrest-dialog-leaving' : 'bivrest-dialog',
    style: { '--bivrest-color': color, '--bivrest-exit-duration': `${exitDuration}ms` } as CSSProperties,
  };
}

function SphereChip({ entry }: { entry: BivrestEntry }) {
  return <p className="bivrest-sphere-chip"><span className="bivrest-dot" aria-hidden="true" />{entry.sphere.name}</p>;
}

function PlanPreview({ label, prior, after, remaining }: { label: string; prior: number; after: number; remaining: number | null }) {
  return (
    <dl className="bivrest-preview" aria-live="polite">
      <div><dt>{label}</dt><dd key={after}>{format(prior)} <span aria-hidden="true">→</span><span className="sr-only"> станет </span> {format(after)}</dd></div>
      <div><dt>До цели</dt><dd key={remaining}>{remaining === null ? '—' : format(remaining)}</dd></div>
    </dl>
  );
}

export function BivrestPlanDialog({ entry, today, dates, onClose }: { entry: BivrestEntry; today: string; dates: Set<string>; onClose: (changed: boolean) => void }) {
  const { sphere } = entry;
  const { closing, dismiss, className, style } = useBivrestDismiss(sphere.color, onClose);
  const [baseline] = useState(entry);
  const tasks = useApexStore((state) => state.tasks);
  const skills = useApexStore((state) => state.skills);
  const spheres = useApexStore((state) => state.spheres);
  const crownLayout = useApexStore((state) => state.crownLayout);
  const reflections = useApexStore((state) => state.reflections);
  const addTask = useApexStore((state) => state.addTask);
  const notify = useApexStore((state) => state.showNotice);
  const { practices, recent } = useMemo(() => {
    const worlds = buildCrownWorlds(skills, crownLayout);
    const options: ActivityOption[] = [];
    const mappedSkills = new Set<string>();
    const names = new Set<string>();
    function addOption(list: ActivityOption[], option: ActivityOption) {
      const normalized = option.title.trim().toLocaleLowerCase('ru');
      if (normalized && !names.has(normalized)) { names.add(normalized); list.push(option); }
    }
    for (const world of worlds) for (const branch of world.branches) for (const leaf of branch.leaves) {
      if (getCrownSkillSphere(world, leaf, spheres) !== sphere.id) continue;
      const skill = findCrownSkill(leaf, skills);
      if (skill) mappedSkills.add(skill.id);
      if (crownPrerequisite(worlds, leaf, skills) || skill?.archived) continue;
      const draft = skill ? undefined : { id: leaf.existingId ?? leaf.id, name: leaf.title, description: leaf.description, sphereId: sphere.id, icon: sphere.icon };
      addOption(options, { id: `node:${leaf.id}`, title: leaf.title, minutes: leaf.minutes, effort: 'medium', skillId: skill?.id, draft });
    }
    for (const skill of skills) if (skill.sphereId === sphere.id && !skill.archived && !mappedSkills.has(skill.id)) {
      addOption(options, { id: `skill:${skill.id}`, title: skill.name, minutes: skill.practiceMinutes ?? 30, effort: 'medium', skillId: skill.id });
    }
    const recent: ActivityOption[] = [];
    const permittedLinks = new Set(options.map((option) => option.skillId));
    const latest = tasks.filter((task) => task.sphereId === sphere.id).sort((first, second) => second.date.localeCompare(first.date));
    for (const task of latest) {
      addOption(recent, { id: `task:${task.id}`, title: task.title, minutes: task.durationMinutes, effort: isEffort(task.energy) ? task.energy : 'medium', skillId: permittedLinks.has(task.skillId) ? task.skillId : undefined });
      if (recent.length >= 12) break;
    }
    return { practices: options, recent };
  }, [crownLayout, skills, sphere.id, sphere.icon, spheres, tasks]);
  const first = recent[0] ?? practices[0];
  const initialMinutes = first?.minutes ?? 30;
  const [activity, setActivity] = useState(first?.id ?? 'custom');
  const [customTitle, setCustomTitle] = useState('');
  const [date, setDate] = useState(() => {
    let next = today;
    while (reflections[next]) next = addDaysISO(next, 1);
    return next;
  });
  const [time, setTime] = useState(() => {
    const now = new Date();
    return findOpenSlot(tasks, date, initialMinutes, date === today ? Math.max(9 * 60, now.getHours() * 60 + now.getMinutes()) : 9 * 60) ?? '';
  });
  const [durationMode, setDurationMode] = useState(regularDurations.includes(initialMinutes) ? String(initialMinutes) : 'custom');
  const [customMinutes, setCustomMinutes] = useState(String(initialMinutes));
  const [error, setError] = useState('');
  const options = [...practices, ...recent];
  const option = options.find((item) => item.id === activity);
  const minutes = Number(durationMode === 'custom' ? customMinutes : durationMode);
  const matchesPeriod = isDay(date) && dates.has(date);
  const estimated = baseline.planned + (matchesPeriod && Number.isInteger(minutes) && minutes >= 5 && minutes <= 480 ? minutes : 0);
  const goal = getBivrestGoal(estimated, baseline.target);

  function changeActivity(id: string) {
    setActivity(id);
    const choice = options.find((item) => item.id === id);
    if (choice) {
      setDurationMode(regularDurations.includes(choice.minutes) ? String(choice.minutes) : 'custom');
      setCustomMinutes(String(choice.minutes));
    }
    setError('');
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (closing) return;
    const title = (activity === 'custom' ? customTitle : option?.title ?? '').trim();
    if (!title) { setError('Выберите занятие или укажите название.'); return; }
    const result = addTask({ title, sphereId: sphere.id, skillId: option?.skillId, date, startTime: time || undefined, durationMinutes: minutes, placement: 'day', energy: option?.effort ?? 'medium', isBigThree: false }, false, option?.draft);
    if (!result.ok) { setError(result.error); return; }
    notify('Занятие добавлено в расписание');
    dismiss(matchesPeriod);
  }

  return (
    <Dialog title="Добавить в план" className={className} style={style} onClose={() => dismiss()}>
      <SphereChip entry={entry} />
      <form className="bivrest-form" onSubmit={submit}>
        <label className="bivrest-form-row"><span>Занятие</span>
          <select className="bivrest-field" value={activity} onChange={(event) => changeActivity(event.target.value)} data-initial-focus>
            {recent.length > 0 && <optgroup label="Недавние занятия">{recent.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</optgroup>}
            {practices.length > 0 && <optgroup label="Практика навыков">{practices.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</optgroup>}
            <option value="custom">Своё занятие</option>
          </select>
        </label>
        {activity === 'custom' && <label className="bivrest-form-row" data-extra><span>Название</span><input className="bivrest-field" value={customTitle} onChange={(event) => setCustomTitle(event.target.value)} maxLength={140} placeholder="Название занятия" required /></label>}
        <label className="bivrest-form-row"><span>Дата</span><input className="bivrest-field" type="date" min={today} value={date} onChange={(event) => { setDate(event.target.value); setError(''); }} required /></label>
        <div className="bivrest-form-split">
          <label><span>Начало</span><input className="bivrest-field" type="time" value={time} onChange={(event) => { setTime(event.target.value); setError(''); }} /></label>
          <label><span>Длительность</span><select className="bivrest-field" value={durationMode} onChange={(event) => { setDurationMode(event.target.value); setError(''); }}>
            {regularDurations.map((value) => <option key={value} value={value}>{value} мин</option>)}<option value="custom">Другая</option>
          </select></label>
        </div>
        {durationMode === 'custom' && <label className="bivrest-form-row" data-extra><span>Минуты</span><input className="bivrest-field" type="number" min={5} max={480} step={1} value={customMinutes} onChange={(event) => setCustomMinutes(event.target.value)} required /></label>}
        {!time && <p className="bivrest-muted">Без времени занятие останется в гибком плане дня.</p>}
        {isDay(date) && !matchesPeriod && <p className="bivrest-muted">Дата вне выбранного периода. Занятие появится в расписании выбранного дня.</p>}
        <PlanPreview label="План по сфере" prior={baseline.planned} after={estimated} remaining={goal.target ? goal.remaining : null} />
        {error && <p className="form-error text-sm" role="alert">{error}</p>}
        <footer className="bivrest-form-actions"><button type="submit" className="bivrest-primary" disabled={closing}>Добавить в план</button><button type="button" className="bivrest-secondary" onClick={() => dismiss()}>Отмена</button></footer>
      </form>
    </Dialog>
  );
}

export function BivrestGoalDialog({ entry, periodLength, onClose }: { entry: BivrestEntry; periodLength: number; onClose: (changed: boolean) => void }) {
  const { closing, dismiss, className, style } = useBivrestDismiss(entry.sphere.color, onClose);
  const updateSphere = useApexStore((state) => state.updateSphere);
  const notify = useApexStore((state) => state.showNotice);
  const [hours, setHours] = useState(String(entry.sphere.targetHoursPerWeek));
  const [baseline] = useState(entry.target);
  const [error, setError] = useState('');
  const value = Number(hours);
  const valid = hours.trim() !== '' && Number.isFinite(value) && value >= 0 && value <= 80;
  const preview = getBivrestGoal(entry.planned, valid ? value * 60 * periodLength / 7 : baseline);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (closing) return;
    if (!valid) { setError('Введите от 0 до 80 часов в неделю.'); return; }
    updateSphere(entry.sphere.id, { targetHoursPerWeek: value });
    notify('Цель обновлена');
    dismiss(value !== entry.sphere.targetHoursPerWeek);
  }

  return (
    <Dialog title="Изменить цель" className={className} style={style} onClose={() => dismiss()}>
      <SphereChip entry={entry} />
      <form className="bivrest-form" onSubmit={submit}>
        <label className="bivrest-form-row"><span>Часов в неделю</span><input className="bivrest-field" type="number" inputMode="decimal" value={hours} onChange={(event) => { setHours(event.target.value); setError(''); }} min={0} max={80} step="any" required data-initial-focus /></label>
        <p className="bivrest-muted">Для дня и месяца цель пересчитывается пропорционально. Ноль убирает цель.</p>
        <PlanPreview label="Цель на период" prior={baseline} after={preview.target} remaining={preview.target ? preview.remaining : null} />
        {error && <p className="form-error text-sm" role="alert">{error}</p>}
        <footer className="bivrest-form-actions"><button type="submit" className="bivrest-primary" disabled={closing}>Сохранить цель</button><button type="button" className="bivrest-secondary" onClick={() => dismiss()}>Отмена</button></footer>
      </form>
    </Dialog>
  );
}
