import { useState, type FormEvent } from 'react';
import { Save } from 'lucide-react';
import { FORGE_TRACK_META } from '../../data/nidavellir';
import { useApexStore } from '../../store/useApexStore';
import type { ForgePlan, ForgeStep, ForgeTrackId } from '../../types/apex';
import { GungnirControl, GungnirDialog } from '../ui/GungnirDialog';
import { useGungnirClose } from '../ui/useGungnirClose';

interface ForgeStepModalProps {
  plan: ForgePlan;
  initialStageId: string;
  step?: ForgeStep;
  onClose: () => void;
}

export function ForgeStepModal({ plan, initialStageId, step, onClose }: ForgeStepModalProps) {
  const { closing, leaving, finish } = useGungnirClose();
  const spheres = useApexStore((state) => state.spheres);
  const skills = useApexStore((state) => state.skills);
  const saveForgeStep = useApexStore((state) => state.saveForgeStep);
  const deleteForgeStep = useApexStore((state) => state.deleteForgeStep);
  const showNotice = useApexStore((state) => state.showNotice);

  const [stageId, setStageId] = useState(initialStageId);
  const [title, setTitle] = useState(step?.title ?? '');
  const [track, setTrack] = useState<ForgeTrackId>(step?.track ?? 'practice');
  const [sphereId, setSphereId] = useState(step?.sphereId ?? plan.defaultSphereId);
  const [skillId, setSkillId] = useState(step?.skillId ?? '');
  const [estimatedMinutes, setEstimatedMinutes] = useState(String(step?.estimatedMinutes ?? 90));
  const [xpReward, setXpReward] = useState(String(step?.xpReward ?? 55));
  const [targetDate, setTargetDate] = useState(step?.targetDate ?? '');
  const [notes, setNotes] = useState(step?.notes ?? '');
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const activeSkills = skills.filter((item) => !item.archived);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (closing.current) return;
    const res = saveForgeStep(
      plan.id,
      step ? initialStageId : stageId,
      {
        title,
        track,
        notes: notes || undefined,
        skillId: skillId || undefined,
        sphereId,
        estimatedMinutes: Number(estimatedMinutes) || 60,
        xpReward: Number(xpReward) || 45,
        targetDate: targetDate || undefined,
        resourceIds: step?.resourceIds,
      },
      step?.id,
      step && stageId !== initialStageId ? stageId : undefined,
    );
    if (!res.ok) {
      setError(res.error);
      return;
    }
    showNotice(step ? 'Шаг обновлён' : 'Новый шаг добавлен в Кузницу');
    finish(onClose);
  }

  return (
    <GungnirDialog
      title={step ? 'Редактировать шаг' : 'Новый шаг плана'}
      eyebrow="Нидавеллир · Кузница"
      description="Привяжите шаг к нужному навыку Кроны, чтобы при его выполнении автоматически начислялся опыт."
      className="task-create-dialog"
      leaving={leaving}
      onClose={() => finish(onClose)}
    >
      <form className="gungnir-form" onSubmit={submit}>
        <div className="gungnir-fields">
          <label className="field">
            Название шага
            <GungnirControl>
              <input
                className="control"
                required
                maxLength={220}
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Например: настроить Prisma транзакцию корзины"
                data-initial-focus
              />
            </GungnirControl>
          </label>

          <div className="task-create-pair">
            <label className="field">
              Этап / неделя
              <GungnirControl select>
                <select className="control" value={stageId} onChange={(event) => setStageId(event.target.value)}>
                  {plan.stages.map((st) => (
                    <option key={st.id} value={st.id}>{st.title}</option>
                  ))}
                </select>
              </GungnirControl>
            </label>

            <label className="field">
              Направление
              <GungnirControl select>
                <select
                  className="control"
                  value={track}
                  onChange={(event) => {
                    const nextTrack = event.target.value as ForgeTrackId;
                    setTrack(nextTrack);
                    if (nextTrack === 'revenue' && spheres.some((s) => s.id === 'business')) {
                      setSphereId('business');
                    }
                  }}
                >
                  {(Object.keys(FORGE_TRACK_META) as ForgeTrackId[]).map((key) => (
                    <option key={key} value={key}>{FORGE_TRACK_META[key].label}</option>
                  ))}
                </select>
              </GungnirControl>
            </label>
          </div>

          <div className="task-create-pair">
            <label className="field">
              Сфера жизни
              <GungnirControl select>
                <select className="control" value={sphereId} onChange={(event) => setSphereId(event.target.value)}>
                  {spheres.map((sp) => (
                    <option key={sp.id} value={sp.id}>{sp.name}</option>
                  ))}
                </select>
              </GungnirControl>
            </label>

            <label className="field">
              Связанный навык
              <GungnirControl select>
                <select
                  className="control"
                  value={skillId}
                  onChange={(event) => {
                    const nextSkillId = event.target.value;
                    setSkillId(nextSkillId);
                    const matched = activeSkills.find((s) => s.id === nextSkillId);
                    if (matched) setSphereId(matched.sphereId);
                  }}
                >
                  <option value="">Без привязки (по сфере)</option>
                  {spheres.map((sp) => {
                    const list = activeSkills.filter((sk) => sk.sphereId === sp.id);
                    if (!list.length) return null;
                    return (
                      <optgroup key={sp.id} label={sp.name}>
                        {list.map((sk) => (
                          <option key={sk.id} value={sk.id}>{sk.name} (ур. {sk.level})</option>
                        ))}
                      </optgroup>
                    );
                  })}
                </select>
              </GungnirControl>
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="field">
              Оценка, мин
              <GungnirControl>
                <input
                  type="number"
                  className="control tabular"
                  min={5}
                  max={480}
                  required
                  value={estimatedMinutes}
                  onChange={(event) => setEstimatedMinutes(event.target.value)}
                />
              </GungnirControl>
            </label>
            <label className="field">
              Награда, XP
              <GungnirControl>
                <input
                  type="number"
                  className="control tabular"
                  min={5}
                  max={500}
                  required
                  value={xpReward}
                  onChange={(event) => setXpReward(event.target.value)}
                />
              </GungnirControl>
            </label>
            <label className="field">
              Целевая дата
              <GungnirControl>
                <input
                  type="date"
                  className="control tabular"
                  value={targetDate}
                  onChange={(event) => setTargetDate(event.target.value)}
                />
              </GungnirControl>
            </label>
          </div>

          <label className="field">
            Заметки / критерий готовности
            <GungnirControl>
              <textarea
                className="control"
                maxLength={800}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Какие таблицы, контракты или ссылки нужны для выполнения"
              />
            </GungnirControl>
          </label>
        </div>

        {error && <p className="form-error" role="alert">{error}</p>}

        <footer className="gungnir-footer">
          <button type="button" className="action action-quiet" onClick={() => finish(onClose)}>Отмена</button>
          <button type="submit" className="action action-primary">
            <Save size={16} aria-hidden="true" /> {step ? 'Сохранить' : 'Создать шаг'}
          </button>
        </footer>

        {step && (
          <div className="quiet-border border-t pt-3">
            {confirmDelete ? (
              <div className="flex flex-wrap items-center gap-2">
                <p className="secondary flex-1 text-xs">Удалить шаг? Связанные слоты в Плане дня останутся как обычные задачи.</p>
                <button type="button" className="action action-small" onClick={() => setConfirmDelete(false)}>Отмена</button>
                <button
                  type="button"
                  className="action action-small action-danger"
                  onClick={() => {
                    deleteForgeStep(plan.id, initialStageId, step.id);
                    showNotice('Шаг удалён');
                    finish(onClose);
                  }}
                >
                  Подтвердить
                </button>
              </div>
            ) : (
              <button type="button" className="action action-small action-quiet" onClick={() => setConfirmDelete(true)}>
                Удалить шаг
              </button>
            )}
          </div>
        )}
      </form>
    </GungnirDialog>
  );
}
