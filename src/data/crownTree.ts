import type { LifeSphere, Skill, SphereId } from '../types/apex.ts';

export type BaseWorldId = 'midgard' | 'asgard' | 'alfheim';
export type WorldId = BaseWorldId | 'jotunheim' | 'svartalfheim' | 'niflheim' | 'vanaheim' | 'muspelheim' | 'helheim';
export type WorldSigil = 'bifrost' | 'world-serpent' | 'elf-light' | 'monolith' | 'anvil' | 'frost' | 'twin-shoots' | 'flame' | 'gate';

export interface CrownLeaf {
  id: string;
  title: string;
  description: string;
  minutes: number;
  sphereId?: SphereId;
  existingId?: string;
  requires?: string;
}

export interface CrownBranch {
  id: string;
  title: string;
  leaves: CrownLeaf[];
}

export interface CrownWorld {
  id: WorldId;
  title: string;
  subtitle: string;
  sphereId: SphereId;
  color: string;
  light: string;
  ornament?: 'leaves' | 'mountain' | 'lotus';
  sigil: WorldSigil;
  initialBranch?: string;
  initialLeaf?: string;
  branches: CrownBranch[];
}

export interface CrownWorldEdit {
  title: string;
  subtitle: string;
  branches: { id: string; title: string }[];
}

type CrownWorldLayout = { hiddenNodes?: string[] } & (CrownWorldEdit & { removed?: false } | { removed: true });
export type CrownLayout = Partial<Record<WorldId, CrownWorldLayout>>;

export const CROWN_XP = 25;
export const CROWN_BRANCH_LIMIT = 18;
export const CROWN_BRANCHES_PER_PAGE = 3;
export const CROWN_SKILLS_PER_PAGE = 4;

