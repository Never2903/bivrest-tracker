import { useEffect, useLayoutEffect, useState, type CSSProperties } from 'react';
import { ArrowRight } from 'lucide-react';
import type { SkillLevelUp } from '../../store/useApexStore';
import { Star, type EnergyEdge } from './CrownVisuals';
import './skillLevelUp.css';

type Surface = 'library' | 'stats' | 'detail' | 'world' | 'overview';
const viewed = new WeakMap<SkillLevelUp, Set<Surface>>();
const highlightDuration = 3200;

export function useSkillLevelUp(surface: Surface, event?: SkillLevelUp) {
  const [playing, setPlaying] = useState<SkillLevelUp>();

  useLayoutEffect(() => {
    if (!event) {
      setPlaying(undefined);
      return;
    }
    const surfaces = viewed.get(event) ?? new Set<Surface>();
    if (surfaces.has(surface)) return;
    surfaces.add(surface);
    viewed.set(event, surfaces);
    setPlaying(event);
  }, [event, surface]);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => setPlaying(undefined), highlightDuration);
    return () => window.clearTimeout(timer);
  }, [playing]);

  return event === playing ? playing : undefined;
}

export function levelUpMeterStyle(fromRatio: number, toRatio: number, maxed: boolean) {
  return {
    '--level-up-from': `${fromRatio * 100}%`,
    '--level-up-to': `${toRatio * 100}%`,
    '--level-up-reset': maxed ? '100%' : '0%',
  } as CSSProperties;
}

export function levelUpPulse(event: SkillLevelUp | undefined, delay: number, duration: number): EnergyEdge['pulse'] {
  return event ? { id: event.id, delay, duration } : undefined;
}

export function LevelUpFlare({ delay = 0 }: { delay?: number }) {
  return (
    <span className="skill-level-flare" style={{ '--level-up-delay': `${delay}ms` } as CSSProperties} aria-hidden="true">
      <span className="skill-level-flare-ring" />
      <span className="skill-level-flare-orbit" />
      <Star className="skill-level-flare-star" />
    </span>
  );
}

export function LevelUpMark({ event, name, compact = false, delay = 280, className = '' }: {
  event: SkillLevelUp;
  name?: string;
  compact?: boolean;
  delay?: number;
  className?: string;
}) {
  return (
    <span className={`skill-level-mark ${className}`} style={{ '--level-up-delay': `${delay}ms` } as CSSProperties} aria-hidden="true">
      <span className="skill-level-mark-sigil"><Star /></span>
      <span className="skill-level-mark-copy">
        {!compact && <small>{name ?? 'Новый уровень'}</small>}
        <span className="skill-level-mark-value">
          {name && <span>Ур.</span>}
          <span>{event.fromLevel}</span><ArrowRight /><strong>{event.toLevel}</strong>
        </span>
      </span>
    </span>
  );
}
