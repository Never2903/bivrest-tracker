import { useState, type CSSProperties, type FormEvent } from 'react';
import { BookOpen, Check, ShieldAlert, Trash2 } from 'lucide-react';
import type { HabitChain, HabitChainDraft, LifeSphere, Skill } from '../../types/apex';
import { GLEIPNIR_STRANDS, hasChainSpace, MAX_ACTIVE_CHAINS, SLIP_TRIGGERS } from '../../utils/fetters';
import { Dialog } from '../ui/Dialog';

export const fettersArt = import.meta.env.BASE_URL + 'crown/fetters-';

export function FettersCorners() {
  return <span className="ft-frame-corners" aria-hidden="true"><i /><i /><i /><i /></span>;
}

export function FenrirMedallion({ forgedCount, nextProgress, days, hours }: {
  forgedCount: number;
  nextProgress: number;
  days: number;
  hours: number;
}) {
  const segments = GLEIPNIR_STRANDS.length;
  const angle = Math.min(segments, forgedCount + nextProgress) * 360 / segments;
  return (
    <div className="ft-medallion-wrap">
      <img className="ft-medallion-plate" src={fettersArt + 'fenrir.webp'} alt="" width="700" height="700" />
      <div className="ft-medallion-braids" aria-hidden="true">
        <span className="ft-medallion-braid" />
        <span className="ft-medallion-braid ft-medallion-forged" style={{ '--ft-braid-fill': angle + 'deg' } as CSSProperties} />
      </div>
      <div className="ft-medallion-center">
        <strong>{days} <small>дн.</small></strong>
        <span>{hours} ч чистоты</span>
      </div>
    </div>
  );
}

export function GleipnirMilestones({ forgedCount, nextProgress, totalDays }: {
  forgedCount: number;
  nextProgress: number;
  totalDays: number;
}) {
  const [picked, setPicked] = useState<number | null>(null);
  const featured = forgedCount - 1;
  const strand = picked === null ? null : GLEIPNIR_STRANDS[picked];
  const forged = strand ? totalDays >= strand.days : false;
  const progress = forgedCount > 0
    ? (forgedCount - 0.5 + nextProgress) / GLEIPNIR_STRANDS.length
    : nextProgress / (2 * GLEIPNIR_STRANDS.length);
  const fill = (Math.min(1, progress) * 100) + '%';
  return (
    <section className="ft-milestones" aria-labelledby="gleipnir-title">
      <h2 className="ft-braided-heading" id="gleipnir-title">Вехи Глейпнира</h2>
      <div className="ft-milestone-track" style={{ '--ft-rope-fill': fill } as CSSProperties}>
        <span className="ft-milestone-rope" aria-hidden="true" />
        <ol className="ft-milestone-list">
          {GLEIPNIR_STRANDS.map(({ days, name }, index) => (
            <li key={days}>
              <button type="button" className="ft-milestone" aria-pressed={picked === index}
                aria-label={days + ' дн. · ' + name + (index < forgedCount ? ' · достигнута' : '')}
                data-forged={index < forgedCount} data-featured={featured === index}
                onClick={() => setPicked(picked === index ? null : index)}>
                <span className="ft-milestone-coin">
                  <img src={fettersArt + 'marker.webp'} alt="" width="192" height="192" />
                  {featured === index && <span aria-hidden="true">{days}</span>}
                </span>
                <span className="ft-milestone-day" aria-hidden="true">{days}</span>
              </button>
            </li>
          ))}
        </ol>
      </div>
      <p className="ft-milestone-detail" aria-live="polite">
        {strand && <><strong>{strand.name}</strong> · {forged ? strand.lore : 'Осталось ' + Math.ceil(strand.days - totalDays) + ' дн.'}</>}
      </p>
    </section>
  );
}

