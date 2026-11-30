import type { ReactNode } from 'react';
import { art, Star } from '../skills/crownArt';

type Realm = 'dawn' | 'midgard' | 'asgard' | 'alfheim' | 'nidavellir';

const emblems = {
  midgard: art.leaves,
  asgard: art.mountain,
  alfheim: art.lotus,
  nidavellir: art.mjolnir,
};

interface AtlasHeroProps {
  title: string;
  headingLevel?: 1 | 2;
  realm: Realm;
  eyebrow: ReactNode;
  subtitle: string;
  aside?: ReactNode;
  children?: ReactNode;
}

export function AtlasHero({ title, headingLevel = 1, realm, eyebrow, subtitle, aside, children }: AtlasHeroProps) {
  const Heading = headingLevel === 2 ? 'h2' : 'h1';
  return (
    <header className="atlas-hero" data-realm={realm} data-aside={aside != null}>
      <div className="atlas-hero-scene" aria-hidden="true">
        {realm !== 'dawn' && <><img className="atlas-hero-orbit" src={art.ring} alt="" /><img className="atlas-hero-emblem" src={emblems[realm]} alt="" /></>}
      </div>
      <div className="atlas-hero-copy">
        <p className="atlas-kicker"><Star />{eyebrow}</p>
        <Heading className="screen-title">{title}</Heading>
        <p className="atlas-hero-note">{subtitle}</p>
        {children && <div className="atlas-hero-actions">{children}</div>}
      </div>
      {aside && <div className="atlas-hero-aside">{aside}</div>}
    </header>
  );
}

export function AtlasReadout({ value, label, progress = 0 }: { value: ReactNode; label: string; progress?: number }) {
  return (
    <div className="atlas-readout">
      <img src={art.ring} alt="" className="atlas-readout-engraving" />
      {progress > 0 && <svg className="atlas-readout-arc" viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="39" pathLength="100" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeDasharray={`${progress} 100`} />
      </svg>}
      <p className="atlas-readout-value">{value}</p>
      <p className="atlas-readout-label">{label}</p>
    </div>
  );
}
