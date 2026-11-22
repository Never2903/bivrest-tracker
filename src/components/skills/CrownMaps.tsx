import type { CSSProperties } from 'react';
import { ArrowUpRight, Check, GitBranch, LockKeyhole, Plus } from 'lucide-react';
import { countCrownLeaves, CROWN_WORLDS, crownPrerequisite, findCrownNode, findCrownSkill, getCrownProgress, skillCountLabel, type CrownBranch, type CrownLeaf, type CrownWorld, type WorldId } from '../../data/crownTree';
import type { SkillLevelUp } from '../../store/useApexStore';
import type { Skill } from '../../types/apex';
import {
  getLeafAnchors, getOverviewLayout, getOverviewWorld, getWorldAnchor,
  MOBILE_WORLD_SPACE, WORLD_SPACE, worldBranchStroke, worldLeafStroke,
} from './crownGeometry';
import { anchorStyle, ConstellationOrbits, crownTone, EnergyFibers, MapViewport, Medallion, Star, type CrownOrbit, type EnergyEdge } from './CrownVisuals';
import { LevelUpFlare, LevelUpMark, levelUpPulse } from './SkillLevelUp';
import { CrownWorldSigil } from './CrownWorldSigil';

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
  onAddWorld?: () => void;
}

export function CrownOverview({ compact, worlds, levelUp, onWorld, onLibrary, onAddWorld }: OverviewProps) {
  const addedWorlds = worlds.filter((world) => !CROWN_WORLDS.some(({ id }) => id === world.id));
  const expanded = addedWorlds.length > 0;
  const dense = worlds.length > 4;
  const layout = getOverviewLayout(compact, expanded);
  const { space, root, rootSize, worldSize } = layout;
  const leveled = findCrownNode(worlds, levelUp?.skillId);
  const overviewWorlds = worlds.map((world) => {
    const addedIndex = addedWorlds.indexOf(world);
    const skillCount = countCrownLeaves(world);
    const branches = skillCount ? world.branches : [];
    const groups = branches.map((branch): { branch: CrownBranch; leaf?: CrownLeaf }[] => (
      branch.leaves.length ? branch.leaves.map((leaf) => ({ branch, leaf })) : [{ branch }]
    ));
    const previews = groups.flat();
    const placement = getOverviewWorld(world.id, layout, compact, groups.map((group) => group.length));
    const stagger = addedIndex === -1 ? CROWN_WORLDS.findIndex(({ id }) => id === world.id) : CROWN_WORLDS.length + addedIndex;
    return { world, ...placement, previews, skillCount, added: addedIndex !== -1, stagger, color: world.color, light: world.light };
  });
  const levelWorldIndex = worlds.findIndex((world) => world.id === leveled?.world.id);
  const levelWorld = overviewWorlds[levelWorldIndex];
  const levelLeafIndex = levelWorld?.previews.findIndex(({ leaf }) => leaf?.id === leveled?.leaf.id) ?? -1;
  const levelStagger = overviewWorlds[levelWorldIndex]?.stagger ?? 0;
  const trunkStart = 235;
  const trunkDuration = 680;
  const worldArrival = trunkStart + trunkDuration;
  const stemDuration = 270;
  const leafStart = dense
    ? 640 + levelStagger * 38
    : Math.max(worldArrival + (levelWorld?.fan.stems.length ? stemDuration : 0), (compact ? 970 : 1150) + levelStagger * 70 + Math.min(levelLeafIndex, 16) * 32 - 260);
  const leafDuration = 435;
  const edges: EnergyEdge[] = overviewWorlds.flatMap(({ world, spine, fan, stagger, color, light }, worldIndex) => {
    const worldEvent = worldIndex === levelWorldIndex ? levelUp : undefined;
    const fanOrigin = worldEvent ? fan.leaves[levelLeafIndex]?.from : undefined;
    const stemIndex = fan.stems.findIndex(({ to }) => to.x === fanOrigin?.x && to.y === fanOrigin?.y);
    return [
      { ...spine, id: `${world.id}-trunk`, color, light, depth: 'spine', delay: dense ? 80 + stagger * 38 : 140 + stagger * 60, active: true,
        pulse: levelUpPulse(worldEvent, trunkStart, trunkDuration) },
      ...fan.stems.map((stem, index): EnergyEdge => ({
        ...stem, id: `${world.id}-stem-${index}`, color, light, depth: 'twig', delay: 680 + stagger * 60 + index * 58,
        pulse: levelUpPulse(index === stemIndex ? worldEvent : undefined, worldArrival, stemDuration),
      })),
      ...fan.leaves.map((entry, index): EnergyEdge => ({
        ...entry, id: `${world.id}-fan-${index}`, color, light,
        depth: 'leaf', delay: (compact ? 810 : 1030) + stagger * 70 + Math.min(index, 16) * 32, quiet: index % 3 === 0,
        pulse: levelUpPulse(index === levelLeafIndex ? worldEvent : undefined, leafStart, leafDuration),
      })),
    ];
  });
  const confluence = overviewWorlds.find(({ added }) => !added)?.spine.from;
  const visibleOrbits = expanded
    ? [192, 259, 328, 397, 474, 565, 674, 790].map((radius): CrownOrbit => (
      { center: root, radius: { x: radius, y: radius }, color: '#91b5df' }
    ))
    : overviewOrbits.filter((_, index) => !CROWN_WORLDS[index] || worlds.some(({ id }) => id === CROWN_WORLDS[index].id));

  return (
    <section className="crown-overview" data-compact={compact} data-expanded={expanded} data-dense={dense} data-can-add={Boolean(onAddWorld)} aria-labelledby="crown-overview-title">
      <header className="crown-overview-heading">
        <h1 id="crown-overview-title" tabIndex={-1}><GitBranch aria-hidden="true" /> Дерево навыков</h1>
        {onAddWorld && <button type="button" className="action action-small crown-add-world" aria-haspopup="dialog" onClick={onAddWorld}>
          <Plus size={16} aria-hidden="true" /> Добавить мир
        </button>}
      </header>
      <MapViewport key={space.width} mode="overview" aspectRatio={layout.viewRatio} scene={expanded ? space : undefined} initialZoom={expanded && compact ? 1.9 : 1}
        milestone={levelUp && <LevelUpMark key={levelUp.id} event={levelUp} name={levelUp.name} className="crown-map-level-mark" delay={leveled ? worldArrival : 230} />}>
        {(expanded || !compact) && <ConstellationOrbits orbits={visibleOrbits} space={space} quiet={expanded} />}
        <EnergyFibers space={space} edges={edges} lightweight={compact} dense={dense} canopyDelay={520} />
        {!expanded && !compact && confluence && <span className="crown-confluence crown-reveal" style={anchorStyle(confluence, space, 86, 185)}><Star /></span>}
        <button type="button" className="crown-node crown-node-root crown-reveal" aria-label="Иггдрасиль — мои навыки" onClick={onLibrary}
          style={{ ...anchorStyle(root, space, rootSize, 35), ...rootTone }}>
          <Medallion root />
          {levelUp && <LevelUpFlare key={levelUp.id} delay={leveled ? 130 : 270} />}
          <span className="crown-node-caption"><strong>Иггдрасиль</strong></span>
        </button>
        {overviewWorlds.map(({ world, center, entries, previews, skillCount, added, stagger, color, light }, worldIndex) => {
          const satelliteSize = expanded ? 43 : compact ? 31 : 58;
          const renderSatellite = ({ branch, leaf }: { branch: CrownBranch; leaf?: CrownLeaf }, index: number, grouped: boolean) => {
            const delay = grouped ? 0 : (compact ? 970 : 1150) + stagger * 70 + Math.min(index, 16) * 32;
            const position = anchorStyle(entries[index], space, satelliteSize + (index % 3 === 0 ? 8 : 0), delay);
            const title = leaf?.title ?? branch.title;
            return (
              <button className={grouped ? 'crown-satellite' : 'crown-satellite crown-reveal'} type="button" tabIndex={-1} key={leaf ? `leaf-${leaf.id}` : `branch-${branch.id}`}
                style={position}
                aria-label={`${world.title}: ${title}`} title={title}
                onClick={() => onWorld(world.id, branch, leaf)}>
                <Star />
                {levelUp && worldIndex === levelWorldIndex && index === levelLeafIndex && <LevelUpFlare key={levelUp.id} delay={leafStart + leafDuration - 30} />}
              </button>
            );
          };
          return (
            <div key={world.id} data-world={world.id} style={crownTone(color, light)}>
              <button type="button" className="crown-node crown-node-world crown-reveal" data-world={world.id} data-optional={added}
                style={anchorStyle(center, space, worldSize, dense ? 350 + stagger * 44 : 570 + stagger * 85)} onClick={() => onWorld(world.id)}
                aria-label={`${world.title} — ${world.subtitle}, ${skillCountLabel(skillCount)}`} title={world.title}>
                <Medallion sigil={world.sigil} />
                {levelUp && worldIndex === levelWorldIndex && <LevelUpFlare key={levelUp.id} delay={worldArrival - 35} />}
                <span className="crown-node-caption"><strong><span>{world.title}</span>{!expanded && <ArrowUpRight size="0.68em" aria-hidden="true" />}</strong><small>{skillCountLabel(skillCount)}</small></span>
              </button>
              {dense
                ? previews.length > 0 && (
                  <div className="crown-satellite-group" style={{ '--appear': `${600 + stagger * 38}ms` } as CSSProperties}>
                    {previews.map((entry, index) => renderSatellite(entry, index, true))}
                  </div>
                )
                : previews.map((entry, index) => renderSatellite(entry, index, false))}
            </div>
          );
        })}
      </MapViewport>
      {worlds.length > 0 && <nav className="crown-compact-worlds" aria-label="Миры Иггдрасиля">
        {worlds.map((world) => <button key={world.id} data-world={world.id} type="button" onClick={() => onWorld(world.id)} style={crownTone(world.color, world.light)}>
          <CrownWorldSigil sigil={world.sigil} /><span>{world.title}</span><ArrowUpRight size={14} aria-hidden="true" />
        </button>)}
      </nav>}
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
  branchPage: number;
  onBranchStep?: (step: -1 | 1) => void;
  skills: Skill[];
  levelUp?: SkillLevelUp;
  onBranch: (branch: CrownBranch) => void;
  onLeaf: (leaf: CrownLeaf, pointer: boolean) => void;
  onRoot: () => void;
}

export function CrownWorldMap({ narrow, world, worlds, branches, visibleLeaves, expanded, selected, entrance, branchPage, onBranchStep, skills, levelUp, onBranch, onLeaf, onRoot }: WorldMapProps) {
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
    <MapViewport mode="world" resetKey={branchPage} onBranchStep={onBranchStep}
      milestone={levelUp && <LevelUpMark key={levelUp.id} event={levelUp} name={levelUp.name} className="crown-map-level-mark" delay={465} />}>
      {!narrow && <ConstellationOrbits space={space} orbits={[
        { center: anchor.root, radius: { x: 232, y: 246 }, tilt: 19, color: world.color },
        { center: { x: 640, y: 430 }, radius: { x: 435, y: 327 }, tilt: -13, color: world.color },
        ...(branchAnchor ? [{ center: { x: 795, y: branchAnchor.y }, radius: { x: 269, y: 171 }, tilt: -12, color: world.color }] : []),
      ]} />}
      <EnergyFibers space={space} edges={edges} lightweight={narrow} />
      <button type="button" className="crown-node crown-world-root crown-reveal" aria-label={`${world.title}: выбрать ветвь по умолчанию`}
        style={anchorStyle(anchor.root, space, narrow ? 123 : 284, 40)} onClick={onRoot}>
        <Medallion ornament={world.ornament} sigil={world.sigil} />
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