export function SlipDialog({
  chain,
  currentDays,
  onSlip,
  onClose,
}: {
  chain: HabitChain;
  currentDays: number;
  onSlip: (trigger: string, nextStep?: string) => void;
  onClose: () => void;
}) {
  const [trigger, setTrigger] = useState('');
  const [nextStep, setNextStep] = useState('');

  function submit(event: FormEvent) {
    event.preventDefault();
    onSlip(trigger || 'Непредвиденный триггер', nextStep);
    onClose();
  }

  return (
    <Dialog
      title="Фенрир рванулся"
      eyebrow={chain.title}
      description={`Отметьте, что случилось, и начните новый отсчёт. Рекорд · ${Math.max(chain.bestStreakDays, currentDays)} дн.`}
      className="ft-form-dialog"
      onClose={onClose}
    >
      <form className="grid gap-4" onSubmit={submit}>
        <div className="grid gap-2">
          <p className="eyebrow">Что стало триггером?</p>
          <div className="ft-chips" role="group" aria-label="Причина срыва">
            {SLIP_TRIGGERS.map((item) => (
              <button
                key={item}
                type="button"
                className="ft-chip"
                aria-pressed={trigger === item}
                onClick={() => setTrigger(trigger === item ? '' : item)}
              >
                {item}
              </button>
            ))}
          </div>
          <label className="field mt-1">
            Уточнить причину
            <input
              className="control"
              maxLength={140}
              value={trigger}
              onChange={(event) => setTrigger(event.target.value)}
              placeholder="Когда и почему это случилось?"
            />
          </label>
        </div>
        <label className="field">
          Что поможет в следующий раз? (необязательно)
          <input
            className="control"
            maxLength={160}
            value={nextStep}
            onChange={(event) => setNextStep(event.target.value)}
            placeholder="Например: убрать триггер из комнаты"
          />
        </label>
        <footer className="flex flex-wrap justify-end gap-2">
          <button type="button" className="action action-quiet" onClick={onClose}>Отмена</button>
          <button type="submit" className="action action-primary">
            <ShieldAlert size={16} aria-hidden="true" /> Начать новый отсчёт
          </button>
        </footer>
      </form>
    </Dialog>
  );
}

