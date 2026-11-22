import { useLayoutEffect, useRef, useState, type CSSProperties, type FocusEvent, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { Minus, Plus } from 'lucide-react';
import type { CrownWorld } from '../../data/crownTree';
import { branchSwipeStep, type FiberShape, type Point, type Space } from './crownGeometry';
import { art, Star } from './crownArt';
import { CrownWorldSigil } from './CrownWorldSigil';
import './crownFibers.css';

export { art, Star };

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

export function Medallion({ root = false, ornament, sigil, star = true, warm = false }: {
  root?: boolean;
  ornament?: CrownWorld['ornament'];
  sigil?: CrownWorld['sigil'];
  star?: boolean;
  warm?: boolean;
}) {
  return (
    <span className={`crown-medallion ${root ? 'crown-medallion-root' : ''}`} data-warm={warm} aria-hidden="true">
      <img className="crown-medallion-engraving" src={root ? art.root : art.ring} alt="" draggable={false} decoding="async" />
      {ornament && <img className={`crown-ornament crown-ornament-${ornament}`} src={art[ornament]} alt="" draggable={false} decoding="async" />}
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

export function EnergyFibers({ space, edges, lightweight = false, dense = false, canopyDelay = 520 }: {
  space: Space;
  edges: EnergyEdge[];
  lightweight?: boolean;
  dense?: boolean;
  canopyDelay?: number;
}) {
  if (dense) {
    const trunks = edges.filter((edge) => edge.depth === 'spine');
    const canopy = edges.filter((edge) => edge.depth !== 'spine');
    return (
      <>
        <svg className="crown-fibers crown-fibers-trunks" width="100%" height="100%" viewBox={`0 0 ${space.width} ${space.height}`} preserveAspectRatio="none" aria-hidden="true">
          {trunks.map((edge) => {
            const duration = 680;
            const flowTime = Math.max(1550, Math.min(4500, Math.round(Math.hypot(edge.to.x - edge.from.x, edge.to.y - edge.from.y) * 6.1)));
            return (
              <g key={edge.id} className="crown-fiber crown-fiber-spine" data-primary={Boolean(edge.active)} data-quiet={Boolean(edge.quiet)}
                style={{ ...crownTone(edge.color, edge.light), '--trace-delay': `${edge.delay}ms`, '--trace-time': `${duration}ms`, '--flow-delay': `${edge.delay + duration / 2}ms`, '--flow-time': `${flowTime}ms` } as CSSProperties}>
                {!lightweight && edge.threads.map((path, index) => <path key={index} className={`crown-thread crown-thread-${index} crown-trace`} d={path} pathLength={1} />)}
                <path className="crown-fiber-halo crown-trace" d={edge.path} pathLength={1} />
                <path className="crown-fiber-color crown-trace" d={edge.path} pathLength={1} />
                <path className="crown-fiber-core crown-trace" d={edge.path} pathLength={1} />
                <path className="crown-fiber-tip" d={edge.path} pathLength={1} />
                {!lightweight && !edge.quiet && <path className="crown-fiber-flow" d={edge.path} pathLength={1} />}
                {edge.pulse && <path key={edge.pulse.id} className="skill-level-current" d={edge.path} pathLength={1}
                  style={{ '--level-up-delay': `${edge.pulse.delay}ms`, '--level-up-flight': `${edge.pulse.duration}ms` } as CSSProperties} />}
              </g>
            );
          })}
        </svg>
        <svg className="crown-fibers crown-fibers-canopy" data-dense="true" width="100%" height="100%" viewBox={`0 0 ${space.width} ${space.height}`} preserveAspectRatio="none" aria-hidden="true"
          style={{ '--canopy-delay': `${canopyDelay}ms` } as CSSProperties}>
          {canopy.map((edge) => (
            <g key={edge.id} className={`crown-fiber crown-fiber-${edge.depth}`} data-primary={Boolean(edge.active)} data-quiet={Boolean(edge.quiet)}
              style={crownTone(edge.color, edge.light)}>
              <path className="crown-fiber-halo" d={edge.path} />
              <path className="crown-fiber-core" d={edge.path} />
              {edge.pulse && <path key={edge.pulse.id} className="skill-level-current" d={edge.path} pathLength={1}
                style={{ '--level-up-delay': `${edge.pulse.delay}ms`, '--level-up-flight': `${edge.pulse.duration}ms` } as CSSProperties} />}
            </g>
          ))}
        </svg>
      </>
    );
  }

  return (
    <svg className="crown-fibers" width="100%" height="100%" viewBox={`0 0 ${space.width} ${space.height}`} preserveAspectRatio="none" aria-hidden="true">
      {edges.map((edge) => {
        const duration = edge.depth === 'spine' ? 940 : edge.depth === 'twig' ? 630 : 520;
        const flowTime = Math.max(1550, Math.min(4500, Math.round(Math.hypot(edge.to.x - edge.from.x, edge.to.y - edge.from.y) * 6.1)));
        const showThreads = !lightweight ? (!edge.quiet || edge.depth !== 'leaf') : edge.depth === 'spine';
        return (
          <g key={edge.id} className={`crown-fiber crown-fiber-${edge.depth}`} data-primary={Boolean(edge.active)} data-quiet={Boolean(edge.quiet)}
            style={{ ...crownTone(edge.color, edge.light), '--trace-delay': `${edge.delay}ms`, '--trace-time': `${duration}ms`, '--flow-delay': `${edge.delay + duration / 2}ms`, '--flow-time': `${flowTime}ms` } as CSSProperties}>
            {showThreads && edge.threads.map((path, index) => <path key={index} className={`crown-thread crown-thread-${index} crown-trace`} d={path} pathLength={1} />)}
            <path className="crown-fiber-halo crown-trace" d={edge.path} pathLength={1} />
            <path className="crown-fiber-color crown-trace" d={edge.path} pathLength={1} />
            <path className="crown-fiber-core crown-trace" d={edge.path} pathLength={1} />
            {edge.depth !== 'leaf' && <path className="crown-fiber-tip" d={edge.path} pathLength={1} />}
            {!lightweight && !edge.quiet && <path className="crown-fiber-flow" d={edge.path} pathLength={1} />}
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
  const contentRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState(emptySize);
  const [camera, setCamera] = useState({ zoom: initialZoom, x: 0, y: 0 });
  const cameraRef = useRef(camera);
  const drag = useRef<{ id: number; x: number; y: number; origin: { zoom: number; x: number; y: number }; swipe: boolean } | null>(null);
  const pointers = useRef<Map<number, Point>>(new Map());
  const pinch = useRef<{ dist: number; mid: Point; rect: { left: number; top: number }; origin: { zoom: number; x: number; y: number } } | null>(null);
  const suppressClick = useRef(false);
  const sceneWidth = scene?.width ?? 0;
  const sceneHeight = scene?.height ?? 0;
  const lastSizeRef = useRef(emptySize);
  const scale = sceneWidth && sceneHeight ? Math.min(size.width / sceneWidth, size.height / sceneHeight) : 1;
  const width = sceneWidth ? sceneWidth * scale : size.width;
  const height = sceneHeight ? sceneHeight * scale : size.height;
  const isZoomed = camera.zoom > 1.01;
  const canDrag = overview || isZoomed;

  function setDraggingAttr(active: boolean) {
    const element = viewport.current;
    if (!element) return;
    if (active) element.setAttribute('data-dragging', 'true');
    else element.removeAttribute('data-dragging');
  }

  function setAnimateAttr(active: boolean) {
    const element = viewport.current;
    if (!element) return;
    if (active) element.setAttribute('data-animate', 'true');
    else element.removeAttribute('data-animate');
  }

  function applyTransform(next: { zoom: number; x: number; y: number }) {
    cameraRef.current = next;
    if (contentRef.current) {
      contentRef.current.style.transform = `translate3d(${next.x}px, ${next.y}px, 0) scale(${next.zoom})`;
    }
  }

  function commitCamera(next: { zoom: number; x: number; y: number }, animate = false) {
    const previous = cameraRef.current;
    if (previous.x === next.x && previous.y === next.y && previous.zoom === next.zoom) return;
    setAnimateAttr(animate);
    cameraRef.current = next;
    setCamera(next);
  }

  function flushCamera() {
    const committed = cameraRef.current;
    setCamera((previous) => (
      previous.x === committed.x && previous.y === committed.y && previous.zoom === committed.zoom
        ? previous : committed
    ));
  }

  useLayoutEffect(() => {
    const element = viewport.current;
    if (!element) return;
    const syncLayout = (clientWidth: number, clientHeight: number, force: boolean) => {
      if (!force && lastSizeRef.current.width === clientWidth && lastSizeRef.current.height === clientHeight) return;
      lastSizeRef.current = { width: clientWidth, height: clientHeight };
      const nextScale = sceneWidth && sceneHeight ? Math.min(clientWidth / sceneWidth, clientHeight / sceneHeight) : 1;
      const nextWidth = sceneWidth ? sceneWidth * nextScale : clientWidth;
      const nextHeight = sceneHeight ? sceneHeight * nextScale : clientHeight;
      const nextCamera = {
        zoom: initialZoom,
        x: (clientWidth - nextWidth * initialZoom) / 2,
        y: (clientHeight - nextHeight * initialZoom) / 2,
      };
      element.removeAttribute('data-animate');
      element.removeAttribute('data-dragging');
      cameraRef.current = nextCamera;
      drag.current = null;
      pointers.current.clear();
      pinch.current = null;
      setSize((previous) => (previous.width === clientWidth && previous.height === clientHeight
        ? previous : { width: clientWidth, height: clientHeight }));
      setCamera(nextCamera);
    };
    syncLayout(element.clientWidth, element.clientHeight, true);
    const observer = new ResizeObserver(() => syncLayout(element.clientWidth, element.clientHeight, false));
    observer.observe(element);
    return () => observer.disconnect();
  }, [initialZoom, resetKey, sceneHeight, sceneWidth]);

  function constrain(position: Point, zoom: number) {
    return {
      zoom,
      x: boundOffset(position.x, size.width, width * zoom, overview ? size.width * .10 : 0),
      y: boundOffset(position.y, size.height, height * zoom, overview ? size.height * .10 : 0),
    };
  }

  function adjust(amount: number) {
    const previous = cameraRef.current;
    const zoom = Math.max(minimumZoom, Math.min(maximumZoom, Number((previous.zoom + amount).toFixed(2))));
    const factor = zoom / previous.zoom;
    const middleX = size.width / 2;
    const middleY = size.height / 2;
    commitCamera(constrain({
      x: middleX - (middleX - previous.x) * factor,
      y: middleY - (middleY - previous.y) * factor,
    }, zoom), true);
  }

  function reset() {
    commitCamera({ zoom: 1, x: (size.width - width) / 2, y: (size.height - height) / 2 }, true);
  }

  function startDrag(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType === 'touch') {
      pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pointers.current.size === 2) {
        const [a, b] = Array.from(pointers.current.values());
        const rect = event.currentTarget.getBoundingClientRect();
        const dist = Math.hypot(b.x - a.x, b.y - a.y);
        if (dist > 0) {
          setAnimateAttr(false);
          drag.current = null;
          suppressClick.current = true;
          setDraggingAttr(true);
          pinch.current = {
            dist,
            mid: { x: (a.x + b.x) / 2 - rect.left, y: (a.y + b.y) / 2 - rect.top },
            rect: { left: rect.left, top: rect.top },
            origin: cameraRef.current,
          };
        }
        return;
      }
    }
    if (!event.isPrimary || event.button !== 0) return;
    suppressClick.current = false;
    const touchPanAllowed = event.pointerType !== 'touch' || isZoomed;
    const swipe = !isZoomed && event.pointerType === 'touch' && Boolean(onBranchStep);
    if ((!canDrag || !touchPanAllowed) && !swipe) return;
    setAnimateAttr(false);
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, origin: cameraRef.current, swipe };
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType === 'touch' && pointers.current.has(event.pointerId)) {
      pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pinch.current && pointers.current.size >= 2) {
        const [a, b] = Array.from(pointers.current.values());
        const dist = Math.hypot(b.x - a.x, b.y - a.y);
        const midX = (a.x + b.x) / 2 - pinch.current.rect.left;
        const midY = (a.y + b.y) / 2 - pinch.current.rect.top;
        const nextZoom = Math.max(minimumZoom, Math.min(maximumZoom, Number((pinch.current.origin.zoom * (dist / pinch.current.dist)).toFixed(3))));
        const factor = nextZoom / pinch.current.origin.zoom;
        applyTransform(constrain({
          x: midX - (pinch.current.mid.x - pinch.current.origin.x) * factor,
          y: midY - (pinch.current.mid.y - pinch.current.origin.y) * factor,
        }, nextZoom));
        return;
      }
    }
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
      if (Math.hypot(dx, dy) < 4) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      suppressClick.current = true;
      setDraggingAttr(true);
    }
    applyTransform(constrain({ x: start.origin.x + dx, y: start.origin.y + dy }, start.origin.zoom));
  }

  function stop(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType === 'touch') {
      pointers.current.delete(event.pointerId);
      if (pointers.current.size < 2 && pinch.current) {
        pinch.current = null;
        setDraggingAttr(false);
        flushCamera();
      }
    }
    const start = drag.current;
    if (!start || start.id !== event.pointerId) return;
    drag.current = null;
    setDraggingAttr(false);
    if (!start.swipe) flushCamera();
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
    const previous = cameraRef.current;
    commitCamera(constrain({ x: previous.x + step.x, y: previous.y + step.y }, previous.zoom), true);
  }

  function revealFocusedNode(event: FocusEvent<HTMLDivElement>) {
    const region = event.currentTarget;
    if (event.target === region || !event.target.matches(':focus-visible')) return;
    const bounds = region.getBoundingClientRect();
    const node = event.target.getBoundingClientRect();
    if (node.left >= bounds.left && node.right <= bounds.right && node.top >= bounds.top && node.bottom <= bounds.bottom) return;
    const previous = cameraRef.current;
    commitCamera(constrain({
      x: previous.x + bounds.left + (bounds.width - node.width) / 2 - node.left,
      y: previous.y + bounds.top + (bounds.height - node.height) / 2 - node.top,
    }, previous.zoom), true);
  }

  return (
    <div className={`crown-map crown-map-${mode}`} style={aspectRatio ? { '--crown-map-ratio': aspectRatio } as CSSProperties : undefined}>
      <div ref={viewport} className="crown-viewport" data-draggable={canDrag} data-zoomed={isZoomed}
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
        <div ref={contentRef} className="crown-map-content"
          onTransitionEnd={(event) => { if (event.target === event.currentTarget) setAnimateAttr(false); }}
          style={width ? { width, height, transform: `translate3d(${camera.x}px, ${camera.y}px, 0) scale(${camera.zoom})` } : undefined}>
          {width > 0 && height > 0 && children}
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