export const CROWN_WORLDS: CrownWorld[] = [
  {
    id: 'midgard', title: 'Мидгард', subtitle: 'Здоровье и восстановление', sphereId: 'sport',
    color: '#8be7c7', light: '#e2ffef', ornament: 'leaves', sigil: 'world-serpent', initialBranch: 'movement', initialLeaf: 'crown-walk',
    branches: [
      { id: 'sleep', title: 'Сон', leaves: [
        { id: 'crown-evening', title: 'Вечерний ритуал', description: 'Оставить десять спокойных минут перед сном', minutes: 10 },
        { id: 'crown-wake', title: 'Режим сна', description: 'Записать, во сколько вы легли и проснулись', minutes: 5 },
        { id: 'crown-sleep-space', title: 'Подготовка ко сну', description: 'Подготовить комнату и отложить телефон', minutes: 5 },
      ] },
      { id: 'movement', title: 'Движение', leaves: [
        { id: 'crown-walk', title: 'Прогулка', description: 'Выйти на короткую прогулку', minutes: 15 },
        { id: 'crown-mobility', title: 'Разминка', description: 'Мягкое движение в удобном темпе', minutes: 5 },
        { id: 'crown-strength', title: 'Силовая тренировка', description: 'Выполнить один посильный подход', minutes: 20, existingId: 'skill-strength' },
        { id: 'crown-endurance', title: 'Выносливость', description: 'Поработать над выносливостью в привычном для себя темпе', minutes: 20, existingId: 'skill-cardio' },
      ] },
      { id: 'recovery', title: 'Восстановление', leaves: [
        { id: 'crown-breath', title: 'Спокойная пауза', description: 'Остановиться на пару минут и перевести внимание на дыхание', minutes: 5 },
        { id: 'crown-recover', title: 'Режим и восстановление', description: 'Выделить отрезок дня без задач', minutes: 15, existingId: 'skill-recovery' },
        { id: 'crown-awareness', title: 'Осознанность', description: 'Коротко записать, как вы себя чувствуете', minutes: 5, sphereId: 'personal', existingId: 'skill-mindfulness' },
      ] },
    ],
  },
  {
    id: 'asgard', title: 'Асгард', subtitle: 'Фокус и обучение', sphereId: 'university',
    color: '#89b8ff', light: '#eff7ff', ornament: 'mountain', sigil: 'bifrost', initialBranch: 'focus', initialLeaf: 'crown-deep-work',
    branches: [
      { id: 'focus', title: 'Концентрация', leaves: [
        { id: 'crown-deep-work', title: 'Глубокая работа', description: '25 минут без отвлечений', minutes: 25 },
        { id: 'crown-one-thing', title: 'Один приоритет', description: 'Выбрать одну задачу перед началом работы', minutes: 5 },
        { id: 'crown-silence', title: 'Цифровая тишина', description: 'Убрать уведомления на одну короткую сессию', minutes: 15 },
        { id: 'crown-long-focus', title: 'Длинная сессия', description: 'Один непрерывный блок на сложную задачу', minutes: 45, requires: 'crown-deep-work' },
      ] },
      { id: 'learning', title: 'Обучение', leaves: [
        { id: 'crown-english', title: 'Английский язык', description: 'Разговорная практика, аудирование и чтение', minutes: 30, sphereId: 'english', existingId: 'skill-english' },
        { id: 'crown-learning', title: 'Скорость обучения', description: 'Разобрать одну новую тему и объяснить её своими словами', minutes: 20, existingId: 'skill-fastlearn' },
        { id: 'crown-analysis', title: 'Системный анализ', description: 'Разобрать взаимосвязи в конкретной системе', minutes: 25, existingId: 'skill-sysanalysis' },
        { id: 'crown-recall', title: 'Активное вспоминание', description: 'Ответить на три вопроса по памяти', minutes: 10 },
      ] },
      { id: 'organization', title: 'Организация', leaves: [
        { id: 'crown-projects', title: 'Управление проектами', description: 'Сформулировать следующий шаг проекта', minutes: 20, existingId: 'skill-pm' },
        { id: 'crown-plan', title: 'Планирование дня', description: 'Выбрать несколько важных дел на день', minutes: 10 },
        { id: 'crown-week', title: 'Разбор недели', description: 'Записать один результат и одно изменение на будущую неделю', minutes: 15 },
        { id: 'crown-next', title: 'Следующий шаг', description: 'Уточнить, с чего начать незавершённую задачу', minutes: 5 },
      ] },
    ],
  },
  {
    id: 'alfheim', title: 'Альвхейм', subtitle: 'Творчество', sphereId: 'personal',
    color: '#ffc775', light: '#fff2d9', ornament: 'lotus', sigil: 'elf-light', initialBranch: 'writing', initialLeaf: 'crown-daily-writing',
    branches: [
      { id: 'writing', title: 'Письмо', leaves: [
        { id: 'crown-draft', title: 'Черновик', description: 'Набросать первый абзац, не редактируя', minutes: 15 },
        { id: 'crown-daily-writing', title: 'Ежедневное письмо', description: 'Выделить время на страницу текста', minutes: 15 },
        { id: 'crown-edit', title: 'Редактура', description: 'Прочитать отрывок и убрать всё лишнее', minutes: 15 },
        { id: 'crown-story', title: 'Короткий рассказ', description: 'Написать законченную сцену', minutes: 30, requires: 'crown-draft' },
      ] },
      { id: 'drawing', title: 'Рисунок', leaves: [
        { id: 'crown-sketch', title: 'Быстрый набросок', description: 'Нарисовать одну форму с натуры', minutes: 10 },
        { id: 'crown-light', title: 'Свет и тень', description: 'Разобрать свет на простом предмете', minutes: 15 },
        { id: 'crown-composition', title: 'Композиция', description: 'Сделать три небольших эскиза композиции', minutes: 20 },
        { id: 'crown-colors', title: 'Цветовая палитра', description: 'Собрать палитру из пяти цветов', minutes: 15 },
      ] },
      { id: 'ideas', title: 'Идеи', leaves: [
        { id: 'crown-capture', title: 'Сбор идей', description: 'Записать одну мысль, к которой хочется вернуться', minutes: 5 },
        { id: 'crown-connections', title: 'Связи', description: 'Соединить две идеи из разных областей', minutes: 15 },
        { id: 'crown-prototype', title: 'Маленький прототип', description: 'Проверить одну идею на простом макете', minutes: 25 },
      ] },
    ],
  },
];

function createOptionalWorld(world: Omit<CrownWorld, 'initialBranch' | 'initialLeaf' | 'branches' | 'ornament'>): CrownWorld {
  return { ...world, branches: [] };
}

