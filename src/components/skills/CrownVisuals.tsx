import { useLayoutEffect, useRef, useState, type CSSProperties, type FocusEvent, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { Minus, Plus } from 'lucide-react';
import type { CrownWorld } from '../../data/crownTree';
import { branchSwipeStep, type FiberShape, type Point, type Space } from './crownGeometry';
import { CrownWorldSigil } from './CrownWorldSigil';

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

export function Medallion({ root = false, ornament, sigil, star = true, warm = false }: {
  root?: boolean;
  ornament?: CrownWorld['ornament'];
  sigil?: CrownWorld['sigil'];
  star?: boolean;
  warm?: boolean;
}) {
  return (
    <span className={`crown-medallion ${root ? 'crown-medallion-root' : ''}`} data-warm={warm} aria-hidden="true">
      <img className="crown-medallion-engraving" src={root ? art.root : art.ring} alt="" draggable={false} />
      {ornament && <img className={`crown-ornament crown-ornament-${ornament}`} src={art[ornament]} alt="" draggable={false} />}
      {!root && (sigil ? <CrownWorldSigil sigil={sigil} /> : star && <Star className="crown-medallion-star" />)}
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
            {(!edge.quiet || edge.depth !== 'leaf') && edge.threads.map((path, index) => <path key={index} className={`crown-thread crown-thread-${index} crown-trace`} d={path} pathLength={1} />)}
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

export function ConstellationOrbits({ orbits, space, quiet = false }: { orbits: CrownOrbit[]; space: Space; quiet?: boolean }) {
  const dots = quiet ? 9 : 14;
  return (
    <svg className="crown-orbits" data-quiet={quiet} width="100%" height="100%" viewBox={`0 0 ${space.width} ${space.height}`} preserveAspectRatio="none" aria-hidden="true">
      {orbits.map(({ center, radius, tilt = 0, color }, index) => (
        <g key={index} transform={`translate(${center.x} ${center.y}) rotate(${tilt})`} style={{ color }}>
          <ellipse rx={radius.x} ry={radius.y} />
          <ellipse rx={radius.x * .94} ry={radius.y * .93} />
          <ellipse rx={radius.x * .82} ry={radius.y * .84} />
          {Array.from({ length: dots }, (_, slot) => {
            const angle = (slot * (quiet ? .71 : .47) + index * 1.9) % (2 * Math.PI);
            const distance = slot % 5 === 0 ? .94 : 1;
            return <circle key={slot} cx={Math.cos(angle) * radius.x * distance} cy={Math.sin(angle) * radius.y * distance} r={slot % 4 === 0 ? 1.55 : .77} />;
          })}
        </g>
      ))}
    </svg>
  );
}

const emptySize = { width: 0, height: 0 };

interface MapViewportProps {
  mode: 'overview' | 'world';
  aspectRatio?: number;
  scene?: Space;
  initialZoom?: number;
  children: ReactNode;
  milestone?: ReactNode;
  resetKey?: number;
  onBranchStep?: (step: -1 | 1) => void;
}

function boundOffset(offset: number, viewport: number, content: number, padding: number) {
  const gap = viewport - content;
  const start = Math.min(0, gap) + Math.max(0, gap) / 2;
  const end = Math.max(0, gap) / 2;
  return Math.min(end + padding, Math.max(start - padding, offset));
}

export function MapViewport({ children, mode, aspectRatio, scene, initialZoom = 1, milestone, resetKey, onBranchStep }: MapViewportProps) {
  const overview = mode === 'overview';
  const minimumZoom = overview ? 1 : .8;
  const maximumZoom = overview ? 2.8 : 1.45;
  const viewport = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState(emptySize);
  const [camera, setCamera] = useState({ zoom: initialZoom, x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ id: number; x: number; y: number; origin: Point; swipe: boolean } | null>(null);
  const suppressClick = useRef(false);
  const scale = scene ? Math.min(size.width / scene.width, size.height / scene.height) : 1;
  const width = scene ? scene.width * scale : size.width;
  const height = scene ? scene.height * scale : size.height;
  const canDrag = overview || camera.zoom > 1;

  useLayoutEffect(() => {
    const element = viewport.current;
    if (!element) return;
    const measure = () => {
      const { clientWidth, clientHeight } = element;
      setSize((previous) => previous.width === clientWidth && previous.height === clientHeight
        ? previous : { width: clientWidth, height: clientHeight });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    setCamera({ zoom: initialZoom, x: (size.width - width * initialZoom) / 2, y: (size.height - height * initialZoom) / 2 });
    setDragging(false);
    drag.current = null;
  }, [height, initialZoom, resetKey, size.height, size.width, width]);

  function constrain(position: Point, zoom: number) {
    return {
      zoom,
      x: boundOffset(position.x, size.width, width * zoom, overview ? size.width * .10 : 0),
      y: boundOffset(position.y, size.height, height * zoom, overview ? size.height * .10 : 0),
    };
  }

  function adjust(amount: number) {
    setCamera((previous) => {
      const zoom = Math.max(minimumZoom, Math.min(maximumZoom, Number((previous.zoom + amount).toFixed(2))));
      const factor = zoom / previous.zoom;
      const middleX = size.width / 2;
      const middleY = size.height / 2;
      return constrain({
        x: middleX - (middleX - previous.x) * factor,
        y: middleY - (middleY - previous.y) * factor,
      }, zoom);
    });
  }

  function reset() {
    setCamera({ zoom: 1, x: (size.width - width) / 2, y: (size.height - height) / 2 });
  }

  function startDrag(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0) return;
    suppressClick.current = false;
    const swipe = !canDrag && event.pointerType === 'touch' && Boolean(onBranchStep);
    if (!canDrag && !swipe) return;
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, origin: camera, swipe };
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const start = drag.current;
    if (!start || start.id !== event.pointerId) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (start.swipe) {
      if (Math.abs(dx) >= 12 && Math.abs(dx) > Math.abs(dy) && !suppressClick.current) {
        suppressClick.current = true;
        event.currentTarget.setPointerCapture(event.pointerId);
      }
      return;
    }
    if (!suppressClick.current) {
      if (Math.hypot(dx, dy) < 6) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      suppressClick.current = true;
      setDragging(true);
    }
    setCamera(constrain({ x: start.origin.x + dx, y: start.origin.y + dy }, camera.zoom));
  }

  function stop(event: PointerEvent<HTMLDivElement>) {
    const start = drag.current;
    if (!start || start.id !== event.pointerId) return;
    drag.current = null;
    setDragging(false);
    if (!start.swipe || event.type !== 'pointerup') return;
    const step = branchSwipeStep(event.clientX - start.x, event.clientY - start.y, size.width);
    if (!step) return;
    suppressClick.current = true;
    onBranchStep?.(step);
  }

  function panWithKeyboard(event: KeyboardEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (onBranchStep && !canDrag && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
      event.preventDefault();
      onBranchStep(event.key === 'ArrowLeft' ? -1 : 1);
      return;
    }
    const steps: Record<string, Point> = {
      ArrowLeft: { x: 58, y: 0 },
      ArrowRight: { x: -58, y: 0 },
      ArrowUp: { x: 0, y: 58 },
      ArrowDown: { x: 0, y: -58 },
    };
    const step = steps[event.key];
    if (!step || !canDrag) return;
    event.preventDefault();
    setCamera((previous) => constrain({ x: previous.x + step.x, y: previous.y + step.y }, previous.zoom));
  }

  function revealFocusedNode(event: FocusEvent<HTMLDivElement>) {
    const region = event.currentTarget;
    if (event.target === region || !event.target.matches(':focus-visible')) return;
    const bounds = region.getBoundingClientRect();
    const node = event.target.getBoundingClientRect();
    if (node.left >= bounds.left && node.right <= bounds.right && node.top >= bounds.top && node.bottom <= bounds.bottom) return;
    setCamera((previous) => constrain({
      x: previous.x + bounds.left + (bounds.width - node.width) / 2 - node.left,
      y: previous.y + bounds.top + (bounds.height - node.height) / 2 - node.top,
    }, previous.zoom));
  }

  return (
    <div className={`crown-map crown-map-${mode}`} style={aspectRatio ? { '--crown-map-ratio': aspectRatio } as CSSProperties : undefined}>
      <div ref={viewport} className="crown-viewport" data-draggable={canDrag} data-dragging={dragging}
        role="region" aria-label={overview ? 'Карта Иггдрасиля' : 'Карта ветвей'} tabIndex={0}
        onKeyDown={panWithKeyboard} onFocusCapture={revealFocusedNode}
        onPointerDown={startDrag} onPointerMove={move} onPointerUp={stop} onPointerCancel={stop}
        onPointerLeave={stop} onLostPointerCapture={(event) => {
          if (event.target === event.currentTarget) stop(event);
        }}
        onClickCapture={(event) => {
          if (!suppressClick.current || event.detail === 0) return;
          event.preventDefault();
          event.stopPropagation();
          suppressClick.current = false;
        }}>
        <div className="crown-map-content" style={width ? { width, height, transform: `translate(${camera.x}px, ${camera.y}px) scale(${camera.zoom})` } : undefined}>
          {children}
        </div>
      </div>
      {milestone}
      <div className="crown-map-tools" role="group" aria-label="Масштаб карты">
        <div className="crown-zoom-buttons">
          <button type="button" onClick={() => adjust(-.15)} aria-label="Уменьшить масштаб" disabled={camera.zoom <= minimumZoom}><Minus size={19} aria-hidden="true" /></button>
          <button type="button" onClick={() => adjust(.15)} aria-label="Увеличить масштаб" disabled={camera.zoom >= maximumZoom}><Plus size={19} aria-hidden="true" /></button>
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
        <output className="sr-only" aria-live="polite">Масштаб {Math.round(camera.zoom * 100)}%</output>
      </div>
    </div>
  );
}
