import type { BaseWorldId, WorldId } from '../../data/crownTree.ts';

export interface Point { x: number; y: number }
export interface Space { width: number; height: number }
export interface FiberShape { from: Point; to: Point; path: string; threads: string[] }

export function branchSwipeStep(dx: number, dy: number, width: number): -1 | 0 | 1 {
  const distance = Math.abs(dx);
  if (distance < Math.min(64, Math.max(42, width * .16)) || distance < Math.abs(dy) * 1.35) return 0;
  return dx < 0 ? 1 : -1;
}

export const WORLD_SPACE: Space = { width: 1120, height: 960 };
export const MOBILE_WORLD_SPACE: Space = { width: 400, height: 520 };
export const LEVEL_SPACE: Space = { width: 990, height: 570 };
export const MOBILE_LEVEL_SPACE: Space = { width: 400, height: 305 };

const overviewLayouts = {
  wide: { space: { width: 1536, height: 960 }, root: { x: 347, y: 763 }, rootSize: 375, worldSize: 213 },
  compact: { space: { width: 400, height: 640 }, root: { x: 200, y: 494 }, rootSize: 172, worldSize: 130 },
};

interface OverviewLayout {
  space: Space;
  viewRatio: number;
  root: Point;
  rootSize: number;
  worldSize: number;
  expanded: boolean;
}

export function getOverviewLayout(compact: boolean, expanded: boolean): OverviewLayout {
  if (expanded) return {
    space: { width: 1672, height: 941 },
    viewRatio: compact ? .80 : 1672 / 941,
    root: { x: 784, y: 449 },
    rootSize: 289,
    worldSize: 172,
    expanded,
  };
  const layout = compact ? overviewLayouts.compact : overviewLayouts.wide;
  return { ...layout, viewRatio: layout.space.width / layout.space.height, expanded };
}

interface OverviewRoute {
  from: Point;
  to: Point;
  first: [number, number, number, number, number, number];
  last: [number, number, number, number];
  spread: number;
}

interface OverviewAnchor {
  center: Point;
  origin: Point;
  entries: Point[];
  route: OverviewRoute;
}

const point = (x: number, y: number): Point => ({ x, y });

interface ExpandedAnchor {
  center: Point;
  route: OverviewRoute;
  heading: number;
  reach: number;
  rise: number;
  fall: number;
  span: number;
}

const EXPANDED_ANCHORS: Record<WorldId, ExpandedAnchor> = {
  midgard: {
    center: point(440, 240), heading: -90, reach: 229, rise: 209, fall: 110, span: 2.85,
    route: { from: point(688, 424), to: point(481, 285), first: [653, 351, 622, 350, 566, 341], last: [525, 335, 501, 317], spread: 19 },
  },
  asgard: {
    center: point(998, 190), heading: -94, reach: 212, rise: 169, fall: 100, span: 2.75,
    route: { from: point(827, 359), to: point(952, 232), first: [846, 323, 867, 307, 900, 289], last: [929, 274, 946, 261], spread: 15 },
  },
  vanaheim: {
    center: point(1247, 205), heading: -50, reach: 277, rise: 168, fall: 83, span: 2.02,
    route: { from: point(841, 364), to: point(1187, 215), first: [884, 291, 947, 306, 998, 302], last: [1099, 299, 1063, 212], spread: 16 },
  },
  alfheim: {
    center: point(1313, 355), heading: -12, reach: 300, rise: 177, fall: 112, span: 1.50,
    route: { from: point(856, 374), to: point(1252, 349), first: [908, 302, 958, 313, 1031, 342], last: [1118, 382, 1172, 388], spread: 19 },
  },
  jotunheim: {
    center: point(291, 421), heading: -169, reach: 244, rise: 188, fall: 149, span: 1.84,
    route: { from: point(689, 443), to: point(353, 421), first: [628, 417, 563, 481, 507, 462], last: [453, 449, 427, 403], spread: 17 },
  },
  svartalfheim: {
    center: point(393, 624), heading: 167, reach: 290, rise: 139, fall: 175, span: 1.65,
    route: { from: point(690, 461), to: point(449, 595), first: [609, 423, 582, 484, 531, 540], last: [500, 575, 479, 588], spread: 19 },
  },
  helheim: {
    center: point(1286, 554), heading: -3, reach: 296, rise: 165, fall: 108, span: 1.47,
    route: { from: point(853, 521), to: point(1225, 545), first: [907, 581, 977, 602, 1030, 583], last: [1116, 562, 1146, 519], spread: 17 },
  },
  niflheim: {
    center: point(1228, 738), heading: 8, reach: 307, rise: 156, fall: 177, span: 1.54,
    route: { from: point(847, 529), to: point(1172, 713), first: [921, 609, 974, 588, 1038, 611], last: [1126, 627, 1128, 677], spread: 17 },
  },
  muspelheim: {
    center: point(969, 756), heading: 169, reach: 318, rise: 139, fall: 148, span: 2.14,
    route: { from: point(836, 538), to: point(969, 694), first: [873, 585, 927, 590, 957, 631], last: [973, 655, 978, 670], spread: 15 },
  },
};

