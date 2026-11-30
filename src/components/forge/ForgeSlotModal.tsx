import { useState, type FormEvent } from 'react';
import { CalendarPlus, Clock3, Hammer, Info } from 'lucide-react';
import { useApexStore } from '../../store/useApexStore';
import type { Effort, ForgePlan, ForgeSlotInput, ForgeStage, ForgeStep } from '../../types/apex';
import { EFFORT_LABELS, findOpenSlot, formatShiftNotice, hasPrioritySpace } from '../../utils/behavior';
import { addDaysISO, formatDurationRu, formatShortRuDate, getTodayISO } from '../../utils/date';
import { getStepLinkedTasks, suggestForgeSlotMinutes } from '../../utils/forge';
import { GungnirControl, GungnirDialog } from '../ui/GungnirDialog';
import { useGungnirClose } from '../ui/useGungnirClose';

const QUICK_DURATIONS = [30, 45, 60, 90, 120, 150, 180];

interface ForgeSlotModalProps {
  plan: ForgePlan;
  stage: ForgeStage;
  step: ForgeStep;
  defaultDate?: string;
  onClose: () => void;
  onScheduled?: (firstDate: string) => void;
}

function buildInitialSlots(
  startDate: string,
  count: number,
  plan: ForgePlan,
  step: ForgeStep,
  tasks: ReturnType<typeof useApexStore.getState>['tasks'],
  reflections: ReturnType<typeof useApexStore.getState>['reflections'],
): ForgeSlotInput[] {
  const result: ForgeSlotInput[] = [];
  let cursorDate = reflections[startDate] ? addDaysISO(startDate, 1) : startDate;

  for (let i = 0; i < count; i += 1) {
    while (reflections[cursorDate]) {
      cursorDate = addDaysISO(cursorDate, 1);
    }
    const perSlotEstimate = Math.max(30, Math.round(step.estimatedMinutes / count));
    const durationMinutes = suggestForgeSlotMinutes(cursorDate, plan.cadence, perSlotEstimate);
    const open = findOpenSlot(tasks, cursorDate, durationMinutes, 19 * 60)
      ?? findOpenSlot(tasks, cursorDate, durationMinutes, 9 * 60)
      ?? '';
    result.push({
      date: cursorDate,
      startTime: open,
      durationMinutes,
      energy: step.track === 'practice' ? 'high' : 'medium',
      isBigThree: false,
    });
    cursorDate = addDaysISO(cursorDate, 1);
  }
  return result;
}

