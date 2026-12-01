import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { buildCrownWorlds, CROWN_BRANCH_LIMIT, CROWN_WORLD_TEMPLATES, createsCrownCycle, crownPrerequisite, findCrownNode, findCrownSkill, findCrownTemplate, getActiveCrownWorldTemplates, getCrownProgress, getCrownSkillSphere, type CrownWorldEdit, type WorldId } from '../data/crownTree';
import { createB2BForgePlan, createForgeTechnicalSkills, FORGE_PLAN_TEMPLATES } from '../data/nidavellir';
import type { AssistantSkillContext } from '../data/assistant';
import {
  DailyCheckIn,
  ForgePlan,
  ForgePlanDraft,
  ForgeResourceDraft,
  ForgeSlotInput,
  ForgeStepDraft,
  HabitChain,
  HabitChainDraft,
  HabitMark,
  HabitPlan,
  LifeSphere,
  OpenLoopDecision,
  ScreenId,
  Skill,
  SkillDraft,
  SkillEdit,
  SkillTarget,
  SphereId,
  TaskBlock,
  TaskDraft,
  Theme,
  UserProfile,
  WeeklyReviewData,
} from '../types/apex';
import { addDaysISO, getTodayISO } from '../utils/date';
import { getHabitReward } from '../utils/progress';
import {
  applyFlexibleShift, BACKLOG_REVIEW_AT, getHabitMark, getTaskPlacement, habitPlanError, hasHabitSpace, hasPrioritySpace, isDay, isEffort,
  isHabitActive, isHabitDue, isInQueue, MAX_ACTIVE_HABITS, moveTask, openHabitWindow, pauseHabitWindows,
  replaceHabitSchedule, resolveDay, resolveFlexibleDaySchedule, taskTimeError, type ActionResult,
} from '../utils/behavior';
import { isSafeHttpUrl } from '../utils/forge';
import { getChainElapsed, hasChainSpace, MAX_ACTIVE_CHAINS, URGE_XP_REWARD } from '../utils/fetters';
import type { RestActivityId } from '../utils/focusProtocols';
import { createEmptyWorkspace, DATA_VERSION, isActivityXpSource, normalizeHiddenNavScreens, normalizeWorkspace, selectWorkspace, STORAGE_KEY, type WorkspaceData } from './persistence';

export interface ActiveRestSession {
  activityId: RestActivityId;
  minutes?: number;
}

const priorityError = 'На этот день уже выбрано три приоритета. Снимите один, чтобы добавить другой.';
const habitSpaceError = `Одновременно можно вести ${MAX_ACTIVE_HABITS} привычки. Приостановите одну или сохраните эту на потом.`;
const recentLevelUpLimit = 12;

export interface SkillLevelUp {
  id: string;
  skillId: string;
  name: string;
  fromLevel: number;
  toLevel: number;
  fromRatio: number;
  toRatio: number;
}

export interface CrownFocusTarget {
  worldId: WorldId;
  branchId?: string;
  leafId?: string;
}

