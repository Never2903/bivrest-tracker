import { buildCrownWorlds, CROWN_WORLD_TEMPLATES, getActiveCrownWorldTemplates, type CrownWorld } from '../data/crownTree.ts';
import type { Skill } from '../types/apex.ts';
import { isActivityXpSource, type WorkspaceData } from './persistence.ts';

export const RAGNAROK_SECTIONS = ['worlds', 'schedule', 'skills'] as const;
export type RagnarokSection = (typeof RAGNAROK_SECTIONS)[number];

export function getRagnarokCounts({ skills, crownLayout, tasks }: Pick<WorkspaceData, 'skills' | 'crownLayout' | 'tasks'>): Record<RagnarokSection, number> {
  const worlds = buildCrownWorlds(skills, crownLayout);
  const skillIds = new Set(skills.map(({ id }) => id));
  for (const world of worlds) for (const branch of world.branches) for (const leaf of branch.leaves) {
    skillIds.add(leaf.existingId ?? leaf.id);
  }
  return { worlds: worlds.length, schedule: tasks.length, skills: skillIds.size };
}

export function detachWorldSkills(skills: Skill[], worlds: CrownWorld[]): Skill[] {
  const branches = worlds.flatMap((world) => world.branches);
  const branchIds = new Set(branches.map(({ id }) => id));
  const nodeIds = new Map(branches.flatMap((branch) => branch.leaves.map((leaf) => [leaf.existingId ?? leaf.id, leaf.id] as const)));
  return skills.map((skill) => {
    if (skill.crownBranchId !== undefined) {
      return skill.crownBranchId && branchIds.has(skill.crownBranchId) ? { ...skill, crownBranchId: null } : skill;
    }
    const nodeId = nodeIds.get(skill.id);
    return nodeId ? { ...skill, crownBranchId: null, crownNodeId: skill.crownNodeId ?? nodeId } : skill;
  });
}

export function resetRagnarokData(state: WorkspaceData, sections: readonly RagnarokSection[]): Partial<WorkspaceData> {
  const patch: Partial<WorkspaceData> = {};
  const removeWorlds = sections.includes('worlds');
  const removeSkills = sections.includes('skills');
  const removeSchedule = sections.includes('schedule');

  if (removeWorlds || removeSkills) {
    const layout = { ...state.crownLayout };
    if (removeWorlds) {
      for (const { id } of getActiveCrownWorldTemplates(layout)) {
        layout[id] = { removed: true, hiddenNodes: layout[id]?.hiddenNodes };
      }
      if (!removeSkills) {
        const worlds = buildCrownWorlds(state.skills.map((skill) => skill.archived ? { ...skill, archived: false } : skill), state.crownLayout);
        patch.skills = detachWorldSkills(state.skills, worlds);
      }
    }
    if (removeSkills) {
      for (const { id, title, subtitle, branches } of CROWN_WORLD_TEMPLATES) {
        const hiddenNodes = branches.flatMap((branch) => branch.leaves.map((leaf) => leaf.id));
        if (hiddenNodes.length === 0) continue;
        const previous = layout[id] ?? { title, subtitle, branches: branches.map(({ id, title }) => ({ id, title })) };
        layout[id] = { ...previous, hiddenNodes };
      }
    }
    patch.crownLayout = layout;
  }

  if (removeSkills) {
    const detach = <T extends { skillId?: string }>(record: T): T => record.skillId ? { ...record, skillId: undefined } : record;
    patch.skills = [];
    if (!removeSchedule) patch.tasks = state.tasks.map(detach);
    patch.habits = state.habits.map(detach);
    patch.chains = state.chains.map(detach);
  }

  if (removeSkills || removeSchedule) {
    // Keep credited profile XP reversible from activities that still exist.
    const detachedSkillXp = { ...state.detachedSkillXp };
    if (removeSkills) {
      for (const skill of state.skills) for (const { sourceId, xpGained } of skill.history) {
        if (sourceId && isActivityXpSource(sourceId)) detachedSkillXp[sourceId] = xpGained;
      }
    }
    if (removeSchedule) {
      for (const sourceId of Object.keys(detachedSkillXp)) {
        if (sourceId.startsWith('task:')) delete detachedSkillXp[sourceId];
      }
      patch.tasks = [];
    }
    patch.detachedSkillXp = detachedSkillXp;
  }
  return patch;
}
