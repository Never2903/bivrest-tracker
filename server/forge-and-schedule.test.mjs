import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { createB2BForgePlan, createForgeTechnicalSkills, FORGE_PLAN_TEMPLATES } from '../src/data/nidavellir.ts';
import { createEmptyWorkspace, DATA_VERSION, isActivityXpSource, normalizeWorkspace } from '../src/store/persistence.ts';
import { applyFlexibleShift, formatShiftNotice, resolveFlexibleDaySchedule } from '../src/utils/behavior.ts';
import { getNextForgeStep, getPlanSkillBreakdown, getPlanStats, getStageStats, suggestForgeSlotMinutes } from '../src/utils/forge.ts';
import {
  buildMorningNotificationItems,
  buildTaskNotificationItems,
  buildTimerNotificationItem,
  DEFAULT_NOTIFICATION_PREFS,
  MORNING_NOTIFICATION_DAYS,
  normalizeNotificationPrefs,
  NOTIFICATION_CHANNELS,
  TASK_NOTIFICATION_ID_MIN,
  TIMER_FOCUS_NOTIFICATION_ID,
} from '../src/utils/notificationSchedule.ts';

const DAY = '2026-11-30';

function makeTask(id, startTime, durationMinutes, isCompleted = false) {
  return {
    id,
    title: `Task ${id}`,
    sphereId: 'university',
    date: DAY,
    startTime,
    durationMinutes,
    xpReward: 20,
    isCompleted,
    isBigThree: false,
    placement: 'day',
  };
}

test('Flexible schedule cascades overlapping uncompleted tasks forward and leaves distant tasks untouched', () => {
  const tasks = [
    makeTask('a', '09:00', 60),
    makeTask('b', '10:00', 60),
    makeTask('c', '11:00', 30),
    makeTask('d', '15:00', 45),
  ];

  const res = resolveFlexibleDaySchedule(tasks, DAY, { id: 'a', startTime: '10:00', durationMinutes: 60 });
  assert.equal(res.ok, true);
  assert.equal(res.shiftedCount, 2);
  assert.equal(res.unscheduledCount, 0);
  assert.equal(res.shifted.get('b'), '11:00');
  assert.equal(res.shifted.get('c'), '12:00');
  assert.equal(res.shifted.has('d'), false);

  const updated = applyFlexibleShift(tasks, res.shifted);
  assert.equal(updated.find((t) => t.id === 'b')?.startTime, '11:00');
  assert.equal(updated.find((t) => t.id === 'c')?.startTime, '12:00');
  assert.equal(updated.find((t) => t.id === 'd')?.startTime, '15:00');
});

test('Flexible schedule pushes adjacent uncompleted task when duration increases', () => {
  const tasks = [makeTask('a', '10:00', 60), makeTask('b', '11:00', 45)];
  const res = resolveFlexibleDaySchedule(tasks, DAY, { id: 'a', startTime: '10:00', durationMinutes: 75 });
  assert.equal(res.ok, true);
  assert.equal(res.shiftedCount, 1);
  assert.equal(res.shifted.get('b'), '11:15');
});

test('Flexible schedule flows shifted tasks around completed blocks without moving completed tasks', () => {
  const tasks = [
    makeTask('a', '09:00', 60),
    makeTask('b', '10:00', 60),
    makeTask('done', '11:00', 60, true),
    makeTask('c', '12:00', 30),
  ];

  const res = resolveFlexibleDaySchedule(tasks, DAY, { id: 'a', startTime: '10:00', durationMinutes: 60 });
  assert.equal(res.ok, true);
  assert.equal(res.shifted.get('b'), '12:00');
  assert.equal(res.shifted.get('c'), '13:00');
  assert.equal(res.shifted.has('done'), false);
});

test('Flexible schedule rejects moving directly onto a completed task', () => {
  const tasks = [makeTask('a', '09:00', 60), makeTask('done', '10:00', 60, true)];
  const res = resolveFlexibleDaySchedule(tasks, DAY, { id: 'a', startTime: '10:30', durationMinutes: 60 });
  assert.equal(res.ok, false);
});

test('Flexible schedule demotes overflowing tasks past 24:00 to flexible day time while keeping shorter later tasks', () => {
  const tasks = [
    makeTask('a', '22:00', 60),
    makeTask('long', '22:30', 90),
    makeTask('short', '23:30', 30),
  ];

  const res = resolveFlexibleDaySchedule(tasks, DAY, { id: 'a', startTime: '22:30', durationMinutes: 60 });
  assert.equal(res.ok, true);
  assert.equal(res.unscheduledCount, 1);
  assert.equal(res.shifted.get('long'), undefined);
  assert.equal(res.shifted.has('long'), true);
  assert.equal(res.shifted.has('short'), false);
  assert.equal(formatShiftNotice(0, 1), 'Переведено в гибкое время дня: 1');
});

