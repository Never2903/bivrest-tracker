import { Flame, Shield, Sparkles, Timer, TrendingUp } from 'lucide-react';
import { useApexStore } from '../../store/useApexStore';
import { formatFocus, sumFocusSeconds } from '../../utils/behavior';
import { getActivityStreak, getProfileRankTitle, getSkillTrend, numberRu, progressPercent } from '../../utils/progress';
import { ProgressRing } from '../ui/ProgressRing';

export function ProfileLevelCard({ today }: { today: string }) {
  const profile = useApexStore((state) => state.profile);
  const tasks = useApexStore((state) => state.tasks);
  const habits = useApexStore((state) => state.habits);
  const skills = useApexStore((state) => state.skills);
  const percent = progressPercent(profile.currentXp, profile.xpToNextLevel);
  const streak = getActivityStreak(tasks, habits, today);
  const average = skills.length ? (skills.reduce((sum, skill) => sum + skill.level, 0) / skills.length).toLocaleString('ru-RU', { maximumFractionDigits: 1 }) : '—';
  const gained = skills.reduce((sum, skill) => sum + getSkillTrend(skill, 1, today).total, 0);

  return (
    <section className="apex-card atlas-key-card panel grid items-center gap-4 lg:grid-cols-[minmax(0,1fr)_auto]" data-realm="alfheim" aria-label="Прогресс профиля">
      <div className="flex min-w-0 items-center gap-3">
        <ProgressRing size={66} value={percent}>
          <span className="text-center"><strong className="tabular block text-xl leading-tight">{profile.level}</strong><span className="eyebrow text-[9px]">Ур.</span></span>
        </ProgressRing>
        <div className="min-w-0 max-w-sm flex-1">
          <p className="brand-text tabular flex items-center gap-1.5 text-xs"><Shield size={14} aria-hidden="true" /> Уровень {profile.level} · {getProfileRankTitle(profile.level)}</p>
          <h3 className="section-title mt-1 break-words">{profile.name}</h3>
          <p className="secondary tabular mt-1 text-[11px]">{numberRu.format(profile.currentXp)} / {numberRu.format(profile.xpToNextLevel)} XP</p>
        </div>
      </div>
      <dl className="grid min-w-0 grid-cols-3 gap-2">
        <div className="inset min-w-0 p-2.5 sm:p-3"><dt className="identity-text flex items-center gap-1 text-xs"><Flame size={14} aria-hidden="true" /> Серия</dt><dd className="tabular mt-1 text-sm font-semibold sm:text-base">{streak} д.</dd></div>
        <div className="inset min-w-0 p-2.5 sm:p-3"><dt className="secondary flex items-center gap-1 text-xs"><Timer size={14} aria-hidden="true" /> Фокус</dt><dd className="tabular mt-1 break-words text-sm font-semibold sm:text-base">{formatFocus(sumFocusSeconds(tasks, new Set([today])))}</dd></div>
        <div className="inset min-w-0 p-2.5 sm:p-3"><dt className="secondary flex items-center gap-1 text-xs"><TrendingUp size={14} aria-hidden="true" /> Ср. ур.</dt><dd className="tabular mt-1 flex flex-wrap items-center gap-x-1 text-sm font-semibold sm:text-base">{average}{gained > 0 && <span className="brand-text inline-flex items-center gap-0.5 text-[10px]"><Sparkles size={10} aria-hidden="true" />+{numberRu.format(gained)}</span>}</dd></div>
      </dl>
    </section>
  );
}
