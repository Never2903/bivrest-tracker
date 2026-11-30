import type {
  ForgeCadence,
  ForgePlan,
  ForgeStage,
  ForgeStep,
  Skill,
  TaskBlock,
} from '../types/apex.ts';
import { parseLocalDate } from './date.ts';

export function isSafeHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function getStageStats(stage: ForgeStage) {
  const total = stage.steps.length;
  const completed = stage.steps.filter((step) => step.isCompleted).length;
  const minutes = stage.steps.reduce((sum, step) => sum + step.estimatedMinutes, 0);
  const completedMinutes = stage.steps.reduce(
    (sum, step) => sum + (step.isCompleted ? step.estimatedMinutes : 0),
    0,
  );
  return {
    total,
    completed,
    percent: total ? Math.round((completed / total) * 100) : 0,
    minutes,
    completedMinutes,
  };
}

export function getPlanStats(plan: ForgePlan) {
  let totalSteps = 0;
  let completedSteps = 0;
  let totalMinutes = 0;
  let completedMinutes = 0;
  let totalXp = 0;
  let earnedXp = 0;

  for (const stage of plan.stages) {
    for (const step of stage.steps) {
      totalSteps += 1;
      totalMinutes += step.estimatedMinutes;
      totalXp += step.xpReward;
      if (step.isCompleted) {
        completedSteps += 1;
        completedMinutes += step.estimatedMinutes;
        earnedXp += step.xpReward;
      }
    }
  }

  const totalResources = plan.resources.length;
  const studiedResources = plan.resources.filter((res) => res.isStudied).length;

  return {
    totalSteps,
    completedSteps,
    percent: totalSteps ? Math.round((completedSteps / totalSteps) * 100) : 0,
    totalMinutes,
    completedMinutes,
    totalXp,
    earnedXp,
    totalResources,
    studiedResources,
  };
}

export function getNextForgeStep(
  plan: ForgePlan,
): { stage: ForgeStage; step: ForgeStep } | undefined {
  let datedCandidate: { stage: ForgeStage; step: ForgeStep } | undefined;
  let firstUncompleted: { stage: ForgeStage; step: ForgeStep } | undefined;

  for (const stage of plan.stages) {
    for (const step of stage.steps) {
      if (step.isCompleted) continue;
      if (!firstUncompleted) firstUncompleted = { stage, step };
      if (
        step.targetDate &&
        (!datedCandidate || step.targetDate < (datedCandidate.step.targetDate ?? ''))
      ) {
        datedCandidate = { stage, step };
      }
    }
  }

  return datedCandidate ?? firstUncompleted;
}

export function getStepLinkedTasks(
  tasks: TaskBlock[],
  planId: string,
  stepId: string,
): TaskBlock[] {
  return tasks
    .filter((task) => task.forgeLink?.planId === planId && task.forgeLink.stepId === stepId)
    .sort((a, b) => a.date.localeCompare(b.date) || (a.startTime ?? '24:00').localeCompare(b.startTime ?? '24:00'));
}

export function suggestForgeSlotMinutes(
  dateISO: string,
  cadence: ForgeCadence,
  stepEstimatedMinutes: number,
): number {
  const day = parseLocalDate(dateISO).getDay();
  const isWeekend = day === 0 || day === 6;
  const budget = isWeekend ? cadence.weekendMinutes : cadence.weekdayMinutes;
  const clampedStep = Math.max(30, Math.min(180, stepEstimatedMinutes));
  return Math.max(30, Math.min(180, Math.min(clampedStep, budget)));
}

export interface ForgeSkillSummary {
  skill: Skill;
  totalSteps: number;
  completedSteps: number;
  earnedXp: number;
  remainingXp: number;
}

export function getPlanSkillBreakdown(plan: ForgePlan, skills: Skill[]): ForgeSkillSummary[] {
  const byId = new Map(skills.map((skill) => [skill.id, skill]));
  const stats = new Map<string, Omit<ForgeSkillSummary, 'skill'>>();

  for (const stage of plan.stages) {
    for (const step of stage.steps) {
      if (!step.skillId || !byId.has(step.skillId)) continue;
      const current = stats.get(step.skillId) ?? {
        totalSteps: 0,
        completedSteps: 0,
        earnedXp: 0,
        remainingXp: 0,
      };
      current.totalSteps += 1;
      if (step.isCompleted) {
        current.completedSteps += 1;
        current.earnedXp += step.xpReward;
      } else {
        current.remainingXp += step.xpReward;
      }
      stats.set(step.skillId, current);
    }
  }

  return Array.from(stats.entries())
    .map(([skillId, summary]) => ({ skill: byId.get(skillId)!, ...summary }))
    .sort((a, b) => b.totalSteps - a.totalSteps || a.skill.name.localeCompare(b.skill.name, 'ru'));
}
