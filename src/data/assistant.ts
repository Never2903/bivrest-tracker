import type { Skill } from '../types/apex';
import { getLastNDays } from '../utils/date';

export interface AssistantSkillContext {
  title: string;
  description: string;
  minutes: number;
  level: number;
  entries7: number;
  entries30: number;
  xp30: number;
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