test('Persistence v8 -> v9 migration seeds B2B plan and 4 technical skills without duplicating existing skills', () => {
  const empty = createEmptyWorkspace();
  const v8Workspace = {
    ...empty,
    skills: empty.skills.filter((s) => !s.id.startsWith('skill-ts-') && !s.id.startsWith('skill-backend-') && !s.id.startsWith('skill-sec-') && !s.id.startsWith('skill-devops-')),
  };
  delete v8Workspace.forgePlans;

  const migrated = normalizeWorkspace(v8Workspace, 8);
  assert.equal(migrated.forgePlans.length, 1);
  assert.equal(migrated.forgePlans[0].stages.length, 4);
  assert.equal(migrated.forgePlans[0].resources.length, 8);

  const techIds = createForgeTechnicalSkills().map((s) => s.id);
  for (const id of techIds) {
    assert.equal(migrated.skills.filter((s) => s.id === id).length, 1);
  }

  // Re-normalizing at current version with deleted plans keeps empty array
  const v9EmptyPlans = normalizeWorkspace({ ...migrated, forgePlans: [] }, DATA_VERSION);
  assert.equal(v9EmptyPlans.forgePlans.length, 0);

  // Unsafe javascript: links are stripped during normalization
  const withUnsafeLink = normalizeWorkspace({
    ...migrated,
    forgePlans: [
      {
        ...migrated.forgePlans[0],
        resources: [
          {
            id: 'res-xss',
            direction: 'Test',
            title: 'Unsafe',
            links: [
              { label: 'Bad', url: 'javascript:alert(1)' },
              { label: 'Good', url: 'https://zod.dev/' },
            ],
            focus: 'test',
          },
        ],
      },
    ],
  }, DATA_VERSION);
  assert.deepEqual(withUnsafeLink.forgePlans[0].resources[0].links, [{ label: 'Good', url: 'https://zod.dev/' }]);
  assert.equal(isActivityXpSource('forge:plan:step'), true);
});

test('Forge helper functions compute stats, next step priority, cadence slot minutes, and skill breakdown', () => {
  const plan = createB2BForgePlan();
  const initialStats = getPlanStats(plan);
  assert.equal(initialStats.totalSteps, 32);
  assert.equal(initialStats.completedSteps, 0);
  assert.equal(initialStats.percent, 0);
  assert.equal(initialStats.totalResources, 8);

  // Target date prioritizes an upcoming planned step
  plan.stages[1].steps[0].targetDate = '2026-12-01';
  const nextWithDate = getNextForgeStep(plan);
  assert.equal(nextWithDate?.step.id, plan.stages[1].steps[0].id);

  // Complete first step and verify stats + skill breakdown
  plan.stages[0].steps[0].isCompleted = true;
  const stageStats = getStageStats(plan.stages[0]);
  assert.equal(stageStats.completed, 1);
  assert.equal(stageStats.total, 9);

  const skills = [...createEmptyWorkspace().skills];
  const breakdown = getPlanSkillBreakdown(plan, skills);
  const tsSummary = breakdown.find((item) => item.skill.id === 'skill-ts-react');
  assert.ok(tsSummary);
  assert.equal(tsSummary.completedSteps, 1);
  assert.equal(tsSummary.earnedXp, plan.stages[0].steps[0].xpReward);

  // Weekday (Monday 2026-11-30) vs Weekend (Saturday 2026-12-05)
  assert.equal(suggestForgeSlotMinutes('2026-11-30', { weekdayMinutes: 120, weekendMinutes: 270, weeklyHoursLabel: '' }, 180), 120);
  assert.equal(suggestForgeSlotMinutes('2026-12-05', { weekdayMinutes: 120, weekendMinutes: 270, weeklyHoursLabel: '' }, 180), 180);
});

