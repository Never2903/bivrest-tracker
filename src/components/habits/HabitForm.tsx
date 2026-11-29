import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { m, useReducedMotion } from 'framer-motion';
import { AlarmClock, ArrowLeft, BookOpen, Check, ChevronDown, Hourglass, Link2, Play, Sparkles, Trash2, Zap } from 'lucide-react';
import { buildCrownWorlds, findCrownNode } from '../../data/crownTree';
import { useApexStore } from '../../store/useApexStore';
import type { Effort, Habit, HabitCue, HabitPlan } from '../../types/apex';
import { ALL_DAYS, EFFORT_LABELS, formatHabitCue, hasHabitSpace, isHabitActive, MAX_ACTIVE_HABITS } from '../../utils/behavior';
import { Star } from '../skills/CrownVisuals';
import { Dialog } from '../ui/Dialog';
import { GJ_EASE, gjArt, RuneIcon, GjRule } from './GjallarhornVisuals';

const weekdayLabels = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
const weekdayNames = ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'];
const exitDuration = 190;

export function HabitForm({ habit, onClose }: { habit?: Habit; onClose: () => void }) {
  const habits = useApexStore((state) => state.habits);
  const spheres = useApexStore((state) => state.spheres);
  const skills = useApexStore((state) => state.skills);
  const layout = useApexStore((state) => state.crownLayout);
  const saveHabit = useApexStore((state) => state.saveHabit);
  const deleteHabit = useApexStore((state) => state.deleteHabit);
  const notify = useApexStore((state) => state.showNotice);
  const worlds = useMemo(() => buildCrownWorlds(skills, layout), [skills, layout]);
  const existing = habit?.plan;
  const space = hasHabitSpace(habits, habit?.id);
  const reduced = useReducedMotion();
  const [sheet, setSheet] = useState(Boolean(habit));
  const [step, setStep] = useState<1 | 2>(1);
  const [closing, setClosing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [title, setTitle] = useState(habit?.title ?? '');
  const [identity, setIdentity] = useState(existing?.identityStatement ?? '');
  const [action, setAction] = useState(existing?.action ?? habit?.title ?? '');
  const [minimum, setMinimum] = useState(existing?.twoMinuteVersion ?? '');
  const [cueKind, setCueKind] = useState<HabitCue['kind']>(existing?.cue.kind ?? 'anchor');
  const [anchor, setAnchor] = useState(existing?.cue.kind === 'anchor' ? existing.cue.trigger : '');
  const [time, setTime] = useState(existing?.cue.kind === 'time' ? existing.cue.time : '');
  const [place, setPlace] = useState(existing?.cue.kind === 'time' ? existing.cue.location : '');
  const [sphere, setSphere] = useState(habit?.sphereId ?? spheres.find((item) => item.id === 'personal')?.id ?? spheres[0]?.id ?? '');
  const [linkedSkill, setLinkedSkill] = useState(habit?.skillId ?? '');
  const [minutes, setMinutes] = useState(String(existing?.expectedMinutes ?? 10));
  const [effort, setEffort] = useState<Effort>(existing?.energy ?? 'low');
  const [days, setDays] = useState(existing?.weekdays ?? ALL_DAYS);
  const [pairing, setPairing] = useState(existing?.enjoyablePairing ?? '');
  const [reward, setReward] = useState(existing?.reward ?? '');
  const [active, setActive] = useState(space && (!habit || !existing || isHabitActive(habit)));
  const [error, setError] = useState('');
  const form = useRef<HTMLFormElement>(null);
  const deleteButton = useRef<HTMLButtonElement>(null);
  const cancelDeleteButton = useRef<HTMLButtonElement>(null);
  const timer = useRef<number>();
  const cue: HabitCue = cueKind === 'anchor' ? { kind: 'anchor', trigger: anchor } : { kind: 'time', time, location: place };
  const cueReady = cue.kind === 'anchor' ? Boolean(anchor.trim()) : Boolean(time && place.trim());
  const lastStep = sheet || step === 2;

  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    form.current?.closest('dialog')?.scrollTo({ top: 0, behavior: 'instant' });
    form.current?.querySelector<HTMLElement>(!sheet && step === 2 ? '[data-cue-focus]' : '[data-initial-focus]')?.focus({ preventScroll: true });
  }, [sheet, step]);
  useEffect(() => {
    if (confirmingDelete) cancelDeleteButton.current?.focus();
  }, [confirmingDelete]);

  function dismiss() {
    if (timer.current !== undefined) return;
    if (reduced) { onClose(); return; }
    setClosing(true);
    timer.current = window.setTimeout(onClose, exitDuration);
  }

  function cancelDelete() {
    if (closing) return;
    setConfirmingDelete(false);
    setError('');
    requestAnimationFrame(() => deleteButton.current?.focus());
  }

  function confirmDelete() {
    if (!habit || closing || timer.current !== undefined) return;
    const result = deleteHabit(habit.id);
    if (!result.ok) { setError(result.error); return; }
    notify('Привычка удалена');
    dismiss();
  }

  function back() {
    if (closing) return;
    setError('');
    setStep(1);
  }

  function changeLayout() {
    setError('');
    setSheet(!sheet);
  }

  function changeSkill(id: string) {
    setLinkedSkill(id);
    const skill = skills.find((item) => item.id === id);
    if (skill) setSphere(skill.sphereId);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (closing) return;
    if (![title, identity, action, minimum].every((item) => item.trim())) {
      setError('Заполните название, смысл, действие и короткую версию.');
      if (!sheet) setStep(1);
      return;
    }
    if (!lastStep) { setError(''); setStep(2); return; }
    const plan: HabitPlan = {
      identityStatement: identity, action, twoMinuteVersion: minimum, expectedMinutes: Number(minutes),
      cue, energy: effort, weekdays: days, enjoyablePairing: pairing, reward,
    };
    const result = saveHabit({ title, sphereId: sphere, plan, active: active && space, skillId: linkedSkill || null }, habit?.id);
    if (!result.ok) { setError(result.error); return; }
    notify(habit ? 'Привычка обновлена' : active && space ? 'Привычка создана' : 'Привычка сохранена на потом');
    dismiss();
  }

  return (
    <Dialog title={confirmingDelete ? 'Удалить привычку?' : habit ? 'Настроить привычку' : 'Новая привычка'}
      description={confirmingDelete && habit ? `Привычка «${habit.title}» и её отметки будут удалены. Заработанные XP сохранятся.` : undefined}
      className={`gj-form-dialog ${sheet ? 'gj-sheet' : `gj-wizard gj-wizard-step-${step}`}${closing ? ' gj-dialog-closing' : ''}`}
      style={{ '--gj-exit': `${exitDuration}ms` } as CSSProperties}
      emblem={<img className="gj-form-horn" src={gjArt.horn} alt="" />}
      onClose={confirmingDelete ? cancelDelete : dismiss}>
      {confirmingDelete ? <div className="gj-form">
        {error && <p className="gj-form-error" role="alert">{error}</p>}
        <footer className="gj-form-actions">
          <button ref={cancelDeleteButton} type="button" className="gj-button" disabled={closing} onClick={cancelDelete}>Отмена</button>
          <button type="button" className="gj-button gj-danger" disabled={closing} onClick={confirmDelete}>
            <Trash2 size={16} aria-hidden="true" /> Удалить навсегда
          </button>
        </footer>
      </div> : <form ref={form} className="gj-form" onSubmit={submit} onChange={() => { if (error) setError(''); }}>
        <div className="gj-form-meta">
          {!sheet && <ol className="gj-steps" aria-label="Шаги создания">
            <li data-current={step === 1} aria-current={step === 1 ? 'step' : undefined}>
              <span aria-hidden="true">{step === 2 ? <Check size={19} /> : <Star />}</span> <b>1. Действие и смысл</b>
            </li>
            <li data-current={step === 2} aria-current={step === 2 ? 'step' : undefined}>
              <span aria-hidden="true"><Star /></span> <b>2. Сигнал и награда</b>
            </li>
          </ol>}
          {!habit && <button type="button" className="gj-text-button" disabled={closing} onClick={changeLayout}>{sheet ? 'По шагам' : 'Все поля'}</button>}
          {habit && <button ref={deleteButton} type="button" className="gj-button gj-danger" disabled={closing} onClick={() => { setError(''); setConfirmingDelete(true); }}>
            <Trash2 size={16} aria-hidden="true" /> Удалить привычку
          </button>}
        </div>
        <m.div className="gj-form-content" key={sheet ? 'all' : step}
          initial={reduced ? false : { opacity: 0, y: 9 }} animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduced ? 0 : .26, ease: GJ_EASE }}>
          {(sheet || step === 1) && <div className="gj-form-basics">
            <label className="gj-field"><span>Название</span>
              <input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Чтение" maxLength={96} required data-initial-focus />
            </label>
            <label className="gj-field"><span>Кем я становлюсь</span>
              <input value={identity} onChange={(event) => setIdentity(event.target.value)} placeholder="Я человек, который читает каждый день" maxLength={160} required />
            </label>
            <div className={sheet ? 'gj-form-pair' : 'gj-form-basics'}>
              <label className="gj-field"><span>Действие</span>
                <input value={action} onChange={(event) => setAction(event.target.value)} placeholder="Читать 10 минут" maxLength={160} required />
              </label>
              <label className="gj-field"><span>Минимум на 2 минуты</span>
                <input value={minimum} onChange={(event) => setMinimum(event.target.value)} placeholder="Прочитать одну страницу" maxLength={160} required />
              </label>
            </div>
          </div>}

          {lastStep && <div className="gj-form-setup">
            {!sheet && <GjRule />}
            <fieldset className="gj-cue-fields">
              <legend><AlarmClock aria-hidden="true" size={23} /> Сигнал</legend>
              <div className="gj-segment" data-time={cueKind === 'time'} role="group" aria-label="Тип сигнала">
                <button type="button" aria-pressed={cueKind === 'anchor'} onClick={() => setCueKind('anchor')} data-cue-focus>После привычки</button>
                <button type="button" aria-pressed={cueKind === 'time'} onClick={() => setCueKind('time')}>Время и место</button>
              </div>
              <m.div key={cueKind} className="gj-cue-inputs"
                initial={reduced ? false : { opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduced ? 0 : .18 }}>
                {cue.kind === 'anchor' ? <label className="gj-field"><span className="sr-only">После какого действия</span>
                  <input value={anchor} onChange={(event) => setAnchor(event.target.value)} placeholder="После утреннего кофе" maxLength={130} required />
                </label> : <div className="gj-form-pair">
                  <label className="gj-field"><span>Время</span><input type="time" value={time} onChange={(event) => setTime(event.target.value)} required /></label>
                  <label className="gj-field"><span>Место</span><input value={place} onChange={(event) => setPlace(event.target.value)} placeholder="На кухне" maxLength={100} required /></label>
                </div>}
              </m.div>
            </fieldset>
            <div className="gj-form-pair gj-form-lined">
              <div className="gj-field-tile"><RuneIcon><Hourglass /></RuneIcon><label className="gj-field"><span>Длительность, мин</span>
                <input type="number" min={1} max={180} required value={minutes} onChange={(event) => setMinutes(event.target.value)} />
              </label></div>
              <div className="gj-field-tile"><RuneIcon><Zap /></RuneIcon><label className="gj-field"><span>Нагрузка</span>
                <select value={effort} onChange={(event) => setEffort(event.target.value as Effort)}>
                  {Object.entries(EFFORT_LABELS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                </select>
              </label></div>
            </div>
            <div className="gj-form-pair gj-form-lined">
              <div className="gj-field-tile"><RuneIcon><BookOpen /></RuneIcon><label className="gj-field"><span>Что поможет начать</span>
                <input value={pairing} onChange={(event) => setPairing(event.target.value)} placeholder="Книга рядом с чашкой" maxLength={120} />
              </label></div>
              <div className="gj-field-tile"><RuneIcon><Sparkles /></RuneIcon><label className="gj-field"><span>Награда</span>
                <input value={reward} onChange={(event) => setReward(event.target.value)} placeholder="Записать мысль дня" maxLength={140} />
              </label></div>
            </div>
            <div className="gj-field-tile gj-form-lined"><RuneIcon><Link2 /></RuneIcon><label className="gj-field"><span>Связанный навык</span>
              <select value={linkedSkill} onChange={(event) => changeSkill(event.target.value)}>
                <option value="">Без прямой связи</option>
                {skills.filter((skill) => !skill.archived || skill.id === linkedSkill).map((skill) => {
                  const group = findCrownNode(worlds, skill.id)?.world.title ?? spheres.find((item) => item.id === skill.sphereId)?.name;
                  return <option key={skill.id} value={skill.id}>{group ? `${group} · ` : ''}{skill.name}</option>;
                })}
              </select>
            </label></div>
            <details className="gj-disclosure gj-form-settings">
              <summary>Расписание и сфера <ChevronDown size={17} aria-hidden="true" /></summary>
              <div className="gj-settings-fields">
                <fieldset>
                  <legend>Запланированные дни</legend>
                  <div className="gj-weekday-choices">{ALL_DAYS.map((day) => <button type="button" key={day} aria-label={weekdayNames[day]}
                    aria-pressed={days.includes(day)} onClick={() => { setError(''); setDays(days.includes(day) ? days.filter((item) => item !== day) : [...days, day]); }}>{weekdayLabels[day]}</button>)}</div>
                  {existing && <p className="gj-muted">Новый график действует со следующего дня.</p>}
                </fieldset>
                <label className="gj-field"><span>Сфера</span><select value={sphere} onChange={(event) => { setSphere(event.target.value); setLinkedSkill(''); }}>
                  {spheres.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select></label>
                {space && <label className="gj-check"><input type="checkbox" checked={active} onChange={(event) => setActive(event.target.checked)} /> Включить в активные</label>}
              </div>
            </details>
            {!space && <p className="gj-cap-note">В работе уже {MAX_ACTIVE_HABITS} привычки. Эта сохранится на потом.</p>}
            {!sheet && cueReady && Boolean(action.trim()) && <p className="gj-plan-preview"><BookOpen aria-hidden="true" size={22} /><span>{formatHabitCue(cue)} <span aria-hidden="true">→</span><span className="sr-only"> затем </span> {action.trim()}</span></p>}
          </div>}
        </m.div>
        {error && <p className="gj-form-error" role="alert">{error}</p>}
        <footer className="gj-form-actions">
          {!sheet && step === 2
            ? <button type="button" className="gj-button" onClick={back}><ArrowLeft size={18} aria-hidden="true" /> Назад</button>
            : <button type="button" className={sheet ? 'gj-button' : 'gj-text-button'} onClick={dismiss}>Отмена</button>}
          <button type="submit" className="gj-button gj-primary" disabled={closing}>
            {!lastStep && <Play size={19} fill="currentColor" aria-hidden="true" />}
            {lastStep ? habit ? 'Сохранить привычку' : active && space ? 'Создать привычку' : 'Сохранить на потом' : 'Далее'}
          </button>
        </footer>
      </form>}
    </Dialog>
  );
}
