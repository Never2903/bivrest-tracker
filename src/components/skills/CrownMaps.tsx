import { ArrowUpRight, Check, GitBranch, LockKeyhole, Plus } from 'lucide-react';
import { countCrownLeaves, crownPrerequisite, findCrownSkill, skillCountLabel, type CrownBranch, type CrownLeaf, type CrownWorld, type WorldId } from '../../data/crownTree';
import type { Skill } from '../../types/apex';
import {
  getOverviewFan, getLeafAnchors, getOverviewAnchor, getWorldAnchor, MOBILE_OVERVIEW_SPACE, MOBILE_WORLD_SPACE,
  OVERVIEW_ROOTS, OVERVIEW_SPACE, WORLD_SPACE, worldBranchStroke, worldLeafStroke,
} from './crownGeometry';
import { anchorStyle, ConstellationOrbits, crownTone, EnergyFibers, MapViewport, Medallion, Star, type CrownOrbit, type EnergyEdge } from './CrownVisuals';

const rootTone = crownTone('#ffc675', '#fff5dd');
const overviewOrbits: CrownOrbit[] = [
  { center: { x: 372, y: 345 }, radius: { x: 251, y: 239 }, tilt: -5, color: '#77e2c5' },
  { center: { x: 916, y: 254 }, radius: { x: 266, y: 245 }, tilt: 5, color: '#82bbff' },
  { center: { x: 1198, y: 504 }, radius: { x: 272, y: 212 }, tilt: 9, color: '#ffbd72' },
  { center: { x: 782, y: 480 }, radius: { x: 731, y: 430 }, tilt: -7, color: '#aed1f6' },
];

interface OverviewProps {
  narrow: boolean;
  worlds: CrownWorld[];
  onWorld: (world: WorldId, branch?: CrownBranch, leaf?: CrownLeaf) => void;
  onLibrary: () => void;
}

export function CrownOverview({ narrow, worlds, onWorld, onLibrary }: OverviewProps) {
  const space = narrow ? MOBILE_OVERVIEW_SPACE : OVERVIEW_SPACE;
  const root = OVERVIEW_ROOTS[narrow ? 'mobile' : 'desktop'];
  const edges: EnergyEdge[] = worlds.flatMap((world, worldIndex) => {
    const anchor = getOverviewAnchor(world.id, narrow);
    const fan = getOverviewFan(world.id, narrow);
    return [
      { ...anchor.spine, id: `${world.id}-trunk`, color: world.color, light: world.light, depth: 'spine', delay: 140 + worldIndex * 85, active: true },
      ...fan.stems.map((stem, index): EnergyEdge => ({
        ...stem, id: `${world.id}-stem-${index}`, color: world.color, light: world.light, depth: 'twig', delay: 680 + worldIndex * 85 + index * 58,
      })),
      ...fan.leaves.slice(0, countCrownLeaves(world)).map((entry, index): EnergyEdge => ({
        ...entry, id: `${world.id}-fan-${index}`, color: world.color, light: world.light,
        depth: 'leaf', delay: (narrow ? 810 : 1030) + worldIndex * 70 + index * 32, quiet: index % 3 === 0,
      })),
    ];
  });

  return (
    <section className="crown-overview" aria-labelledby="crown-overview-title">
      <header className="crown-overview-heading">
        <h1 id="crown-overview-title" tabIndex={-1}><GitBranch aria-hidden="true" /> Дерево навыков</h1>
      </header>
      <MapViewport mode="overview">
        {!narrow && <ConstellationOrbits orbits={overviewOrbits} space={space} />}
        <EnergyFibers space={space} edges={edges} />
        {!narrow && <span className="crown-confluence crown-reveal" style={anchorStyle({ x: 423, y: 688 }, space, 86, 185)}><Star /></span>}
        <button type="button" className="crown-node crown-node-root crown-reveal" aria-label="Иггдрасиль — мои навыки" onClick={onLibrary}
          style={{ ...anchorStyle(root, space, narrow ? 172 : 375, 35), ...rootTone }}>
          <Medallion root />
          <span className="crown-node-caption"><strong>Иггдрасиль</strong></span>
        </button>
        {worlds.map((world, worldIndex) => {
          const anchor = getOverviewAnchor(world.id, narrow);
          const leaves = world.branches.flatMap((branch) => branch.leaves.map((leaf) => ({ branch, leaf })));
          return (
            <div key={world.id} data-world={world.id} style={crownTone(world.color, world.light)}>
              <button type="button" className="crown-node crown-node-world crown-reveal"
                style={anchorStyle(anchor.center, space, narrow ? 130 : 213, 570 + worldIndex * 85)} onClick={() => onWorld(world.id)}
                aria-label={`${world.title} — ${world.subtitle}, ${skillCountLabel(countCrownLeaves(world))}`}>
                <Medallion />
                <span className="crown-node-caption"><strong>{world.title} <ArrowUpRight size="0.68em" aria-hidden="true" /></strong><small>{skillCountLabel(countCrownLeaves(world))}</small></span>
              </button>
              {anchor.entries.slice(0, leaves.length).map((entry, index) => {
                const item = leaves[index];
                return (
                  <button className="crown-satellite crown-reveal" type="button" tabIndex={-1} key={item.leaf.id}
                    style={anchorStyle(entry, space, (narrow ? 31 : 58) + (index % 3 === 0 ? 8 : 0), (narrow ? 970 : 1150) + worldIndex * 70 + index * 32)}
                    aria-label={`${world.title}: ${item.leaf.title}`} title={item.leaf.title}
                    onClick={() => onWorld(world.id, item.branch, item.leaf)}>
                    <Star />
                  </button>
                );
              })}
            </div>
          );
        })}
      </MapViewport>
      <nav className="crown-compact-worlds" aria-label="Миры Иггдрасиля">
        {worlds.map((world) => <button key={world.id} data-world={world.id} type="button" onClick={() => onWorld(world.id)} style={crownTone(world.color, world.light)}><Star />{world.title}<ArrowUpRight size={14} aria-hidden="true" /></button>)}
      </nav>
    </section>
  );
}

