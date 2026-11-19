import { useId, type ReactNode } from 'react';
import { progressPercent } from '../../utils/progress';

export function ProgressRing({ value, color, size = 64, children }: { value: number; color?: string; size?: number; children?: ReactNode }) {
  const gradientId = useId();
  const progress = progressPercent(value, 100);
  return (
    <div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg className="absolute inset-0 -rotate-90" width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
        <defs><linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="95%"><stop offset="0%" stopColor="var(--progress-start)" /><stop offset="100%" stopColor="var(--progress-end)" /></linearGradient></defs>
        <circle cx="50" cy="50" r="44" fill="none" stroke="var(--control)" strokeWidth="5" />
        {progress > 0 && <circle cx="50" cy="50" r="44" fill="none" stroke={color ?? `url(#${gradientId})`} strokeWidth="5" pathLength="100" strokeDasharray={`${progress} 100`} strokeLinecap="round" className="transition-[stroke-dasharray] duration-200" />}
      </svg>
      {children}
    </div>
  );
}