test('All Nidavellir plan templates pass workspace normalization cleanly', () => {
  assert.equal(FORGE_PLAN_TEMPLATES.length, 4);
  const base = createEmptyWorkspace();
  for (const tpl of FORGE_PLAN_TEMPLATES) {
    const plan = tpl.build();
    assert.ok(plan.stages.length >= 3, `${tpl.id} should have stages`);
    assert.ok(plan.stages.every((st) => st.steps.length > 0), `${tpl.id} stages should have steps`);
    const normalized = normalizeWorkspace({ ...base, forgePlans: [plan] }, DATA_VERSION);
    assert.equal(normalized.forgePlans.length, 1);
    assert.equal(normalized.forgePlans[0].id, plan.id);
    assert.equal(normalized.forgePlans[0].stages.length, plan.stages.length);
  }
});

test('vercel.json is valid JSON and enforces Content-Security-Policy', () => {
  const raw = fs.readFileSync(new URL('../vercel.json', import.meta.url), 'utf8');
  const parsed = JSON.parse(raw);
  const rootRule = parsed.headers.find((rule) => rule.source === '/(.*)');
  assert.ok(rootRule);
  const cspHeader = rootRule.headers.find((h) => h.key === 'Content-Security-Policy');
  assert.ok(cspHeader);
  assert.match(cspHeader.value, /script-src 'self' https:\/\/challenges\.cloudflare\.com/);
  assert.match(cspHeader.value, /frame-src 'self' https:\/\/challenges\.cloudflare\.com/);
  assert.match(cspHeader.value, /frame-ancestors 'none'/);
});

test('Notification preferences normalize invalid fields safely', () => {
  const normalized = normalizeNotificationPrefs({
    enabled: true,
    timersEnabled: false,
    tasksEnabled: true,
    taskLeadMinutes: 99,
    morningEnabled: true,
    morningTime: 'invalid',
    morningMood: 'unknown',
  });
  assert.equal(normalized.timersEnabled, false);
  assert.equal(normalized.taskLeadMinutes, DEFAULT_NOTIFICATION_PREFS.taskLeadMinutes);
  assert.equal(normalized.morningTime, DEFAULT_NOTIFICATION_PREFS.morningTime);
  assert.equal(normalized.morningMood, DEFAULT_NOTIFICATION_PREFS.morningMood);
});

test('Task notification builder applies lead time, ignores completed/past tasks, and sorts chronologically', () => {
  const now = new Date(2026, 11, 1, 9, 0, 0, 0).getTime();
  const tasks = [
    { ...makeTask('late', '15:00', 60), date: '2026-12-01' },
    { ...makeTask('soon', '10:30', 60), date: '2026-12-01' },
    { ...makeTask('past', '08:00', 60), date: '2026-12-01' },
    { ...makeTask('done', '11:00', 60, true), date: '2026-12-01' },
  ];
  const prefs = { ...DEFAULT_NOTIFICATION_PREFS, taskLeadMinutes: 15 };
  const items = buildTaskNotificationItems(tasks, prefs, now);

  assert.equal(items.length, 2);
  assert.equal(items[0].id, TASK_NOTIFICATION_ID_MIN);
  assert.equal(items[0].extra.taskId, 'soon');
  assert.equal(items[0].fireAtMs, new Date(2026, 11, 1, 10, 15, 0, 0).getTime());
  assert.equal(items[1].extra.taskId, 'late');
  assert.equal(items[1].channelId, NOTIFICATION_CHANNELS.tasks);
});

test('Morning notification builder schedules 14 days and skips today if time passed', () => {
  const afterMorningNow = new Date(2026, 11, 1, 10, 0, 0, 0).getTime();
  const prefs = { ...DEFAULT_NOTIFICATION_PREFS, morningTime: '08:30', morningMood: 'gentle' };
  const items = buildMorningNotificationItems(prefs, afterMorningNow, { nextStepTitle: 'Тестовый шаг' });

  assert.equal(items.length, MORNING_NOTIFICATION_DAYS);
  assert.equal(items[0].fireAtMs, new Date(2026, 11, 2, 8, 30, 0, 0).getTime());
  assert.match(items[0].body, /Тестовый шаг/);
  assert.equal(items[0].channelId, NOTIFICATION_CHANNELS.morning);
});

test('Timer notification builder skips expired timers and targets timers channel', () => {
  const now = 1_700_000_000_000;
  assert.equal(buildTimerNotificationItem(TIMER_FOCUS_NOTIFICATION_ID, now - 500, 't', 'b', now), null);
  const active = buildTimerNotificationItem(TIMER_FOCUS_NOTIFICATION_ID, now + 60_000, 'Готово', 'Задача', now);
  assert.ok(active);
  assert.equal(active.channelId, NOTIFICATION_CHANNELS.timers);
});