function spline(from: Point, to: Point, points: number[][]) {
  return `M ${from.x} ${from.y} ${points.map((part) => `C ${part.join(' ')}`).join(' ')}${points.length ? '' : ` L ${to.x} ${to.y}`}`;
}

function trunk(from: Point, to: Point, segments: number[][], spread = 15): FiberShape {
  return {
    from, to, path: spline(from, to, segments),
    threads: [-1, -.53, .48, 1].map((amount) => spline(from, to, segments.map((segment) =>
      segment.map((value, index) => index < 4 && index % 2 ? value + amount * spread : value)))),
  };
}

const DESKTOP_ANCHORS: Record<BaseWorldId, OverviewAnchor> = {
  midgard: {
    center: point(379, 363), origin: point(378, 349),
    entries: [point(143, 344), point(175, 280), point(216, 214), point(274, 164), point(386, 103), point(452, 181), point(530, 193), point(585, 270), point(605, 338), point(488, 273)],
    route: { from: point(421, 688), to: point(380, 447), first: [462, 651, 477, 584, 448, 530], last: [426, 487, 387, 491], spread: 25 },
  },
  asgard: {
    center: point(916, 296), origin: point(914, 276),
    entries: [point(674, 211), point(715, 248), point(733, 141), point(794, 111), point(848, 85), point(945, 32), point(1000, 125), point(1080, 101), point(1143, 186), point(1140, 246), point(1067, 165), point(851, 151)],
    route: { from: point(422, 694), to: point(850, 349), first: [489, 684, 474, 567, 560, 493], last: [669, 393, 812, 464], spread: 27 },
  },
  alfheim: {
    center: point(1018, 535), origin: point(1040, 512),
    entries: [point(1118, 391), point(1174, 359), point(1236, 363), point(1276, 299), point(1311, 356), point(1373, 402), point(1460, 452), point(1415, 501), point(1350, 541), point(1314, 602), point(1232, 629)],
    route: { from: point(423, 688), to: point(936, 539), first: [532, 659, 545, 578, 680, 556], last: [780, 537, 873, 617], spread: 33 },
  },
};

const MOBILE_ANCHORS: Record<BaseWorldId, OverviewAnchor> = {
  midgard: {
    center: point(91, 283), origin: point(89, 273),
    entries: [point(24, 186), point(53, 160), point(85, 139), point(113, 151), point(146, 176), point(159, 203), point(33, 220), point(39, 257), point(64, 204), point(121, 200)],
    route: { from: point(159, 438), to: point(100, 339), first: [144, 416, 109, 419, 110, 388], last: [109, 365, 93, 367], spread: 9 },
  },
  asgard: {
    center: point(235, 142), origin: point(236, 136),
    entries: [point(157, 99), point(168, 67), point(195, 43), point(226, 28), point(260, 38), point(292, 50), point(320, 76), point(324, 115), point(272, 74), point(204, 79), point(180, 112), point(301, 122)],
    route: { from: point(211, 429), to: point(234, 192), first: [218, 370, 188, 323, 222, 275], last: [260, 221, 233, 217], spread: 12 },
  },
  alfheim: {
    center: point(306, 331), origin: point(309, 319),
    entries: [point(253, 246), point(274, 221), point(304, 209), point(337, 216), point(366, 237), point(383, 270), point(379, 303), point(359, 323), point(345, 275), point(284, 259), point(321, 250)],
    route: { from: point(241, 444), to: point(273, 368), first: [260, 425, 277, 439, 289, 415], last: [307, 385, 275, 392], spread: 8 },
  },
};

