import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Coffee, Sparkles, Star as StarIcon } from 'lucide-react';
import { getCrownProgress } from '../../data/crownTree';
import type { Skill } from '../../types/apex';
import type { Point, Space } from '../skills/crownGeometry';
import { art, EnergyFibers, Star, type EnergyEdge } from '../skills/CrownVisuals';
import { DynamicIcon } from '../ui/DynamicIcon';

const asset = `${import.meta.env.BASE_URL}crown/`;
export const gjArt = { horn: `${asset}gjallarhorn.webp`, weave: `${asset}interlace.webp` };
export const GJ_EASE = [0.16, 1, 0.3, 1] as const;

// Positions are relative to the uncropped artwork, just inside the lower rim.
const mouthInArtwork = { x: .107, y: .712 };
const cycle = [
  { id: 'cue', color: '#e9a351', light: '#fff0c6', delay: 160, mouthOffset: -.025, departure: -.10, arrival: -.20 },
  { id: 'action', color: '#69e4c8', light: '#e1fff5', delay: 290, mouthOffset: 0, departure: -.075, arrival: -.085 },
  { id: 'reward', color: '#c794ee', light: '#fbeaff', delay: 430, mouthOffset: .025, departure: .13, arrival: -.05 },
];

interface HornLayout {
  space: Space;
  mouth: Point;
  edges: EnergyEdge[];
}

function layoutHorn(stage: HTMLElement, image: HTMLImageElement, captions: HTMLElement[]): HornLayout | null {
  const frame = stage.getBoundingClientRect();
  const box = image.getBoundingClientRect();
  if (!frame.width || !frame.height || !box.width || !box.height || !image.naturalWidth || !image.naturalHeight) return null;

  // Match object-fit: contain and the image's centered object position.
  const scale = Math.min(box.width / image.naturalWidth, box.height / image.naturalHeight);
  const width = image.naturalWidth * scale;
  const height = image.naturalHeight * scale;
  const imageLeft = box.left - frame.left + (box.width - width) / 2;
  const imageTop = box.top - frame.top + (box.height - height) / 2;
  const mouth = { x: imageLeft + width * mouthInArtwork.x, y: imageTop + height * mouthInArtwork.y };
  const gap = Math.min(16, Math.max(6, frame.width * .018));
  const seam = Math.min(6, frame.height * .023);
  const edges = cycle.map((channel, index): EnergyEdge => {
    const label = captions[index].getBoundingClientRect();
    const right = label.right - frame.left;
    // In a narrow scene, leave from under the label and turn after clearing the column.
    const beneath = mouth.x - right < 52;
    const from = {
      x: beneath ? Math.max(0, Math.min(right - label.width * .42, mouth.x - 24)) : right + gap,
      y: label.top - frame.top + (beneath ? label.height + 8 : label.height / 2),
    };
    const to = { x: mouth.x, y: mouth.y + height * channel.mouthOffset };
    const reach = to.x - from.x;
    const departureX = beneath ? to.x + reach * .12 : from.x + reach * .43;
    const departureY = from.y + frame.height * (beneath ? Math.max(-.024, channel.departure) : channel.departure);
    const arrivalX = beneath ? to.x : to.x - reach * .22;
    const arrivalY = beneath ? from.y + (to.y - from.y) * .12 - frame.height * .024 : to.y + frame.height * channel.arrival;
    const curve = (offset: number) => `M ${from.x} ${from.y} C ${departureX} ${departureY + offset} ${arrivalX} ${arrivalY - offset} ${to.x} ${to.y}`;

    return { id: channel.id, depth: 'twig', color: channel.color, light: channel.light, delay: channel.delay, from, to, path: curve(0), threads: [curve(seam)] };
  });
  return { space: { width: frame.width, height: frame.height }, mouth, edges };
}

export function GjSigil() {
  return <span className="gj-sigil" aria-hidden="true"><img src={art.ring} alt="" /><Star /></span>;
}

export function GjRule({ star = false }: { star?: boolean }) {
  return <div className="gj-rule" aria-hidden="true">{star ? <Star /> : <img src={gjArt.weave} alt="" />}</div>;
}

export function RuneIcon({ children, tone = 'gold', round = false }: { children: ReactNode; tone?: 'gold' | 'mint' | 'lilac' | 'dim'; round?: boolean }) {
  return <span className="gj-rune" data-tone={tone} data-round={round} aria-hidden="true"><span>{children}</span></span>;
}

export function HabitIcon({ skill, fallback }: { skill?: Skill; fallback?: string }) {
  return <DynamicIcon name={skill?.icon ?? fallback ?? 'BookOpen'} aria-hidden="true" />;
}

export function GjallarhornArt({ icon }: { icon: ReactNode }) {
  const stage = useRef<HTMLDivElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const labels = useRef<HTMLOListElement>(null);
  const [layout, setLayout] = useState<HornLayout | null>(null);

  useLayoutEffect(() => {
    const host = stage.current;
    const horn = image.current;
    const captions = Array.from(labels.current?.querySelectorAll<HTMLElement>('.gj-cycle-label') ?? []);
    if (!host || !horn || captions.length !== cycle.length) return;

    const align = () => setLayout(layoutHorn(host, horn, captions));
    const observer = new ResizeObserver(align);
    [host, horn, ...captions].forEach((element) => observer.observe(element));
    horn.addEventListener('load', align);
    align();
    return () => {
      observer.disconnect();
      horn.removeEventListener('load', align);
    };
  }, []);

  return <div className="gj-horn-stage" ref={stage}>
    <img ref={image} className="gj-horn-image" src={gjArt.horn} alt="" decoding="async" draggable={false} />
    {layout && <>
      <EnergyFibers space={layout.space} edges={layout.edges} />
      <span className="gj-mouth-light" style={{ left: layout.mouth.x, top: layout.mouth.y }} aria-hidden="true"><Star /></span>
    </>}
    <ol className="gj-cycle" ref={labels} aria-label="Петля привычки">
      <li><RuneIcon><Coffee /></RuneIcon><span className="gj-cycle-label">Сигнал</span></li>
      <li><RuneIcon tone="mint">{icon}</RuneIcon><span className="gj-cycle-label">Действие</span></li>
      <li><RuneIcon tone="lilac"><Sparkles /></RuneIcon><span className="gj-cycle-label">Награда</span></li>
    </ol>
    <Star className="gj-horn-star" />
  </div>;
}

export function GjIdentity({ statement }: { statement: string }) {
  return <section className="gj-identity">
    <h2><GjSigil /> Кем я становлюсь</h2>
    <blockquote><Star /> <p>{statement}</p> <Star /></blockquote>
  </section>;
}

export function GjSkillProgress({ skill, group, expanded = false }: { skill: Skill; group?: string; expanded?: boolean }) {
  const progress = getCrownProgress(skill);
  const lit = Math.floor(progress.ratio * progress.segmentCount + .00001);
  return <div className="gj-skill">
    <RuneIcon tone={expanded ? 'mint' : 'gold'} round={!expanded}><HabitIcon skill={skill} /></RuneIcon>
    <div>
      <strong>{group ? `${group} · ` : ''}{skill.name}</strong>
      <p>{progress.level >= 100 ? `Уровень ${progress.level}` : <>{progress.xp} из {progress.target} XP <span>до уровня {progress.level + 1}</span></>}</p>
      {expanded && <div className="gj-skill-stars" aria-hidden="true">{Array.from({ length: progress.segmentCount }, (_, index) =>
        <StarIcon key={index} data-lit={index < lit} fill={index < lit ? 'currentColor' : 'none'} />)}</div>}
    </div>
  </div>;
}
