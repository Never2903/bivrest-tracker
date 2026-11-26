import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSeedData } from '../src/data/seedData.ts';
import { CROWN_WORLDS } from '../src/data/crownTree.ts';
import { DATA_VERSION, normalizeWorkspace } from '../src/store/persistence.ts';
import { getRagnarokCounts, RAGNAROK_SECTIONS, resetRagnarokData } from '../src/store/ragnarok.ts';

function demoWorkspace() {
  const state = normalizeWorkspace({ ...createSeedData(), isDemo: true }, DATA_VERSION);
  const [world] = CROWN_WORLDS;
  const [skill] = state.skills;
  const [task] = state.tasks;
  const [habit] = state.habits;
  skill.archived = true;
  skill.crownBranchId = world.branches[0].id;
  skill.history.push(
    { date: task.date, xpGained: 25, source: 'Задача', sourceId: `task:${task.id}` },
    { date: task.date, xpGained: 15, source: 'Привычка', sourceId: `habit:${habit.id}:${task.date}` },
  );
  task.skillId = skill.id;
  habit.skillId = skill.id;
  state.chains = [{ id: 'chain-test', title: 'Пауза', replacement: 'Встать', sphereId: skill.sphereId, skillId: skill.id, startedAt: new Date().toISOString(), active: true, bestStreakDays: 0, urges: [], slips: [] }];
  return state;
}

test('removing worlds detaches existing library skills, including archived skills, and keeps progress', () => {
  const state = demoWorkspace();
  const reset = { ...state, ...resetRagnarokData(state, ['worlds']) };
  assert.equal(getRagnarokCounts(reset).worlds, 0);
  assert.equal(reset.skills.length, state.skills.length);
  assert.equal(reset.skills[0].crownBranchId, null);
  assert.equal(reset.skills[0].history, state.skills[0].history);
  assert.equal(reset.tasks, state.tasks);
  assert.equal(reset.habits, state.habits);
});

test('removing skills clears links and preserves reversible XP credit for remaining activities', () => {
  const state = demoWorkspace();
  const [task] = state.tasks;
  const [habit] = state.habits;
  const reset = { ...state, ...resetRagnarokData(state, ['skills']) };
  assert.equal(getRagnarokCounts(reset).skills, 0);
  assert.equal(getRagnarokCounts(reset).worlds, CROWN_WORLDS.length);
  assert.equal(reset.tasks.length, state.tasks.length);
  assert.equal(reset.tasks[0].skillId, undefined);
  assert.equal(reset.habits[0].skillId, undefined);
  assert.equal(reset.chains[0].skillId, undefined);
  assert.equal(reset.detachedSkillXp[`task:${task.id}`], 25);
  assert.equal(reset.detachedSkillXp[`habit:${habit.id}:${task.date}`], 15);
  assert.equal(reset.profile, state.profile);
});

test('reset survives a backup round trip and re-adding a world keeps its deleted skills hidden', () => {
  const state = demoWorkspace();
  const reset = normalizeWorkspace(JSON.parse(JSON.stringify({ ...state, ...resetRagnarokData(state, RAGNAROK_SECTIONS) })), DATA_VERSION);
  assert.deepEqual(getRagnarokCounts(reset), { worlds: 0, schedule: 0, skills: 0 });
  assert.equal(reset.habits.length, state.habits.length);
  assert.equal(reset.chains.length, state.chains.length);
  assert.equal(reset.detachedSkillXp[`task:${state.tasks[0].id}`], undefined);
  const [world] = CROWN_WORLDS;
  reset.crownLayout[world.id] = { title: world.title, subtitle: world.subtitle, branches: world.branches, hiddenNodes: reset.crownLayout[world.id].hiddenNodes };
  assert.deepEqual(getRagnarokCounts(reset), { worlds: 1, schedule: 0, skills: 0 });
});
