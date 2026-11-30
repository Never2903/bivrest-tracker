import type {
  DailyCheckIn,
  DailyReflection,
  Habit,
  HabitChain,
  LifeSphere,
  ScreenId,
  Skill,
  TaskBlock,
  UserProfile,
  WeeklyReviewData,
} from '../types/apex';
import {
  getHabitMark,
  getHabitTrajectory,
  getTaskPlacement,
  isHabitActive,
  isInQueue,
  isIntentionalTask,
  sumFocusSeconds,
} from '../utils/behavior';
import { addDaysISO, getLastNDays, getWeekStartISO } from '../utils/date';
import { getChainElapsed } from '../utils/fetters';
import { buildCrownWorlds, findCrownSkill, type CrownLayout } from './crownTree';

export interface AssistantSkillContext {
  title: string;
  description: string;
  minutes: number;
  level: number;
  entries7: number;
  entries30: number;
  xp30: number;
}

export interface AssistantAtlasSkill {
  title: string;
  description: string;
  level: number;
  currentXp: number;
  xpToNextLevel: number;
  minutes: number;
  entries7: number;
  entries30: number;
  xp30: number;
  requires?: string;
  sphere?: string;
}

export interface AssistantAtlasBranch {
  title: string;
  skills: AssistantAtlasSkill[];
}

export interface AssistantAtlasWorld {
  title: string;
  subtitle: string;
  branches: AssistantAtlasBranch[];
}

export interface AssistantAtlasContext {
  worlds: AssistantAtlasWorld[];
  librarySkills: AssistantAtlasSkill[];
  archivedTitles: string[];
}

export interface AssistantContextSelection {
  section: boolean;
  atlas: boolean;
  tasks: boolean;
  habits: boolean;
  review: boolean;
  skill: boolean;
}

export interface AssistantAppContext {
  section?: {
    id: ScreenId;
    title: string;
    hint: string;
  };
  tasks?: {
    todayTotal: number;
    todayDone: number;
    bigThree: Array<{ title: string; done: boolean; time?: string }>;
    upcoming: Array<{ title: string; time?: string; minutes: number }>;
    overdueCount: number;
    backlogCount: number;
    focusMinutes7: number;
  };
  habits?: {
    activeHabits: Array<{ title: string; doneToday: 'full' | 'minimum' | null; entries7: number }>;
    activeChains: Array<{ title: string; days: number; urges: number; replacement: string }>;
  };
  review?: {
    profileLevel: number;
    latestCheckIn?: { date: string; energy?: number; focus?: number; stress?: number; note?: string };
    todayClosed: boolean;
    yesterdayNextStep?: string;
    norn?: { wins?: string; reason?: string; next?: string };
  };
}

export interface AssistantMessage {
  role: 'user' | 'assistant';
  text: string;
}

export const SCREEN_CONTEXT_INFO: Record<ScreenId, { title: string; hint: string }> = {
  dashboard: {
    title: 'Сегодня',
    hint: 'Приоритеты дня, Нить дня, ближайшая привычка, Отдых и NSDR, баланс сфер Биврёст и Фимбульвинтер',
  },
  skills: {
    title: 'Навыки (Иггдрасиль)',
    hint: 'Дерево из 9 миров, ветви, зависимости навыков и личная библиотека',
  },
  forge: {
    title: 'Нидавеллир (Кузница планов)',
    hint: 'Комплексные планы по неделям, ресурсы, прокачка навыков и отправка слотов в План дня',
  },
  timeline: {
    title: 'План дня',
    hint: 'Почасовое расписание, список «На потом», перенос дел, шаблоны дня и Таймер фокуса',
  },
  habits: {
    title: 'Привычки и Оковы',
    hint: 'Гьяллархорн (привычки на 2 мин), Оковы Фенрира, Чаша Сигюн 4-4-4 и дневник самочувствия',
  },
  review: {
    title: 'Итоги недели',
    hint: 'Летопись активности на 12 недель, время по сферам, топ-3 навыка и рефлексия «Нить Норн»',
  },
};

const CONTEXT_PREFS_KEY = 'crown-mimir-context-prefs';

