import { useState, type ComponentProps, type CSSProperties, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '../../utils/cn';
import { art, Star } from '../skills/CrownVisuals';
import { Dialog } from './Dialog';
import { gungnirExitMs } from './useGungnirClose';
import './gungnir.css';

const assets = `${import.meta.env.BASE_URL}crown/`;
const exitStyle = { '--gungnir-exit': `${gungnirExitMs}ms` } as CSSProperties;

type GungnirDialogProps = Pick<ComponentProps<typeof Dialog>, 'title' | 'description' | 'eyebrow' | 'onClose' | 'children' | 'className'> & {
  leaving: boolean;
};

export function GungnirDialog({ leaving, className, children, ...dialog }: GungnirDialogProps) {
  const [spearReady, setSpearReady] = useState(false);

  return (
    <Dialog {...dialog}
      className={cn('gungnir-dialog', leaving && 'gungnir-dialog-leaving', className)}
      style={exitStyle}
      emblem={<img className="gungnir-sigil" src={`${assets}gungnir-sigil.webp`} alt="" draggable={false} />}>
      <div className="gungnir-frame" aria-hidden="true">
        <span className="gungnir-orbit" />
        <Star className="gungnir-orbit-star" />
        <img className="gungnir-crest" src={`${assets}gungnir-crest.webp`} alt="" draggable={false} />
        <img className="gungnir-side gungnir-side-start" src={art.weave} alt="" draggable={false} />
        <img className="gungnir-side gungnir-side-end" src={art.weave} alt="" draggable={false} />
        <img className="gungnir-corner gungnir-corner-start" src={`${assets}library-corner.webp`} alt="" draggable={false} />
        <img className="gungnir-corner gungnir-corner-end" src={`${assets}library-corner.webp`} alt="" draggable={false} />
        <Star className="gungnir-frame-star gungnir-frame-star-start" />
        <Star className="gungnir-frame-star gungnir-frame-star-end" />
        <Star className="gungnir-frame-star gungnir-frame-star-bottom" />
        <Star className="gungnir-sky-star" />
      </div>
      <div className="gungnir-divider" data-loaded={spearReady} aria-hidden="true">
        <img src={`${assets}gungnir-divider.webp`} alt="" draggable={false} onLoad={() => setSpearReady(true)} />
      </div>
      {children}
    </Dialog>
  );
}

export function GungnirControl({ children, select = false }: { children: ReactNode; select?: boolean }) {
  return <span className="gungnir-control">
    {children}
    {select && <ChevronDown className="gungnir-chevron" size={17} aria-hidden="true" />}
  </span>;
}
