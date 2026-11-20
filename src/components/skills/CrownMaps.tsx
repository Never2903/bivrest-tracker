import { ArrowUpRight, Check, GitBranch, LockKeyhole, Plus } from 'lucide-react';
import { countCrownLeaves, crownPrerequisite, findCrownNode, findCrownSkill, getCrownProgress, skillCountLabel, type CrownBranch, type CrownLeaf, type CrownWorld, type WorldId } from '../../data/crownTree';
import type { SkillLevelUp } from '../../store/useApexStore';
import type { Skill } from '../../types/apex';
import {
  getLeafAnchors, getOverviewAnchor, getOverviewFan, getOverviewLayout, getOverviewTrunk, getWorldAnchor,
  MOBILE_WORLD_SPACE, WORLD_SPACE, worldBranchStroke, worldLeafStroke,
} from './crownGeometry';
import { anchorStyle, ConstellationOrbits, crownTone, EnergyFibers, MapViewport, Medallion, Star, type CrownOrbit, type EnergyEdge } from './CrownVisuals';
import { LevelUpFlare, LevelUpMark, levelUpPulse } from './SkillLevelUp';

const rootTone = crownTone('#ffc675', '#fff5dd');
const overviewOrbits: CrownOrbit[] = [
  { center: { x: 372, y: 345 }, radius: { x: 251, y: 239 }, tilt: -5, color: '#77e2c5' },
  { center: { x: 916, y: 254 }, radius: { x: 266, y: 245 }, tilt: 5, color: '#82bbff' },
  { center: { x: 1198, y: 504 }, radius: { x: 272, y: 212 }, tilt: 9, color: '#ffbd72' },
  { center: { x: 782, y: 480 }, radius: { x: 731, y: 430 }, tilt: -7, color: '#aed1f6' },
];

interface OverviewProps {
  compact: boolean;
  worlds: CrownWorld[];
  levelUp?: SkillLevelUp;
  onWorld: (world: WorldId, branch?: CrownBranch, leaf?: CrownLeaf) => void;
  onLibrary: () => void;
}