function ringContact(center: Point, guide: Point, radius: number) {
  const dx = guide.x - center.x;
  const dy = guide.y - center.y;
  const scale = radius / Math.hypot(dx, dy);
  return point(center.x + dx * scale, center.y + dy * scale);
}

function getOverviewTrunk({ center, route }: Pick<OverviewAnchor, 'center' | 'route'>, { root, rootSize, worldSize }: OverviewLayout): FiberShape {
  // The WebP rings have a transparent margin. Overlap the lit rim slightly at both ends.
  const from = ringContact(root, route.from, rootSize * .35);
  const to = ringContact(center, route.to, worldSize * .36);
  const [startX, startY, ...join] = route.first;
  const [turnX, turnY, endX, endY] = route.last;
  return trunk(from, to, [
    [startX + from.x - route.from.x, startY + from.y - route.from.y, ...join],
    [turnX, turnY, endX + to.x - route.to.x, endY + to.y - route.to.y, to.x, to.y],
  ], route.spread);
}

function fanStroke(origin: Point, destination: Point, index: number, compact: boolean): FiberShape {
  const differenceX = destination.x - origin.x;
  const differenceY = destination.y - origin.y;
  const reach = Math.min(1, Math.abs(differenceX) / (compact ? 65 : 180));
  const bend = (compact ? 24 : 73) * reach;
  const side = Math.sign(differenceX);
  const start = point(origin.x + side * bend * .45, origin.y + differenceY * (compact ? .28 : .23));
  const offset = ((index % 3) - 1) * (compact ? 7 : 20);
  return trunk(start, destination, [[start.x + differenceX * .08, start.y + differenceY * .53 + offset, destination.x - side * bend, destination.y + offset * .42, destination.x, destination.y]], compact ? 2 : 4);
}

interface FanGuide {
  rim: Point;
  fork: Point;
  leaves: number[];
}

const desktopFans: Record<BaseWorldId, FanGuide[]> = {
  midgard: [
    { rim: point(318, 316), fork: point(254, 284), leaves: [0, 1, 2] },
    { rim: point(353, 308), fork: point(341, 224), leaves: [3] },
    { rim: point(380, 295), fork: point(384, 208), leaves: [4] },
    { rim: point(407, 294), fork: point(437, 226), leaves: [5, 6] },
    { rim: point(440, 328), fork: point(510, 298), leaves: [7, 8, 9] },
  ],
  asgard: [
    { rim: point(853, 269), fork: point(795, 222), leaves: [0, 1, 2] },
    { rim: point(866, 248), fork: point(834, 186), leaves: [3, 11] },
    { rim: point(908, 225), fork: point(923, 143), leaves: [4, 5] },
    { rim: point(958, 241), fork: point(1003, 183), leaves: [6, 7, 10] },
    { rim: point(979, 276), fork: point(1042, 230), leaves: [8, 9] },
  ],
  alfheim: [
    { rim: point(1066, 489), fork: point(1145, 442), leaves: [0, 1, 2] },
    { rim: point(1072, 487), fork: point(1225, 438), leaves: [3, 4, 5, 6] },
    { rim: point(1078, 514), fork: point(1163, 560), leaves: [7, 8, 9, 10] },
  ],
};

function forkStroke(from: Point, to: Point, curl: number, spread: number) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  return trunk(from, to, [[from.x + dx * .19, from.y + dy * .7, to.x - dx * .48, to.y + curl, to.x, to.y]], spread);
}

function leafStroke(guide: FanGuide, to: Point) {
  const from = guide.fork;
  const distance = Math.hypot(to.x - from.x, to.y - from.y);
  const lead = Math.min(.56, distance / Math.hypot(from.x - guide.rim.x, from.y - guide.rim.y) * .52);
  const tangent = Math.sign(to.x - from.x) || 1;
  return trunk(from, to, [[
    from.x + (from.x - guide.rim.x) * lead, from.y + (from.y - guide.rim.y) * lead,
    to.x - tangent * distance * .43, to.y,
    to.x, to.y,
  ]], 3);
}