export function ChainFormDialog({
  chain,
  chains,
  spheres,
  skills,
  onSave,
  onDelete,
  onClose,
}: {
  chain?: HabitChain;
  chains: HabitChain[];
  spheres: LifeSphere[];
  skills: Skill[];
  onSave: (draft: HabitChainDraft, id?: string) => { ok: boolean; error?: string };
  onDelete: (id: string) => void;
  onClose: () => void;
}) {
  const space = hasChainSpace(chains, chain?.id);
  const [title, setTitle] = useState(chain?.title ?? '');
  const [replacement, setReplacement] = useState(chain?.replacement ?? '');
  const [sphereId, setSphereId] = useState(chain?.sphereId ?? spheres[0]?.id ?? 'personal');
  const [skillId, setSkillId] = useState(chain?.skillId ?? '');
  const [moneyPerDay, setMoneyPerDay] = useState(chain?.moneyPerDay ? String(chain.moneyPerDay) : '');
  const [minutesPerDay, setMinutesPerDay] = useState(chain?.minutesPerDay ? String(chain.minutesPerDay) : '');
  const [active, setActive] = useState(chain ? chain.active : space);
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  function submit(event: FormEvent) {
    event.preventDefault();
    const result = onSave(
      {
        title,
        replacement,
        sphereId,
        skillId: skillId || undefined,
        active,
        moneyPerDay: moneyPerDay.trim() ? Number(moneyPerDay) : undefined,
        minutesPerDay: minutesPerDay.trim() ? Number(minutesPerDay) : undefined,
      },
      chain?.id,
    );
    if (!result.ok) {
      setError(result.error ?? 'Проверьте заполненные поля.');
      return;
    }
    onClose();
  }

  return (
    <Dialog
      title={chain ? 'Настроить оковы' : 'Новые оковы'}
      eyebrow="Глейпнир"
      description="Одновременно можно сдерживать до 3 привычек, чтобы удерживать фокус."
      className="ft-form-dialog"
      onClose={onClose}
    >
      {confirmDelete && chain ? (
        <div className="grid gap-4">
          <p className="text-sm">Удалить оковы «{chain.title}» и всю историю порывов? Полученный ранее XP останется в профиле.</p>
          <footer className="flex flex-wrap justify-end gap-2">
            <button type="button" className="action action-quiet" onClick={() => setConfirmDelete(false)}>Отмена</button>
            <button type="button" className="action action-danger" onClick={() => { onDelete(chain.id); onClose(); }}>
              <Trash2 size={16} aria-hidden="true" /> Удалить навсегда
            </button>
          </footer>
        </div>
      ) : (
        <form className="grid gap-3.5" onSubmit={submit}>
          <label className="field">
            От чего отказываетесь?
            <input
              className="control"
              value={title}
              onChange={(event) => { setTitle(event.target.value); setError(''); }}
              placeholder="Например: думскроллинг или курение"
              maxLength={96}
              required
              data-initial-focus
            />
          </label>
          <label className="field">
            Чем замените в момент тяги (на 2 минуты)?
            <input
              className="control"
              value={replacement}
              onChange={(event) => { setReplacement(event.target.value); setError(''); }}
              placeholder="Стакан воды, 10 приседаний или выход на балкон"
              maxLength={160}
              required
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="field">
              Траты в день, ₽ (опционально)
              <input
                className="control tabular"
                type="number"
                min={0}
                max={100000}
                inputMode="numeric"
                value={moneyPerDay}
                onChange={(event) => setMoneyPerDay(event.target.value)}
                placeholder="0"
              />
            </label>
            <label className="field">
              Минут в день (опционально)
              <input
                className="control tabular"
                type="number"
                min={0}
                max={1440}
                inputMode="numeric"
                value={minutesPerDay}
                onChange={(event) => setMinutesPerDay(event.target.value)}
                placeholder="0"
              />
            </label>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="field">
              Сфера
              <select className="control" value={sphereId} onChange={(event) => setSphereId(event.target.value)}>
                {spheres.map((sphere) => <option key={sphere.id} value={sphere.id}>{sphere.name}</option>)}
              </select>
            </label>
            <label className="field">
              Куда идёт XP за стойкость
              <select className="control" value={skillId} onChange={(event) => setSkillId(event.target.value)}>
                <option value="">По сфере автоматически</option>
                {skills.filter((skill) => !skill.archived || skill.id === skillId).map((skill) => (
                  <option key={skill.id} value={skill.id}>{skill.name}</option>
                ))}
              </select>
            </label>
          </div>
          {space || chain?.active ? (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={active} onChange={(event) => setActive(event.target.checked)} />
              Активно сдерживать сейчас
            </label>
          ) : (
            <p className="secondary text-xs">Уже активно {MAX_ACTIVE_CHAINS} привычки. Эти оковы сохранятся на паузе.</p>
          )}
          {error && <p className="form-error text-sm" role="alert">{error}</p>}
          <footer className="flex flex-wrap items-center gap-2 pt-1">
            {chain && (
              <button type="button" className="action action-danger mr-auto" onClick={() => setConfirmDelete(true)}>
                <Trash2 size={15} aria-hidden="true" /> Удалить
              </button>
            )}
            <button type="button" className="action action-quiet ml-auto" onClick={onClose}>Отмена</button>
            <button type="submit" className="action action-primary">
              <Check size={16} aria-hidden="true" /> {chain ? 'Сохранить' : 'Сковать оковы'}
            </button>
          </footer>
        </form>
      )}
    </Dialog>
  );
}

export function FettersEmpty({ onAdd, showLore, onToggleLore }: {
  onAdd: () => void;
  showLore?: boolean;
  onToggleLore?: () => void;
}) {
  return (
    <section className="ft-stage ft-stage-empty">
      <img className="ft-empty-medallion" src={fettersArt + 'fenrir.webp'} alt="" width="700" height="700" />
      <div className="ft-empty-copy">
        <h1 data-gj-heading tabIndex={-1}>Оковы Фенрира</h1>
        <p>Выберите привычку, которую хотите сдерживать, и придумайте простое действие на замену.</p>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="ft-ornate-button ft-button-gold" onClick={onAdd}>
            <FettersCorners /> Сковать первые оковы
          </button>
          {onToggleLore && (
            <button type="button" className="ft-tool-button" aria-pressed={showLore} onClick={onToggleLore}>
              <BookOpen size={14} aria-hidden="true" /> Легенда
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
