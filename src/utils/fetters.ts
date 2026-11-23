import type { HabitChain } from '../types/apex.ts';

export const MAX_ACTIVE_CHAINS = 3;
export const URGE_XP_REWARD = 15;

export interface GleipnirStrand {
  days: number;
  name: string;
  lore: string;
}

export const GLEIPNIR_STRANDS: readonly GleipnirStrand[] = [
  { days: 1, name: 'Шум кошачьих шагов', lore: 'Первые сутки тишины' },
  { days: 3, name: 'Борода женщины', lore: 'Три дня твёрдости' },
  { days: 7, name: 'Корни гор', lore: 'Неделя без срывов' },
  { days: 14, name: 'Медвежьи жилы', lore: 'Две недели упорства' },
  { days: 30, name: 'Дыхание рыбы', lore: 'Месяц новой нормы' },
  { days: 90, name: 'Птичья слюна', lore: 'Фенрир скован' },
];

export const LOKI_WHISPERS = [
  { label: 'Один раз', text: 'Один раз ничего не решит' },
  { label: 'Я устал', text: 'Я устал и заслужил награду' },
  { label: 'Мне скучно', text: 'Скучно — просто переключусь на минуту' },
  { label: 'Слишком много стресса', text: 'Слишком много стресса сейчас' },
  { label: 'Начну с понедельника', text: 'Начну по-настоящему с понедельника' },
  { label: 'Все так делают', text: 'Все вокруг так делают' },
] as const;

export const SLIP_TRIGGERS: readonly string[] = [
  'Усталость и недосып',
  'Стресс или тревога',
  'Скука и прокрастинация',
  'Компания или привычное место',
  'Одиночество вечером',
  'Резкий эмоциональный импульс',
];

export function hasChainSpace(chains: HabitChain[], exceptId?: string): boolean {
  return chains.filter((chain) => chain.id !== exceptId && chain.active).length < MAX_ACTIVE_CHAINS;
}

export function getChainElapsed(chain: HabitChain, nowMs: number) {
  const startMs = Date.parse(chain.startedAt);
  const diffMs = Number.isFinite(startMs) ? Math.max(0, nowMs - startMs) : 0;
  const totalHours = Math.floor(diffMs / 3_600_000);
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  const totalDaysFloat = diffMs / 86_400_000;
  const currentBestDays = Math.max(chain.bestStreakDays, days);
  const forgedCount = GLEIPNIR_STRANDS.filter((strand) => totalDaysFloat >= strand.days).length;
  const nextStrand = GLEIPNIR_STRANDS.find((strand) => totalDaysFloat < strand.days) ?? null;
  const prevDays = forgedCount > 0 ? GLEIPNIR_STRANDS[forgedCount - 1].days : 0;
  const nextProgress = nextStrand
    ? Math.min(1, Math.max(0, (totalDaysFloat - prevDays) / Math.max(1, nextStrand.days - prevDays)))
    : 1;

  return { days, hours, totalDaysFloat, currentBestDays, forgedCount, nextStrand, nextProgress };
}

export function getChainSavings(chain: HabitChain, nowMs: number) {
  const { totalDaysFloat } = getChainElapsed(chain, nowMs);
  const moneySaved = chain.moneyPerDay ? Math.floor(totalDaysFloat * chain.moneyPerDay) : 0;
  const minutesSaved = chain.minutesPerDay ? Math.floor(totalDaysFloat * chain.minutesPerDay) : 0;
  return { moneySaved, minutesSaved };
}

export function getLokiInsights(chain: HabitChain) {
  const counts = new Map<string, number>();
  const buckets: Record<'Утро' | 'День' | 'Вечер' | 'Ночь', number> = {
    Утро: 0,
    День: 0,
    Вечер: 0,
    Ночь: 0,
  };

  for (const urge of chain.urges) {
    const label = urge.excuse.trim();
    if (label) counts.set(label, (counts.get(label) ?? 0) + 1);
    const parsed = new Date(urge.at);
    if (!Number.isNaN(parsed.getTime())) {
      const hour = parsed.getHours();
      if (hour >= 5 && hour < 12) buckets.Утро += 1;
      else if (hour >= 12 && hour < 17) buckets.День += 1;
      else if (hour >= 17 && hour < 23) buckets.Вечер += 1;
      else buckets.Ночь += 1;
    }
  }

  const topExcuses = Array.from(counts.entries())
    .sort((first, second) => second[1] - first[1])
    .slice(0, 3)
    .map(([text, count]) => ({ text, count }));

  const peakEntry = Object.entries(buckets).sort((first, second) => second[1] - first[1])[0];
  const peakWindow = peakEntry && peakEntry[1] > 0 ? peakEntry[0] : null;

  return {
    topExcuses,
    peakWindow,
    totalResisted: chain.urges.length,
  };
}
