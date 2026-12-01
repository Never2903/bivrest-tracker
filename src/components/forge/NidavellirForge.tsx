import { useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import {
  ArrowRight,
  BookOpen,
  CalendarPlus,
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  Flame,
  Hammer,
  Network,
  Pencil,
  PhoneCall,
  Plus,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { buildCrownWorlds, findCrownNode } from '../../data/crownTree';
import { AGENTS_MD_TEMPLATE, DEFAULT_B2B_PLAN_ID, FORGE_TRACK_META } from '../../data/nidavellir';
import { useApexStore } from '../../store/useApexStore';
import type { ForgePlan, ForgeResource, ForgeStage, ForgeStep, ForgeTrackId, Skill, TaskBlock } from '../../types/apex';
import { formatDurationRu, formatShortRuDate } from '../../utils/date';
import { getPlanSkillBreakdown, getPlanStats, getNextForgeStep, getStageStats, getStepLinkedTasks } from '../../utils/forge';
import { useToday } from '../../utils/useToday';
import { AtlasHero, AtlasReadout } from '../layout/AtlasHero';
import { DynamicIcon } from '../ui/DynamicIcon';
import { NidavellirSigil } from '../ui/NorseSigils';
import { ForgePlanModal } from './ForgePlanModal';
import { ForgeResourceModal } from './ForgeResourceModal';
import { ForgeSlotModal } from './ForgeSlotModal';
import { ForgeStepModal } from './ForgeStepModal';
import './nidavellir.css';

type ForgeTab = 'stages' | 'resources' | 'playbooks' | 'skills';

function renderNotesWithLinks(notes: string): ReactNode {
  const parts = notes.split(/(https:\/\/[^\s·,)]+)/g);
  return parts.map((part, idx) =>
    part.startsWith('https://') ? (
      <a
        key={idx}
        href={part}
        target="_blank"
        rel="noopener noreferrer"
        className="underline decoration-[var(--control)] underline-offset-2 hover:text-[var(--text)]"
      >
        {part.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')}
      </a>
    ) : (
      part
    ),
  );
}

export function NidavellirForge() {
  const today = useToday();
  const forgePlans = useApexStore((state) => state.forgePlans);
  const skills = useApexStore((state) => state.skills);
  const crownLayout = useApexStore((state) => state.crownLayout);
  const tasks = useApexStore((state) => state.tasks);
  const toggleStep = useApexStore((state) => state.toggleForgeStepComplete);
  const saveForgeStep = useApexStore((state) => state.saveForgeStep);
  const addForgeStage = useApexStore((state) => state.addForgeStage);
  const deleteForgeStage = useApexStore((state) => state.deleteForgeStage);
  const toggleResourceStudied = useApexStore((state) => state.toggleForgeResourceStudied);
  const restoreDefaultPlan = useApexStore((state) => state.restoreDefaultForgePlan);
  const addPlaybookItem = useApexStore((state) => state.addForgePlaybookItem);
  const navigate = useApexStore((state) => state.setActiveScreen);
  const focusCrownNode = useApexStore((state) => state.focusCrownNode);
  const showNotice = useApexStore((state) => state.showNotice);

  const activePlans = useMemo(() => forgePlans.filter((plan) => !plan.archived), [forgePlans]);
  const [selectedPlanId, setSelectedPlanId] = useState<string>(() => activePlans[0]?.id ?? '');
  const activePlan = activePlans.find((plan) => plan.id === selectedPlanId) ?? activePlans[0];

  const [tab, setTab] = useState<ForgeTab>('stages');
  const [trackFilter, setTrackFilter] = useState<'all' | ForgeTrackId>('all');
  const [skillFilter, setSkillFilter] = useState<string>('');
  const [hideDone, setHideDone] = useState(false);

  const [planModal, setPlanModal] = useState<{ mode: 'new'; initialMode?: 'template' | 'custom' } | { mode: 'edit'; plan: ForgePlan } | null>(null);
  const [stepModal, setStepModal] = useState<{ stageId: string; step?: ForgeStep } | null>(null);
  const [slotModal, setSlotModal] = useState<{ stage: ForgeStage; step: ForgeStep } | null>(null);
  const [resourceModal, setResourceModal] = useState<{ resource?: ForgeResource } | 'new' | null>(null);

  const [addingStage, setAddingStage] = useState(false);
  const [newStageTitle, setNewStageTitle] = useState('');
  const [quickAddStageId, setQuickAddStageId] = useState<string | null>(null);
  const [quickStepTitle, setQuickStepTitle] = useState('');
  const [quickStepTrack, setQuickStepTrack] = useState<ForgeTrackId>('practice');
  const [newNoteHeading, setNewNoteHeading] = useState('');
  const [newNoteBody, setNewNoteBody] = useState('');

  const hasDefaultPlan = forgePlans.some((plan) => plan.id === DEFAULT_B2B_PLAN_ID);
  const activeSkills = useMemo(() => skills.filter((item) => !item.archived), [skills]);
  const skillMap = useMemo(() => new Map(skills.map((item) => [item.id, item])), [skills]);

  const stats = activePlan ? getPlanStats(activePlan) : null;
  const nextStepEntry = activePlan ? getNextForgeStep(activePlan) : undefined;
  const skillBreakdown = useMemo(
    () => (activePlan ? getPlanSkillBreakdown(activePlan, skills) : []),
    [activePlan, skills],
  );

  const firstOpenStageId = useMemo(
    () => activePlan?.stages.find((stage) => stage.steps.some((step) => !step.isCompleted))?.id ?? activePlan?.stages[0]?.id,
    [activePlan],
  );

  async function copyAgentsTemplate() {
    try {
      await navigator.clipboard.writeText(AGENTS_MD_TEMPLATE);
      showNotice('Шаблон AGENTS.md скопирован в буфер обмена');
    } catch {
      showNotice('Не удалось скопировать автоматически — выделите текст вручную');
    }
  }

  function handleQuickStageAdd() {
    if (!activePlan) return;
    const res = addForgeStage(activePlan.id, newStageTitle);
    if (!res.ok) {
      showNotice(res.error);
      return;
    }
    setNewStageTitle('');
    setAddingStage(false);
    showNotice('Новый этап добавлен');
  }

  function handleQuickStepAdd(stageId: string) {
    if (!activePlan) return;
    const sphereId = quickStepTrack === 'revenue' ? 'business' : activePlan.defaultSphereId;
    const res = saveForgeStep(activePlan.id, stageId, {
      title: quickStepTitle,
      track: quickStepTrack,
      sphereId,
      estimatedMinutes: 60,
      xpReward: 50,
    });
    if (!res.ok) {
      showNotice(res.error);
      return;
    }
    setQuickStepTitle('');
    setQuickAddStageId(null);
    showNotice('Шаг добавлен');
  }

  function openSkillInAtlas(skill: Skill) {
    const location = findCrownNode(buildCrownWorlds(skills, crownLayout), skill.id);
    if (location) {
      focusCrownNode({ worldId: location.world.id, branchId: location.branch.id, leafId: location.leaf.id });
      return;
    }
    navigate('skills');
  }

  function rebindStepSkill(stageId: string, step: ForgeStep, nextSkillId: string) {
    if (!activePlan) return;
    const matched = skillMap.get(nextSkillId);
    saveForgeStep(
      activePlan.id,
      stageId,
      {
        title: step.title,
        track: step.track,
        notes: step.notes,
        skillId: nextSkillId || undefined,
        sphereId: matched?.sphereId ?? step.sphereId,
        estimatedMinutes: step.estimatedMinutes,
        xpReward: step.xpReward,
        targetDate: step.targetDate,
        resourceIds: step.resourceIds,
      },
      step.id,
    );
  }

  return (
    <div className="atlas-page nidavellir-page">
      <AtlasHero
        title={activePlan ? 'Нидавеллир' : 'Кузница Нидавеллира'}
        realm="nidavellir"
        eyebrow={<span className="inline-flex items-center gap-1.5"><NidavellirSigil size={15} /> Нидавеллир · Кузница планов</span>}
        subtitle={
          activePlan
            ? activePlan.subtitle
            : 'Создайте свой комплексный план по этапам, свяжите его с навыками Кроны и отправляйте рабочие слоты прямо в План дня.'
        }
        aside={
          stats ? (
            <AtlasReadout
              value={<>{stats.percent}<span>%</span></>}
              label={`${stats.completedSteps} из ${stats.totalSteps} шагов`}
              progress={stats.percent}
            />
          ) : undefined
        }
      >
        <button type="button" className="action action-primary" onClick={() => setPlanModal({ mode: 'new' })}>
          <Plus size={16} aria-hidden="true" /> Новый план
        </button>
        {activePlan && (
          <button
            type="button"
            className="action"
            onClick={() => setPlanModal({ mode: 'edit', plan: activePlan })}
          >
            <Pencil size={15} aria-hidden="true" /> Настроить план
          </button>
        )}
        {!hasDefaultPlan && (
          <button
            type="button"
            className="action action-quiet"
            onClick={() => {
              const id = restoreDefaultPlan();
              setSelectedPlanId(id);
              showNotice('4-недельный B2B-план восстановлен');
            }}
          >
            <RotateCcw size={15} aria-hidden="true" /> Вернуть B2B-план
          </button>
        )}
      </AtlasHero>

      {activePlans.length > 0 && (
        <section className="nidavellir-switcher" aria-label="Комплексные планы">
          {activePlans.map((plan) => {
            const pStats = getPlanStats(plan);
            return (
              <button
                key={plan.id}
                type="button"
                className="nidavellir-plan-pill"
                aria-pressed={plan.id === activePlan?.id}
                onClick={() => {
                  setSelectedPlanId(plan.id);
                  setSkillFilter('');
                }}
              >
                <Hammer size={14} aria-hidden="true" />
                <span className="truncate max-w-[16rem]">{plan.title}</span>
                <span className="nidavellir-plan-pct">{pStats.percent}%</span>
              </button>
            );
          })}
        </section>
      )}

      {!activePlan || !stats ? (
        <section className="apex-card panel grid justify-items-start gap-3">
          <h2 className="section-title">В горне пока нет активных планов</h2>
          <p className="secondary text-sm">Создайте комплексный план или восстановите 4-недельный B2B-маршрут.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="action action-primary" onClick={() => setPlanModal({ mode: 'new', initialMode: 'template' })}>
              <Sparkles size={16} aria-hidden="true" /> Шаблоны планов
            </button>
            <button type="button" className="action" onClick={() => setPlanModal({ mode: 'new', initialMode: 'custom' })}>
              <Plus size={16} aria-hidden="true" /> Создать с нуля
            </button>
            {!hasDefaultPlan && (
              <button
                type="button"
                className="action action-quiet"
                onClick={() => {
                  const id = restoreDefaultPlan();
                  setSelectedPlanId(id);
                }}
              >
                <RotateCcw size={15} aria-hidden="true" /> Загрузить 4-недельный B2B-план
              </button>
            )}
          </div>
        </section>
      ) : (
        <>
          <section className="apex-card panel grid gap-4" aria-label="Сводка плана">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="eyebrow">Сквозной артефакт</p>
                <h2 className="section-title mt-1">{activePlan.artifactName}</h2>
              </div>
              <span className="badge">{activePlan.cadence.weeklyHoursLabel}</span>
            </div>

            <div className="nidavellir-ember-bar" aria-label={`Прогресс плана: ${stats.percent}%`}>
              <span style={{ width: `${stats.percent}%` }} />
            </div>

            <div className="nidavellir-meta-strip">
              <div className="nidavellir-stat-tile">
                <span className="eyebrow">Шаги</span>
                <strong>{stats.completedSteps} / {stats.totalSteps}</strong>
              </div>
              <div className="nidavellir-stat-tile">
                <span className="eyebrow">Опыт плана</span>
                <strong className="identity-text">{stats.earnedXp} / {stats.totalXp} XP</strong>
              </div>
              <div className="nidavellir-stat-tile">
                <span className="eyebrow">Время по оценке</span>
                <strong>{formatDurationRu(stats.completedMinutes)} / {formatDurationRu(stats.totalMinutes)}</strong>
              </div>
              <div className="nidavellir-stat-tile">
                <span className="eyebrow">Ресурсы</span>
                <strong>{stats.studiedResources} / {stats.totalResources}</strong>
              </div>
            </div>
          </section>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="segmented" role="tablist" aria-label="Разделы Кузницы">
              <button type="button" role="tab" aria-selected={tab === 'stages'} aria-pressed={tab === 'stages'} onClick={() => setTab('stages')}>
                Этапы и шаги ({stats.totalSteps})
              </button>
              <button type="button" role="tab" aria-selected={tab === 'resources'} aria-pressed={tab === 'resources'} onClick={() => setTab('resources')}>
                Ресурсы ({stats.totalResources})
              </button>
              <button type="button" role="tab" aria-selected={tab === 'playbooks'} aria-pressed={tab === 'playbooks'} onClick={() => setTab('playbooks')}>
                Протокол и созвон
              </button>
              <button type="button" role="tab" aria-selected={tab === 'skills'} aria-pressed={tab === 'skills'} onClick={() => setTab('skills')}>
                Навыки ({skillBreakdown.length})
              </button>
            </div>
          </div>

          {tab === 'stages' && (
            <div className="grid gap-4">
              {nextStepEntry && (
                <section className="apex-card nidavellir-spotlight panel grid gap-3" aria-labelledby="next-forge-step-title">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="eyebrow inline-flex items-center gap-1.5" style={{ color: 'var(--forge-ember)' }}>
                      <Flame size={14} aria-hidden="true" /> Следующий удар молота · {nextStepEntry.stage.title}
                    </span>
                    <span className="badge identity-text">+{nextStepEntry.step.xpReward} XP</span>
                  </div>
                  <h3 id="next-forge-step-title" className="text-base font-semibold leading-snug sm:text-lg">
                    {nextStepEntry.step.title}
                  </h3>
                  {nextStepEntry.step.notes && (
                    <p className="secondary text-sm">{renderNotesWithLinks(nextStepEntry.step.notes)}</p>
                  )}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      className="action action-primary action-small"
                      onClick={() => toggleStep(activePlan.id, nextStepEntry.stage.id, nextStepEntry.step.id)}
                    >
                      <Check size={14} aria-hidden="true" /> Отметить выполненным
                    </button>
                    <button
                      type="button"
                      className="action action-small"
                      onClick={() => setSlotModal({ stage: nextStepEntry.stage, step: nextStepEntry.step })}
                    >
                      <CalendarPlus size={14} aria-hidden="true" /> В план дня
                    </button>
                    {nextStepEntry.step.skillId && skillMap.get(nextStepEntry.step.skillId) && (
                      <button
                        type="button"
                        className="action action-quiet action-small"
                        onClick={() => openSkillInAtlas(skillMap.get(nextStepEntry.step.skillId!)!)}
                      >
                        <Network size={14} aria-hidden="true" /> {skillMap.get(nextStepEntry.step.skillId!)!.name} (ур. {skillMap.get(nextStepEntry.step.skillId!)!.level})
                      </button>
                    )}
                  </div>
                </section>
              )}

              <section className="apex-card panel flex flex-wrap items-center justify-between gap-3" aria-label="Фильтры шагов">
                <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Фильтр по треку">
                  <button
                    type="button"
                    className="choice-token"
                    aria-pressed={trackFilter === 'all'}
                    onClick={() => setTrackFilter('all')}
                  >
                    Все
                  </button>
                  {(['theory', 'practice', 'revenue', 'custom'] as ForgeTrackId[]).map((tKey) => (
                    <button
                      key={tKey}
                      type="button"
                      className="choice-token"
                      aria-pressed={trackFilter === tKey}
                      onClick={() => setTrackFilter(tKey)}
                    >
                      {FORGE_TRACK_META[tKey].shortLabel}
                    </button>
                  ))}
                  {skillFilter && (
                    <button
                      type="button"
                      className="choice-token"
                      aria-pressed
                      onClick={() => setSkillFilter('')}
                    >
                      Навык: {skillMap.get(skillFilter)?.name ?? 'выбран'} ×
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
                    <input
                      type="checkbox"
                      className="accent-[var(--text)]"
                      checked={hideDone}
                      onChange={(event) => setHideDone(event.target.checked)}
                    />
                    Скрыть выполненные
                  </label>
                  <button
                    type="button"
                    className="action action-small"
                    onClick={() => setAddingStage((prev) => !prev)}
                  >
                    <Plus size={14} aria-hidden="true" /> Этап
                  </button>
                  {activePlan.stages[0] && (
                    <button
                      type="button"
                      className="action action-primary action-small"
                      onClick={() => setStepModal({ stageId: firstOpenStageId ?? activePlan.stages[0].id })}
                    >
                      <Plus size={14} aria-hidden="true" /> Шаг
                    </button>
                  )}
                </div>
              </section>

              {addingStage && (
                <section className="apex-card panel flex flex-wrap items-center gap-2">
                  <input
                    className="control flex-1 min-w-[14rem]"
                    placeholder="Название нового этапа (например: Неделя 5: Масштабирование)"
                    maxLength={140}
                    value={newStageTitle}
                    onChange={(event) => setNewStageTitle(event.target.value)}
                  />
                  <button type="button" className="action action-primary action-small" onClick={handleQuickStageAdd}>
                    Добавить этап
                  </button>
                  <button type="button" className="action action-quiet action-small" onClick={() => setAddingStage(false)}>
                    Отмена
                  </button>
                </section>
              )}

              <div className="grid gap-3">
                {activePlan.stages.map((stage) => {
                  const sStats = getStageStats(stage);
                  const visibleSteps = stage.steps.filter((step) => {
                    if (hideDone && step.isCompleted) return false;
                    if (trackFilter !== 'all' && step.track !== trackFilter) return false;
                    if (skillFilter && step.skillId !== skillFilter) return false;
                    return true;
                  });
                  const isOpenByDefault = stage.id === firstOpenStageId;

                  return (
                    <details
                      key={stage.id}
                      className="nidavellir-stage"
                      data-complete={sStats.total > 0 && sStats.completed === sStats.total}
                      open={isOpenByDefault}
                    >
                      <summary className="nidavellir-stage-summary">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="section-title">{stage.title}</h3>
                            <span className="badge tabular">{sStats.completed} / {sStats.total}</span>
                            <span className="badge tabular">{formatDurationRu(sStats.minutes)}</span>
                          </div>
                          {stage.subtitle && <p className="secondary mt-1 text-xs">{stage.subtitle}</p>}
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="nidavellir-ember-bar w-24 sm:w-32" aria-hidden="true">
                            <span style={{ width: `${sStats.percent}%` }} />
                          </div>
                          <ChevronDown size={17} className="subtle nidavellir-stage-chevron shrink-0" aria-hidden="true" />
                        </div>
                      </summary>

                      <div className="nidavellir-step-list">
                        {visibleSteps.length === 0 ? (
                          <p className="secondary py-4 text-sm">
                            {stage.steps.length === 0
                              ? 'На этом этапе пока нет шагов.'
                              : 'Нет шагов, подходящих под выбранные фильтры.'}
                          </p>
                        ) : (
                          visibleSteps.map((step) => (
                            <ForgeStepRow
                              key={step.id}
                              plan={activePlan}
                              stage={stage}
                              step={step}
                              today={today}
                              activeSkills={activeSkills}
                              skillMap={skillMap}
                              linkedTasks={getStepLinkedTasks(tasks, activePlan.id, step.id)}
                              onToggle={() => toggleStep(activePlan.id, stage.id, step.id)}
                              onRebindSkill={(nextSkillId) => rebindStepSkill(stage.id, step, nextSkillId)}
                              onSchedule={() => setSlotModal({ stage, step })}
                              onEdit={() => setStepModal({ stageId: stage.id, step })}
                              onOpenTimeline={() => navigate('timeline')}
                            />
                          ))
                        )}
                      </div>

                      <div className="nidavellir-quick-add">
                        {quickAddStageId === stage.id ? (
                          <div className="flex w-full flex-wrap items-center gap-2">
                            <input
                              className="control flex-1 min-w-[13rem]"
                              placeholder="Быстро запланировать следующий шаг..."
                              maxLength={220}
                              value={quickStepTitle}
                              onChange={(event) => setQuickStepTitle(event.target.value)}
                            />
                            <select
                              className="control w-auto"
                              value={quickStepTrack}
                              onChange={(event) => setQuickStepTrack(event.target.value as ForgeTrackId)}
                            >
                              <option value="theory">Теория</option>
                              <option value="practice">Практика</option>
                              <option value="revenue">Деньги</option>
                              <option value="custom">Свой шаг</option>
                            </select>
                            <button
                              type="button"
                              className="action action-primary action-small"
                              onClick={() => handleQuickStepAdd(stage.id)}
                            >
                              Сохранить
                            </button>
                            <button
                              type="button"
                              className="action action-quiet action-small"
                              onClick={() => setQuickAddStageId(null)}
                            >
                              Отмена
                            </button>
                          </div>
                        ) : (
                          <>
                            <button
                              type="button"
                              className="action action-small"
                              onClick={() => {
                                setQuickAddStageId(stage.id);
                                setQuickStepTitle('');
                              }}
                            >
                              <Plus size={14} aria-hidden="true" /> Быстрый шаг
                            </button>
                            <button
                              type="button"
                              className="action action-quiet action-small"
                              onClick={() => setStepModal({ stageId: stage.id })}
                            >
                              Подробный шаг
                            </button>
                            {activePlan.stages.length > 1 && (
                              <button
                                type="button"
                                className="action action-quiet action-small ml-auto"
                                onClick={() => {
                                  const res = deleteForgeStage(activePlan.id, stage.id);
                                  if (!res.ok) showNotice(res.error);
                                  else showNotice('Этап удалён');
                                }}
                              >
                                <Trash2 size={13} aria-hidden="true" /> Удалить этап
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </details>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'resources' && (
            <div className="grid gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="secondary text-sm">
                  Не проходи курсы от корки до корки — забирай только указанные модули и сразу переноси их в код проекта.
                </p>
                <button
                  type="button"
                  className="action action-primary action-small"
                  onClick={() => setResourceModal('new')}
                >
                  <Plus size={14} aria-hidden="true" /> Добавить ресурс
                </button>
              </div>

              {activePlan.resources.length === 0 ? (
                <section className="apex-card panel">
                  <p className="secondary text-sm">В этом плане пока нет сохранённых учебных ресурсов.</p>
                </section>
              ) : (
                <div className="nidavellir-resource-grid">
                  {activePlan.resources.map((res) => {
                    const linkedSkill = res.skillId ? skillMap.get(res.skillId) : undefined;
                    return (
                      <article key={res.id} className="apex-card panel flex flex-col gap-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="eyebrow">{res.direction}</p>
                            <h3 className="section-title mt-1">{res.title}</h3>
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              className="check-action"
                              aria-pressed={Boolean(res.isStudied)}
                              aria-label={res.isStudied ? 'Снять отметку изучения' : 'Отметить изученным'}
                              onClick={() => toggleResourceStudied(activePlan.id, res.id)}
                            >
                              <span>{res.isStudied && <Check size={13} strokeWidth={2.6} aria-hidden="true" />}</span>
                            </button>
                            <button
                              type="button"
                              className="action-icon action-quiet"
                              aria-label={`Редактировать ресурс: ${res.title}`}
                              onClick={() => setResourceModal({ resource: res })}
                            >
                              <Pencil size={15} aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        <p className="secondary text-sm">{res.focus}</p>

                        <div className="mt-auto flex flex-wrap items-center gap-2 pt-1">
                          {res.links.map((link) => (
                            <a
                              key={link.url + link.label}
                              href={link.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="action action-small"
                            >
                              <ExternalLink size={13} aria-hidden="true" /> {link.label}
                            </a>
                          ))}
                          {linkedSkill && (
                            <span className="badge ml-auto">
                              <DynamicIcon name={linkedSkill.icon} size={12} aria-hidden="true" /> {linkedSkill.name}
                            </span>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {tab === 'playbooks' && (
            <div className="grid gap-4">
              {activePlan.playbooks.map((section) => (
                <section key={section.id} className="apex-card panel grid gap-4">
                  <header className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="eyebrow flex items-center gap-1.5">
                        {section.kind === 'protocol' ? (
                          <><ShieldAlert size={13} aria-hidden="true" /> Инженерный протокол</>
                        ) : section.kind === 'script' ? (
                          <><PhoneCall size={13} aria-hidden="true" /> Скрипт созвона</>
                        ) : (
                          <><BookOpen size={13} aria-hidden="true" /> Заметка</>
                        )}
                      </p>
                      <h3 className="section-title mt-1">{section.title}</h3>
                      {section.subtitle && <p className="secondary mt-1 text-xs">{section.subtitle}</p>}
                    </div>
                  </header>

                  <div className="grid gap-3">
                    {section.items.map((item) => (
                      <article key={item.id} className="inset grid gap-2 p-4">
                        <h4 className="text-sm font-semibold">{item.heading}</h4>
                        <p className="secondary text-sm leading-relaxed">{item.body}</p>
                        {item.bullets && item.bullets.length > 0 && (
                          <ul className="list-disc space-y-1.5 pl-5 text-sm text-[var(--muted)]">
                            {item.bullets.map((bullet, bIdx) => (
                              <li key={bIdx}>{bullet}</li>
                            ))}
                          </ul>
                        )}
                      </article>
                    ))}
                  </div>
                </section>
              ))}

              <section className="apex-card panel grid gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="eyebrow">Шаблон в корень проекта</p>
                    <h3 className="section-title mt-1">Готовый AGENTS.md</h3>
                  </div>
                  <button type="button" className="action action-primary action-small" onClick={copyAgentsTemplate}>
                    <Copy size={14} aria-hidden="true" /> Скопировать AGENTS.md
                  </button>
                </div>
                <pre className="nidavellir-code-block">{AGENTS_MD_TEMPLATE}</pre>
              </section>

              {activePlan.playbooks[0] && (
                <section className="apex-card panel grid gap-3">
                  <h3 className="section-title">Добавить своё правило или заметку в протокол</h3>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <input
                      className="control"
                      placeholder="Заголовок правила"
                      maxLength={140}
                      value={newNoteHeading}
                      onChange={(event) => setNewNoteHeading(event.target.value)}
                    />
                    <input
                      className="control"
                      placeholder="Суть правила или скрипта"
                      maxLength={800}
                      value={newNoteBody}
                      onChange={(event) => setNewNoteBody(event.target.value)}
                    />
                  </div>
                  <div>
                    <button
                      type="button"
                      className="action action-small"
                      onClick={() => {
                        const res = addPlaybookItem(activePlan.id, activePlan.playbooks[0].id, {
                          heading: newNoteHeading,
                          body: newNoteBody,
                        });
                        if (!res.ok) showNotice(res.error);
                        else {
                          setNewNoteHeading('');
                          setNewNoteBody('');
                          showNotice('Правило добавлено в протокол');
                        }
                      }}
                    >
                      <Plus size={14} aria-hidden="true" /> Добавить правило
                    </button>
                  </div>
                </section>
              )}
            </div>
          )}

          {tab === 'skills' && (
            <div className="grid gap-3 sm:grid-cols-2">
              {skillBreakdown.length === 0 ? (
                <section className="apex-card panel sm:col-span-2">
                  <p className="secondary text-sm">К шагам этого плана пока не привязано ни одного навыка. Выберите навык прямо в карточке любого шага.</p>
                </section>
              ) : (
                skillBreakdown.map(({ skill, totalSteps, completedSteps, earnedXp, remainingXp }) => {
                  const pct = Math.min(100, Math.round((skill.currentXp / Math.max(1, skill.xpToNextLevel)) * 100));
                  return (
                    <article key={skill.id} className="apex-card panel grid gap-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="today-tile brand-tile shrink-0">
                            <DynamicIcon name={skill.icon} size={18} aria-hidden="true" />
                          </span>
                          <div className="min-w-0">
                            <h3 className="row-title truncate">{skill.name}</h3>
                            <p className="secondary text-xs">Уровень {skill.level} · {skill.currentXp} / {skill.xpToNextLevel} XP</p>
                          </div>
                        </div>
                        <span className="badge tabular">{completedSteps}/{totalSteps} шагов</span>
                      </div>

                      <div className="skill-track" aria-hidden="true">
                        <span className="progress-fill" style={{ width: `${pct}%` }} />
                      </div>

                      <p className="secondary text-xs">
                        Получено из плана: <strong className="identity-text">{earnedXp} XP</strong> · осталось в плане: <strong>{remainingXp} XP</strong>
                      </p>

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          className="action action-small"
                          onClick={() => {
                            setSkillFilter(skill.id);
                            setTab('stages');
                          }}
                        >
                          <Sparkles size={13} aria-hidden="true" /> Шаги навыка
                        </button>
                        <button
                          type="button"
                          className="action action-quiet action-small"
                          onClick={() => openSkillInAtlas(skill)}
                        >
                          В Иггдрасиль <ArrowRight size={13} aria-hidden="true" />
                        </button>
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          )}
        </>
      )}

      {planModal && (
        <ForgePlanModal
          plan={planModal.mode === 'edit' ? planModal.plan : undefined}
          initialMode={planModal.mode === 'new' ? planModal.initialMode : undefined}
          onClose={() => setPlanModal(null)}
          onSaved={(id) => setSelectedPlanId(id)}
          onDeleted={() => setSelectedPlanId('')}
        />
      )}

      {stepModal && activePlan && (
        <ForgeStepModal
          plan={activePlan}
          initialStageId={stepModal.stageId}
          step={stepModal.step}
          onClose={() => setStepModal(null)}
        />
      )}

      {slotModal && activePlan && (
        <ForgeSlotModal
          plan={activePlan}
          stage={slotModal.stage}
          step={slotModal.step}
          defaultDate={today}
          onClose={() => setSlotModal(null)}
        />
      )}

      {resourceModal && activePlan && (
        <ForgeResourceModal
          planId={activePlan.id}
          resource={resourceModal === 'new' ? undefined : resourceModal.resource}
          onClose={() => setResourceModal(null)}
        />
      )}
    </div>
  );
}

interface ForgeStepRowProps {
  plan: ForgePlan;
  stage: ForgeStage;
  step: ForgeStep;
  today: string;
  activeSkills: Skill[];
  skillMap: Map<string, Skill>;
  linkedTasks: TaskBlock[];
  onToggle: () => void;
  onRebindSkill: (skillId: string) => void;
  onSchedule: () => void;
  onEdit: () => void;
  onOpenTimeline: () => void;
}

function ForgeStepRow({
  step,
  today,
  activeSkills,
  skillMap,
  linkedTasks,
  onToggle,
  onRebindSkill,
  onSchedule,
  onEdit,
  onOpenTimeline,
}: ForgeStepRowProps) {
  const trackMeta = FORGE_TRACK_META[step.track];
  const linkedSkill = step.skillId ? skillMap.get(step.skillId) : undefined;

  return (
    <div className="nidavellir-step">
      <button
        type="button"
        className="check-action"
        aria-pressed={step.isCompleted}
        aria-label={`${step.isCompleted ? 'Снять отметку' : 'Отметить выполненным'}: ${step.title}`}
        onClick={onToggle}
      >
        <span>{step.isCompleted && <Check size={13} strokeWidth={2.6} aria-hidden="true" />}</span>
      </button>

      <div className="nidavellir-step-body">
        <div className="nidavellir-step-top">
          <span
            className="nidavellir-track-badge"
            style={{ '--track-accent': trackMeta.accent } as CSSProperties}
          >
            {trackMeta.shortLabel}
          </span>
          <span className="badge tabular">{formatDurationRu(step.estimatedMinutes)}</span>
          <span className="badge identity-text tabular">+{step.xpReward} XP</span>
          {step.targetDate && (
            <span className="badge tabular">
              {step.targetDate === today ? 'План: сегодня' : `План: ${formatShortRuDate(step.targetDate)}`}
            </span>
          )}
          {step.isCompleted && step.completedOn && (
            <span className="badge badge-done tabular">Готово {formatShortRuDate(step.completedOn)}</span>
          )}
        </div>

        <p className={`row-title ${step.isCompleted ? 'secondary line-through' : ''}`}>{step.title}</p>

        {step.notes && (
          <p className="secondary text-xs leading-relaxed">{renderNotesWithLinks(step.notes)}</p>
        )}

        {linkedTasks.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {linkedTasks.map((task) => (
              <button
                key={task.id}
                type="button"
                className="nidavellir-slot-chip"
                data-done={task.isCompleted}
                onClick={onOpenTimeline}
                title="Открыть в Плане дня"
              >
                {task.isCompleted && <Check size={11} aria-hidden="true" />}
                <span>
                  {task.date === today ? 'Сегодня' : formatShortRuDate(task.date)}
                  {task.startTime ? ` · ${task.startTime}` : ' · гибко'}
                </span>
              </button>
            ))}
          </div>
        )}

        <div className="nidavellir-step-actions">
          <label className="sr-only" htmlFor={`skill-select-${step.id}`}>Навык для шага {step.title}</label>
          <select
            id={`skill-select-${step.id}`}
            className="nidavellir-skill-select"
            value={linkedSkill?.id ?? ''}
            onChange={(event) => onRebindSkill(event.target.value)}
            title="Навык, который прокачивается при выполнении шага"
          >
            <option value="">Без навыка (по сфере)</option>
            {activeSkills.map((sk) => (
              <option key={sk.id} value={sk.id}>
                {sk.name} · ур. {sk.level}
              </option>
            ))}
          </select>

          <button type="button" className="action action-small" onClick={onSchedule}>
            <CalendarPlus size={13} aria-hidden="true" /> В план
          </button>

          <button
            type="button"
            className="action-icon action-quiet h-9 w-9"
            aria-label={`Редактировать шаг: ${step.title}`}
            onClick={onEdit}
          >
            <Pencil size={14} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
