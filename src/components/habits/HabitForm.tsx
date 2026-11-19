import { useState, type FormEvent } from 'react';
import { ChevronDown, Leaf } from 'lucide-react';
import type { Effort, Habit, HabitPlan } from '../../types/apex';
import { useApexStore } from '../../store/useApexStore';
import { ALL_DAYS, EFFORT_LABELS, hasHabitSpace, isHabitActive, MAX_ACTIVE_HABITS } from '../../utils/behavior';
import { Dialog } from '../ui/Dialog';

const weekdays = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
const fullWeekdays = ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'];

export function HabitForm({ habit, onClose }: { habit?: Habit; onClose: () => void }) {
  const habits = useApexStore((state) => state.habits);
  const spheres = useApexStore((state) => state.spheres);
  const skills = useApexStore((state) => state.skills);
  const saveHabit = useApexStore((state) => state.saveHabit);
  const existing = habit?.plan;
  const space = hasHabitSpace(habits, habit?.id);
  const [title, setTitle] = useState(habit?.title ?? '');
  const [identity, setIdentity] = useState(existing?.identityStatement ?? '');
  const [minimum, setMinimum] = useState(existing?.twoMinuteVersion ?? '');
  const [cueKind, setCueKind] = useState<'anchor' | 'time'>(existing?.cue.kind ?? 'anchor');
  const [anchor, setAnchor] = useState(existing?.cue.kind === 'anchor' ? existing.cue.trigger : '');
  const [time, setTime] = useState(existing?.cue.kind === 'time' ? existing.cue.time : '');
  const [place, setPlace] = useState(existing?.cue.kind === 'time' ? existing.cue.location : '');
  const [sphere, setSphere] = useState(habit?.sphereId ?? spheres.find((item) => item.id === 'personal')?.id ?? spheres[0]?.id ?? '');
  const [linkedSkill, setLinkedSkill] = useState(habit?.skillId ?? '');
  const [minutes, setMinutes] = useState(String(existing?.expectedMinutes ?? 10));
  const [effort, setEffort] = useState<Effort>(existing?.energy ?? 'low');
  const [days, setDays] = useState(existing?.weekdays ?? ALL_DAYS);
  const [pairing, setPairing] = useState(existing?.enjoyablePairing ?? '');
  const [active, setActive] = useState(space && (!habit || isHabitActive(habit) || !existing));
  const [error, setError] = useState('');

  function submit(event: FormEvent) {
    event.preventDefault();
    const plan: HabitPlan = {
      identityStatement: identity, twoMinuteVersion: minimum, expectedMinutes: Number(minutes),
      cue: cueKind === 'anchor' ? { kind: 'anchor', trigger: anchor } : { kind: 'time', time, location: place },
      energy: effort, weekdays: days, enjoyablePairing: pairing,
    };
    const result = saveHabit({ title, sphereId: sphere, plan, active: active && space, skillId: linkedSkill || null }, habit?.id);
    if (result.ok) onClose();
    else setError(result.error);
  }

  return (
    <Dialog title={habit ? 'Настроить привычку' : 'Новая привычка'} eyebrow="Ритм" description="Опишите одно действие и момент, когда к нему проще всего приступить." onClose={onClose}>
      <form onSubmit={submit} className="grid gap-4">
        <label className="field">Что хотите делать?
          <input className="control" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Например: читать на английском" maxLength={96} required data-initial-focus />
        </label>
        <label className="field">Каким человеком вы хотите становиться?
          <input className="control" value={identity} onChange={(event) => setIdentity(event.target.value)} placeholder="Я нахожу время практиковать английский" maxLength={160} required />
        </label>
        <label className="field">Версия на две минуты
          <small>Это действие должно быть лёгким даже в загруженный день.</small>
          <input className="control" value={minimum} onChange={(event) => setMinimum(event.target.value)} placeholder="Прочитать одно предложение вслух" maxLength={160} required />
        </label>
        <fieldset className="grid gap-2">
          <legend className="mb-2 text-sm font-medium">Когда начать</legend>
          <div className="segmented">
            <button type="button" aria-pressed={cueKind === 'anchor'} onClick={() => setCueKind('anchor')}>После привычного</button>
            <button type="button" aria-pressed={cueKind === 'time'} onClick={() => setCueKind('time')}>Время и место</button>
          </div>
          {cueKind === 'anchor' ? <label className="field">После какого действия?
            <input className="control" value={anchor} onChange={(event) => setAnchor(event.target.value)} placeholder="После первой чашки чая" maxLength={130} required />
          </label> : <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)] gap-2">
            <label className="field">Время<input className="control tabular" type="time" value={time} onChange={(event) => setTime(event.target.value)} required /></label>
            <label className="field">Место<input className="control" value={place} onChange={(event) => setPlace(event.target.value)} placeholder="За рабочим столом" maxLength={100} required /></label>
          </div>}
        </fieldset>
        <div className="grid grid-cols-2 gap-3">
          <label className="field">Длительность, мин<input className="control tabular" type="number" min={1} max={180} value={minutes} onChange={(event) => setMinutes(event.target.value)} required /></label>
          <label className="field">Нагрузка<select className="control" value={effort} onChange={(event) => setEffort(event.target.value as Effort)}>{Object.entries(EFFORT_LABELS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
        </div>
        <details className="disclosure quiet-border border-y">
          <summary className="text-sm font-medium"><span>Дни, сфера, навык и приятное дополнение</span><ChevronDown className="subtle" size={16} aria-hidden="true" /></summary>
          <div className="grid gap-3 pb-4">
            <fieldset>
              <legend className="mb-1.5 text-xs">Запланированные дни</legend>
              <div className="flex flex-wrap gap-1.5">{ALL_DAYS.map((day) => <button type="button" className="choice-token" aria-label={fullWeekdays[day]} aria-pressed={days.includes(day)} key={day} onClick={() => setDays(days.includes(day) ? days.filter((item) => item !== day) : [...days, day])}>{weekdays[day]}</button>)}</div>
              <p className="secondary mt-2 text-xs">При изменении расписания новые дни начнут считаться с завтра.</p>
            </fieldset>
            <label className="field">Сфера<select className="control" value={sphere} onChange={(event) => { setSphere(event.target.value); setLinkedSkill(''); }}>{spheres.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
            <label className="field">Куда начислять XP<select className="control" value={linkedSkill} onChange={(event) => setLinkedSkill(event.target.value)}>
              <option value="">По сфере</option>{skills.filter((item) => item.id === linkedSkill || (!item.archived && item.sphereId === sphere)).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select></label>
            <label className="field">С чем приятным совместить?<input className="control" value={pairing} onChange={(event) => setPairing(event.target.value)} placeholder="Необязательно, например: любимая музыка" maxLength={120} /></label>
          </div>
        </details>
        {space ? <label className="secondary flex min-h-10 items-center gap-2 text-sm"><input type="checkbox" className="accent-[var(--text)]" checked={active} onChange={(event) => setActive(event.target.checked)} /> Добавить в активные</label> : <p className="inset secondary p-3 text-sm">Уже есть {MAX_ACTIVE_HABITS} активные привычки. Сохраните эту на потом или сначала поставьте одну на паузу.</p>}
        {error && <p className="form-error text-sm" role="alert">{error}</p>}
        <button type="submit" className="action action-primary justify-self-end"><Leaf size={16} aria-hidden="true" /> {active && space ? 'Сохранить привычку' : 'Сохранить на потом'}</button>
      </form>
    </Dialog>
  );
}
