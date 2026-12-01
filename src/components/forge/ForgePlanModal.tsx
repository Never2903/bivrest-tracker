import { useState, type FormEvent } from 'react';
import { Hammer, Plus, Save, Sparkles, Trash2 } from 'lucide-react';
import { FORGE_PLAN_TEMPLATES } from '../../data/nidavellir';
import { useApexStore } from '../../store/useApexStore';
import type { ForgePlan } from '../../types/apex';
import { GungnirControl, GungnirDialog } from '../ui/GungnirDialog';
import { useGungnirClose } from '../ui/useGungnirClose';

interface ForgePlanModalProps {
  plan?: ForgePlan;
  initialMode?: 'template' | 'custom';
  onClose: () => void;
  onSaved?: (planId: string) => void;
  onDeleted?: () => void;
}

export function ForgePlanModal({ plan, initialMode = 'template', onClose, onSaved, onDeleted }: ForgePlanModalProps) {
  const { closing, leaving, finish } = useGungnirClose();
  const spheres = useApexStore((state) => state.spheres);
  const saveForgePlan = useApexStore((state) => state.saveForgePlan);
  const createFromTemplate = useApexStore((state) => state.createForgePlanFromTemplate);
  const deleteForgePlan = useApexStore((state) => state.deleteForgePlan);
  const showNotice = useApexStore((state) => state.showNotice);

  const [mode, setMode] = useState<'template' | 'custom'>(plan ? 'custom' : initialMode);
  const [title, setTitle] = useState(plan?.title ?? '');
  const [artifactName, setArtifactName] = useState(plan?.artifactName ?? '');
  const [subtitle, setSubtitle] = useState(plan?.subtitle ?? '');
  const [defaultSphereId, setDefaultSphereId] = useState(
    plan?.defaultSphereId ?? spheres.find((s) => s.id === 'university')?.id ?? spheres[0]?.id ?? 'university',
  );
  const [weekdayMinutes, setWeekdayMinutes] = useState(String(plan?.cadence.weekdayMinutes ?? 150));
  const [weekendMinutes, setWeekendMinutes] = useState(String(plan?.cadence.weekendMinutes ?? 240));
  const [startDate, setStartDate] = useState(plan?.startDate ?? '');
  const [initialStages, setInitialStages] = useState<Array<{ title: string; subtitle: string }>>([
    { title: 'Неделя 1: Фундамент и архитектура', subtitle: 'Теория и первые рабочие модули' },
    { title: 'Неделя 2: Основной функционал', subtitle: 'Интеграции и ключевой артефакт' },
  ]);
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  function pickTemplate(templateId: string, templateTitle: string) {
    if (closing.current) return;
    const createdId = createFromTemplate(templateId);
    if (!createdId) {
      setError('Не удалось создать план из шаблона.');
      return;
    }
    showNotice(`План «${templateTitle}» добавлен в Кузницу`);
    finish(() => {
      onSaved?.(createdId);
      onClose();
    });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (closing.current) return;
    const wkd = Number(weekdayMinutes) || 150;
    const wke = Number(weekendMinutes) || 240;
    const res = saveForgePlan(
      {
        title,
        artifactName: artifactName || title,
        subtitle,
        defaultSphereId,
        weekdayMinutes: wkd,
        weekendMinutes: wke,
        startDate: startDate || undefined,
        initialStages: plan ? undefined : initialStages,
      },
      plan?.id,
    );
    if (!res.ok) {
      setError(res.error);
      return;
    }
    showNotice(plan ? 'План обновлён' : 'Новый план выкован в Нидавеллире');
    const savedId = res.planId;
    finish(() => {
      if (savedId) onSaved?.(savedId);
      onClose();
    });
  }

  return (
    <GungnirDialog
      title={plan ? 'Настройки комплексного плана' : 'Новый комплексный план'}
      eyebrow="Нидавеллир · Кузница"
      description={
        plan
          ? 'Уточните цель, сквозной артефакт и ритм нагрузки по будням и выходным.'
          : 'Выберите готовый маршрут с привязкой к навыкам или соберите свой план с нуля.'
      }
      className="task-create-dialog"
      leaving={leaving}
      onClose={() => finish(onClose)}
    >
      {!plan && (
        <div className="segmented mb-4 shrink-0" role="group" aria-label="Способ создания плана">
          <button type="button" aria-pressed={mode === 'template'} onClick={() => { setMode('template'); setError(''); }}>
            <span className="flex items-center gap-1.5"><Sparkles size={13} aria-hidden="true" /> Из шаблона</span>
          </button>
          <button type="button" aria-pressed={mode === 'custom'} onClick={() => { setMode('custom'); setError(''); }}>
            <span className="flex items-center gap-1.5"><Hammer size={13} aria-hidden="true" /> С нуля</span>
          </button>
        </div>
      )}

      {!plan && mode === 'template' ? (
        <div className="gungnir-form">
          <div className="gungnir-fields">
            {FORGE_PLAN_TEMPLATES.map((tpl) => (
              <article key={tpl.id} className="inset grid gap-2 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="eyebrow">{tpl.badge}</span>
                  <span className="badge tabular">{tpl.durationLabel}</span>
                </div>
                <h3 className="row-title">{tpl.title}</h3>
                <p className="secondary text-xs leading-relaxed">{tpl.description}</p>
                <div className="pt-1">
                  <button
                    type="button"
                    className="action action-primary action-small"
                    onClick={() => pickTemplate(tpl.id, tpl.title)}
                  >
                    <Plus size={14} aria-hidden="true" /> Выбрать шаблон
                  </button>
                </div>
              </article>
            ))}
          </div>
          {error && <p className="form-error mt-2" role="alert">{error}</p>}
          <footer className="gungnir-footer">
            <button type="button" className="action action-quiet" onClick={() => finish(onClose)}>Закрыть</button>
          </footer>
        </div>
      ) : (
        <form className="gungnir-form" onSubmit={submit}>
          <div className="gungnir-fields">
            <label className="field">
              Название плана
              <GungnirControl>
                <input
                  className="control"
                  required
                  maxLength={140}
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="Например: Запуск SaaS-аналитики · 3 недели"
                  data-initial-focus
                />
              </GungnirControl>
            </label>

            <label className="field">
              Сквозной проект / артефакт
              <GungnirControl>
                <input
                  className="control"
                  maxLength={160}
                  value={artifactName}
                  onChange={(event) => setArtifactName(event.target.value)}
                  placeholder="Что станет главным живым результатом или демо"
                />
              </GungnirControl>
            </label>

            <label className="field">
              Описание и фокус
              <GungnirControl>
                <textarea
                  className="control"
                  maxLength={500}
                  value={subtitle}
                  onChange={(event) => setSubtitle(event.target.value)}
                  placeholder="Краткое описание ценности, ограничений и результата"
                />
              </GungnirControl>
            </label>

            <div className="task-create-pair">
              <label className="field">
                Основная сфера
                <GungnirControl select>
                  <select
                    className="control"
                    value={defaultSphereId}
                    onChange={(event) => setDefaultSphereId(event.target.value)}
                  >
                    {spheres.map((sp) => (
                      <option key={sp.id} value={sp.id}>{sp.name}</option>
                    ))}
                  </select>
                </GungnirControl>
              </label>
              <label className="field">
                Дата старта
                <GungnirControl>
                  <input
                    type="date"
                    className="control tabular"
                    value={startDate}
                    onChange={(event) => setStartDate(event.target.value)}
                  />
                </GungnirControl>
              </label>
            </div>

            <div className="task-create-pair">
              <label className="field">
                Будни (мин/день)
                <GungnirControl>
                  <input
                    type="number"
                    className="control tabular"
                    min={15}
                    max={720}
                    value={weekdayMinutes}
                    onChange={(event) => setWeekdayMinutes(event.target.value)}
                  />
                </GungnirControl>
              </label>
              <label className="field">
                Выходные (мин/день)
                <GungnirControl>
                  <input
                    type="number"
                    className="control tabular"
                    min={15}
                    max={720}
                    value={weekendMinutes}
                    onChange={(event) => setWeekendMinutes(event.target.value)}
                  />
                </GungnirControl>
              </label>
            </div>

            {!plan && (
              <fieldset className="inset grid gap-2.5 p-3">
                <legend className="px-1 text-xs font-semibold">Начальные этапы</legend>
                {initialStages.map((stage, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      className="control flex-1"
                      value={stage.title}
                      maxLength={140}
                      placeholder={`Этап ${idx + 1}`}
                      onChange={(event) =>
                        setInitialStages((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, title: event.target.value } : item)),
                        )
                      }
                    />
                    {initialStages.length > 1 && (
                      <button
                        type="button"
                        className="action-icon action-quiet shrink-0"
                        aria-label="Убрать этап"
                        onClick={() => setInitialStages((prev) => prev.filter((_, i) => i !== idx))}
                      >
                        <Trash2 size={14} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                ))}
                {initialStages.length < 8 && (
                  <button
                    type="button"
                    className="action action-small justify-self-start"
                    onClick={() =>
                      setInitialStages((prev) => [
                        ...prev,
                        { title: `Неделя ${prev.length + 1}: Новый этап`, subtitle: '' },
                      ])
                    }
                  >
                    <Plus size={14} aria-hidden="true" /> Добавить этап
                  </button>
                )}
              </fieldset>
            )}
          </div>

          {error && <p className="form-error" role="alert">{error}</p>}

          <footer className="gungnir-footer">
            <button type="button" className="action action-quiet" onClick={() => finish(onClose)}>Отмена</button>
            <button type="submit" className="action action-primary">
              <Save size={16} aria-hidden="true" /> {plan ? 'Сохранить изменения' : 'Создать план'}
            </button>
          </footer>

          {plan && (
            <div className="quiet-border border-t pt-3">
              {confirmDelete ? (
                <div className="flex flex-wrap items-center gap-2">
                  <p className="secondary flex-1 text-xs">Удалить план «{plan.title}»?</p>
                  <button type="button" className="action action-small" onClick={() => setConfirmDelete(false)}>Отмена</button>
                  <button
                    type="button"
                    className="action action-small action-danger"
                    onClick={() => {
                      deleteForgePlan(plan.id);
                      showNotice('План удалён');
                      finish(() => {
                        onDeleted?.();
                        onClose();
                      });
                    }}
                  >
                    Удалить навсегда
                  </button>
                </div>
              ) : (
                <button type="button" className="action action-small action-quiet" onClick={() => setConfirmDelete(true)}>
                  Удалить план
                </button>
              )}
            </div>
          )}
        </form>
      )}
    </GungnirDialog>
  );
}