export function ForgeSlotModal({
  plan,
  stage,
  step,
  defaultDate,
  onClose,
  onScheduled,
}: ForgeSlotModalProps) {
  const { closing, leaving, finish } = useGungnirClose();
  const today = getTodayISO();
  const tasks = useApexStore((state) => state.tasks);
  const reflections = useApexStore((state) => state.reflections);
  const skills = useApexStore((state) => state.skills);
  const scheduleForgeStepSlots = useApexStore((state) => state.scheduleForgeStepSlots);
  const showNotice = useApexStore((state) => state.showNotice);

  const baseDate = defaultDate && defaultDate >= today ? defaultDate : today;
  const [slotCount, setSlotCount] = useState<1 | 2 | 3>(1);
  const [slots, setSlots] = useState<ForgeSlotInput[]>(() =>
    buildInitialSlots(baseDate, 1, plan, step, tasks, reflections),
  );
  const [error, setError] = useState('');

  const linkedSkill = skills.find((s) => s.id === step.skillId);
  const existingSlots = getStepLinkedTasks(tasks, plan.id, step.id);

  function changeCount(nextCount: 1 | 2 | 3) {
    setSlotCount(nextCount);
    setSlots(buildInitialSlots(slots[0]?.date || baseDate, nextCount, plan, step, tasks, reflections));
    setError('');
  }

  function updateSlot(index: number, patch: Partial<ForgeSlotInput>) {
    setSlots((prev) => prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item)));
    setError('');
  }

  function suggestSlotTime(index: number) {
    const slot = slots[index];
    if (!slot) return;
    const now = new Date();
    const earliest = slot.date === today ? Math.max(9 * 60, now.getHours() * 60 + now.getMinutes()) : 9 * 60;
    const open = findOpenSlot(tasks, slot.date, slot.durationMinutes, earliest);
    if (!open) {
      setError('Свободного интервала на этот день нет. Можете указать время вручную — остальные задачи сдвинутся — или оставьте поле пустым.');
      return;
    }
    updateSlot(index, { startTime: open });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (closing.current) return;
    const result = scheduleForgeStepSlots(plan.id, stage.id, step.id, slots);
    if (!result.ok) {
      setError(result.error);
      return;
    }

    const shiftText = formatShiftNotice(result.shiftedCount, result.unscheduledCount);
    const summary = `Добавлено слотов в План дня: ${result.created.length}${shiftText ? ` · ${shiftText}` : ''}`;
    showNotice(summary, 'message');

    const firstDate = result.created[0]?.date ?? baseDate;
    finish(() => {
      onScheduled?.(firstDate);
      onClose();
    });
  }

  return (
    <GungnirDialog
      title="Слоты в План дня"
      eyebrow="Нидавеллир · В расписание"
      description="Запланируйте один или несколько рабочих слотов для шага. При пересечении другие незавершённые задачи в Плане дня гибко сместятся."
      className="task-create-dialog"
      leaving={leaving}
      onClose={() => finish(onClose)}
    >
      <form className="gungnir-form" onSubmit={submit}>
        <div className="gungnir-fields">
          <div className="inset grid gap-1.5 p-3">
            <p className="row-title">{step.title}</p>
            <p className="secondary text-xs">
              {stage.title} · ~{formatDurationRu(step.estimatedMinutes)} ·{' '}
              <span className="identity-text">+{step.xpReward} XP</span>
              {linkedSkill ? ` · ${linkedSkill.name}` : ''}
            </p>
            {existingSlots.length > 0 && (
              <p className="secondary text-xs">
                Уже в плане: {existingSlots.map((t) => `${formatShortRuDate(t.date)}${t.startTime ? ` ${t.startTime}` : ''}`).join(', ')}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold">Сколько слотов создать</span>
            <div className="segmented" role="group" aria-label="Количество слотов">
              {([1, 2, 3] as const).map((count) => (
                <button
                  key={count}
                  type="button"
                  aria-pressed={slotCount === count}
                  onClick={() => changeCount(count)}
                >
                  {count} {count === 1 ? 'слот' : 'слота'}
                </button>
              ))}
            </div>
          </div>

          <p className="secondary flex items-center gap-1.5 text-xs">
            <Info size={13} className="shrink-0" aria-hidden="true" />
            Норма плана: {plan.cadence.weeklyHoursLabel}
          </p>

          <div className="grid gap-3">
            {slots.map((slot, index) => {
              const priorityOk = hasPrioritySpace(tasks, slot.date);
              return (
                <fieldset key={index} className="inset grid gap-3 p-3">
                  {slotCount > 1 && (
                    <legend className="px-1 text-xs font-semibold">Слот {index + 1} из {slotCount}</legend>
                  )}
                  <div className="task-create-pair">
                    <label className="field">
                      Дата
                      <GungnirControl>
                        <input
                          type="date"
                          className="control tabular"
                          min={today}
                          required
                          value={slot.date}
                          onChange={(event) => updateSlot(index, { date: event.target.value, isBigThree: false })}
                        />
                      </GungnirControl>
                    </label>
                    <label className="field">
                      Время (необяз.)
                      <GungnirControl>
                        <input
                          type="time"
                          className="control tabular"
                          value={slot.startTime ?? ''}
                          onChange={(event) => updateSlot(index, { startTime: event.target.value })}
                        />
                      </GungnirControl>
                    </label>
                  </div>

                  <div className="task-create-pair">
                    <label className="field">
                      Длительность, мин
                      <GungnirControl>
                        <input
                          type="number"
                          className="control tabular"
                          min={5}
                          max={480}
                          required
                          value={slot.durationMinutes}
                          onChange={(event) => updateSlot(index, { durationMinutes: Number(event.target.value) || 30 })}
                        />
                      </GungnirControl>
                    </label>
                    <label className="field">
                      Нагрузка
                      <GungnirControl select>
                        <select
                          className="control"
                          value={slot.energy}
                          onChange={(event) => updateSlot(index, { energy: event.target.value as Effort })}
                        >
                          {Object.entries(EFFORT_LABELS).map(([key, label]) => (
                            <option key={key} value={key}>{label}</option>
                          ))}
                        </select>
                      </GungnirControl>
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Быстрая длительность">
                      {QUICK_DURATIONS.map((mins) => (
                        <button
                          key={mins}
                          type="button"
                          className="choice-token tabular"
                          aria-pressed={slot.durationMinutes === mins}
                          onClick={() => updateSlot(index, { durationMinutes: mins })}
                        >
                          {formatDurationRu(mins)}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      className="action action-quiet action-small"
                      onClick={() => suggestSlotTime(index)}
                    >
                      <Clock3 size={14} aria-hidden="true" /> Свободный час
                    </button>
                  </div>

                  {slotCount === 1 && (
                    <label className="task-create-priority">
                      <input
                        type="checkbox"
                        checked={Boolean(slot.isBigThree && priorityOk)}
                        disabled={!priorityOk}
                        onChange={(event) => updateSlot(index, { isBigThree: event.target.checked })}
                      />
                      <span>{priorityOk ? 'Добавить в Топ-3 приоритета дня' : 'На этот день уже выбрано 3 приоритета'}</span>
                    </label>
                  )}
                </fieldset>
              );
            })}
          </div>
        </div>

        {error && <p className="form-error" role="alert">{error}</p>}

        <footer className="gungnir-footer">
          <button type="button" className="action action-quiet" onClick={() => finish(onClose)}>Отмена</button>
          <button type="submit" className="action action-primary">
            <CalendarPlus size={16} aria-hidden="true" /> Добавить {slotCount === 1 ? 'в План дня' : `${slotCount} слота`}
          </button>
        </footer>
      </form>
    </GungnirDialog>
  );
}

export function ForgeBadgeLink({ onOpen }: { onOpen: () => void }) {
  return (
    <button
      type="button"
      className="badge hover:border-[var(--control)] hover:text-[var(--text)]"
      onClick={onOpen}
      title="Открыть в Нидавеллире"
    >
      <Hammer size={11} aria-hidden="true" /> Кузница
    </button>
  );
}