export const CROWN_OPTIONAL_WORLDS = [
  createOptionalWorld({
    id: 'jotunheim', title: 'Йотунхейм', subtitle: 'Испытания и выносливость', sphereId: 'sport',
    color: '#aebbe2', light: '#f0f3ff', sigil: 'monolith',
  }),
  createOptionalWorld({
    id: 'svartalfheim', title: 'Свартальфхейм', subtitle: 'Ремесло и технологии', sphereId: 'university',
    color: '#d49c76', light: '#ffead5', sigil: 'anvil',
  }),
  createOptionalWorld({
    id: 'niflheim', title: 'Нифльхейм', subtitle: 'Тишина и созерцание', sphereId: 'personal',
    color: '#73dce9', light: '#e8fdff', sigil: 'frost',
  }),
  createOptionalWorld({
    id: 'vanaheim', title: 'Ванахейм', subtitle: 'Отношения и забота', sphereId: 'personal',
    color: '#afe294', light: '#f0ffda', sigil: 'twin-shoots',
  }),
  createOptionalWorld({
    id: 'muspelheim', title: 'Муспельхейм', subtitle: 'Инициатива и действие', sphereId: 'business',
    color: '#ff8247', light: '#fff1ce', sigil: 'flame',
  }),
  createOptionalWorld({
    id: 'helheim', title: 'Хельхейм', subtitle: 'Память и размышления', sphereId: 'personal',
    color: '#ba9ae9', light: '#f6e8ff', sigil: 'gate',
  }),
];

export const CROWN_WORLD_TEMPLATES = [...CROWN_WORLDS, ...CROWN_OPTIONAL_WORLDS];

export function getActiveCrownWorldTemplates(layout: CrownLayout): CrownWorld[] {
  // Keep the original three positions, then use the order in which worlds were added.
  const originalWorlds = CROWN_WORLDS.filter((world) => !layout[world.id]?.removed);
  const addedWorlds = Object.keys(layout).flatMap((id) => {
    const world = CROWN_OPTIONAL_WORLDS.find((item) => item.id === id);
    const saved = world && layout[world.id];
    return world && saved && !saved.removed ? [world] : [];
  });
  return [...originalWorlds, ...addedWorlds];
}

export function countCrownLeaves(world: CrownWorld) {
  return world.branches.reduce((sum, branch) => sum + branch.leaves.length, 0);
}

export function skillCountLabel(count: number) {
  const last = count % 10;
  const suffix = last === 1 && count % 100 !== 11 ? 'навык' : last >= 2 && last <= 4 && (count % 100 < 12 || count % 100 > 14) ? 'навыка' : 'навыков';
  return `${count} ${suffix}`;
}

const templates = CROWN_WORLD_TEMPLATES.flatMap((world) => world.branches.flatMap((branch) => branch.leaves.map((leaf) => ({ world, branch, leaf }))));
export const findCrownTemplate = (id: string | undefined) => id ? templates.find(({ leaf }) => leaf.id === id || leaf.existingId === id) : undefined;

