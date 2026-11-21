import type { LifeSphere, Skill } from '../types/apex';
import { getLastNDays } from '../utils/date';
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

export interface AssistantMessage {
  role: 'user' | 'assistant';
  text: string;
}

export function summarizeSkill(title: string, description: string, minutes: number, today: string, skill?: Skill): AssistantSkillContext {
  const week = new Set(getLastNDays(7, today));
  const month = new Set(getLastNDays(30, today));
  const entries = skill?.history.filter((entry) => month.has(entry.date)) ?? [];
  return {
    title: title.slice(0, 80), description: description.slice(0, 600), minutes, level: skill?.level ?? 1,
    entries7: entries.filter((entry) => week.has(entry.date)).length, entries30: entries.length,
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
        return {
          title: leaf.title.trim().slice(0, 80) || 'Навык',
          description: leaf.description.trim().slice(0, 240),
          minutes: Math.max(0, Math.round(leaf.minutes)),
          ...summarizeAtlasActivity(skill, week, month),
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
      return {
        title: skill.name.trim().slice(0, 80) || 'Навык',
        description: skill.description.trim().slice(0, 240),
        minutes: Math.max(0, Math.round(skill.practiceMinutes ?? 25)),
        ...summarizeAtlasActivity(skill, week, month),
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
