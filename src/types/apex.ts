export type SphereId = 'business' | 'sport' | 'university' | 'personal' | 'english' | (string & {});

export interface LifeSphere {
  id: SphereId;
  name: string;
  color: string; // HEX код
  targetHoursPerWeek: number; // Целевое время в неделю для расчета баланса
  icon: string;
  description?: string;
}

export interface SkillHistoryEntry {
  date: string; // YYYY-MM-DD
  xpGained: number;
  source: string;
  sourceId?: string;
}

export interface Skill {
  id: string;
  name: string;
  sphereId: SphereId;
  level: number;
  currentXp: number;
  xpToNextLevel: number; // Формула: level * 100
  description: string;
  icon?: string;
  history: SkillHistoryEntry[];
  practiceMinutes?: number;
  crownNodeId?: string;
  crownBranchId?: string | null;
  requiresNodeId?: string | null;
  archived?: boolean;
}

export type SkillDraft = Pick<Skill, 'id' | 'name' | 'sphereId' | 'description' | 'icon'>;
export type SkillEdit = Omit<SkillDraft, 'id'> & { practiceMinutes: number; crownBranchId: string | null; requiresNodeId: string | null };
export type SkillTarget = { skillId?: string; nodeId?: string };

export interface ForgeTaskLink {
  planId: string;
  stageId: string;
  stepId: string;
}

export interface TaskBlock {
  id: string;
  title: string;
  sphereId: SphereId;
  skillId?: string; // Привязка к конкретному навыку
  date: string; // YYYY-MM-DD
  startTime?: string; // "09:00" (если отсутствует — задача находится в бэклоге)
  durationMinutes: number;
  xpReward: number;
  isCompleted: boolean;
  isBigThree: boolean; // Входит ли в Топ-3 приоритета дня
  placement?: 'day' | 'backlog';
  energy?: Effort;
  completedOn?: string;
  focusSessions?: { date: string; seconds: number }[];
  deferredPlans?: { date: string; durationMinutes: number }[];
  forgeLink?: ForgeTaskLink;
}

export type TaskDraft = Pick<TaskBlock, 'title' | 'sphereId' | 'skillId' | 'date' | 'startTime' | 'durationMinutes' | 'isBigThree' | 'forgeLink'> & {
  energy: Effort;
  placement: 'day' | 'backlog';
};

export type Effort = 'low' | 'medium' | 'high';
export type HabitMark = 'full' | 'minimum';
export type Theme = 'dark' | 'light' | 'glass' | 'system';

export type HabitCue =
  | { kind: 'anchor'; trigger: string }
  | { kind: 'time'; time: string; location: string };

export interface HabitPlan {
  identityStatement: string;
  cue: HabitCue;
  action?: string;
  twoMinuteVersion: string;
  expectedMinutes: number;
  energy: Effort;
  enjoyablePairing: string;
  reward?: string;
  weekdays: number[];
}

export interface HabitWindow {
  startsOn: string;
  endsBefore?: string;
  weekdays: number[];
}

export interface Habit {
  id: string;
  title: string;
  sphereId: SphereId;
  skillId?: string;
  xpReward: number;
  completedDates: string[]; // Массив дат YYYY-MM-DD
  minimumDates?: string[];
  plan?: HabitPlan;
  windows?: HabitWindow[];
}

export interface UrgeEntry {
  id: string;
  at: string;
  excuse: string;
  usedTimer: boolean;
}

export interface SlipEntry {
  id: string;
  at: string;
  trigger: string;
  nextStep?: string;
  previousDays: number;
}

export interface HabitChain {
  id: string;
  title: string;
  replacement: string;
  sphereId: SphereId;
  skillId?: string;
  startedAt: string;
  bestStreakDays: number;
  active: boolean;
  moneyPerDay?: number;
  minutesPerDay?: number;
  urges: UrgeEntry[];
  slips: SlipEntry[];
}

export type HabitChainDraft = Pick<HabitChain, 'title' | 'replacement' | 'sphereId' | 'skillId' | 'active' | 'moneyPerDay' | 'minutesPerDay'>;

export interface DailyCheckIn {
  date: string; // YYYY-MM-DD
  energy?: number;
  focus?: number;
  stress?: number;
  note: string;
}

export type OpenLoopDecision = 'backlog' | 'tomorrow';

export interface DailyReflection {
  date: string;
  win: string;
  nextStep: string;
  closedAt: string;
  movedToTomorrow: number;
  movedToBacklog: number;
}

export interface WeeklyReviewData {
  weekStart: string; // YYYY-MM-DD (понедельник)
  wins: string;
  imbalanceReason: string;
  nextWeekFocus: string;
  updatedAt?: string;
}

export interface UserProfile {
  name: string;
  level: number;
  currentXp: number;
  xpToNextLevel: number;
  streakOffsetDays?: number;
}

export type ForgeTrackId = 'theory' | 'practice' | 'revenue' | 'custom';

export interface ForgeStep {
  id: string;
  title: string;
  track: ForgeTrackId;
  notes?: string;
  skillId?: string;
  sphereId: SphereId;
  estimatedMinutes: number;
  xpReward: number;
  isCompleted: boolean;
  completedOn?: string;
  targetDate?: string;
  resourceIds?: string[];
}

export interface ForgeStage {
  id: string;
  title: string;
  subtitle?: string;
  weekNumber?: number;
  steps: ForgeStep[];
}

export interface ForgeResourceLink {
  label: string;
  url: string;
}

export interface ForgeResource {
  id: string;
  direction: string;
  title: string;
  links: ForgeResourceLink[];
  focus: string;
  skillId?: string;
  isStudied?: boolean;
}

export interface ForgePlaybookItem {
  id: string;
  heading: string;
  body: string;
  bullets?: string[];
}

export interface ForgePlaybookSection {
  id: string;
  kind: 'protocol' | 'script' | 'note';
  title: string;
  subtitle?: string;
  items: ForgePlaybookItem[];
}

export interface ForgeCadence {
  weekdayMinutes: number;
  weekendMinutes: number;
  weeklyHoursLabel: string;
}

export interface ForgePlan {
  id: string;
  title: string;
  subtitle: string;
  artifactName: string;
  cadence: ForgeCadence;
  defaultSphereId: SphereId;
  startDate?: string;
  stages: ForgeStage[];
  resources: ForgeResource[];
  playbooks: ForgePlaybookSection[];
  archived?: boolean;
  createdAt: string;
}

export type ForgeStepDraft = Pick<
  ForgeStep,
  'title' | 'track' | 'notes' | 'skillId' | 'sphereId' | 'estimatedMinutes' | 'xpReward' | 'targetDate' | 'resourceIds'
>;

export type ForgePlanDraft = {
  title: string;
  subtitle: string;
  artifactName: string;
  weekdayMinutes: number;
  weekendMinutes: number;
  weeklyHoursLabel?: string;
  defaultSphereId: SphereId;
  startDate?: string;
  initialStages?: Array<{ title: string; subtitle?: string }>;
};

export type ForgeResourceDraft = Pick<ForgeResource, 'direction' | 'title' | 'links' | 'focus' | 'skillId'>;

export interface ForgeSlotInput {
  date: string;
  startTime?: string;
  durationMinutes: number;
  energy: Effort;
  isBigThree?: boolean;
}

export type ScreenId = 'dashboard' | 'skills' | 'forge' | 'timeline' | 'habits' | 'review';