interface WorldMapProps {
  narrow: boolean;
  world: CrownWorld;
  worlds: CrownWorld[];
  branches: CrownBranch[];
  visibleLeaves: CrownLeaf[];
  expanded?: CrownBranch;
  selected?: CrownLeaf;
  entrance: boolean;
  skills: Skill[];
  onBranch: (branch: CrownBranch) => void;
  onLeaf: (leaf: CrownLeaf, pointer: boolean) => void;
  onRoot: () => void;
}

export function CrownWorldMap({ narrow, world, worlds, branches, visibleLeaves, expanded, selected, entrance, skills, onBranch, onLeaf, onRoot }: WorldMapProps) {
  const space = narrow ? MOBILE_WORLD_SPACE : WORLD_SPACE;
  const anchor = getWorldAnchor(world.id, narrow);
  const branchIndex = branches.findIndex((branch) => branch.id === expanded?.id);
  const branchAnchor = anchor.branches[branchIndex];
  const leaves = branchAnchor ? getLeafAnchors(world.id, branchAnchor, visibleLeaves.length, narrow) : [];
  const leafDelay = entrance ? 620 : 90;
  const edges: EnergyEdge[] = [
    ...branches.map((branch, index): EnergyEdge => ({
      ...worldBranchStroke(anchor, index, narrow), id: branch.id, depth: 'spine', color: world.color, light: world.light, delay: 80 + index * 80, active: branch.id === expanded?.id,
    })),
    ...(branchAnchor ? visibleLeaves.map((leaf, index): EnergyEdge => ({
      ...worldLeafStroke(branchAnchor, leaves[index], index, narrow), id: leaf.id, depth: 'twig', color: world.color, light: world.light,
      delay: leafDelay + index * 72, quiet: Boolean(crownPrerequisite(worlds, leaf, skills)), active: leaf.id === selected?.id,
    })) : []),
  ];

  return (
    <MapViewport mode="world">
      {!narrow && <ConstellationOrbits space={space} orbits={[
        { center: anchor.root, radius: { x: 232, y: 246 }, tilt: 19, color: world.color },
        { center: { x: 640, y: 430 }, radius: { x: 435, y: 327 }, tilt: -13, color: world.color },
        ...(branchAnchor ? [{ center: { x: 795, y: branchAnchor.y }, radius: { x: 269, y: 171 }, tilt: -12, color: world.color }] : []),
      ]} />}
      <EnergyFibers space={space} edges={edges} />
      <button type="button" className="crown-node crown-world-root crown-reveal" aria-label={`${world.title}: выбрать ветвь по умолчанию`}
        style={anchorStyle(anchor.root, space, narrow ? 123 : 284, 40)} onClick={onRoot}>
        <Medallion ornament={world.ornament} />
        <span className="crown-node-caption"><strong>{world.title}</strong></span>
      </button>
      {branches.map((branch, index) => {
        const open = expanded?.id === branch.id;
        return (
          <button type="button" className="crown-node crown-branch-node crown-reveal" key={branch.id} data-open={open}
            style={anchorStyle(anchor.branches[index], space, narrow ? 85 : open ? 193 : 165, 350 + index * 80)}
            aria-expanded={open} aria-label={`${branch.title} — ${skillCountLabel(branch.leaves.length)}`} onClick={() => onBranch(branch)}>
            <Medallion />
            <span className="crown-node-caption"><strong>{branch.title}</strong></span>
            {!open && <span className="crown-branch-count"><span><Plus size="0.95em" aria-hidden="true" /></span><small>{skillCountLabel(branch.leaves.length)}</small></span>}
          </button>
        );
      })}
      {branchAnchor && visibleLeaves.map((leaf, index) => {
        const isSelected = selected?.id === leaf.id;
        const locked = Boolean(crownPrerequisite(worlds, leaf, skills));
        const skill = findCrownSkill(leaf, skills);
        const reachedLevel = (skill?.level ?? 1) > 1;
        const partial = Math.min(100, (skill?.currentXp ?? 0) / Math.max(1, skill?.xpToNextLevel ?? 100) * 100);
        return (
          <div className="crown-leaf-position crown-reveal" key={leaf.id} style={anchorStyle(leaves[index], space, narrow ? 41 : 59, leafDelay + 325 + index * 72)}>
            <button type="button" className="crown-leaf-node" aria-pressed={isSelected} data-selected={isSelected} data-locked={locked}
              aria-label={locked ? `${leaf.title} — закрыт` : leaf.title} onClick={(event) => onLeaf(leaf, event.detail > 0)}>
              <span className="crown-leaf-art"><Medallion /></span>
              <span className="crown-leaf-name" title={leaf.title}>{leaf.title}</span>
              {locked && <LockKeyhole className="crown-leaf-status" size="0.87em" aria-hidden="true" />}
              {!locked && !isSelected && reachedLevel && partial <= 0 && <Check className="crown-leaf-status crown-leaf-done" size="0.9em" aria-hidden="true" />}
              {!locked && !isSelected && partial > 0 && (
                <span className="crown-leaf-status crown-leaf-partial" style={{ background: `conic-gradient(var(--star-light) ${partial}%, color-mix(in srgb, var(--star-color) 36%, transparent) 0)` }} aria-hidden="true" />
              )}
            </button>
          </div>
        );
      })}
    </MapViewport>
  );
}
