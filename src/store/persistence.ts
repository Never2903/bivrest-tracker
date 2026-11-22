import { createEmptySkills, createEnglishSkill, DEFAULT_SPHERES, ENGLISH_SPHERE } from '../data/defaults.ts';
import { CROWN_BRANCH_LIMIT, CROWN_WORLD_TEMPLATES, findCrownTemplate, getActiveCrownWorldTemplates, type CrownLayout } from '../data/crownTree.ts';
import type { DailyCheckIn, DailyReflection, Habit, HabitPlan, HabitWindow, LifeSphere, Skill, TaskBlock, Theme, UserProfile, WeeklyReviewData } from '../types/apex.ts';
import { ALL_DAYS, enforcePriorityCap, getTaskPlacement, habitPlanError, isDay, isEffort, MAX_ACTIVE_HABITS } from '../utils/behavior.ts';

export const STORAGE_KEY = 'apex-os-storage-v1';
export const DATA_VERSION = 7;

export interface WorkspaceData {
  spheres: LifeSphere[];
  skills: Skill[];
  crownLayout: CrownLayout;
  detachedSkillXp: Record<string, number>;
  tasks: TaskBlock[];
  habits: Habit[];
  checkIns: DailyCheckIn[];
  profile: UserProfile;
  weeklyReviews: Record<string, WeeklyReviewData>;
  reflections: Record<string, DailyReflection>;
  pinnedActivityId: LifeSphere['id'] | null;
  theme: Theme;
  isDemo: boolean;
}

export const emptyProfile = (): UserProfile => ({ name: 'Личное пространство', level: 1, currentXp: 0, xpToNextLevel: 250 });