function extendOverviewEntries({ origin, entries }: OverviewAnchor, count: number) {
  if (count <= entries.length) return entries.slice(0, count);
  const ordered = [...entries].sort((a, b) => Math.atan2(a.y - origin.y, a.x - origin.x) - Math.atan2(b.y - origin.y, b.x - origin.x));
  const bands = Math.max(5, Math.ceil((count - entries.length) / entries.length) + 2);
  const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
  const candidates = ordered.flatMap((tip, index) => {
    const neighbor = ordered[index + 1] ?? tip;
    const shift = distance(tip, neighbor) > distance(tip, origin) ? 0 : .36;
    return Array.from({ length: bands }, (_, band) => {
      const reach = .65 + .32 * band / bands;
      const mix = band % 2 ? shift : 0;
      const slot = point(
        origin.x + (tip.x - origin.x + (neighbor.x - tip.x) * mix) * reach,
        origin.y + (tip.y - origin.y + (neighbor.y - tip.y) * mix) * reach,
      );
      return { slot, clearance: Math.min(...entries.map((entry) => distance(slot, entry))) };
    });
  });
  const result = [...entries];
  while (result.length < count) {
    const best = candidates.reduce((choice, candidate, index) => candidate.clearance > candidates[choice].clearance ? index : choice, 0);
    const [{ slot }] = candidates.splice(best, 1);
    result.push(slot);
    for (const candidate of candidates) candidate.clearance = Math.min(candidate.clearance, distance(slot, candidate.slot));
  }
  return result;
}

function getOverviewFan(world: BaseWorldId, { origin }: OverviewAnchor, entries: Point[], compact: boolean) {
  if (compact) return { stems: [], leaves: entries.map((entry, index) => fanStroke(origin, entry, index, true)) };
  const guides = desktopFans[world].filter(({ leaves }) => leaves.some((index) => index < entries.length));
  return {
    stems: guides.map(({ rim, fork }) => forkStroke(rim, fork, (rim.y - fork.y) * .25, 7)),
    leaves: entries.map((entry, index) => {
      const guide = guides.find(({ leaves }) => leaves.includes(index));
      return guide ? leafStroke(guide, entry) : fanStroke(origin, entry, index, false);
    }),
  };
}

function isOriginalWorld(world: WorldId): world is BaseWorldId {
  return Object.prototype.hasOwnProperty.call(DESKTOP_ANCHORS, world);
}

function polar(center: Point, angle: number, length: number) {
  return point(center.x + Math.cos(angle) * length, center.y + Math.sin(angle) * length);
}

function canopyTwig(rim: Point, fork: Point, tip: Point, curl: number) {
  const stemLength = Math.hypot(fork.x - rim.x, fork.y - rim.y);
  const dx = tip.x - fork.x;
  const dy = tip.y - fork.y;
  const span = Math.hypot(dx, dy);
  const lead = span * .52 / stemLength;
  return trunk(fork, tip, [[
    fork.x + (fork.x - rim.x) * lead, fork.y + (fork.y - rim.y) * lead,
    tip.x - dx * .29 + dy / span * curl, tip.y - dy * .29 - dx / span * curl,
    tip.x, tip.y,
  ]], 3.4);
}

function getCanopyFan(anchor: ExpandedAnchor, { space, worldSize }: OverviewLayout, groups: number[]) {
  const { center, reach, rise, fall, span } = anchor;
  const heading = anchor.heading * Math.PI / 180;
  const sector = span / Math.max(1, groups.length);
  const lengths = [1, .73, .94, .84];
  const canopyPoint = (angle: number, length: number) => {
    const vertical = Math.sin(angle);
    return point(center.x + Math.cos(angle) * reach * length, center.y + vertical * (vertical < 0 ? rise : fall) * length);
  };
  const branches = groups.map((count, index) => {
    const angle = heading + (index + .5 - groups.length / 2) * sector;
    const rim = polar(center, heading + (angle - heading) * .79, worldSize * .355);
    const fork = canopyPoint(angle, index % 2 === 0 ? .48 : .56);
    const leaves = Array.from({ length: count }, (_, leafIndex) => {
      const spread = count === 1 ? 0 : (leafIndex / (count - 1) - .5) * sector * .87;
      const length = count === 1 ? .81 : lengths[(leafIndex + index * 2) % lengths.length];
      const position = canopyPoint(angle + spread, length);
      const tip = point(
        Math.min(space.width - 30, Math.max(31, position.x)),
        Math.min(space.height - 30, Math.max(24, position.y)),
      );
      return canopyTwig(rim, fork, tip, (leafIndex % 2 ? -1 : 1) * (10 + index * 2));
    });
    return { stem: forkStroke(rim, fork, Math.cos(angle) * 12, 4), leaves };
  });
  const leaves = branches.flatMap((branch) => branch.leaves);
  return { entries: leaves.map(({ to }) => to), fan: { leaves, stems: branches.map(({ stem }) => stem) } };
}