export function buildCrownWorlds(skills: Skill[], layout: CrownLayout): CrownWorld[] {
  const worlds = getActiveCrownWorldTemplates(layout).map((world) => {
    const saved = layout[world.id];
    const custom = saved?.removed ? undefined : saved;
    return {
      ...world, title: custom?.title ?? world.title, subtitle: custom?.subtitle ?? world.subtitle,
      branches: (custom?.branches ?? world.branches).map(({ id, title }): CrownBranch => ({ id, title, leaves: [] })),
    };
  });
  const branches = new Map(worlds.flatMap((world) => world.branches.map((branch) => [branch.id, branch] as const)));
  const used = new Set<string>();
  const byId = new Map(skills.map((skill) => [skill.id, skill]));
  const byNode = new Map(skills.filter((skill) => skill.crownNodeId).map((skill) => [skill.crownNodeId, skill]));
  const visibleWorldIds = new Set(worlds.map((world) => world.id));
  const visibleTemplates = templates.flatMap((template) => {
    const { world, leaf } = template;
    if (layout[world.id]?.hiddenNodes?.includes(leaf.id)) return [];
    const exact = byNode.get(leaf.id) ?? byId.get(leaf.id) ?? (leaf.existingId ? byId.get(leaf.existingId) : undefined);
    const moved = exact?.crownBranchId && branches.has(exact.crownBranchId);
    return visibleWorldIds.has(world.id) || moved ? [{ ...template, exact }] : [];
  });
  const reserved = new Set(visibleTemplates.map(({ exact }) => exact?.id));

  visibleTemplates.forEach(({ world, branch, leaf, exact }) => {
    const match = exact ?? skills.find((skill) => !reserved.has(skill.id) && !used.has(skill.id) && skill.crownBranchId === undefined
      && !skill.crownNodeId && skill.sphereId === (leaf.sphereId ?? world.sphereId) && skill.name.toLocaleLowerCase('ru') === leaf.title.toLocaleLowerCase('ru'));
    const skill = match && !used.has(match.id) ? match : undefined;
    if (skill) used.add(skill.id);
    if (skill?.archived || skill?.crownBranchId === null) return;
    const parent = branches.get(skill?.crownBranchId ?? branch.id) ?? branches.get(branch.id);
    const edited = skill?.crownNodeId === leaf.id && skill.crownBranchId !== undefined;
    parent?.leaves.push({
      ...leaf, title: edited ? skill.name : leaf.title, description: edited ? skill.description : leaf.description,
      existingId: skill?.id ?? leaf.existingId, sphereId: skill?.sphereId ?? leaf.sphereId ?? world.sphereId,
      minutes: skill?.practiceMinutes ?? leaf.minutes,
      requires: skill?.requiresNodeId === null ? undefined : skill?.requiresNodeId ?? leaf.requires,
    });
  });

  for (const skill of skills) {
    if (!skill.crownBranchId || skill.archived || used.has(skill.id)) continue;
    branches.get(skill.crownBranchId)?.leaves.push({
      id: skill.id, existingId: skill.id, title: skill.name, description: skill.description, sphereId: skill.sphereId,
      minutes: skill.practiceMinutes ?? 25, requires: skill.requiresNodeId ?? undefined,
    });
  }
  return worlds;
}

export function findCrownNode(worlds: CrownWorld[], id: string | undefined) {
  if (!id) return undefined;
  for (const world of worlds) for (const branch of world.branches) {
    const leaf = branch.leaves.find((item) => item.id === id || item.existingId === id);
    if (leaf) return { world, branch, leaf };
  }
  return undefined;
}

export function findCrownSkill(leaf: CrownLeaf, skills: Skill[]) {
  return skills.find((skill) => skill.id === (leaf.existingId ?? leaf.id));
}

export function getCrownSkillSphere(world: CrownWorld, leaf: CrownLeaf, spheres: LifeSphere[]): SphereId | undefined {
  return spheres.find((sphere) => sphere.id === (leaf.sphereId ?? world.sphereId))?.id ?? spheres[0]?.id;
}

export function crownPrerequisite(worlds: CrownWorld[], leaf: CrownLeaf, skills: Skill[]): CrownLeaf | undefined {
  if (!leaf.requires || findCrownSkill(leaf, skills)?.history.length) return undefined;
  const requirement = findCrownNode(worlds, leaf.requires)?.leaf;
  return requirement && !findCrownSkill(requirement, skills)?.history.length ? requirement : undefined;
}

export function createsCrownCycle(worlds: CrownWorld[], nodeId: string, requiredId: string) {
  const seen = new Set([nodeId]);
  let next: string | undefined = requiredId;
  while (next) {
    const node: CrownLeaf | undefined = findCrownNode(worlds, next)?.leaf;
    if (!node) return false;
    if (seen.has(node.id)) return true;
    seen.add(node.id);
    next = node.requires;
  }
  return false;
}

export function getCrownProgress(skill?: Skill) {
  const level = skill?.level ?? 1;
  const target = Math.max(1, skill?.xpToNextLevel ?? 100);
  const xp = Math.max(0, skill?.currentXp ?? 0);
  const ratio = level >= 100 ? 1 : Math.min(1, xp / target);
  const segmentCount = Math.min(8, Math.max(4, Math.ceil(target / CROWN_XP)));
  const steps = Math.ceil(target / CROWN_XP);
  return { level, target, xp, ratio, segmentCount, steps, stepsDone: ratio === 1 ? steps : Math.floor(xp / CROWN_XP) };
}
