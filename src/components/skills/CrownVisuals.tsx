import { useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react';
import { Minus, Plus } from 'lucide-react';
import type { FiberShape, Point, Space } from './crownGeometry';

export const art = {
  root: `${import.meta.env.BASE_URL}crown/root.webp`,
  ring: `${import.meta.env.BASE_URL}crown/ring.webp`,
  star: `${import.meta.env.BASE_URL}crown/star.webp`,
  weave: `${import.meta.env.BASE_URL}crown/interlace.webp`,
  leaves: `${import.meta.env.BASE_URL}crown/leaves.webp`,
  lotus: `${import.meta.env.BASE_URL}crown/lotus.webp`,
  mountain: `${import.meta.env.BASE_URL}crown/mountain.webp`,
};

export function crownTone(color: string, light: string) {
  return { '--star-color': color, '--star-light': light } as CSSProperties;
}

export function anchorStyle(position: Point, space: Space, size?: number, delay = 0): CSSProperties {
  return {
    left: `${position.x * 100 / space.width}%`, top: `${position.y * 100 / space.height}%`,
    '--node-size': size ? `${size / space.width * 100}%` : undefined,
    '--appear': `${delay}ms`,
  } as CSSProperties;
}

export function Star({ className = '' }: { className?: string }) {
  return <img className={`crown-star ${className}`} src={art.star} alt="" draggable={false} />;
}

export function Medallion({ root = false, ornament, star = true, warm = false }: {
  root?: boolean;
  ornament?: 'leaves' | 'lotus' | 'mountain';
  star?: boolean;
  warm?: boolean;
}) {
  return (
    <span className={`crown-medallion ${root ? 'crown-medallion-root' : ''}`} data-warm={warm} aria-hidden="true">
      <img className="crown-medallion-engraving" src={root ? art.root : art.ring} alt="" draggable={false} />
      {!root && star && <Star className="crown-medallion-star" />}
      {ornament && <img className={`crown-ornament crown-ornament-${ornament}`} src={art[ornament]} alt="" draggable={false} />}
    </span>
  );
}

export interface EnergyEdge extends FiberShape {
  id: string;
  depth: 'spine' | 'twig' | 'leaf';
  color: string;
  light: string;
  delay: number;
  active?: boolean;
  quiet?: boolean;
  pulse?: { id: string; delay: number; duration: number };
}

export function EnergyFibers({ space, edges }: { space: Space; edges: EnergyEdge[] }) {
  return (
    <svg className="crown-fibers" width="100%" height="100%" viewBox={`0 0 ${space.width} ${space.height}`} preserveAspectRatio="none" aria-hidden="true">
      {edges.map((edge) => {
        const duration = edge.depth === 'spine' ? 940 : edge.depth === 'twig' ? 630 : 520;
        const flowTime = Math.max(1550, Math.min(4500, Math.round(Math.hypot(edge.to.x - edge.from.x, edge.to.y - edge.from.y) * 6.1)));
        return (
          <g key={edge.id} className={`crown-fiber crown-fiber-${edge.depth}`} data-primary={Boolean(edge.active)} data-quiet={Boolean(edge.quiet)}
            style={{ ...crownTone(edge.color, edge.light), '--trace-delay': `${edge.delay}ms`, '--trace-time': `${duration}ms`, '--flow-delay': `${edge.delay + duration / 2}ms`, '--flow-time': `${flowTime}ms` } as CSSProperties}>
            {edge.threads.map((path, index) => <path key={index} className={`crown-thread crown-thread-${index} crown-trace`} d={path} pathLength={1} />)}
            <path className="crown-fiber-halo crown-trace" d={edge.path} pathLength={1} />
            <path className="crown-fiber-color crown-trace" d={edge.path} pathLength={1} />
            <path className="crown-fiber-core crown-trace" d={edge.path} pathLength={1} />
            {edge.depth !== 'leaf' && <path className="crown-fiber-tip" d={edge.path} pathLength={1} />}
            {!edge.quiet && <path className="crown-fiber-flow" d={edge.path} pathLength={1} />}
            {edge.pulse && <path key={edge.pulse.id} className="skill-level-current" d={edge.path} pathLength={1}
              style={{ '--level-up-delay': `${edge.pulse.delay}ms`, '--level-up-flight': `${edge.pulse.duration}ms` } as CSSProperties} />}
          </g>
        );
      })}
    </svg>
  );
}

export interface CrownOrbit {
  center: Point;
  radius: Point;
  tilt?: number;
  color?: string;
}

export function ConstellationOrbits({ orbits, space }: { orbits: CrownOrbit[]; space: Space }) {
  return (
    <svg className="crown-orbits" width="100%" height="100%" viewBox={`0 0 ${space.width} ${space.height}`} preserveAspectRatio="none" aria-hidden="true">
      {orbits.map(({ center, radius, tilt = 0, color }, index) => (
        <g key={index} transform={`translate(${center.x} ${center.y}) rotate(${tilt})`} style={{ color }}>
          <ellipse rx={radius.x} ry={radius.y} />
          <ellipse rx={radius.x * .94} ry={radius.y * .93} />
          <ellipse rx={radius.x * .82} ry={radius.y * .84} />
          {Array.from({ length: 14 }, (_, slot) => {
            const angle = (slot * .47 + index * 1.9) % (2 * Math.PI);
            const distance = slot % 5 === 0 ? .94 : 1;
            return <circle key={slot} cx={Math.cos(angle) * radius.x * distance} cy={Math.sin(angle) * radius.y * distance} r={slot % 4 === 0 ? 1.55 : .77} />;
          })}
        </g>
      ))}
    </svg>
  );
}

const minimumZoom = .8;
const maximumZoom = 1.45;

interface MapViewportProps {
  mode: 'overview' | 'world';
  aspectRatio?: number;
  children: ReactNode;
  milestone?: ReactNode;
}

export function MapViewport({ children, mode, aspectRatio, milestone }: MapViewportProps) {
  const [zoom, setZoom] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ origin: Point; start: Point; moved: boolean } | null>(null);

  function adjust(amount: number) {
    const next = Math.max(minimumZoom, Math.min(maximumZoom, Number((zoom + amount).toFixed(2))));
    setZoom(next);
    if (next <= 1) setPosition({ x: 0, y: 0 });
  }

  function reset() {
    setZoom(1);
    setPosition({ x: 0, y: 0 });
  }

  function startDrag(event: PointerEvent<HTMLDivElement>) {
    if (zoom <= 1 || event.button !== 0 || (event.target as HTMLElement).closest('button, a')) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { origin: position, start: { x: event.clientX, y: event.clientY }, moved: false };
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    if (!drag.current) return;
    const distanceX = event.clientX - drag.current.start.x;
    const distanceY = event.clientY - drag.current.start.y;
    if (!drag.current.moved && Math.hypot(distanceX, distanceY) < 4) return;
    drag.current.moved = true;
    if (!dragging) setDragging(true);
    const bounds = event.currentTarget.getBoundingClientRect();
    const limitX = bounds.width * (zoom - .9) * .5;
    const limitY = bounds.height * (zoom - .9) * .5;
    setPosition({
      x: Math.max(-limitX, Math.min(limitX, drag.current.origin.x + distanceX)),
      y: Math.max(-limitY, Math.min(limitY, drag.current.origin.y + distanceY)),
    });
  }

  function stop() {
    drag.current = null;
    setDragging(false);
  }

  return (
    <div className={`crown-map crown-map-${mode}`} style={aspectRatio ? { '--crown-map-ratio': aspectRatio } as CSSProperties : undefined}>
      <div className="crown-viewport" data-zoomed={zoom > 1} data-dragging={dragging} onPointerDown={startDrag} onPointerMove={move} onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop}>
        <div className="crown-map-content" style={{ transform: `translate(${position.x}px, ${position.y}px) scale(${zoom})` }}>
          {children}
        </div>
      </div>
      {milestone}
      <div className="crown-map-tools" role="group" aria-label="Масштаб карты">
        <div className="crown-zoom-buttons">
          <button type="button" onClick={() => adjust(-.15)} aria-label="Уменьшить масштаб" disabled={zoom <= minimumZoom}><Minus size={19} aria-hidden="true" /></button>
          <button type="button" onClick={() => adjust(.15)} aria-label="Увеличить масштаб" disabled={zoom >= maximumZoom}><Plus size={19} aria-hidden="true" /></button>
        </div>
        {mode === 'overview' ? (
          <button type="button" className="crown-fit" onClick={reset}>Вся карта</button>
        ) : (
          <button type="button" className="crown-fit crown-minimap" onClick={reset} aria-label="Показать всю ветвь">
            <svg viewBox="0 0 104 66" aria-hidden="true">
              <path d="M12 38C42 38 43 11 80 11M12 38C43 38 48 34 80 34M12 38C43 38 45 56 80 56" />
              <circle cx="12" cy="38" r="4" /><circle cx="80" cy="11" r="3" /><circle cx="80" cy="34" r="3" /><circle cx="80" cy="56" r="3" />
            </svg>
          </button>
        )}
        <output className="sr-only" aria-live="polite">Масштаб {Math.round(zoom * 100)}%</output>
      </div>
    </div>
  );
}