export function CrownOverview({ compact, worlds, levelUp, onWorld, onLibrary }: OverviewProps) {
  const { space, root, rootSize, worldSize } = getOverviewLayout(compact);
  const leveled = findCrownNode(worlds, levelUp?.skillId);
  const levelWorldIndex = worlds.findIndex((world) => world.id === leveled?.world.id);
  const levelLeafIndex = leveled?.world.branches.flatMap((branch) => branch.leaves).findIndex((leaf) => leaf.id === leveled.leaf.id) ?? -1;
  const trunkStart = 235;
  const trunkDuration = 680;
  const worldArrival = trunkStart + trunkDuration;
  const stemDuration = 270;
  const leafStart = Math.max(worldArrival + (compact ? 0 : stemDuration), (compact ? 970 : 1150) + levelWorldIndex * 70 + levelLeafIndex * 32 - 260);
  const leafDuration = 435;
  const edges: EnergyEdge[] = worlds.flatMap((world, worldIndex) => {
    const spine = getOverviewTrunk(world.id, compact);
    const fan = getOverviewFan(world.id, compact);
    const worldEvent = worldIndex === levelWorldIndex ? levelUp : undefined;
    const fanOrigin = worldEvent ? fan.leaves[levelLeafIndex]?.from : undefined;
    const stemIndex = fan.stems.findIndex(({ to }) => to.x === fanOrigin?.x && to.y === fanOrigin?.y);
    return [
      { ...spine, id: `${world.id}-trunk`, color: world.color, light: world.light, depth: 'spine', delay: 140 + worldIndex * 85, active: true,
        pulse: levelUpPulse(worldEvent, trunkStart, trunkDuration) },
      ...fan.stems.map((stem, index): EnergyEdge => ({
        ...stem, id: `${world.id}-stem-${index}`, color: world.color, light: world.light, depth: 'twig', delay: 680 + worldIndex * 85 + index * 58,
        pulse: levelUpPulse(index === stemIndex ? worldEvent : undefined, worldArrival, stemDuration),
      })),
      ...fan.leaves.slice(0, countCrownLeaves(world)).map((entry, index): EnergyEdge => ({
        ...entry, id: `${world.id}-fan-${index}`, color: world.color, light: world.light,
        depth: 'leaf', delay: (compact ? 810 : 1030) + worldIndex * 70 + index * 32, quiet: index % 3 === 0,
        pulse: levelUpPulse(index === levelLeafIndex ? worldEvent : undefined, leafStart, leafDuration),
      })),
    ];
  });
  const confluence = edges[0]?.from;

  return (
    <section className="crown-overview" data-compact={compact} aria-labelledby="crown-overview-title">
      <header className="crown-overview-heading">
        <h1 id="crown-overview-title" tabIndex={-1}><GitBranch aria-hidden="true" /> Дерево навыков</h1>
      </header>
      <MapViewport key={space.width} mode="overview" aspectRatio={space.width / space.height}
        milestone={levelUp && <LevelUpMark key={levelUp.id} event={levelUp} name={levelUp.name} className="crown-map-level-mark" delay={leveled ? worldArrival : 230} />}>
        {!compact && <ConstellationOrbits orbits={overviewOrbits} space={space} />}
        <EnergyFibers space={space} edges={edges} />
        {!compact && confluence && <span className="crown-confluence crown-reveal" style={anchorStyle(confluence, space, 86, 185)}><Star /></span>}
        <button type="button" className="crown-node crown-node-root crown-reveal" aria-label="Иггдрасиль — мои навыки" onClick={onLibrary}
          style={{ ...anchorStyle(root, space, rootSize, 35), ...rootTone }}>
          <Medallion root />
          {levelUp && <LevelUpFlare key={levelUp.id} delay={leveled ? 130 : 270} />}
          <span className="crown-node-caption"><strong>Иггдрасиль</strong></span>
        </button>
        {worlds.map((world, worldIndex) => {
          const anchor = getOverviewAnchor(world.id, compact);
          const leaves = world.branches.flatMap((branch) => branch.leaves.map((leaf) => ({ branch, leaf })));
          return (
            <div key={world.id} data-world={world.id} style={crownTone(world.color, world.light)}>
              <button type="button" className="crown-node crown-node-world crown-reveal"
                style={anchorStyle(anchor.center, space, worldSize, 570 + worldIndex * 85)} onClick={() => onWorld(world.id)}
                aria-label={`${world.title} — ${world.subtitle}, ${skillCountLabel(countCrownLeaves(world))}`}>
                <Medallion />
                {levelUp && worldIndex === levelWorldIndex && <LevelUpFlare key={levelUp.id} delay={worldArrival - 35} />}
                <span className="crown-node-caption"><strong>{world.title} <ArrowUpRight size="0.68em" aria-hidden="true" /></strong><small>{skillCountLabel(countCrownLeaves(world))}</small></span>
              </button>
              {anchor.entries.slice(0, leaves.length).map((entry, index) => {
                const item = leaves[index];
                return (
                  <button className="crown-satellite crown-reveal" type="button" tabIndex={-1} key={item.leaf.id}
                    style={anchorStyle(entry, space, (compact ? 31 : 58) + (index % 3 === 0 ? 8 : 0), (compact ? 970 : 1150) + worldIndex * 70 + index * 32)}
                    aria-label={`${world.title}: ${item.leaf.title}`} title={item.leaf.title}
                    onClick={() => onWorld(world.id, item.branch, item.leaf)}>
                    <Star />
                    {levelUp && worldIndex === levelWorldIndex && index === levelLeafIndex && <LevelUpFlare key={levelUp.id} delay={leafStart + leafDuration - 30} />}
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
  levelUp?: SkillLevelUp;
  onBranch: (branch: CrownBranch) => void;
  onLeaf: (leaf: CrownLeaf, pointer: boolean) => void;
  onRoot: () => void;
}

export function CrownWorldMap({ narrow, world, worlds, branches, visibleLeaves, expanded, selected, entrance, skills, levelUp, onBranch, onLeaf, onRoot }: WorldMapProps) {
  const space = narrow ? MOBILE_WORLD_SPACE : WORLD_SPACE;
  const anchor = getWorldAnchor(world.id, narrow);
  const branchIndex = branches.findIndex((branch) => branch.id === expanded?.id);
  const branchAnchor = anchor.branches[branchIndex];
  const leaves = branchAnchor ? getLeafAnchors(world.id, branchAnchor, visibleLeaves.length, narrow) : [];
  const leafDelay = entrance ? 620 : 90;
  const leveled = findCrownNode(worlds, levelUp?.skillId);
  const levelBranchId = leveled?.branch.id;
  const levelLeafIndex = visibleLeaves.findIndex((leaf) => leaf.id === leveled?.leaf.id);
  const branchStart = 215;
  const branchDuration = 485;
  const branchArrival = branchStart + branchDuration;
  const pathStart = Math.max(branchArrival, leafDelay + 160 + levelLeafIndex * 72);
  const pathDuration = 405;
  const edges: EnergyEdge[] = [
    ...branches.map((branch, index): EnergyEdge => ({
      ...worldBranchStroke(anchor, index, narrow), id: branch.id, depth: 'spine', color: world.color, light: world.light, delay: 80 + index * 80, active: branch.id === expanded?.id,
      pulse: levelUpPulse(branch.id === levelBranchId ? levelUp : undefined, branchStart, branchDuration),
    })),
    ...(branchAnchor ? visibleLeaves.map((leaf, index): EnergyEdge => ({
      ...worldLeafStroke(branchAnchor, leaves[index], index, narrow), id: leaf.id, depth: 'twig', color: world.color, light: world.light,
      delay: leafDelay + index * 72, quiet: Boolean(crownPrerequisite(worlds, leaf, skills)), active: leaf.id === selected?.id,
      pulse: levelUpPulse(index === levelLeafIndex ? levelUp : undefined, pathStart, pathDuration),
    })) : []),
  ];

  return (
    <MapViewport mode="world"
      milestone={levelUp && <LevelUpMark key={levelUp.id} event={levelUp} name={levelUp.name} className="crown-map-level-mark" delay={465} />}>
      {!narrow && <ConstellationOrbits space={space} orbits={[
        { center: anchor.root, radius: { x: 232, y: 246 }, tilt: 19, color: world.color },
        { center: { x: 640, y: 430 }, radius: { x: 435, y: 327 }, tilt: -13, color: world.color },
        ...(branchAnchor ? [{ center: { x: 795, y: branchAnchor.y }, radius: { x: 269, y: 171 }, tilt: -12, color: world.color }] : []),
      ]} />}
      <EnergyFibers space={space} edges={edges} />
      <button type="button" className="crown-node crown-world-root crown-reveal" aria-label={`${world.title}: выбрать ветвь по умолчанию`}
        style={anchorStyle(anchor.root, space, narrow ? 123 : 284, 40)} onClick={onRoot}>
        <Medallion ornament={world.ornament} />
        {levelUp && <LevelUpFlare key={levelUp.id} delay={130} />}
        <span className="crown-node-caption"><strong>{world.title}</strong></span>
      </button>
      {branches.map((branch, index) => {
        const open = expanded?.id === branch.id;
        return (
          <button type="button" className="crown-node crown-branch-node crown-reveal" key={branch.id} data-open={open}
            style={anchorStyle(anchor.branches[index], space, narrow ? 85 : open ? 193 : 165, 350 + index * 80)}
            aria-expanded={open} aria-label={`${branch.title} — ${skillCountLabel(branch.leaves.length)}`} onClick={() => onBranch(branch)}>
            <Medallion />
            {levelUp && branch.id === levelBranchId && <LevelUpFlare key={levelUp.id} delay={branchArrival - 30} />}
            <span className="crown-node-caption"><strong>{branch.title}</strong></span>
            {!open && <span className="crown-branch-count"><span><Plus size="0.95em" aria-hidden="true" /></span><small>{skillCountLabel(branch.leaves.length)}</small></span>}
          </button>
        );
      })}
      {branchAnchor && visibleLeaves.map((leaf, index) => {
        const isSelected = selected?.id === leaf.id;
        const locked = Boolean(crownPrerequisite(worlds, leaf, skills));
        const { level, ratio } = getCrownProgress(findCrownSkill(leaf, skills));
        const complete = level >= 100 || (level > 1 && ratio === 0);
        const partial = ratio * 100;
        return (
          <div className="crown-leaf-position crown-reveal" key={leaf.id} style={anchorStyle(leaves[index], space, narrow ? 41 : 59, leafDelay + 325 + index * 72)}>
            <button type="button" className="crown-leaf-node" aria-pressed={isSelected} data-selected={isSelected} data-locked={locked}
              aria-label={locked ? `${leaf.title} — закрыт` : leaf.title} onClick={(event) => onLeaf(leaf, event.detail > 0)}>
              <span className="crown-leaf-art"><Medallion />
                {levelUp && index === levelLeafIndex && <LevelUpFlare key={levelUp.id} delay={pathStart + pathDuration - 30} />}
              </span>
              <span className="crown-leaf-name" title={leaf.title}>{leaf.title}</span>
              {locked && <LockKeyhole className="crown-leaf-status" size="0.87em" aria-hidden="true" />}
              {!locked && !isSelected && complete && <Check className="crown-leaf-status crown-leaf-done" size="0.9em" aria-hidden="true" />}
              {!locked && !isSelected && !complete && partial > 0 && (
                <span className="crown-leaf-status crown-leaf-partial" style={{ background: `conic-gradient(var(--star-light) ${partial}%, color-mix(in srgb, var(--star-color) 36%, transparent) 0)` }} aria-hidden="true" />
              )}
            </button>
          </div>
        );
      })}
    </MapViewport>
  );
}