export function getOverviewWorld(world: WorldId, layout: OverviewLayout, compact: boolean, groups: number[]) {
  if (!layout.expanded && isOriginalWorld(world)) {
    const anchor = (compact ? MOBILE_ANCHORS : DESKTOP_ANCHORS)[world];
    const entries = extendOverviewEntries(anchor, groups.reduce((total, count) => total + count, 0));
    return { center: anchor.center, entries, spine: getOverviewTrunk(anchor, layout), fan: getOverviewFan(world, anchor, entries, compact) };
  }
  const anchor = EXPANDED_ANCHORS[world];
  return { center: anchor.center, ...getCanopyFan(anchor, layout, groups), spine: getOverviewTrunk(anchor, layout) };
}

interface WorldAnchor {
  root: Point;
  branches: Point[];
}

const WORLD_ANCHORS: Record<BaseWorldId, WorldAnchor> = {
  asgard: { root: point(279, 486), branches: [point(570, 247), point(666, 487), point(610, 682)] },
  midgard: { root: point(242, 470), branches: [point(496, 191), point(615, 405), point(547, 674)] },
  alfheim: { root: point(256, 503), branches: [point(630, 253), point(686, 496), point(573, 681)] },
};

const MOBILE_WORLD: WorldAnchor = { root: point(71, 265), branches: [point(158, 124), point(165, 267), point(152, 425)] };
const NEW_WORLD: WorldAnchor = { root: point(262, 507), branches: [point(590, 258), point(668, 490), point(570, 680)] };

export function getWorldAnchor(world: WorldId, narrow: boolean) {
  if (narrow) return MOBILE_WORLD;
  return isOriginalWorld(world) ? WORLD_ANCHORS[world] : NEW_WORLD;
}

export function worldBranchStroke(anchor: WorldAnchor, index: number, narrow: boolean): FiberShape {
  const end = anchor.branches[index];
  const start = point(anchor.root.x + (narrow ? 35 : 91), anchor.root.y + (index - 1) * (narrow ? 30 : 64));
  const target = point(end.x - (narrow ? 35 : 75), end.y);
  const span = target.x - start.x;
  const dy = target.y - start.y;
  const reach = Math.max(narrow ? 18 : 46, span * .68);
  const arc = Math.abs(dy) < 18 ? (narrow ? 14 : 49) : 0;
  return trunk(start, target, [[
    start.x + reach, start.y + dy * .07 - arc,
    target.x - reach, target.y - dy * .11 + arc,
    target.x, target.y,
  ]], narrow ? 7 : 18);
}

export function getLeafAnchors(world: WorldId, branch: Point, length: number, narrow: boolean) {
  const step = narrow ? 44 : world === 'midgard' ? 92 : 66;
  const center = narrow ? Math.max(88, Math.min(413, branch.y)) : Math.max(216, Math.min(712, branch.y + (world === 'midgard' ? 8 : -22)));
  const x = narrow ? 256 : world === 'midgard' ? 836 : 810;
  return Array.from({ length }, (_, index) => point(x + (index === 0 && !narrow ? 8 : 0), center - (length - 1) * step / 2 + step * index));
}

export function worldLeafStroke(branch: Point, leaf: Point, index: number, narrow: boolean) {
  const delta = leaf.y - branch.y;
  const from = point(branch.x + (narrow ? 33 : 69), branch.y + delta * (narrow ? .19 : .12));
  const to = point(leaf.x - (narrow ? 15 : 25), leaf.y);
  const span = Math.max(20, to.x - from.x);
  return trunk(from, to, [[from.x + span * .49, from.y - index * .4, to.x - span * .57, to.y, to.x, to.y]], narrow ? 3 : 7);
}

export function getLevelAnchors(narrow: boolean) {
  return narrow ? [point(65, 148), point(200, 148), point(335, 148)] : [point(181, 312), point(518, 312), point(836, 312)];
}

export function levelStroke(from: Point, to: Point, narrow: boolean) {
  const first = point(from.x + (narrow ? 29 : 57), from.y);
  const last = point(to.x - (narrow ? 31 : 61), to.y);
  const dx = last.x - first.x;
  const dy = narrow ? 21 : 56;
  return trunk(first, last, [[first.x + dx * .52, first.y + dy, last.x - dx * .54, last.y - dy, last.x, last.y]], narrow ? 3 : 9);
}