function ensureLinkedSkill(
  state: WorkspaceData,
  skillId?: string,
  fallbackSphereId?: SphereId,
): { skill?: Skill; skills: Skill[] } {
  if (skillId) {
    const existing = state.skills.find((item) => item.id === skillId);
    if (existing) return { skill: existing, skills: state.skills };
    const worlds = buildCrownWorlds(state.skills, state.crownLayout);
    const node = findCrownNode(worlds, skillId);
    if (node) {
      const found = findCrownSkill(node.leaf, state.skills);
      if (found) return { skill: found, skills: state.skills };
      const sphereId = getCrownSkillSphere(node.world, node.leaf, state.spheres) ?? fallbackSphereId ?? 'personal';
      const template = findCrownTemplate(node.leaf.id);
      const created: Skill = {
        ...createSkillRecord({
          id: node.leaf.existingId ?? node.leaf.id,
          name: node.leaf.title,
          sphereId,
          description: node.leaf.description,
          icon: 'Sparkles',
        }),
        crownNodeId: template?.leaf.id,
        practiceMinutes: node.leaf.minutes,
      };
      return { skill: created, skills: [...state.skills, created] };
    }
  }
  const fallback = fallbackSphereId ? state.skills.find((item) => !item.archived && item.sphereId === fallbackSphereId) : undefined;
  return { skill: fallback, skills: state.skills };
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function createSkillRecord({ id, name, sphereId, description, icon }: Omit<SkillDraft, 'id'> & { id?: string }): Skill {
  return {
    id: id ?? uid('skill'),
    name: name.trim(),
    sphereId,
    level: 1,
    currentXp: 0,
    xpToNextLevel: 100,
    description: description.trim(),
    icon: icon || 'Zap',
    history: [],
  };
}

function resolveSkillTarget(state: WorkspaceData, target?: SkillTarget) {
  const worlds = buildCrownWorlds(state.skills, state.crownLayout);
  const node = findCrownNode(worlds, target?.nodeId ?? target?.skillId);
  const current = state.skills.find((item) => item.id === target?.skillId) ?? (node && findCrownSkill(node.leaf, state.skills));
  const template = findCrownTemplate(current?.crownNodeId ?? node?.leaf.id ?? current?.id);
  const defaultSphere = node && getCrownSkillSphere(node.world, node.leaf, state.spheres);
  const skill = current ?? (node && defaultSphere ? createSkillRecord({
    id: node.leaf.existingId ?? node.leaf.id, name: node.leaf.title, sphereId: defaultSphere, description: node.leaf.description, icon: 'Sparkles',
  }) : undefined);
  return { worlds, node, current, template, skill };
}

function forgetDetachedXp(detached: WorkspaceData['detachedSkillXp'], sourceId: string) {
  if (!(sourceId in detached)) return detached;
  const remaining = { ...detached };
  delete remaining[sourceId];
  return remaining;
}

function getCreditedXp(skills: Skill[], detached: WorkspaceData['detachedSkillXp'], sourceId: string): number {
  for (const skill of skills) {
    const entry = skill.history.find((item) => item.sourceId === sourceId);
    if (entry) return entry.xpGained;
  }
  return detached[sourceId] ?? 0;
}

function rollbackSourceXp(
  skills: Skill[],
  detached: WorkspaceData['detachedSkillXp'],
  sourceId: string,
  date: string,
  fallbackLabel: string,
): { skills: Skill[]; detachedSkillXp: WorkspaceData['detachedSkillXp']; rolledBackXp: number } {
  const holder = skills.find((skill) => skill.history.some((entry) => entry.sourceId === sourceId));
  if (holder) {
    const xpGained = holder.history.find((entry) => entry.sourceId === sourceId)?.xpGained ?? 0;
    return {
      skills: skills.map((skill) =>
        skill.id === holder.id ? applyXpToSkill(skill, -xpGained, fallbackLabel, date, sourceId) : skill,
      ),
      detachedSkillXp: forgetDetachedXp(detached, sourceId),
      rolledBackXp: xpGained,
    };
  }
  if (sourceId in detached) {
    const xpGained = detached[sourceId] ?? 0;
    return {
      skills,
      detachedSkillXp: forgetDetachedXp(detached, sourceId),
      rolledBackXp: xpGained,
    };
  }
  return { skills, detachedSkillXp: detached, rolledBackXp: 0 };
}

/** Применяет начисление XP к навыку (с переносом остатка XP при повышении уровня) */
function applyXpToSkill(
  skill: Skill,
  xpDelta: number,
  source: string,
  date: string,
  sourceId?: string,
): Skill {
  if (xpDelta >= 0) {
    let level = skill.level;
    let currentXp = skill.currentXp + xpDelta;
    let xpToNextLevel = skill.xpToNextLevel;

    while (currentXp >= xpToNextLevel && level < 100) {
      currentXp -= xpToNextLevel;
      level += 1;
      xpToNextLevel = level * 100;
    }

    if (level >= 100 && currentXp > xpToNextLevel) {
      currentXp = xpToNextLevel;
    }

    const updatedHistory =
      xpDelta > 0
        ? [...skill.history, { date, xpGained: xpDelta, source, sourceId }]
        : skill.history;

    return { ...skill, level, currentXp, xpToNextLevel, history: updatedHistory };
  }

  // Откат XP (например, при снятии отметки выполнения)
  let level = skill.level;
  let currentXp = skill.currentXp + xpDelta; // xpDelta < 0
  let xpToNextLevel = skill.xpToNextLevel;

  while (currentXp < 0 && level > 1) {
    level -= 1;
    xpToNextLevel = level * 100;
    currentXp += xpToNextLevel;
  }

  if (currentXp < 0) currentXp = 0;

  // Удаляем последнюю запись истории, соответствующую sourceId или источнику
  const historyCopy = [...skill.history];
  let removeIdx = -1;
  for (let i = historyCopy.length - 1; i >= 0; i--) {
    if (sourceId && historyCopy[i].sourceId === sourceId) {
      removeIdx = i;
      break;
    }
    if (!sourceId && historyCopy[i].source === source && historyCopy[i].xpGained === Math.abs(xpDelta)) {
      removeIdx = i;
      break;
    }
  }
  if (removeIdx !== -1) {
    historyCopy.splice(removeIdx, 1);
  }

  return { ...skill, level, currentXp, xpToNextLevel, history: historyCopy };
}

function trackSkillProgress(state: ApexState, skills: Skill[]) {
  const before = new Map(state.skills.map((skill) => [skill.id, skill]));
  const after = new Map(skills.map((skill) => [skill.id, skill]));
  const earned = skills.flatMap((skill): SkillLevelUp[] => {
    const previous = before.get(skill.id);
    if (!previous || skill.archived || skill.level <= previous.level) return [];
    return [{
      id: uid('skill-level'), skillId: skill.id, name: skill.name, fromLevel: previous.level, toLevel: skill.level,
      fromRatio: getCrownProgress(previous).ratio,
      toRatio: getCrownProgress(skill).ratio,
    }];
  });
  const current = state.skillLevelUps.filter((event) => after.get(event.skillId)?.level === event.toLevel);
  return {
    skills,
    skillLevelUps: earned.length || current.length !== state.skillLevelUps.length
      ? [...earned, ...current].slice(0, recentLevelUpLimit) : state.skillLevelUps,
  };
}

/** Применяет начисление XP к глобальному профилю */
function applyXpToProfile(profile: UserProfile, xpDelta: number): UserProfile {
  if (xpDelta >= 0) {
    let level = profile.level;
    let currentXp = profile.currentXp + xpDelta;
    let xpToNextLevel = profile.xpToNextLevel;

    while (currentXp >= xpToNextLevel && level < 100) {
      currentXp -= xpToNextLevel;
      level += 1;
      xpToNextLevel = level * 250;
    }
    return { ...profile, level, currentXp, xpToNextLevel };
  }

  let level = profile.level;
  let currentXp = profile.currentXp + xpDelta;
  let xpToNextLevel = profile.xpToNextLevel;

  while (currentXp < 0 && level > 1) {
    level -= 1;
    xpToNextLevel = level * 250;
    currentXp += xpToNextLevel;
  }
  if (currentXp < 0) currentXp = 0;
  return { ...profile, level, currentXp, xpToNextLevel };
}

export interface ApexState extends WorkspaceData {
  // UI состояние (не сохраняется в localStorage при необходимости или сбрасывается при старте)
  activeScreen: ScreenId;
  activeFocusTaskId: string | null;
  activeRestSession: ActiveRestSession | null;
  habitFocusRequested: boolean;
  isCommandPaletteOpen: boolean;
  isSettingsOpen: boolean;
  guideStep: number | null;
  assistant: { skill?: AssistantSkillContext; prompt?: string } | null;
  fimbulwinterPreview: boolean;
  notice: { id: string; text: string; kind: 'message' | 'xp' | 'level' } | null;
  skillLevelUps: SkillLevelUp[];
  pendingCrownFocus: CrownFocusTarget | null;

  // Навигация и модалки
  setActiveScreen: (screen: ScreenId) => void;
  setActiveFocusTask: (taskId: string | null) => void;
  openRestTimer: (activityId?: RestActivityId, minutes?: number) => void;
  closeRestTimer: () => void;
  openHabitFocus: () => void;
  focusCrownNode: (focus: CrownFocusTarget | null) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setSettingsOpen: (open: boolean) => void;
  openGuide: (step?: number) => void;
  closeGuide: () => void;
  setFimbulwinterPreview: (active: boolean) => void;
  openAssistant: (skill?: AssistantSkillContext, prompt?: string) => void;
  closeAssistant: () => void;
  showNotice: (text: string, kind?: 'message' | 'xp' | 'level') => void;
  clearNotice: (id: string) => void;
  setTheme: (theme: Theme) => void;
  setHiddenNavScreens: (screens: ScreenId[]) => void;
  toggleNavScreenVisibility: (screen: ScreenId) => void;
  renameProfile: (name: string) => void;
  pinActivity: (id: SphereId | null) => void;

  // Сферы жизни
  addSphere: (sphere: Omit<LifeSphere, 'id'>) => void;
  updateSphere: (id: SphereId, patch: Partial<Omit<LifeSphere, 'id'>>) => void;
  deleteSphere: (id: SphereId) => void;

  // Навыки
  addSkill: (input: { name: string; sphereId: SphereId; description: string; icon?: string; id?: string }) => Skill;
  saveSkill: (input: SkillEdit, target?: SkillTarget) => { ok: true; skill: Skill } | { ok: false; error: string };
  setSkillArchived: (target: SkillTarget, archived: boolean) => ActionResult;
  deleteSkill: (target: SkillTarget) => ActionResult;
  addCrownWorld: (id: WorldId) => boolean;
  removeCrownWorld: (id: WorldId) => boolean;
  saveCrownWorld: (id: WorldId, edit: CrownWorldEdit) => ActionResult;
  logSkillPractice: (skillId: string, xpGained: number, source: string, date?: string) => void;

  // Задачи и таймлайн
  addTask: (input: TaskDraft, queueReviewed?: boolean, linkedSkill?: SkillDraft) => { ok: true; task: TaskBlock; shiftedCount?: number; unscheduledCount?: number } | { ok: false; error: string };
  deleteTask: (id: string) => void;
  toggleTaskComplete: (id: string) => void;
  logFocusSession: (id: string, seconds: number) => void;
  scheduleTask: (id: string, date: string, startTime?: string, placement?: 'day' | 'backlog', durationMinutes?: number) => ActionResult;
  editTask: (id: string, input: TaskDraft, queueReviewed?: boolean) => ActionResult;
  toggleBigThree: (id: string) => void;
  deferOverdueTasksToBacklog: (today: string) => number;

  // Нидавеллир (Комплексные планы)
  saveForgePlan: (draft: ForgePlanDraft, id?: string) => ActionResult & { planId?: string };
  createForgePlanFromTemplate: (templateId: string) => string | null;
  deleteForgePlan: (planId: string) => void;
  restoreDefaultForgePlan: () => string;
  addForgeStage: (planId: string, title: string, subtitle?: string) => ActionResult;
  updateForgeStage: (planId: string, stageId: string, patch: { title: string; subtitle?: string }) => ActionResult;
  deleteForgeStage: (planId: string, stageId: string) => ActionResult;
  saveForgeStep: (planId: string, stageId: string, draft: ForgeStepDraft, stepId?: string, moveToStageId?: string) => ActionResult & { stepId?: string };
  deleteForgeStep: (planId: string, stageId: string, stepId: string) => void;
  toggleForgeStepComplete: (planId: string, stageId: string, stepId: string) => void;
  scheduleForgeStepSlots: (
    planId: string,
    stageId: string,
    stepId: string,
    slots: ForgeSlotInput[],
  ) => { ok: true; created: TaskBlock[]; shiftedCount: number; unscheduledCount: number } | { ok: false; error: string };
  toggleForgeResourceStudied: (planId: string, resourceId: string) => void;
  saveForgeResource: (planId: string, draft: ForgeResourceDraft, resourceId?: string) => ActionResult;
  deleteForgeResource: (planId: string, resourceId: string) => void;
  addForgePlaybookItem: (planId: string, sectionId: string, item: { heading: string; body: string; bullets?: string[] }) => ActionResult;

  // Привычки, оковы и чек-ины
  saveHabit: (input: { title: string; sphereId: SphereId; plan: HabitPlan; active: boolean; skillId?: string | null }, id?: string) => ActionResult;
  pauseHabit: (id: string) => void;
  deleteHabit: (id: string) => ActionResult;
  recordHabit: (id: string, date: string, mark: HabitMark | null) => void;
  saveChain: (input: HabitChainDraft, id?: string) => ActionResult & { chainId?: string };
  deleteChain: (id: string) => void;
  recordUrgeResisted: (id: string, excuse: string, usedTimer: boolean) => boolean;
  recordChainSlip: (id: string, trigger: string, nextStep?: string) => void;
  upsertCheckIn: (checkIn: DailyCheckIn) => void;
  closeDay: (date: string, decisions: Record<string, OpenLoopDecision>, win: string, nextStep: string) => ActionResult;
  editDayReflection: (date: string, win: string, nextStep: string) => void;

  // Рефлексия недели
  updateWeeklyReview: (weekStart: string, patch: Partial<Omit<WeeklyReviewData, 'weekStart'>>) => void;

  // Управление данными (бэкап, сброс, чистый старт)
  resetToDemoData: () => void;
  clearAllData: () => void;
  exportBackupJson: () => string;
  importBackupJson: (rawJson: string) => { ok: boolean; error?: string };
}

export const useApexStore = create<ApexState>()(
  persist<ApexState, [], [], WorkspaceData>(
    (set, get) => ({
      ...createEmptyWorkspace(),

      activeScreen: 'dashboard',
      activeFocusTaskId: null,
      activeRestSession: null,
      habitFocusRequested: false,
      isCommandPaletteOpen: false,
      isSettingsOpen: false,
      guideStep: null,
      assistant: null,
      fimbulwinterPreview: false,
      notice: null,
      skillLevelUps: [],
      pendingCrownFocus: null,

      setActiveScreen: (screen) => set({ activeScreen: screen, habitFocusRequested: false }),
      setActiveFocusTask: (taskId) => set(taskId ? { activeFocusTaskId: taskId, activeRestSession: null } : { activeFocusTaskId: null }),
      openRestTimer: (activityId = 'nsdr', minutes) => set({ activeFocusTaskId: null, activeRestSession: { activityId, minutes } }),
      closeRestTimer: () => set({ activeRestSession: null }),
      openHabitFocus: () => set({ activeScreen: 'habits', habitFocusRequested: true }),
      focusCrownNode: (focus) => set(focus ? { pendingCrownFocus: focus, activeScreen: 'skills', habitFocusRequested: false } : { pendingCrownFocus: null }),
      setCommandPaletteOpen: (open) => set({ isCommandPaletteOpen: open }),
      setSettingsOpen: (open) => set({ isSettingsOpen: open }),
      openGuide: (step = 0) => set({ guideStep: Math.max(0, Math.min(7, Math.trunc(step))) }),
      closeGuide: () => set({ guideStep: null }),
      setFimbulwinterPreview: (active) => set({ fimbulwinterPreview: active }),
      openAssistant: (skill, prompt) => set({ assistant: { skill, prompt } }),
      closeAssistant: () => set({ assistant: null }),

      showNotice: (text, kind = 'message') => set({ notice: { id: uid('notice'), text, kind } }),
      clearNotice: (id) => set((state) => state.notice?.id === id ? { notice: null } : state),
      setTheme: (theme) => set({ theme }),
      setHiddenNavScreens: (screens) =>
        set((state) => {
          const hiddenNavScreens = normalizeHiddenNavScreens(screens);
          return {
            hiddenNavScreens,
            activeScreen: hiddenNavScreens.includes(state.activeScreen) ? 'dashboard' : state.activeScreen,
          };
        }),
      toggleNavScreenVisibility: (screen) =>
        set((state) => {
          if (screen === 'dashboard') return state;
          const isHidden = state.hiddenNavScreens.includes(screen);
          const next = isHidden
            ? state.hiddenNavScreens.filter((id) => id !== screen)
            : [...state.hiddenNavScreens, screen];
          const hiddenNavScreens = normalizeHiddenNavScreens(next);
          return {
            hiddenNavScreens,
            activeScreen: hiddenNavScreens.includes(state.activeScreen) ? 'dashboard' : state.activeScreen,
          };
        }),
      renameProfile: (name) => set((state) => ({ profile: { ...state.profile, name: name.trim().slice(0, 64) || state.profile.name } })),
      pinActivity: (id) => set((state) => ({ pinnedActivityId: state.spheres.find((sphere) => sphere.id === id)?.id ?? null })),

      addSphere: (sphereInput) => {
        const id = uid('sphere') as SphereId;
        set((state) => ({
          spheres: [...state.spheres, { ...sphereInput, id }],
        }));
      },

      updateSphere: (id, patch) => {
        set((state) => ({
          spheres: state.spheres.map((s) => (s.id === id ? { ...s, ...patch } : s)),
        }));
      },

      deleteSphere: (id) => {
        set((state) => {
          if (state.spheres.length <= 1) return state;
          const fallbackSphere = state.spheres.find((s) => s.id !== id)?.id || 'personal';
          return {
            spheres: state.spheres.filter((s) => s.id !== id),
            pinnedActivityId: state.pinnedActivityId === id ? null : state.pinnedActivityId,
            skills: state.skills.map((sk) => (sk.sphereId === id ? { ...sk, sphereId: fallbackSphere } : sk)),
            tasks: state.tasks.map((t) => (t.sphereId === id ? { ...t, sphereId: fallbackSphere } : t)),
            habits: state.habits.map((h) => (h.sphereId === id ? { ...h, sphereId: fallbackSphere } : h)),
            chains: state.chains.map((c) => (c.sphereId === id ? { ...c, sphereId: fallbackSphere } : c)),
            forgePlans: state.forgePlans.map((plan) => ({
              ...plan,
              defaultSphereId: plan.defaultSphereId === id ? fallbackSphere : plan.defaultSphereId,
              stages: plan.stages.map((stage) => ({
                ...stage,
                steps: stage.steps.map((step) => (step.sphereId === id ? { ...step, sphereId: fallbackSphere } : step)),
              })),
            })),
          };
        });
      },

      addSkill: (input) => {
        const existing = input.id ? get().skills.find((skill) => skill.id === input.id) : undefined;
        if (existing) return existing;
        const newSkill = createSkillRecord(input);
        set((state) => ({
          skills: [...state.skills, newSkill],
        }));
        return newSkill;
      },

      saveSkill: (input, target) => {
        const state = get();
        const { worlds, node, current, template, skill } = resolveSkillTarget(state, target);
        if (target && !skill) return { ok: false, error: 'Навык больше не найден.' };
        const name = input.name.trim();
        if (!name || name.length > 80 || !state.spheres.some((sphere) => sphere.id === input.sphereId)) return { ok: false, error: 'Укажите название (до 80 символов) и сферу.' };
        if (!Number.isInteger(input.practiceMinutes) || input.practiceMinutes < 5 || input.practiceMinutes > 480) return { ok: false, error: 'Длительность сессии — от 5 до 480 минут.' };
        if (input.crownBranchId !== null && !worlds.some((world) => world.branches.some((branch) => branch.id === input.crownBranchId))) return { ok: false, error: 'Выберите существующую ветвь.' };
        const requirement = input.crownBranchId && input.requiresNodeId ? findCrownNode(worlds, input.requiresNodeId) : undefined;
        const nodeId = template?.leaf.id ?? node?.leaf.id ?? skill?.id;
        if (input.crownBranchId && input.requiresNodeId && (!requirement || (nodeId && createsCrownCycle(worlds, nodeId, requirement.leaf.id)))) return { ok: false, error: 'Выберите доступное условие без круговой связи между навыками.' };
        const details = { name, sphereId: input.sphereId, description: input.description.trim().slice(0, 600), icon: input.icon || 'Sparkles' };
        const saved: Skill = {
          ...(skill ?? createSkillRecord(details)), ...details, practiceMinutes: input.practiceMinutes,
          crownNodeId: template?.leaf.id, crownBranchId: input.crownBranchId, requiresNodeId: requirement?.leaf.id ?? null,
        };
        set({ skills: current ? state.skills.map((item) => item.id === current.id ? saved : item) : [...state.skills, saved] });
        return { ok: true, skill: saved };
      },

      setSkillArchived: (target, archived) => {
        const state = get();
        const { skill, current, node, template } = resolveSkillTarget(state, target);
        if (!skill) return { ok: false, error: 'Навык больше не найден.' };
        const saved = { ...skill, archived, crownNodeId: template?.leaf.id, practiceMinutes: skill.practiceMinutes ?? node?.leaf.minutes };
        set({
          skills: current ? state.skills.map((item) => item.id === current.id ? saved : item) : [...state.skills, saved],
          skillLevelUps: archived ? state.skillLevelUps.filter((event) => event.skillId !== saved.id) : state.skillLevelUps,
        });
        return { ok: true };
      },

      deleteSkill: (target) => {
        const state = get();
        const { current, node, template } = resolveSkillTarget(state, target);
        if (!current && !node) return { ok: false, error: 'Навык больше не найден.' };

        // Older archives could be linked by name without storing the template ID.
        const restoredNode = !template && current?.archived && current.crownBranchId === undefined
          ? findCrownNode(buildCrownWorlds(state.skills.map((skill) => skill === current ? { ...skill, archived: false } : skill), state.crownLayout), current.id)
          : undefined;
        const builtIn = template ?? findCrownTemplate(restoredNode?.leaf.id);
        const remaining = state.skills.filter((skill) => skill !== current);
        const ids = new Set([current?.id, node?.leaf.id, builtIn?.leaf.id, builtIn?.leaf.existingId]
          .filter((id): id is string => Boolean(id) && !remaining.some((skill) => skill.id === id)));
        let crownLayout = state.crownLayout;
        if (builtIn) {
          const { world, leaf } = builtIn;
          const saved = crownLayout[world.id] ?? { title: world.title, subtitle: world.subtitle, branches: world.branches.map(({ id, title }) => ({ id, title })) };
          crownLayout = { ...crownLayout, [world.id]: { ...saved, hiddenNodes: [...new Set([...(saved.hiddenNodes ?? []), leaf.id])] } };
        }

        // The profile keeps credited XP until the original activity is unchecked.
        const detachedSkillXp = { ...state.detachedSkillXp };
        for (const { sourceId, xpGained } of current?.history ?? []) {
          if (sourceId && isActivityXpSource(sourceId)) detachedSkillXp[sourceId] = xpGained;
        }
        set({
          crownLayout, detachedSkillXp,
          skills: remaining.map((skill) => skill.requiresNodeId && ids.has(skill.requiresNodeId) ? { ...skill, requiresNodeId: null } : skill),
          tasks: state.tasks.map((task) => task.skillId && ids.has(task.skillId) ? { ...task, skillId: undefined } : task),
          habits: state.habits.map((habit) => habit.skillId && ids.has(habit.skillId) ? { ...habit, skillId: undefined } : habit),
          forgePlans: state.forgePlans.map((plan) => ({
            ...plan,
            resources: plan.resources.map((res) => (res.skillId && ids.has(res.skillId) ? { ...res, skillId: undefined } : res)),
            stages: plan.stages.map((stage) => ({
              ...stage,
              steps: stage.steps.map((step) => (step.skillId && ids.has(step.skillId) ? { ...step, skillId: undefined } : step)),
            })),
          })),
          skillLevelUps: state.skillLevelUps.filter((event) => !ids.has(event.skillId)),
        });
        return { ok: true };
      },

      addCrownWorld: (id) => {
        const layout = get().crownLayout;
        const world = CROWN_WORLD_TEMPLATES.find((item) => item.id === id);
        if (!world || getActiveCrownWorldTemplates(layout).includes(world)) return false;
        const { [id]: previous, ...crownLayout } = layout;
        const { title, subtitle } = world;
        const branches = world.branches.map(({ id, title }) => ({ id, title }));
        set({ crownLayout: { ...crownLayout, [id]: { title, subtitle, branches, hiddenNodes: previous?.hiddenNodes } } });
        return true;
      },

      removeCrownWorld: (id) => {
        const state = get();
        // Find implicit template matches for archived skills as well as active skills.
        const worlds = buildCrownWorlds(state.skills.map((skill) => skill.archived ? { ...skill, archived: false } : skill), state.crownLayout);
        const world = worlds.find((item) => item.id === id);
        if (!world) return false;
        const branchIds = new Set(world.branches.map((branch) => branch.id));
        const nodeIds = new Map(world.branches.flatMap((branch) => branch.leaves.map((leaf) => [leaf.existingId ?? leaf.id, leaf.id] as const)));
        const skills = state.skills.map((skill) => {
          if (skill.crownBranchId !== undefined) {
            return skill.crownBranchId && branchIds.has(skill.crownBranchId) ? { ...skill, crownBranchId: null } : skill;
          }
          const nodeId = nodeIds.get(skill.id);
          return nodeId ? { ...skill, crownBranchId: null, crownNodeId: skill.crownNodeId ?? nodeId } : skill;
        });
        set({
          skills,
          crownLayout: { ...state.crownLayout, [id]: { removed: true, hiddenNodes: state.crownLayout[id]?.hiddenNodes } },
        });
        return true;
      },

      saveCrownWorld: (id, edit) => {
        const state = get();
        const world = getActiveCrownWorldTemplates(state.crownLayout).find((item) => item.id === id);
        const saved = state.crownLayout[id];
        if (!world || saved?.removed) return { ok: false, error: 'Мир не найден.' };
        const title = edit.title.trim();
        const subtitle = edit.subtitle.trim();
        if (!title || !subtitle || title.length > 36 || subtitle.length > 90) return { ok: false, error: 'Укажите название (до 36 символов) и описание мира (до 90).' };
        const current = saved?.branches ?? world.branches;
        const branches = edit.branches.map((branch) => ({ id: branch.id || uid('branch'), title: branch.title.trim() }));
        const branchIds = new Set(branches.map((branch) => branch.id));
        if (branches.length > CROWN_BRANCH_LIMIT || branches.length !== branchIds.size || branches.some((branch) => !branch.title || branch.title.length > 40)
          || edit.branches.some((branch) => branch.id && !current.some((previous) => previous.id === branch.id))) return { ok: false, error: 'Укажите названия ветвей (до 40 символов). Можно иметь до 18 ветвей в мире.' };
        if (world.branches.some((branch) => !branchIds.has(branch.id))) return { ok: false, error: 'Существующие ветви можно переименовать, но не удалить.' };
        if (current.some((branch) => !branchIds.has(branch.id) && state.skills.some((skill) => skill.crownBranchId === branch.id))) return { ok: false, error: 'Сначала перенесите навыки из удаляемой ветви. Проверьте и архив.' };
        set({ crownLayout: { ...state.crownLayout, [id]: { ...saved, title, subtitle, branches } } });
        return { ok: true };
      },

      logSkillPractice: (skillId, xpGained, source, date = getTodayISO()) => {
        if (!Number.isFinite(xpGained)) return;
        const amount = Math.min(1000, Math.max(1, Math.round(xpGained)));
        const state = get();
        const targetSkill = state.skills.find((s) => s.id === skillId);
        if (!targetSkill || targetSkill.archived) return;
        const worlds = buildCrownWorlds(state.skills, state.crownLayout);
        const node = findCrownNode(worlds, skillId);
        if (node && crownPrerequisite(worlds, node.leaf, state.skills)) return;

        const updatedSkill = applyXpToSkill(
          targetSkill,
          amount,
          source.trim() || 'Практика',
          date,
        );

        set((s) => ({
          ...trackSkillProgress(s, s.skills.map((sk) => (sk.id === skillId ? updatedSkill : sk))),
          profile: applyXpToProfile(s.profile, amount),
        }));

        const leveled = updatedSkill.level > targetSkill.level;
        get().showNotice(leveled ? `${targetSkill.name} · уровень ${updatedSkill.level}` : `+${amount} XP · ${targetSkill.name}`, leveled ? 'level' : 'xp');
      },

      addTask: (input, queueReviewed = false, linkedSkill) => {
        const state = get();
        const today = getTodayISO();
        if (!input.title.trim() || !state.spheres.some((sphere) => sphere.id === input.sphereId) || !isEffort(input.energy)) return { ok: false, error: 'Укажите название, сферу и усилие.' };
        const startTime = input.placement === 'day' ? input.startTime || undefined : undefined;
        let baseTasks = state.tasks;
        let shiftedCount = 0;
        let unscheduledCount = 0;
        if (input.placement === 'day' && startTime) {
          const flex = resolveFlexibleDaySchedule(state.tasks, input.date, { startTime, durationMinutes: input.durationMinutes });
          if (!flex.ok) return flex;
          baseTasks = applyFlexibleShift(state.tasks, flex.shifted);
          shiftedCount = flex.shiftedCount;
          unscheduledCount = flex.unscheduledCount;
        } else {
          const error = taskTimeError(state.tasks, input.date, undefined, input.durationMinutes);
          if (error) return { ok: false, error };
        }
        if (input.placement === 'day' && (input.date < today || state.reflections[input.date])) return { ok: false, error: 'Выберите открытый день или сохраните задачу в списке на потом.' };
        if (input.placement === 'backlog' && !queueReviewed && state.tasks.filter((task) => isInQueue(task, today)).length >= BACKLOG_REVIEW_AT) return { ok: false, error: 'Список на потом уже большой. Проверьте его перед сохранением.' };
        if (input.placement === 'day' && input.isBigThree && !hasPrioritySpace(baseTasks, input.date)) return { ok: false, error: priorityError };
        const target = linkedSkill ? state.skills.find((skill) => skill.id === linkedSkill.id) : undefined;
        if (linkedSkill && (target ?? linkedSkill).sphereId !== input.sphereId) return { ok: false, error: 'Сфера навыка изменилась. Откройте форму ещё раз.' };
        const newTask: TaskBlock = {
          ...input,
          skillId: linkedSkill?.id ?? input.skillId,
          title: input.title.trim(),
          id: uid('task'),
          startTime,
          isBigThree: input.placement === 'day' && input.isBigThree,
          isCompleted: false,
          xpReward: Math.max(5, Math.round(input.durationMinutes / 5) * 5),
        };
        set({
          tasks: [...baseTasks, newTask],
          skills: linkedSkill && !target ? [...state.skills, createSkillRecord(linkedSkill)] : state.skills,
        });
        return { ok: true, task: newTask, shiftedCount, unscheduledCount };
      },

      deleteTask: (id) => {
        set((state) => ({
          tasks: state.tasks.filter((t) => t.id !== id),
          detachedSkillXp: forgetDetachedXp(state.detachedSkillXp, `task:${id}`),
          activeFocusTaskId: state.activeFocusTaskId === id ? null : state.activeFocusTaskId,
        }));
      },

      toggleTaskComplete: (id) => {
        const state = get();
        const task = state.tasks.find((t) => t.id === id);
        if (!task) return;

        const nextCompleted = !task.isCompleted;
        const date = getTodayISO();
        if (nextCompleted && task.date > date && task.placement !== 'backlog') return get().showNotice('Сначала перенесите задачу на сегодня.');
        const resolved = nextCompleted
          ? ensureLinkedSkill(state, task.skillId, task.sphereId)
          : {
              skill: state.skills.find((sk) => sk.id === task.skillId)
                || state.skills.find((sk) => !sk.archived && sk.sphereId === task.sphereId),
              skills: state.skills,
            };
        const skill = resolved.skill;
        const baseSkills = resolved.skills;
        const sourceId = `task:${task.id}`;
        const priorReward = baseSkills.flatMap((item) => item.history).find((entry) => entry.sourceId === sourceId)?.xpGained
          ?? state.detachedSkillXp[sourceId] ?? (!skill && !task.forgeLink && task.completedOn ? task.xpReward : 0);
        const delta = nextCompleted ? task.xpReward : -priorReward;
        let skills = baseSkills.map((item) => {
          if (!delta || (nextCompleted ? item.id !== skill?.id : !item.history.some((entry) => entry.sourceId === sourceId))) return item;
          return applyXpToSkill(item, delta, `Задача: ${task.title}`, date, sourceId);
        });
        let detachedSkillXp = forgetDetachedXp(state.detachedSkillXp, sourceId);
        let totalProfileDelta = delta;

        const updatedTasks = state.tasks.map((item) =>
          item.id === id ? { ...item, isCompleted: nextCompleted, completedOn: nextCompleted ? date : undefined } : item,
        );

        let forgePlans = state.forgePlans;
        let syncedStepName: string | undefined;

        if (task.forgeLink) {
          const { planId, stageId, stepId } = task.forgeLink;
          const plan = state.forgePlans.find((p) => p.id === planId);
          const stage = plan?.stages.find((st) => st.id === stageId);
          const step = stage?.steps.find((sp) => sp.id === stepId);
          if (plan && stage && step) {
            const linkedTasks = updatedTasks.filter(
              (item) => item.forgeLink?.planId === planId && item.forgeLink.stepId === stepId,
            );
            const forgeSourceId = `forge:${planId}:${stepId}`;

            if (nextCompleted && linkedTasks.length > 0 && linkedTasks.every((item) => item.isCompleted) && !step.isCompleted) {
              const totalSlotsXp = linkedTasks.reduce(
                (sum, item) => sum + getCreditedXp(skills, detachedSkillXp, `task:${item.id}`),
                0,
              );
              const topUp = Math.max(0, step.xpReward - totalSlotsXp);
              if (topUp > 0) {
                const stepSkillRes = ensureLinkedSkill({ ...state, skills }, step.skillId, step.sphereId);
                skills = stepSkillRes.skills.map((item) =>
                  item.id === stepSkillRes.skill?.id
                    ? applyXpToSkill(item, topUp, `Кузница: ${step.title}`, date, forgeSourceId)
                    : item,
                );
                totalProfileDelta += topUp;
              }
              syncedStepName = step.title;
              forgePlans = state.forgePlans.map((p) =>
                p.id !== planId ? p : {
                  ...p,
                  stages: p.stages.map((st) =>
                    st.id !== stageId ? st : {
                      ...st,
                      steps: st.steps.map((sp) =>
                        sp.id === stepId ? { ...sp, isCompleted: true, completedOn: date } : sp,
                      ),
                    },
                  ),
                },
              );
            } else if (!nextCompleted && step.isCompleted) {
              const rb = rollbackSourceXp(skills, detachedSkillXp, forgeSourceId, date, `Кузница: ${step.title}`);
              skills = rb.skills;
              detachedSkillXp = rb.detachedSkillXp;
              totalProfileDelta -= rb.rolledBackXp;
              forgePlans = state.forgePlans.map((p) =>
                p.id !== planId ? p : {
                  ...p,
                  stages: p.stages.map((st) =>
                    st.id !== stageId ? st : {
                      ...st,
                      steps: st.steps.map((sp) =>
                        sp.id === stepId ? { ...sp, isCompleted: false, completedOn: undefined } : sp,
                      ),
                    },
                  ),
                },
              );
            }
          }
        }

        set((s) => ({
          tasks: updatedTasks,
          forgePlans,
          detachedSkillXp,
          ...trackSkillProgress(s, skills),
          profile: applyXpToProfile(s.profile, totalProfileDelta),
        }));
        if (totalProfileDelta > 0 && nextCompleted) {
          const newLevel = get().skills.find((item) => item.id === skill?.id)?.level;
          const leveled = skill && newLevel !== undefined && newLevel > skill.level;
          const profileLevel = get().profile.level;
          const profileLeveled = profileLevel > state.profile.level;
          get().showNotice(
            leveled && skill
              ? `${skill.name} · уровень ${newLevel}`
              : profileLeveled
                ? `Профиль · уровень ${profileLevel}`
                : syncedStepName
                  ? `+${totalProfileDelta} XP · шаг «${syncedStepName}» закрыт`
                  : `+${totalProfileDelta} XP · ${skill ? skill.name : 'задача выполнена'}`,
            leveled || profileLeveled ? 'level' : 'xp',
          );
        }
      },

      logFocusSession: (id, seconds) => {
        if (!Number.isFinite(seconds) || seconds < 1) return;
        const date = getTodayISO();
        const wholeSeconds = Math.floor(seconds);
        const state = get();
        const task = state.tasks.find((item) => item.id === id);
        if (!task) return;
        const updatedTasks = state.tasks.map((item) => item.id === id ? {
          ...item, focusSessions: [...(item.focusSessions ?? []), { date, seconds: wholeSeconds }],
        } : item);

        if (wholeSeconds < 60) {
          set({ tasks: updatedTasks });
          return;
        }

        const focusXp = Math.min(100, Math.max(5, Math.round(wholeSeconds / 60)));
        const { skill, skills: baseSkills } = ensureLinkedSkill(state, task.skillId, task.sphereId);
        const worlds = buildCrownWorlds(baseSkills, state.crownLayout);
        const node = skill ? findCrownNode(worlds, skill.id) : undefined;
        const unlockedSkill = skill && !skill.archived && !(node && crownPrerequisite(worlds, node.leaf, baseSkills)) ? skill : undefined;
        const sourceId = `focus:${id}:${Date.now()}`;
        const skills = unlockedSkill
          ? baseSkills.map((item) => item.id === unlockedSkill.id ? applyXpToSkill(item, focusXp, `Фокус: ${task.title}`, date, sourceId) : item)
          : baseSkills;

        set((s) => ({
          tasks: updatedTasks,
          ...trackSkillProgress(s, skills),
          profile: applyXpToProfile(s.profile, focusXp),
        }));

        const afterSkill = unlockedSkill ? get().skills.find((item) => item.id === unlockedSkill.id) : undefined;
        const leveled = Boolean(unlockedSkill && afterSkill && afterSkill.level > unlockedSkill.level);
        const profileLeveled = get().profile.level > state.profile.level;
        get().showNotice(
          leveled && afterSkill ? `${afterSkill.name} · уровень ${afterSkill.level}` : profileLeveled ? `Профиль · уровень ${get().profile.level}` : `+${focusXp} XP · ${unlockedSkill ? unlockedSkill.name : 'фокус-сессия'}`,
          leveled || profileLeveled ? 'level' : 'xp',
        );
      },

      scheduleTask: (id, date, startTime, placement = 'day', durationMinutes) => {
        const state = get();
        const task = state.tasks.find((item) => item.id === id);
        if (!task || task.isCompleted) return { ok: false, error: 'Только незавершённые задачи можно перенести.' };
        const today = getTodayISO();
        if (!isDay(date) || (placement === 'day' && (date < today || state.reflections[date]))) return { ok: false, error: 'Выберите открытый день.' };
        const duration = durationMinutes ?? task.durationMinutes;
        let baseTasks = state.tasks;
        let shiftedCount = 0;
        let unscheduledCount = 0;
        if (placement === 'day' && startTime) {
          const flex = resolveFlexibleDaySchedule(state.tasks, date, { id, startTime, durationMinutes: duration });
          if (!flex.ok) return flex;
          baseTasks = applyFlexibleShift(state.tasks, flex.shifted);
          shiftedCount = flex.shiftedCount;
          unscheduledCount = flex.unscheduledCount;
        } else {
          const error = taskTimeError(state.tasks, date, undefined, duration, id);
          if (error) return { ok: false, error };
        }
        const moved = moveTask(task, placement === 'day' ? date : task.date, placement, startTime || undefined, task.date < today);
        if (moved.isBigThree && !hasPrioritySpace(baseTasks, moved.date, id)) return { ok: false, error: priorityError };
        set({ tasks: baseTasks.map((item) => item.id === id ? { ...moved, durationMinutes: duration } : item) });
        return { ok: true, shiftedCount, unscheduledCount };
      },

      editTask: (id, input, queueReviewed = false) => {
        const state = get();
        const task = state.tasks.find((item) => item.id === id);
        const title = input.title.trim();
        const today = getTodayISO();
        if (!task || !title || title.length > 140) return { ok: false, error: 'Укажите название задачи (до 140 символов).' };
        if (task.isCompleted) {
          set({ tasks: state.tasks.map((item) => item.id === id ? { ...item, title } : item) });
          return { ok: true };
        }
        const selectedSkill = input.skillId ? state.skills.find((skill) => skill.id === input.skillId) : undefined;
        if (!state.spheres.some((sphere) => sphere.id === input.sphereId) || !isEffort(input.energy)
          || (input.skillId && (!selectedSkill || (input.skillId !== task.skillId && selectedSkill.archived)))) return { ok: false, error: 'Проверьте сферу, нагрузку и выбранный навык.' };
        if (input.placement === 'day' && (input.date < today || state.reflections[input.date])) return { ok: false, error: 'Выберите открытый день.' };
        const start = input.placement === 'day' ? input.startTime || undefined : undefined;
        let baseTasks = state.tasks;
        let shiftedCount = 0;
        let unscheduledCount = 0;
        if (input.placement === 'day' && start) {
          const flex = resolveFlexibleDaySchedule(state.tasks, input.date, { id, startTime: start, durationMinutes: input.durationMinutes });
          if (!flex.ok) return flex;
          baseTasks = applyFlexibleShift(state.tasks, flex.shifted);
          shiftedCount = flex.shiftedCount;
          unscheduledCount = flex.unscheduledCount;
        } else {
          const error = taskTimeError(state.tasks, input.date, undefined, input.durationMinutes, id);
          if (error) return { ok: false, error };
        }
        if (input.placement === 'day' && input.isBigThree && !hasPrioritySpace(baseTasks, input.date, id)) return { ok: false, error: priorityError };
        if (input.placement === 'backlog' && !isInQueue(task, today) && !queueReviewed && state.tasks.filter((item) => isInQueue(item, today)).length >= BACKLOG_REVIEW_AT) return { ok: false, error: 'Проверьте список на потом перед сохранением.' };
        const moved = moveTask(task, input.placement === 'day' ? input.date : task.date, input.placement, start, task.date < today);
        const saved = { ...moved, title, sphereId: input.sphereId, skillId: input.skillId, energy: input.energy, durationMinutes: input.durationMinutes, isBigThree: input.placement === 'day' && input.isBigThree };
        set({ tasks: baseTasks.map((item) => item.id === id ? saved : item) });
        return { ok: true, shiftedCount, unscheduledCount };
      },

      toggleBigThree: (id) => {
        const state = get();
        const task = state.tasks.find((item) => item.id === id);
        if (!task) return;
        const today = getTodayISO();
        const date = isInQueue(task, today) ? today : task.date;
        if (!task.isBigThree && (state.reflections[date] || date < today)) return state.showNotice('Этот день уже закрыт.');
        if (!task.isBigThree && !hasPrioritySpace(state.tasks, date, id)) return state.showNotice(priorityError);
        const next = task.isBigThree ? { ...task, isBigThree: false } : {
          ...moveTask(task, date, 'day', task.date === date ? task.startTime : undefined, task.date < today), isBigThree: true,
        };
        set({ tasks: state.tasks.map((item) => item.id === id ? next : item) });
      },

      deferOverdueTasksToBacklog: (today) => {
        const state = get();
        let moved = 0;
        const nextTasks = state.tasks.map((task) => {
          if (task.isCompleted || getTaskPlacement(task) !== 'day' || task.date >= today) return task;
          moved += 1;
          return { ...moveTask(task, task.date, 'backlog', undefined, true), isBigThree: false };
        });
        if (moved > 0) set({ tasks: nextTasks });
        return moved;
      },

      saveForgePlan: (draft, id) => {
        const state = get();
        const title = draft.title.trim().slice(0, 140);
        const subtitle = draft.subtitle.trim().slice(0, 500);
        const artifactName = draft.artifactName.trim().slice(0, 160) || title;
        if (!title) return { ok: false, error: 'Укажите название плана.' };
        if (!state.spheres.some((sphere) => sphere.id === draft.defaultSphereId)) {
          return { ok: false, error: 'Выберите существующую сферу.' };
        }
        const weekdayMinutes = Math.max(15, Math.min(720, Math.round(draft.weekdayMinutes || 120)));
        const weekendMinutes = Math.max(15, Math.min(720, Math.round(draft.weekendMinutes || 180)));
        const weeklyHoursLabel = draft.weeklyHoursLabel?.trim().slice(0, 80)
          || `~${Math.round((weekdayMinutes * 5 + weekendMinutes * 2) / 60)} ч/нед`;
        const startDate = draft.startDate && isDay(draft.startDate) ? draft.startDate : undefined;

        const existing = id ? state.forgePlans.find((plan) => plan.id === id) : undefined;
        if (id && !existing) return { ok: false, error: 'План больше не найден.' };

        if (existing) {
          const updated: ForgePlan = {
            ...existing,
            title,
            subtitle,
            artifactName,
            defaultSphereId: draft.defaultSphereId,
            startDate,
            cadence: { weekdayMinutes, weekendMinutes, weeklyHoursLabel },
          };
          set({ forgePlans: state.forgePlans.map((p) => (p.id === id ? updated : p)) });
          return { ok: true, planId: updated.id };
        }

        const stages = (draft.initialStages?.length
          ? draft.initialStages
          : [{ title: 'Этап 1: Фундамент', subtitle: 'Теория и базовый каркас' }]
        )
          .filter((stage) => stage.title.trim())
          .map((stage, index) => ({
            id: uid('stage'),
            weekNumber: index + 1,
            title: stage.title.trim().slice(0, 140),
            subtitle: stage.subtitle?.trim().slice(0, 200) || undefined,
            steps: [],
          }));

        const created: ForgePlan = {
          id: uid('forge'),
          title,
          subtitle,
          artifactName,
          cadence: { weekdayMinutes, weekendMinutes, weeklyHoursLabel },
          defaultSphereId: draft.defaultSphereId,
          startDate,
          stages: stages.length ? stages : [{ id: uid('stage'), weekNumber: 1, title: 'Этап 1', steps: [] }],
          resources: [],
          playbooks: [],
          archived: false,
          createdAt: new Date().toISOString(),
        };
        set({ forgePlans: [...state.forgePlans, created] });
        return { ok: true, planId: created.id };
      },

      createForgePlanFromTemplate: (templateId) => {
        const template = FORGE_PLAN_TEMPLATES.find((item) => item.id === templateId);
        if (!template) return null;
        const state = get();
        const built = template.build(new Date().toISOString());
        const alreadyExists = state.forgePlans.some((plan) => plan.id === built.id);
        const plan: ForgePlan = alreadyExists ? { ...built, id: uid('forge') } : built;

        let skills = state.skills;
        if (template.requiresTechSkills) {
          const existingIds = new Set(skills.map((skill) => skill.id));
          const missing = createForgeTechnicalSkills().filter((skill) => !existingIds.has(skill.id));
          if (missing.length) skills = [...skills, ...missing];
        }

        const sphereIds = new Set(state.spheres.map((sphere) => sphere.id));
        const fallbackSphere = state.spheres[0]?.id ?? 'university';
        const sanitized: ForgePlan = {
          ...plan,
          defaultSphereId: sphereIds.has(plan.defaultSphereId) ? plan.defaultSphereId : fallbackSphere,
          stages: plan.stages.map((stage) => ({
            ...stage,
            steps: stage.steps.map((step) => ({
              ...step,
              sphereId: sphereIds.has(step.sphereId) ? step.sphereId : fallbackSphere,
            })),
          })),
        };

        set({
          forgePlans: [...state.forgePlans, sanitized],
          skills,
        });
        return sanitized.id;
      },

      deleteForgePlan: (planId) => {
        const state = get();
        const prefix = `forge:${planId}:`;
        const detachedSkillXp = Object.fromEntries(
          Object.entries(state.detachedSkillXp).filter(([key]) => !key.startsWith(prefix)),
        );
        set({
          forgePlans: state.forgePlans.filter((plan) => plan.id !== planId),
          tasks: state.tasks.map((task) =>
            task.forgeLink?.planId === planId ? { ...task, forgeLink: undefined } : task,
          ),
          detachedSkillXp,
        });
      },

      restoreDefaultForgePlan: () => {
        const state = get();
        const template = createB2BForgePlan(new Date().toISOString());
        const existingIds = new Set(state.skills.map((skill) => skill.id));
        const missingSkills = createForgeTechnicalSkills().filter((skill) => !existingIds.has(skill.id));
        const already = state.forgePlans.find((plan) => plan.id === template.id);
        if (already) {
          if (missingSkills.length) set({ skills: [...state.skills, ...missingSkills] });
          return already.id;
        }
        set({
          forgePlans: [template, ...state.forgePlans],
          skills: missingSkills.length ? [...state.skills, ...missingSkills] : state.skills,
        });
        return template.id;
      },

      addForgeStage: (planId, title, subtitle) => {
        const state = get();
        const cleanTitle = title.trim().slice(0, 140);
        if (!cleanTitle) return { ok: false, error: 'Укажите название этапа.' };
        const plan = state.forgePlans.find((item) => item.id === planId);
        if (!plan) return { ok: false, error: 'План не найден.' };
        const nextStage = {
          id: uid('stage'),
          weekNumber: plan.stages.length + 1,
          title: cleanTitle,
          subtitle: subtitle?.trim().slice(0, 200) || undefined,
          steps: [],
        };
        set({
          forgePlans: state.forgePlans.map((p) =>
            p.id === planId ? { ...p, stages: [...p.stages, nextStage] } : p,
          ),
        });
        return { ok: true };
      },

      updateForgeStage: (planId, stageId, patch) => {
        const state = get();
        const cleanTitle = patch.title.trim().slice(0, 140);
        if (!cleanTitle) return { ok: false, error: 'Укажите название этапа.' };
        set({
          forgePlans: state.forgePlans.map((p) =>
            p.id !== planId ? p : {
              ...p,
              stages: p.stages.map((st) =>
                st.id === stageId
                  ? { ...st, title: cleanTitle, subtitle: patch.subtitle?.trim().slice(0, 200) || undefined }
                  : st,
              ),
            },
          ),
        });
        return { ok: true };
      },

      deleteForgeStage: (planId, stageId) => {
        const state = get();
        const plan = state.forgePlans.find((item) => item.id === planId);
        if (!plan) return { ok: false, error: 'План не найден.' };
        if (plan.stages.length <= 1) return { ok: false, error: 'В плане должен остаться хотя бы один этап.' };
        const stage = plan.stages.find((item) => item.id === stageId);
        const stepIds = new Set(stage?.steps.map((s) => s.id) ?? []);
        set({
          forgePlans: state.forgePlans.map((p) =>
            p.id === planId ? { ...p, stages: p.stages.filter((st) => st.id !== stageId) } : p,
          ),
          tasks: state.tasks.map((task) =>
            task.forgeLink?.planId === planId && stepIds.has(task.forgeLink.stepId)
              ? { ...task, forgeLink: undefined }
              : task,
          ),
        });
        return { ok: true };
      },

      saveForgeStep: (planId, stageId, draft, stepId, moveToStageId) => {
        const state = get();
        const cleanTitle = draft.title.trim().slice(0, 220);
        if (!cleanTitle) return { ok: false, error: 'Укажите название шага.' };
        if (!state.spheres.some((sphere) => sphere.id === draft.sphereId)) {
          return { ok: false, error: 'Выберите существующую сферу.' };
        }
        const estimatedMinutes = Math.max(5, Math.min(480, Math.round(draft.estimatedMinutes || 60)));
        const xpReward = Math.max(5, Math.min(500, Math.round(draft.xpReward || 45)));
        const targetDate = draft.targetDate && isDay(draft.targetDate) ? draft.targetDate : undefined;
        const skillId = draft.skillId && state.skills.some((sk) => sk.id === draft.skillId && !sk.archived)
          ? draft.skillId
          : undefined;
        const plan = state.forgePlans.find((item) => item.id === planId);
        const stage = plan?.stages.find((st) => st.id === stageId);
        const destinationStageId = moveToStageId ?? stageId;
        const destinationStage = plan?.stages.find((st) => st.id === destinationStageId);
        if (!plan || !stage || !destinationStage) return { ok: false, error: 'Этап плана не найден.' };

        const existingStep = stepId ? stage.steps.find((sp) => sp.id === stepId) : undefined;
        if (stepId && !existingStep) return { ok: false, error: 'Шаг не найден.' };

        const nextStepId = existingStep?.id ?? uid('step');
        const nextStep = {
          id: nextStepId,
          title: cleanTitle,
          track: draft.track,
          notes: draft.notes?.trim().slice(0, 800) || undefined,
          skillId,
          sphereId: draft.sphereId,
          estimatedMinutes,
          xpReward,
          isCompleted: existingStep?.isCompleted ?? false,
          completedOn: existingStep?.completedOn,
          targetDate,
          resourceIds: draft.resourceIds?.length ? draft.resourceIds : existingStep?.resourceIds,
        };

        const tasks = existingStep
          ? state.tasks.map((task) => {
              if (task.forgeLink?.planId !== planId || task.forgeLink.stepId !== nextStepId) return task;
              const nextLink = { ...task.forgeLink, stageId: destinationStageId };
              return task.isCompleted
                ? { ...task, forgeLink: nextLink }
                : { ...task, skillId, sphereId: draft.sphereId, forgeLink: nextLink };
            })
          : state.tasks;

        set({
          tasks,
          forgePlans: state.forgePlans.map((p) => {
            if (p.id !== planId) return p;
            if (existingStep && destinationStageId !== stageId) {
              return {
                ...p,
                stages: p.stages.map((st) => {
                  if (st.id === stageId) {
                    return { ...st, steps: st.steps.filter((sp) => sp.id !== nextStepId) };
                  }
                  if (st.id === destinationStageId) {
                    return { ...st, steps: [...st.steps, nextStep] };
                  }
                  return st;
                }),
              };
            }
            return {
              ...p,
              stages: p.stages.map((st) =>
                st.id !== stageId ? st : {
                  ...st,
                  steps: existingStep
                    ? st.steps.map((sp) => (sp.id === nextStepId ? nextStep : sp))
                    : [...st.steps, nextStep],
                },
              ),
            };
          }),
        });
        return { ok: true, stepId: nextStepId };
      },

      deleteForgeStep: (planId, stageId, stepId) => {
        const state = get();
        const sourceId = `forge:${planId}:${stepId}`;
        set({
          forgePlans: state.forgePlans.map((p) =>
            p.id !== planId ? p : {
              ...p,
              stages: p.stages.map((st) =>
                st.id !== stageId ? st : { ...st, steps: st.steps.filter((sp) => sp.id !== stepId) },
              ),
            },
          ),
          tasks: state.tasks.map((task) =>
            task.forgeLink?.planId === planId && task.forgeLink.stepId === stepId
              ? { ...task, forgeLink: undefined }
              : task,
          ),
          detachedSkillXp: forgetDetachedXp(state.detachedSkillXp, sourceId),
        });
      },

      toggleForgeStepComplete: (planId, stageId, stepId) => {
        const state = get();
        const plan = state.forgePlans.find((p) => p.id === planId);
        const stage = plan?.stages.find((st) => st.id === stageId);
        const step = stage?.steps.find((sp) => sp.id === stepId);
        if (!plan || !stage || !step) return;

        const date = getTodayISO();
        const nextCompleted = !step.isCompleted;
        const forgeSourceId = `forge:${planId}:${stepId}`;
        const linkedTasks = state.tasks.filter(
          (item) => item.forgeLink?.planId === planId && item.forgeLink.stepId === stepId,
        );

        let skills = state.skills;
        let detachedSkillXp = state.detachedSkillXp;
        let tasks = state.tasks;
        let profileDelta = 0;
        let resolvedSkill: Skill | undefined;

        if (nextCompleted) {
          const creditedSlotsXp = linkedTasks.reduce(
            (sum, item) => sum + getCreditedXp(skills, detachedSkillXp, `task:${item.id}`),
            0,
          );
          const delta = Math.max(0, step.xpReward - creditedSlotsXp);
          const resolved = ensureLinkedSkill(state, step.skillId, step.sphereId);
          resolvedSkill = resolved.skill;
          skills = resolved.skills;
          if (delta > 0) {
            if (resolvedSkill) {
              skills = skills.map((item) =>
                item.id === resolvedSkill!.id
                  ? applyXpToSkill(item, delta, `Кузница: ${step.title}`, date, forgeSourceId)
                  : item,
              );
            } else {
              detachedSkillXp = { ...detachedSkillXp, [forgeSourceId]: delta };
            }
            profileDelta = delta;
          }
          const linkedIds = new Set(linkedTasks.map((t) => t.id));
          tasks = state.tasks.map((item) =>
            linkedIds.has(item.id) && !item.isCompleted && item.date <= date
              ? { ...item, isCompleted: true, completedOn: date }
              : item,
          );
        } else {
          const rbForge = rollbackSourceXp(skills, detachedSkillXp, forgeSourceId, date, `Кузница: ${step.title}`);
          skills = rbForge.skills;
          detachedSkillXp = rbForge.detachedSkillXp;
          profileDelta -= rbForge.rolledBackXp;

          const uncompletedIds = new Set<string>();
          for (const linked of linkedTasks) {
            if (!linked.isCompleted) continue;
            uncompletedIds.add(linked.id);
            const rbTask = rollbackSourceXp(
              skills,
              detachedSkillXp,
              `task:${linked.id}`,
              date,
              `Задача: ${linked.title}`,
            );
            skills = rbTask.skills;
            detachedSkillXp = rbTask.detachedSkillXp;
            profileDelta -= rbTask.rolledBackXp;
          }
          if (uncompletedIds.size > 0) {
            tasks = state.tasks.map((item) =>
              uncompletedIds.has(item.id) ? { ...item, isCompleted: false, completedOn: undefined } : item,
            );
          }
        }

        const forgePlans = state.forgePlans.map((p) =>
          p.id !== planId ? p : {
            ...p,
            stages: p.stages.map((st) =>
              st.id !== stageId ? st : {
                ...st,
                steps: st.steps.map((sp) =>
                  sp.id === stepId
                    ? { ...sp, isCompleted: nextCompleted, completedOn: nextCompleted ? date : undefined }
                    : sp,
                ),
              },
            ),
          },
        );

        set((s) => ({
          forgePlans,
          tasks,
          detachedSkillXp,
          ...trackSkillProgress(s, skills),
          profile: profileDelta ? applyXpToProfile(s.profile, profileDelta) : s.profile,
        }));

        if (nextCompleted) {
          if (profileDelta > 0) {
            const afterSkill = resolvedSkill ? get().skills.find((item) => item.id === resolvedSkill!.id) : undefined;
            const leveled = Boolean(resolvedSkill && afterSkill && afterSkill.level > resolvedSkill.level);
            const profileLeveled = get().profile.level > state.profile.level;
            get().showNotice(
              leveled && afterSkill
                ? `${afterSkill.name} · уровень ${afterSkill.level}`
                : profileLeveled
                  ? `Профиль · уровень ${get().profile.level}`
                  : `+${profileDelta} XP · ${resolvedSkill ? resolvedSkill.name : step.title}`,
              leveled || profileLeveled ? 'level' : 'xp',
            );
          } else {
            get().showNotice(`Шаг «${step.title}» выполнен · опыт учтён в слотах`, 'xp');
          }
        }
      },

      scheduleForgeStepSlots: (planId, stageId, stepId, slots) => {
        const state = get();
        const today = getTodayISO();
        const plan = state.forgePlans.find((p) => p.id === planId);
        const stage = plan?.stages.find((st) => st.id === stageId);
        const step = stage?.steps.find((sp) => sp.id === stepId);
        if (!plan || !stage || !step) return { ok: false, error: 'Шаг плана не найден.' };
        if (!slots.length || slots.length > 6) return { ok: false, error: 'Выберите от 1 до 6 слотов.' };

        let workingTasks = [...state.tasks];
        let totalShifted = 0;
        let totalUnscheduled = 0;
        const created: TaskBlock[] = [];
        const existingSlotCount = workingTasks.filter(
          (item) => item.forgeLink?.planId === planId && item.forgeLink.stepId === stepId,
        ).length;

        const priorityAdditionsByDate = new Map<string, number>();

        for (let idx = 0; idx < slots.length; idx += 1) {
          const slot = slots[idx];
          if (!isDay(slot.date) || slot.date < today || state.reflections[slot.date]) {
            return { ok: false, error: 'Выберите открытый день (сегодня или позже).' };
          }
          if (!Number.isInteger(slot.durationMinutes) || slot.durationMinutes < 5 || slot.durationMinutes > 480) {
            return { ok: false, error: 'Длительность слота должна быть от 5 до 480 минут.' };
          }
          if (!isEffort(slot.energy)) {
            return { ok: false, error: 'Укажите нагрузку для слота.' };
          }
          if (slot.isBigThree) {
            const existingPrio = workingTasks.filter((t) => t.isBigThree && t.date === slot.date && t.placement !== 'backlog').length;
            const addedPrio = priorityAdditionsByDate.get(slot.date) ?? 0;
            if (existingPrio + addedPrio >= 3) {
              return { ok: false, error: priorityError };
            }
            priorityAdditionsByDate.set(slot.date, addedPrio + 1);
          }

          const startTime = slot.startTime || undefined;
          if (startTime) {
            const flex = resolveFlexibleDaySchedule(workingTasks, slot.date, {
              startTime,
              durationMinutes: slot.durationMinutes,
            });
            if (!flex.ok) return flex;
            workingTasks = applyFlexibleShift(workingTasks, flex.shifted);
            totalShifted += flex.shiftedCount;
            totalUnscheduled += flex.unscheduledCount;
          }

          const titleSuffix = slots.length > 1 ? ` · слот ${idx + 1}/${slots.length}` : '';
          const xpReward = existingSlotCount === 0 && slots.length === 1
            ? step.xpReward
            : existingSlotCount === 0
              ? Math.max(10, Math.round(step.xpReward / slots.length))
              : Math.max(10, Math.round(slot.durationMinutes / 4) * 5);

          const task: TaskBlock = {
            id: uid('task'),
            title: `${step.title}${titleSuffix}`,
            sphereId: step.sphereId,
            skillId: step.skillId,
            date: slot.date,
            startTime,
            durationMinutes: slot.durationMinutes,
            xpReward,
            isCompleted: false,
            isBigThree: Boolean(slot.isBigThree),
            placement: 'day',
            energy: slot.energy,
            forgeLink: { planId, stageId, stepId },
          };
          workingTasks = [...workingTasks, task];
          created.push(task);
        }

        const earliestDate = slots.map((slot) => slot.date).sort()[0];
        const forgePlans = !step.targetDate && earliestDate
          ? state.forgePlans.map((p) =>
              p.id !== planId ? p : {
                ...p,
                stages: p.stages.map((st) =>
                  st.id !== stageId ? st : {
                    ...st,
                    steps: st.steps.map((sp) => (sp.id === stepId ? { ...sp, targetDate: earliestDate } : sp)),
                  },
                ),
              },
            )
          : state.forgePlans;

        set({ tasks: workingTasks, forgePlans });
        return { ok: true, created, shiftedCount: totalShifted, unscheduledCount: totalUnscheduled };
      },

      toggleForgeResourceStudied: (planId, resourceId) => {
        set((state) => ({
          forgePlans: state.forgePlans.map((plan) =>
            plan.id !== planId ? plan : {
              ...plan,
              resources: plan.resources.map((res) =>
                res.id === resourceId ? { ...res, isStudied: !res.isStudied } : res,
              ),
            },
          ),
        }));
      },

      saveForgeResource: (planId, draft, resourceId) => {
        const state = get();
        const title = draft.title.trim().slice(0, 140);
        const direction = draft.direction.trim().slice(0, 80) || 'Материал';
        if (!title) return { ok: false, error: 'Укажите название ресурса.' };
        const cleanLinks = draft.links
          .map((link) => ({ label: link.label.trim().slice(0, 80), url: link.url.trim() }))
          .filter((link) => link.label && link.url);
        if (cleanLinks.some((link) => !isSafeHttpUrl(link.url))) {
          return { ok: false, error: 'Ссылки должны начинаться с https:// или http://.' };
        }
        const skillId = draft.skillId && state.skills.some((sk) => sk.id === draft.skillId && !sk.archived)
          ? draft.skillId
          : undefined;

        set({
          forgePlans: state.forgePlans.map((plan) => {
            if (plan.id !== planId) return plan;
            const existing = resourceId ? plan.resources.find((r) => r.id === resourceId) : undefined;
            const saved = {
              id: existing?.id ?? uid('res'),
              direction,
              title,
              links: cleanLinks,
              focus: draft.focus.trim().slice(0, 600),
              skillId,
              isStudied: existing?.isStudied ?? false,
            };
            return {
              ...plan,
              resources: existing
                ? plan.resources.map((r) => (r.id === existing.id ? saved : r))
                : [...plan.resources, saved],
            };
          }),
        });
        return { ok: true };
      },

      deleteForgeResource: (planId, resourceId) => {
        set((state) => ({
          forgePlans: state.forgePlans.map((plan) =>
            plan.id !== planId ? plan : {
              ...plan,
              resources: plan.resources.filter((res) => res.id !== resourceId),
              stages: plan.stages.map((st) => ({
                ...st,
                steps: st.steps.map((sp) =>
                  sp.resourceIds?.includes(resourceId)
                    ? { ...sp, resourceIds: sp.resourceIds.filter((id) => id !== resourceId) }
                    : sp,
                ),
              })),
            },
          ),
        }));
      },

      addForgePlaybookItem: (planId, sectionId, item) => {
        const heading = item.heading.trim().slice(0, 140);
        const body = item.body.trim().slice(0, 800);
        if (!heading || !body) return { ok: false, error: 'Заполните заголовок и описание правила.' };
        const bullets = item.bullets?.map((b) => b.trim().slice(0, 400)).filter(Boolean);
        set((state) => ({
          forgePlans: state.forgePlans.map((plan) =>
            plan.id !== planId ? plan : {
              ...plan,
              playbooks: plan.playbooks.map((pb) =>
                pb.id !== sectionId ? pb : {
                  ...pb,
                  items: [...pb.items, { id: uid('pb'), heading, body, bullets: bullets?.length ? bullets : undefined }],
                },
              ),
            },
          ),
        }));
        return { ok: true };
      },

      saveHabit: ({ title, sphereId, plan, active, skillId }, id) => {
        const state = get();
        const current = state.habits.find((habit) => habit.id === id);
        if (id !== undefined && !current) return { ok: false, error: 'Привычка больше не найдена.' };
        if (!title.trim() || !state.spheres.some((sphere) => sphere.id === sphereId)) return { ok: false, error: 'Укажите название и сферу.' };
        const error = habitPlanError(plan);
        if (error) return { ok: false, error };
        const linked = skillId === undefined ? current?.skillId : skillId;
        const linkedSkill = state.skills.find((item) => item.id === linked && (item.id === current?.skillId || (!item.archived && item.sphereId === sphereId)));
        if (skillId && !linkedSkill) return { ok: false, error: 'Выберите навык из этой сферы.' };
        if (active && !hasHabitSpace(state.habits, id)) return { ok: false, error: habitSpaceError };
        const date = getTodayISO();
        const habit = current ?? { id: uid('habit'), title, sphereId, xpReward: 0, completedDates: [], minimumDates: [], windows: [] };
        const cleanPlan = {
          ...plan, identityStatement: plan.identityStatement.trim(), twoMinuteVersion: plan.twoMinuteVersion.trim(),
          action: plan.action?.trim().slice(0, 160) || undefined,
          reward: plan.reward?.trim().slice(0, 140) || undefined,
          enjoyablePairing: plan.enjoyablePairing.trim(), weekdays: [...new Set(plan.weekdays)],
          cue: plan.cue.kind === 'anchor' ? { ...plan.cue, trigger: plan.cue.trigger.trim() } : { ...plan.cue, location: plan.cue.location.trim() },
        };
        const todayFilled = state.habits.filter((item) => item.id !== id && isHabitDue(item, date)).length >= MAX_ACTIVE_HABITS;
        const start = state.reflections[date] || todayFilled ? addDaysISO(date, 1) : date;
        const windows = active
          ? (isHabitActive(habit) ? replaceHabitSchedule(habit, date, cleanPlan.weekdays) : openHabitWindow(habit, start, cleanPlan.weekdays))
          : pauseHabitWindows(habit, date);
        const saved = { ...habit, title: title.trim(), sphereId, skillId: linkedSkill?.id, plan: cleanPlan, windows };
        set({ habits: current ? state.habits.map((habit) => habit.id === id ? saved : habit) : [...state.habits, saved] });
        return { ok: true };
      },

      pauseHabit: (id) => set((state) => ({ habits: state.habits.map((habit) => habit.id === id ? { ...habit, windows: pauseHabitWindows(habit, getTodayISO()) } : habit) })),

      deleteHabit: (id) => {
        const state = get();
        const habits = state.habits.filter((habit) => habit.id !== id);
        if (habits.length === state.habits.length) return { ok: false, error: 'Привычка больше не найдена.' };
        const prefix = `habit:${id}:`;
        const detachedSkillXp = Object.fromEntries(Object.entries(state.detachedSkillXp).filter(([sourceId]) => (
          !sourceId.startsWith(prefix) || !isDay(sourceId.slice(prefix.length))
        )));
        set({ habits, detachedSkillXp });
        return { ok: true };
      },

      recordHabit: (id, date, mark) => {
        const state = get();
        const habit = state.habits.find((item) => item.id === id);
        if (!habit || !isDay(date) || date > getTodayISO() || !isHabitDue(habit, date) || getHabitMark(habit, date) === mark) return;
        const sourceId = `habit:${id}:${date}`;
        const creditedSkill = state.skills.find((skill) => skill.history.some((entry) => entry.sourceId === sourceId));
        const creditedXp = creditedSkill?.history.find((entry) => entry.sourceId === sourceId)?.xpGained ?? 0;
        const prior = creditedSkill ? creditedXp : state.detachedSkillXp[sourceId] ?? 0;
        const resolved = !creditedSkill && mark
          ? ensureLinkedSkill(state, habit.skillId, habit.sphereId)
          : {
              skill: creditedSkill
                ?? (habit.skillId ? state.skills.find((skill) => skill.id === habit.skillId) : undefined)
                ?? state.skills.find((skill) => !skill.archived && skill.sphereId === habit.sphereId),
              skills: state.skills,
            };
        const target = resolved.skill;
        const next = mark && target ? getHabitReward(habit, mark) : 0;
        const skills = resolved.skills.map((skill) => {
          if (skill.id !== target?.id) return skill;
          const reset = creditedXp ? applyXpToSkill(skill, -creditedXp, habit.title, date, sourceId) : skill;
          return next ? applyXpToSkill(reset, next, mark === 'minimum' ? `Привычка: ${habit.title} · 2 минуты` : `Привычка: ${habit.title}`, date, sourceId) : reset;
        });
        const delta = next - prior;
        set({
          ...trackSkillProgress(state, skills),
          detachedSkillXp: forgetDetachedXp(state.detachedSkillXp, sourceId),
          profile: delta ? applyXpToProfile(state.profile, delta) : state.profile,
          habits: state.habits.map((item) => item.id === id ? {
            ...item,
            completedDates: [...item.completedDates.filter((day) => day !== date), ...(mark === 'full' ? [date] : [])],
            minimumDates: [...(item.minimumDates ?? []).filter((day) => day !== date), ...(mark === 'minimum' ? [date] : [])],
          } : item),
        });
        if (delta > 0) {
          const level = skills.find((skill) => skill.id === target?.id)?.level;
          const leveled = target && level !== undefined && level > target.level;
          get().showNotice(leveled ? `${target.name} · уровень ${level}` : `+${delta} XP · ${habit.title}`, leveled ? 'level' : 'xp');
        }
      },

      saveChain: (input, id) => {
        const state = get();
        const title = input.title.trim().slice(0, 96);
        const replacement = input.replacement.trim().slice(0, 160);
        if (!title || !replacement || !state.spheres.some((sphere) => sphere.id === input.sphereId)) {
          return { ok: false, error: 'Укажите название, заменяющее действие и сферу.' };
        }
        if (input.active && !hasChainSpace(state.chains, id)) {
          return { ok: false, error: `Одновременно можно сдерживать до ${MAX_ACTIVE_CHAINS} привычек. Поставьте одну на паузу.` };
        }
        const moneyPerDay = input.moneyPerDay !== undefined && Number.isFinite(input.moneyPerDay) && input.moneyPerDay > 0
          ? Math.min(100000, Math.round(input.moneyPerDay))
          : undefined;
        const minutesPerDay = input.minutesPerDay !== undefined && Number.isFinite(input.minutesPerDay) && input.minutesPerDay > 0
          ? Math.min(1440, Math.round(input.minutesPerDay))
          : undefined;
        const skillId = input.skillId && state.skills.some((skill) => skill.id === input.skillId) ? input.skillId : undefined;
        const existing = id ? state.chains.find((chain) => chain.id === id) : undefined;
        const saved: HabitChain = existing
          ? {
              ...existing,
              title,
              replacement,
              sphereId: input.sphereId,
              skillId,
              active: input.active,
              moneyPerDay,
              minutesPerDay,
            }
          : {
              id: uid('chain'),
              title,
              replacement,
              sphereId: input.sphereId,
              skillId,
              startedAt: new Date().toISOString(),
              bestStreakDays: 0,
              active: input.active,
              moneyPerDay,
              minutesPerDay,
              urges: [],
              slips: [],
            };
        set({
          chains: existing ? state.chains.map((chain) => (chain.id === id ? saved : chain)) : [...state.chains, saved],
        });
        return { ok: true, chainId: saved.id };
      },

      deleteChain: (id) => {
        set((state) => ({ chains: state.chains.filter((chain) => chain.id !== id) }));
      },

      recordUrgeResisted: (id, excuse, usedTimer) => {
        const state = get();
        const chain = state.chains.find((item) => item.id === id);
        if (!chain) return false;
        const nowIso = new Date().toISOString();
        const today = getTodayISO();
        const cleanExcuse = excuse.trim().slice(0, 140) || 'Удержал порыв';
        const urgeEntry = { id: uid('urge'), at: nowIso, excuse: cleanExcuse, usedTimer };

        const { skill, skills: baseSkills } = ensureLinkedSkill(state, chain.skillId, chain.sphereId);
        const worlds = buildCrownWorlds(baseSkills, state.crownLayout);
        const node = skill ? findCrownNode(worlds, skill.id) : undefined;
        const unlockedSkill = skill && !skill.archived && !(node && crownPrerequisite(worlds, node.leaf, baseSkills)) ? skill : undefined;
        const sourceId = `urge:${id}:${urgeEntry.id}`;
        const skills = unlockedSkill
          ? baseSkills.map((item) => item.id === unlockedSkill.id ? applyXpToSkill(item, URGE_XP_REWARD, `Оковы: ${chain.title}`, today, sourceId) : item)
          : baseSkills;

        set((s) => ({
          chains: s.chains.map((item) => item.id === id ? { ...item, urges: [...item.urges, urgeEntry] } : item),
          ...trackSkillProgress(s, skills),
          profile: applyXpToProfile(s.profile, URGE_XP_REWARD),
        }));

        const afterSkill = unlockedSkill ? get().skills.find((item) => item.id === unlockedSkill.id) : undefined;
        const leveled = Boolean(unlockedSkill && afterSkill && afterSkill.level > unlockedSkill.level);
        const profileLeveled = get().profile.level > state.profile.level;
        get().showNotice(
          leveled && afterSkill
            ? `${afterSkill.name} · уровень ${afterSkill.level}`
            : profileLeveled
              ? `Профиль · уровень ${get().profile.level}`
              : `+${URGE_XP_REWARD} XP · Капля поймана`,
          leveled || profileLeveled ? 'level' : 'xp',
        );
        return true;
      },

      recordChainSlip: (id, trigger, nextStep) => {
        const state = get();
        const chain = state.chains.find((item) => item.id === id);
        if (!chain) return;
        const nowMs = Date.now();
        const { days } = getChainElapsed(chain, nowMs);
        const slipEntry = {
          id: uid('slip'),
          at: new Date(nowMs).toISOString(),
          trigger: trigger.trim().slice(0, 140) || 'Срыв',
          nextStep: nextStep?.trim().slice(0, 160) || undefined,
          previousDays: days,
        };
        set((s) => ({
          chains: s.chains.map((item) => item.id === id ? {
            ...item,
            bestStreakDays: Math.max(item.bestStreakDays, days),
            startedAt: slipEntry.at,
            slips: [...item.slips, slipEntry],
          } : item),
        }));
        get().showNotice('Фенрир рванулся. Рекорд сохранён — начинаем заново.');
      },

      upsertCheckIn: (checkIn) => {
        set((state) => {
          const exists = state.checkIns.some((c) => c.date === checkIn.date);
          const next = exists
            ? state.checkIns.map((c) => (c.date === checkIn.date ? checkIn : c))
            : [...state.checkIns, checkIn];
          return { checkIns: next };
        });
      },

      closeDay: (date, decisions, win, nextStep) => {
        const state = get();
        if (date !== getTodayISO() || state.reflections[date]) return { ok: false, error: 'Этот день уже закрыт или дата изменилась.' };
        if (Object.values(decisions).includes('tomorrow') && !nextStep.trim()) return { ok: false, error: 'Запишите первый шаг на завтра.' };
        const { tasks, reflection } = resolveDay(state.tasks, date, decisions, win, nextStep, new Date().toISOString());
        set({ tasks, reflections: { ...state.reflections, [date]: reflection } });
        return { ok: true };
      },

      editDayReflection: (date, win, nextStep) => set((state) => {
        const reflection = state.reflections[date];
        return reflection ? { reflections: { ...state.reflections, [date]: { ...reflection, win: win.trim().slice(0, 500), nextStep: nextStep.trim().slice(0, 240) } } } : state;
      }),

      updateWeeklyReview: (weekStart, patch) => {
        set((state) => {
          const current: WeeklyReviewData = state.weeklyReviews[weekStart] || {
            weekStart,
            wins: '',
            imbalanceReason: '',
            nextWeekFocus: '',
          };
          return {
            weeklyReviews: {
              ...state.weeklyReviews,
              [weekStart]: {
                ...current,
                ...patch,
                updatedAt: new Date().toISOString(),
              },
            },
          };
        });
      },

      resetToDemoData: () => {
        void import('../data/seedData').then(({ createSeedData }) => {
          const workspace = normalizeWorkspace({ ...createSeedData(), theme: get().theme, isDemo: true }, DATA_VERSION);
          set({ ...workspace, activeFocusTaskId: null, activeRestSession: null, habitFocusRequested: false, activeScreen: 'dashboard', skillLevelUps: [], fimbulwinterPreview: false });
        });
      },

      clearAllData: () => {
        set({ ...createEmptyWorkspace(get().theme), activeFocusTaskId: null, activeRestSession: null, habitFocusRequested: false, activeScreen: 'dashboard', skillLevelUps: [], fimbulwinterPreview: false });
      },

      exportBackupJson: () => {
        return JSON.stringify({ version: DATA_VERSION, exportedAt: new Date().toISOString(), ...selectWorkspace(get()) }, null, 2);
      },

      importBackupJson: (rawJson) => {
        try {
          const parsed = JSON.parse(rawJson);
          const workspace = normalizeWorkspace(parsed, parsed?.version ?? 0);
          set({ ...workspace, activeFocusTaskId: null, activeRestSession: null, habitFocusRequested: false, activeScreen: 'dashboard', skillLevelUps: [], fimbulwinterPreview: false });
          return { ok: true };
        } catch (error) {
          return { ok: false, error: error instanceof SyntaxError ? 'Не удалось прочитать JSON. Данные не изменены.' : error instanceof Error ? error.message : 'Данные не изменены.' };
        }
      },
    }),
    {
      name: STORAGE_KEY,
      version: DATA_VERSION,
      storage: createJSONStorage(() => localStorage),
      migrate: normalizeWorkspace,
      partialize: selectWorkspace,
    },
  ),
);