export function readContextSelection(): AssistantContextSelection {
  const defaults: AssistantContextSelection = {
    section: true,
    atlas: true,
    tasks: true,
    habits: true,
    review: true,
    skill: true,
  };
  try {
    const raw = window.localStorage.getItem(CONTEXT_PREFS_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<AssistantContextSelection> | null;
    if (!parsed || typeof parsed !== 'object') return defaults;
    return {
      section: typeof parsed.section === 'boolean' ? parsed.section : true,
      atlas: typeof parsed.atlas === 'boolean' ? parsed.atlas : true,
      tasks: typeof parsed.tasks === 'boolean' ? parsed.tasks : true,
      habits: typeof parsed.habits === 'boolean' ? parsed.habits : true,
      review: typeof parsed.review === 'boolean' ? parsed.review : true,
      skill: typeof parsed.skill === 'boolean' ? parsed.skill : true,
    };
  } catch {
    return defaults;
  }
}

export function writeContextSelection(selection: AssistantContextSelection): void {
  try {
    window.localStorage.setItem(CONTEXT_PREFS_KEY, JSON.stringify(selection));
  } catch { /* Storage full or blocked. */ }
}

export function summarizeSkill(title: string, description: string, minutes: number, today: string, skill?: Skill): AssistantSkillContext {
  const week = new Set(getLastNDays(7, today));
  const month = new Set(getLastNDays(30, today));
  const entries = skill?.history.filter((entry) => month.has(entry.date)) ?? [];
  return {
    title: title.slice(0, 80),
    description: description.slice(0, 600),
    minutes,
    level: skill?.level ?? 1,
    entries7: entries.filter((entry) => week.has(entry.date)).length,
    entries30: entries.length,
    xp30: entries.reduce((total, entry) => total + entry.xpGained, 0),
  };
}

function summarizeAtlasActivity(skill: Skill | undefined, week: Set<string>, month: Set<string>) {
  const entries = skill?.history.filter((entry) => month.has(entry.date)) ?? [];
  return {
    level: Math.max(1, skill?.level ?? 1),
    currentXp: Math.max(0, skill?.currentXp ?? 0),
    xpToNextLevel: Math.max(1, skill?.xpToNextLevel ?? 100),
    entries7: entries.filter((entry) => week.has(entry.date)).length,
    entries30: entries.length,
    xp30: Math.max(0, entries.reduce((total, entry) => total + entry.xpGained, 0)),
  };
}

export function summarizeAtlas(skills: Skill[], crownLayout: CrownLayout, spheres: LifeSphere[], today: string): AssistantAtlasContext {
  const week = new Set(getLastNDays(7, today));
  const month = new Set(getLastNDays(30, today));
  const sphereNames = new Map(spheres.map((sphere) => [sphere.id, sphere.name.trim().slice(0, 80)]));
  const builtWorlds = buildCrownWorlds(skills, crownLayout);
  const leafTitles = new Map<string, string>();

  for (const world of builtWorlds) {
    for (const branch of world.branches) {
      for (const leaf of branch.leaves) {
        const title = leaf.title.trim().slice(0, 80);
        if (!title) continue;
        leafTitles.set(leaf.id, title);
        if (leaf.existingId) leafTitles.set(leaf.existingId, title);
      }
    }
  }
  for (const skill of skills) {
    const title = skill.name.trim().slice(0, 80);
    if (title && !leafTitles.has(skill.id)) leafTitles.set(skill.id, title);
  }

  const placedSkillIds = new Set<string>();
  const worlds: AssistantAtlasWorld[] = builtWorlds.slice(0, 12).map((world) => ({
    title: world.title.trim().slice(0, 80) || 'Мир',
    subtitle: world.subtitle.trim().slice(0, 120),
    branches: world.branches.slice(0, 24).map((branch) => ({
      title: branch.title.trim().slice(0, 80) || 'Ветвь',
      skills: branch.leaves.slice(0, 40).map((leaf) => {
        const skill = findCrownSkill(leaf, skills);
        if (skill) placedSkillIds.add(skill.id);
        const sphere = sphereNames.get(leaf.sphereId ?? world.sphereId);
        const requires = leaf.requires ? (leafTitles.get(leaf.requires) ?? leaf.requires).slice(0, 80) : undefined;
        const activity = summarizeAtlasActivity(skill, week, month);
        const isUntouchedTemplate = activity.level === 1 && activity.currentXp === 0 && activity.entries30 === 0;
        return {
          title: leaf.title.trim().slice(0, 80) || 'Навык',
          description: isUntouchedTemplate ? '' : leaf.description.trim().slice(0, 240),
          minutes: Math.max(0, Math.round(leaf.minutes)),
          ...activity,
          ...(requires ? { requires } : {}),
          ...(sphere ? { sphere } : {}),
        };
      }),
    })),
  }));

  const librarySkills: AssistantAtlasSkill[] = skills
    .filter((skill) => !skill.archived && !placedSkillIds.has(skill.id))
    .slice(0, 80)
    .map((skill) => {
      const sphere = sphereNames.get(skill.sphereId);
      const requires = skill.requiresNodeId ? (leafTitles.get(skill.requiresNodeId) ?? skill.requiresNodeId).slice(0, 80) : undefined;
      const activity = summarizeAtlasActivity(skill, week, month);
      const isUntouchedTemplate = activity.level === 1 && activity.currentXp === 0 && activity.entries30 === 0;
      return {
        title: skill.name.trim().slice(0, 80) || 'Навык',
        description: isUntouchedTemplate ? '' : skill.description.trim().slice(0, 240),
        minutes: Math.max(0, Math.round(skill.practiceMinutes ?? 25)),
        ...activity,
        ...(requires ? { requires } : {}),
        ...(sphere ? { sphere } : {}),
      };
    });

  const archivedTitles = skills
    .filter((skill) => skill.archived)
    .slice(0, 60)
    .map((skill) => skill.name.trim().slice(0, 80))
    .filter(Boolean);

  return { worlds, librarySkills, archivedTitles };
}

export function countAtlasStats(atlas: AssistantAtlasContext) {
  let branches = 0;
  let treeSkills = 0;
  for (const world of atlas.worlds) {
    branches += world.branches.length;
    for (const branch of world.branches) {
      treeSkills += branch.skills.length;
    }
  }
  return {
    worlds: atlas.worlds.length,
    branches,
    treeSkills,
    librarySkills: atlas.librarySkills.length,
    archived: atlas.archivedTitles.length,
  };
}

export function summarizeAppContext({
  activeScreen,
  tasks,
  habits,
  chains,
  checkIns,
  reflections,
  weeklyReviews,
  profile,
  today,
}: {
  activeScreen: ScreenId;
  tasks: TaskBlock[];
  habits: Habit[];
  chains: HabitChain[];
  checkIns: DailyCheckIn[];
  reflections: Record<string, DailyReflection>;
  weeklyReviews: Record<string, WeeklyReviewData>;
  profile: UserProfile;
  today: string;
}): AssistantAppContext {
  const screenInfo = SCREEN_CONTEXT_INFO[activeScreen];
  const dayTasks = tasks.filter((task) => isIntentionalTask(task, today));
  const todayTotal = Math.min(200, dayTasks.length);
  const todayDone = Math.min(todayTotal, dayTasks.filter((task) => task.isCompleted).length);
  const overdueCount = Math.min(
    500,
    tasks.filter((task) => !task.isCompleted && getTaskPlacement(task) === 'day' && task.date < today).length,
  );
  const backlogCount = Math.min(500, tasks.filter((task) => isInQueue(task, today)).length);
  const weekSet = new Set(getLastNDays(7, today));
  const focusMinutes7 = Math.min(10080, Math.round(sumFocusSeconds(tasks, weekSet) / 60));

  const bigThree = dayTasks
    .filter((task) => task.isBigThree)
    .slice(0, 5)
    .map((task) => ({
      title: task.title.trim().slice(0, 140) || 'Приоритет',
      done: task.isCompleted,
      ...(task.startTime ? { time: task.startTime.slice(0, 16) } : {}),
    }));

  const upcoming = dayTasks
    .filter((task) => !task.isCompleted && !task.isBigThree)
    .slice(0, 8)
    .map((task) => ({
      title: task.title.trim().slice(0, 140) || 'Задача',
      ...(task.startTime ? { time: task.startTime.slice(0, 16) } : {}),
      minutes: Math.min(1440, Math.max(1, Math.round(task.durationMinutes || 25))),
    }));

  const activeHabits = habits
    .filter(isHabitActive)
    .slice(0, 12)
    .map((habit) => ({
      title: habit.title.trim().slice(0, 120) || 'Привычка',
      doneToday: getHabitMark(habit, today),
      entries7: Math.min(100, getHabitTrajectory([habit], today, 7).completed),
    }));

  const nowMs = Date.now();
  const activeChains = chains
    .filter((chain) => chain.active)
    .slice(0, 12)
    .map((chain) => ({
      title: chain.title.trim().slice(0, 120) || 'Оковы',
      days: Math.min(10000, Math.max(0, getChainElapsed(chain, nowMs).days)),
      urges: Math.min(10000, chain.urges.length),
      replacement: chain.replacement.trim().slice(0, 180) || 'Замена',
    }));

  const latestRaw = [...checkIns].sort((first, second) => second.date.localeCompare(first.date))[0];
  const latestCheckIn = latestRaw
    ? {
        date: latestRaw.date.slice(0, 16),
        ...(typeof latestRaw.energy === 'number' && latestRaw.energy >= 1 && latestRaw.energy <= 10 ? { energy: latestRaw.energy } : {}),
        ...(typeof latestRaw.focus === 'number' && latestRaw.focus >= 1 && latestRaw.focus <= 10 ? { focus: latestRaw.focus } : {}),
        ...(typeof latestRaw.stress === 'number' && latestRaw.stress >= 1 && latestRaw.stress <= 10 ? { stress: latestRaw.stress } : {}),
        ...(latestRaw.note.trim() ? { note: latestRaw.note.trim().slice(0, 800) } : {}),
      }
    : undefined;

  const weekStart = getWeekStartISO(today);
  const weekReview = weeklyReviews[weekStart];
  const norn = weekReview && (weekReview.wins.trim() || weekReview.imbalanceReason.trim() || weekReview.nextWeekFocus.trim())
    ? {
        ...(weekReview.wins.trim() ? { wins: weekReview.wins.trim().slice(0, 700) } : {}),
        ...(weekReview.imbalanceReason.trim() ? { reason: weekReview.imbalanceReason.trim().slice(0, 700) } : {}),
        ...(weekReview.nextWeekFocus.trim() ? { next: weekReview.nextWeekFocus.trim().slice(0, 240) } : {}),
      }
    : undefined;

  const yesterdayNextStep = reflections[addDaysISO(today, -1)]?.nextStep?.trim().slice(0, 240) || undefined;

  return {
    section: {
      id: activeScreen,
      title: screenInfo.title,
      hint: screenInfo.hint,
    },
    tasks: {
      todayTotal,
      todayDone,
      bigThree,
      upcoming,
      overdueCount,
      backlogCount,
      focusMinutes7,
    },
    habits: {
      activeHabits,
      activeChains,
    },
    review: {
      profileLevel: Math.min(100, Math.max(1, Math.round(profile.level || 1))),
      todayClosed: Boolean(reflections[today]),
      ...(yesterdayNextStep ? { yesterdayNextStep } : {}),
      ...(latestCheckIn ? { latestCheckIn } : {}),
      ...(norn ? { norn } : {}),
    },
  };
}

export function pickAppContext(
  full: AssistantAppContext,
  selection: AssistantContextSelection,
): AssistantAppContext | undefined {
  const picked: AssistantAppContext = {};
  if (selection.section && full.section) picked.section = full.section;
  if (selection.tasks && full.tasks) picked.tasks = full.tasks;
  if (selection.habits && full.habits) picked.habits = full.habits;
  if (selection.review && full.review) picked.review = full.review;
  return Object.keys(picked).length ? picked : undefined;
}