export function createEmptyWorkspace(theme: Theme = 'dark'): WorkspaceData {
  return {
    spheres: DEFAULT_SPHERES,
    skills: createEmptySkills(),
    crownLayout: {},
    detachedSkillXp: {},
    pinnedActivityId: ENGLISH_SPHERE.id,
    tasks: [], habits: [], checkIns: [], profile: emptyProfile(), weeklyReviews: {}, reflections: {}, theme, isDemo: false,
  };
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === 'string';
const isAmount = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0;
const isScale = (value: unknown): value is number => isAmount(value) && value >= 1 && value <= 10;
const normalizeDates = (value: unknown): string[] => Array.isArray(value) ? [...new Set(value.filter(isDay))] : [];
const textValue = (value: unknown) => isText(value) ? value.trim() : '';

export const isActivityXpSource = (sourceId: string) => sourceId.startsWith('task:') || sourceId.startsWith('habit:');

function normalizeCrownLayout(raw: unknown, skills: Skill[]): CrownLayout {
  if (!isRecord(raw)) return {};
  const result: CrownLayout = {};
  const linkedBranches = new Set(skills.map((skill) => skill.crownBranchId));
  const branchIds = new Set(CROWN_WORLD_TEMPLATES.flatMap((world) => world.branches.map((branch) => branch.id)));
  for (const [id, saved] of Object.entries(raw)) {
    const world = CROWN_WORLD_TEMPLATES.find((item) => item.id === id);
    if (!world || !isRecord(saved)) continue;
    const hiddenIds = new Set(Array.isArray(saved.hiddenNodes) ? saved.hiddenNodes : []);
    const hiddenNodes = world.branches.flatMap((branch) => branch.leaves.map((leaf) => leaf.id)).filter((id) => hiddenIds.has(id));
    const hidden = hiddenNodes.length ? { hiddenNodes } : {};
    if (saved.removed === true) {
      result[world.id] = { removed: true, ...hidden };
      continue;
    }
    const builtIns = new Map(world.branches.map((branch) => [branch.id, branch.title]));
    const seen = new Set<string>();
    const branches: { id: string; title: string }[] = [];
    if (Array.isArray(saved.branches)) for (const item of saved.branches) {
      if (!isRecord(item) || !isText(item.id) || seen.has(item.id)) continue;
      const title = textValue(item.title).slice(0, 40);
      const legacyStarter = !world.initialBranch && item.id === `${world.id}-start`;
      if (legacyStarter && title === 'Первая ветвь' && !linkedBranches.has(item.id)) continue;
      if (!title || (!builtIns.has(item.id) && (branchIds.has(item.id) || (!legacyStarter && !/^branch-[a-z0-9-]{1,64}$/.test(item.id))))) continue;
      if (!builtIns.has(item.id) && branches.filter((branch) => !builtIns.has(branch.id)).length >= CROWN_BRANCH_LIMIT - builtIns.size) continue;
      seen.add(item.id);
      branchIds.add(item.id);
      branches.push({ id: item.id, title });
    }
    for (const [id, title] of builtIns) if (!seen.has(id)) branches.push({ id, title });
    result[world.id] = {
      title: textValue(saved.title).slice(0, 36) || world.title,
      subtitle: textValue(saved.subtitle).slice(0, 90) || world.subtitle,
      branches,
      ...hidden,
    };
  }
  return result;
}

function normalizePlan(value: unknown): HabitPlan | undefined {
  if (!isRecord(value) || !isRecord(value.cue)) return undefined;
  const { cue } = value;
  if (cue.kind !== 'time' && cue.kind !== 'anchor') return undefined;
  const selectedDays = value.weekdays;
  const plan: HabitPlan = {
    identityStatement: textValue(value.identityStatement),
    cue: cue.kind === 'time' ? { kind: 'time', time: textValue(cue.time), location: textValue(cue.location) } : { kind: 'anchor', trigger: textValue(cue.trigger) },
    action: textValue(value.action).slice(0, 160) || undefined,
    twoMinuteVersion: textValue(value.twoMinuteVersion),
    expectedMinutes: isAmount(value.expectedMinutes) ? value.expectedMinutes : 0,
    energy: isEffort(value.energy) ? value.energy : 'low',
    enjoyablePairing: textValue(value.enjoyablePairing),
    reward: textValue(value.reward).slice(0, 140) || undefined,
    weekdays: Array.isArray(selectedDays) ? ALL_DAYS.filter((day) => selectedDays.includes(day)) : [],
  };
  return habitPlanError(plan) ? undefined : plan;
}

function normalizeWindows(value: unknown): HabitWindow[] {
  if (!Array.isArray(value)) return [];
  const windows = value.flatMap((entry): HabitWindow[] => {
    if (!isRecord(entry) || !isDay(entry.startsOn) || (entry.endsBefore !== undefined && (!isDay(entry.endsBefore) || entry.endsBefore <= entry.startsOn))) return [];
    const selectedDays = entry.weekdays;
    const weekdays = Array.isArray(selectedDays) ? ALL_DAYS.filter((day) => selectedDays.includes(day)) : [];
    return weekdays.length ? [{ startsOn: entry.startsOn, endsBefore: entry.endsBefore, weekdays }] : [];
  }).sort((first, second) => first.startsOn.localeCompare(second.startsOn));
  return windows.flatMap((window, index): HabitWindow[] => {
    const next = windows[index + 1];
    if (!next || (window.endsBefore && window.endsBefore <= next.startsOn)) return [window];
    return next.startsOn > window.startsOn ? [{ ...window, endsBefore: next.startsOn }] : [];
  });
}

function validateArray<T>(value: unknown, isValid: (entry: unknown) => boolean): T[] {
  if (!Array.isArray(value) || !value.every(isValid)) throw new Error('В файле есть записи неподдерживаемого формата. Данные не изменены.');
  return value as T[];
}

export function normalizeWorkspace(raw: unknown, version: number): WorkspaceData {
  if (!isRecord(raw) || !Number.isInteger(version) || version < 0 || version > DATA_VERSION) throw new Error('Эта версия резервной копии не поддерживается. Данные не изменены.');
  let spheres = validateArray<LifeSphere>(raw.spheres, (entry) => isRecord(entry) && isText(entry.id) && isText(entry.name) && isText(entry.color) && /^#[\da-f]{6}$/i.test(entry.color) && isAmount(entry.targetHoursPerWeek));
  let skills = validateArray<Skill>(raw.skills, (entry) => isRecord(entry) && isText(entry.id) && isText(entry.name) && isText(entry.sphereId) && isAmount(entry.level) && isAmount(entry.currentXp) && isAmount(entry.xpToNextLevel) && Array.isArray(entry.history) && entry.history.every((record) => isRecord(record) && isDay(record.date) && isAmount(record.xpGained) && isText(record.source)));
  if (version < 2) {
    if (!spheres.some((sphere) => sphere.id === ENGLISH_SPHERE.id)) spheres = [...spheres, ENGLISH_SPHERE];
    if (!skills.some((skill) => skill.id === 'skill-english' || skill.sphereId === ENGLISH_SPHERE.id)) skills = [...skills, createEnglishSkill()];
  }
  const crownLayout = normalizeCrownLayout(raw.crownLayout, skills);
  const detachedSkillXp = Object.fromEntries(Object.entries(isRecord(raw.detachedSkillXp) ? raw.detachedSkillXp : {})
    .flatMap(([sourceId, xp]) => isActivityXpSource(sourceId) && isAmount(xp) ? [[sourceId, xp] as const] : []));
  const branchIds = new Set(getActiveCrownWorldTemplates(crownLayout).flatMap((world) => {
    const saved = crownLayout[world.id];
    return (saved && !saved.removed ? saved.branches : world.branches).map((branch) => branch.id);
  }));
  const usedNodes = new Set<string>();
  skills = skills.map((skill) => {
    const nodeId = findCrownTemplate(skill.crownNodeId)?.leaf.id;
    const crownNodeId = nodeId && !usedNodes.has(nodeId) ? nodeId : undefined;
    if (crownNodeId) usedNodes.add(crownNodeId);
    const minutes = skill.practiceMinutes;
    return {
      ...skill, description: textValue(skill.description), icon: textValue(skill.icon) || undefined, archived: skill.archived === true,
      crownNodeId, crownBranchId: skill.crownBranchId === null || (skill.crownBranchId && branchIds.has(skill.crownBranchId)) ? skill.crownBranchId : undefined,
      practiceMinutes: typeof minutes === 'number' && Number.isInteger(minutes) && minutes >= 5 && minutes <= 480 ? minutes : undefined,
      requiresNodeId: skill.requiresNodeId === null ? null : textValue(skill.requiresNodeId).slice(0, 120) || undefined,
    };
  });
  const tasks = validateArray<TaskBlock>(raw.tasks, (entry) => isRecord(entry) && isText(entry.id) && isText(entry.title) && isText(entry.sphereId) && isDay(entry.date) && isAmount(entry.durationMinutes) && entry.durationMinutes > 0 && isAmount(entry.xpReward) && typeof entry.isCompleted === 'boolean' && typeof entry.isBigThree === 'boolean');
  const habits = validateArray<Habit>(raw.habits, (entry) => isRecord(entry) && isText(entry.id) && isText(entry.title) && isText(entry.sphereId) && isAmount(entry.xpReward) && Array.isArray(entry.completedDates));
  const checkIns = validateArray<DailyCheckIn>(raw.checkIns, (entry) => isRecord(entry) && isDay(entry.date));
  const profile = isRecord(raw.profile) && isText(raw.profile.name) && isAmount(raw.profile.level) && isAmount(raw.profile.currentXp) && isAmount(raw.profile.xpToNextLevel) ? raw.profile as unknown as UserProfile : emptyProfile();
  const weeklyReviews = Object.fromEntries(Object.entries(isRecord(raw.weeklyReviews) ? raw.weeklyReviews : {}).flatMap(([date, value]) => isDay(date) && isRecord(value) ? [[date, {
    weekStart: date, wins: textValue(value.wins), imbalanceReason: textValue(value.imbalanceReason), nextWeekFocus: textValue(value.nextWeekFocus), updatedAt: textValue(value.updatedAt) || undefined,
  }]] : []));
  const reflections = Object.fromEntries(Object.entries(isRecord(raw.reflections) ? raw.reflections : {}).flatMap(([date, value]) => isDay(date) && isRecord(value) && isText(value.closedAt) && Number.isFinite(Date.parse(value.closedAt)) ? [[date, {
    date, closedAt: value.closedAt, win: textValue(value.win), nextStep: textValue(value.nextStep), movedToTomorrow: isAmount(value.movedToTomorrow) ? value.movedToTomorrow : 0, movedToBacklog: isAmount(value.movedToBacklog) ? value.movedToBacklog : 0,
  }]] : []));
  let activeCount = 0;
  const normalizedHabits = habits.map((habit) => {
    const plan = normalizePlan(habit.plan);
    const completedDates = normalizeDates(habit.completedDates);
    const completed = new Set(completedDates);
    const windows = normalizeWindows(habit.windows);
    const active = plan && windows.some((window) => !window.endsBefore);
    if (active) activeCount += 1;
    return {
      ...habit, plan, completedDates,
      minimumDates: normalizeDates(habit.minimumDates).filter((date) => !completed.has(date)),
      windows: active && activeCount <= MAX_ACTIVE_HABITS ? windows : windows.filter((window) => window.endsBefore),
    };
  });

  const pinnedActivityId = raw.pinnedActivityId === undefined ? ENGLISH_SPHERE.id : raw.pinnedActivityId;
  return {
    spheres, skills, crownLayout, detachedSkillXp, profile, weeklyReviews, reflections,
    pinnedActivityId: spheres.find((sphere) => sphere.id === pinnedActivityId)?.id ?? null,
    theme: raw.theme === 'light' || raw.theme === 'glass' || raw.theme === 'system' ? raw.theme : 'dark',
    isDemo: typeof raw.isDemo === 'boolean' ? raw.isDemo : version < 3 && profile.name === 'Артем Ковалев' && habits.some((habit) => habit.id === 'habit-wakeup'),
    habits: normalizedHabits,
    tasks: enforcePriorityCap(tasks.map((task) => ({
      ...task,
      placement: task.placement === 'day' || task.placement === 'backlog' ? task.placement : getTaskPlacement({ ...task, placement: undefined }),
      energy: isEffort(task.energy) ? task.energy : undefined,
      startTime: typeof task.startTime === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(task.startTime) ? task.startTime : undefined,
      completedOn: isDay(task.completedOn) ? task.completedOn : undefined,
      focusSessions: Array.isArray(task.focusSessions) ? task.focusSessions.filter((session) => isRecord(session) && isDay(session.date) && isAmount(session.seconds)) : [],
      deferredPlans: Array.isArray(task.deferredPlans) ? task.deferredPlans.filter((plan) => isRecord(plan) && isDay(plan.date) && isAmount(plan.durationMinutes)) : [],
    }))),
    checkIns: checkIns.map((entry) => ({ date: entry.date, note: textValue(entry.note), energy: isScale(entry.energy) ? entry.energy : undefined, focus: isScale(entry.focus) ? entry.focus : undefined, stress: isScale(entry.stress) ? entry.stress : undefined })),
  };
}

export function selectWorkspace(state: WorkspaceData): WorkspaceData {
  const { spheres, skills, crownLayout, detachedSkillXp, tasks, habits, checkIns, profile, weeklyReviews, reflections, pinnedActivityId, theme, isDemo } = state;
  return { spheres, skills, crownLayout, detachedSkillXp, tasks, habits, checkIns, profile, weeklyReviews, reflections, pinnedActivityId, theme, isDemo };
}
