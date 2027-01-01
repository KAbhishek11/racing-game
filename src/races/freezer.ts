import { Layout, box, cyl } from '../layout';
import { Path, PathDef, clamp } from '../path';
import type { Collider } from '../racers';
import { VAN_ART } from './_van_art';
import { FREEZER_ART } from './freezer_art';
import { trackLayout } from '../track';
import { CHEST, SUN, TOPS, VAN, WINDOWS } from './_van';
import '../beside/freezer';

type P3 = [number, number, number]; type P2 = [number, number];
export const ART = { ...VAN_ART, ...FREEZER_ART };
/** T: just over the counters. SNOW: on the frozen snow that covers the bottom layer of cartons. DECK: the round terrace of tubs that the bikes land on from above. */
export const SNOW = CHEST.inner.floor + 14; const T = .1, G = SNOW + .1, DECK = -24;
/** A folding table set up in the aisle, close against the counter and as high: over the aisle and back on it, round the cones. */
export const TABLE = { x0: -25.4, x1: TOPS.counter.x0, z0: -21, z1: 65 };
/** Points of a round bend: middle, radius, start and end angle in degrees (0 is +x, 90 is +z). */
const arc = (x: number, z: number, r: number, a0: number, a1: number): P2[] => { const n = Math.ceil(Math.abs(a1 - a0) / 30); return Array.from({ length: n + 1 }, (_, i): P2 => { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; return [x + Math.cos(a) * r, z + Math.sin(a) * r]; }); };
/** Points every `step` or so along a straight line, both ends with them. */
const line = (a: P2, b: P2, step = 5): P2[] => { const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); return Array.from({ length: n + 1 }, (_, i): P2 => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]); };
/** Wider road round a bend, to 6.4 on either side: in steps of .2 every `step`, so that the edge of the road runs out and in again without a corner. `from` and `to` are where it begins and ends; the arrows say which way the road goes there. */
const wide = (from: P2, on: P2, to: P2, off: P2, step = 3) => [0, 1, 2, 3, 4].map(i => ({ from: [from[0] + on[0] * step * i, from[1] + on[1] * step * i] as P2, to: [to[0] - off[0] * step * i, to[1] - off[1] * step * i] as P2, halfWidth: 5.6 + .2 * i }));
const flat = (y: number, way: P2[]) => way.map(([x, z]): P3 => [x, y, z]);
/** Radius of humps and hollows. Over a hump gravity alone holds a bike down up to about 40 per second. */
const CREST = 52, SAG = 34;
/** Heights for a stretch of road: straight slopes between knots of [distance along it, height], every corner rounded. Counted from the end where the distance is negative. */
const slopes = (way: P2[], knots: [number, number][]) => {
  const s = [0]; for (let i = 1; i < way.length; i++) s.push(s[i - 1] + Math.hypot(way[i][0] - way[i - 1][0], way[i][1] - way[i - 1][1]));
  const len = s[s.length - 1], k = knots.map(([a, y]): [number, number] => [a < 0 ? len + a : a, y]), m = k.slice(1).map((q, i) => (q[1] - k[i][1]) / (q[0] - k[i][0]));
  const at = (u: number) => { if (u <= k[0][0]) return k[0][1]; let y = k[k.length - 1][1]; for (let i = 0; i < m.length; i++) if (u < k[i + 1][0]) { y = k[i][1] + m[i] * (u - k[i][0]); break; }
    k.forEach(([a], i) => { const d = (m[i] ?? 0) - (m[i - 1] ?? 0), h = (d < 0 ? CREST : SAG) * Math.abs(d) / 2, o = Math.abs(u - a); if (o < h) y += d * (h - o) ** 2 / 4 / h; }); return y; };
  // A corner at an end of the stretch would be cut in half: knots there have to stand in from it
  return way.map(([x, z], i): P3 => [x, at(s[i]), z]);
};
/** Height of a board that climbs `rise` over a length `len`, `u` along it, bent to an even bow over the first r0 of it. */
const board = (u: number, len: number, rise: number, r0: number) => { const m = rise / (len - r0 / 2); u = clamp(u, 0, len); return u < r0 ? m * u * u / 2 / r0 : m * (u - r0 / 2); };
/** The two jumps, along z: start of the kicker, lip, far edge, foot of the landing; heights of the same four. In from the warm worktop over the rim, and from one tub to the next. */
export const LEAPS = { rim: { x: -98, z: [-50, -24, 2, 82], y: [T, 4.2, -4.4, DECK] }, tubs: { x: -43, z: [104, 80, 64, 15], y: [DECK, DECK + 3.2, DECK - 2.8, DECK - 14] } };
/** Kicker, gap and landing. The line in the gap only leads from one to the other: it runs on straight past either end, so that the road points where the boards do right up to their edges. */
const leap = ({ x, z: [z0, z1, z2, z3], y: [y0, y1, y2, y3] }: typeof LEAPS.rim, r0: number, r1: number) => {
  const g = Math.sign(z3 - z0), at = (d: number, y: number): P3 => [x, y, z0 + g * d], lip = Math.abs(z1 - z0), edge = Math.abs(z2 - z0), foot = Math.abs(z3 - z0), O = 3.5, a = lip + O, b = edge - O;
  const up = (d: number) => y0 + board(d, lip, y1 - y0, r0), off = (d: number) => y3 + board(foot - d, foot - edge, y2 - y3, r1), m0 = up(lip) - up(lip - 1), m1 = off(edge + 1) - off(edge), ya = y1 + m0 * O, yb = y2 - m1 * O;
  const over = (d: number) => { const t = (d - a) / (b - a), u = t * t; return ya * (2 * u * t - 3 * u + 1) + yb * (3 * u - 2 * u * t) + (b - a) * (m0 * (u * t - 2 * u + t) + m1 * (u * t - u)); };
  const part = (p: number, q: number, f: (d: number) => number) => { const n = Math.round((q - p) / 3.5); return Array.from({ length: n + 1 }, (_, i) => { const d = p + (q - p) * i / n; return at(d, f(d)); }); };
  return [...part(0, lip, up), ...part(a, b, over), ...part(edge, foot, off)];
};

/**
 * Down the sunny counter past the cones, out on to the folding table in the aisle and round on it, back round the carton of wafers, over the aisle on the old menu board and off the end of the worktop, over the rim into the cold: a long landing along the back wall, round a terrace of tubs,
 * from one tub through the air to the next, down on to the snow and over bare ice, and up two long ramps of lolly sticks out into the warm again.
 */
export const FREEZER: PathDef = {
  halfWidth: 5.4, bank: 0, base: 'metal',
  grounds: [{ ...TOPS.counter, y: 0, kind: 'metal' }, { ...TOPS.bench, x1: TOPS.counter.x0, y: 0, kind: 'metal' }, { ...TOPS.worktop, y: 0, kind: 'metal' }, { ...TABLE, y: 0, kind: 'metal' }, { x0: CHEST.inner.x0, x1: CHEST.inner.x1, z0: CHEST.inner.z0, z1: CHEST.inner.z1, y: SNOW, kind: 'stone' }],
  points: [
    // The counter, the table and back round the wafers, in and out of the sun, and the bridge
    ...flat(T, [[102, 112], [102, 98], [102, 85], ...arc(80, 72, 22, 0, -90), [64, 50], [50, 50], [36, 50], [22, 50], ...arc(10, 21.5, 28.5, 90, 270), [22, -7], [36, -7], [50, -7], ...arc(65.5, -30, 23, 90, 0), [88, -45], [84, -62], ...arc(64, -76, 22, 0, -90)]),
    ...slopes(line([61, -98], [-61, -98], 4), [[2, T], [11, 1.7], [111, 1.7], [120, T]]), ...flat(T, [[-68, -98], ...arc(-76, -76, 22, 270, 180), [-98, -62]]),
    ...leap(LEAPS.rim, 12, 14).slice(1),
    ...flat(DECK, [[-98, 88], [-98, 98], [-98, 106], ...arc(-70.5, 114, 27.5, 180, 0)]),
    ...leap(LEAPS.tubs, 11, 12),
    // Down round the end wall to the snow, and round on the ice
    ...slopes([[-43, 11], ...arc(-60.5, 10, 17.5, 0, -180), [-78, 18], [-77, 28], [-73, 40], [-66, 53], [-60, 66], [-57, 80], [-57, 94], [-57, 106], ...arc(-78, 118, 21, 0, 180)], [[6, LEAPS.tubs.y[3]], [100, G], [999, G]]),
    // Up, round the other way, up again and over the rim to the bench
    ...slopes([[-99, 108], ...line([-99, 100], [-99, 20], 8), ...arc(-83, 10, 16, 180, 360), ...line([-67, 20], [-68, 148], 8), [-68, 156], ...arc(-48, 160, 20, 180, 90), [-38, 180], [-28, 180]], [[4, G], [96, -36], [150, -29], [278, 4.6], [293, 4.6], [327, T], [999, T]]),
    ...flat(T, [[-14, 180], [0, 181], [16, 182], [32, 181], [48, 180], [62, 179.5], ...arc(78, 155, 24, 90, 0), [102, 142], [102, 127]]),
  ],
  gap: [{ from: [LEAPS.rim.x, LEAPS.rim.z[1], 4], to: [LEAPS.rim.x, LEAPS.rim.z[2], -4] }, { from: [LEAPS.tubs.x, LEAPS.tubs.z[1], -20], to: [LEAPS.tubs.x, LEAPS.tubs.z[2], -27] }],
  pads: [[56, 50, 0], [0, -98, 0], [-45, 122, 0, DECK], [-57, 70, 0, SNOW], [-67, 60, 0, -18]],
  surfaces: [
    { id: 'bridge', kind: 'wood', from: [58, -98], to: [-58, -98], y: 1.7, slope: true, rail: true },
    { id: 'kicker', kind: 'wood', from: [-98, -50, 0], to: [-98, -25, 4], y: 2, slope: true, rail: true }, { id: 'landing', kind: 'wood', from: [-98, 3, -5], to: [-98, 81, -24], y: -14, slope: true, rail: true },
    { id: 'terrace', kind: 'card', from: [-98, 82, DECK], to: [-43, 105, DECK], y: DECK, slope: true, rail: true },
    { id: 'tub1', kind: 'wood', from: [-43, 104, DECK], to: [-43, 81, -21], y: -22, slope: true, rail: true }, { id: 'tub2', kind: 'wood', from: [-43, 63, -27], to: [-43, 16, -38], y: -33, slope: true, rail: true },
    { id: 'chute', kind: 'card', from: [-43, 15, -38], to: [-73, 40, -56], y: -48, slope: true, rail: true },
    { id: 'snow', kind: 'felt', from: [-71, 44, SNOW], to: [-99, 105, SNOW], y: SNOW, slope: true },
    { id: 'climb', kind: 'wood', from: [-99, 104, SNOW], to: [-58, 177, 1], y: -20, slope: true, rail: true },
  ],
  banks: [{ from: [-96, 122, DECK], to: [-45, 122, DECK], bank: .09 }],
  narrows: [...wide([102, 98], [0, -1], [52, 50], [-1, 0]), ...wide([40, -7], [1, 0], [87, -51], [0, -1])],
  patches: [
    { kind: 'crumbs', at: [30, 50], d: -1.8, w: 2.8, len: 12, say: 'Sprinkles!' }, { kind: 'milk', at: [34, -7], d: 1.6, w: 3, len: 13, say: 'Melted ice cream!' },
    { kind: 'flour', at: [-61, 64, SNOW], d: 1.8, w: 2.8, len: 13, say: 'Soft snow!' }, { kind: 'ice', at: [-61, 128, SNOW], d: 0, w: 4.4, len: 26 }, { kind: 'milk', at: [-68, 104, -7], d: 1.9, w: 2.6, len: 12, say: 'Meltwater!' },
  ],
  hops: [{ at: [0, 181], d: -1.4, w: 2.6, power: .8 }],
};
const TRACK = new Path(FREEZER);

/** Solid things by name: what the room models at the same spot. Upright cylinders are x, z, radius, foot, top; boxes are middle x, foot, middle z, width, height, depth. */
export const PROPS: { id: string; cyl?: [number, number, number, number, number]; box?: [number, number, number, number, number, number] }[] = [
  // The four walls of the freezer
  { id: 'chest', box: [-111.5, VAN.floor, 68, 7, 93, 176] }, { id: 'chest', box: [-29.5, VAN.floor, 68, 7, 93, 176] }, { id: 'chest', box: [-70.5, VAN.floor, -16.5, 75, 93, 7] }, { id: 'chest', box: [-70.5, VAN.floor, 152.5, 75, 93, 7] },
  // Wire basket that hangs from the rim at the far end, full of lolly boxes: the bikes go round on those. One more box on top carries the last ramp
  { id: 'basket', box: [-70.5, DECK - 13, 125.5, 72, 12.4, 46] }, { id: 'ramp box', box: [-69, DECK, 119, 12, 19.4, 15] },
  // Rectangular ice cream tubs under the jump, a tin of wafer rolls and a tower of boxes under the way out
  { id: 'tubs', box: [-43, SNOW, 92, 15.5, 32.4, 24] }, { id: 'tubs', box: [-43, SNOW, 53.6, 15, 23.8, 21] }, { id: 'tubs', box: [-43, SNOW, 28, 15.5, 18, 21] }, { id: 'wafer tin', cyl: [-61, 13, 6, SNOW, -31.4] }, { id: 'tower', box: [-71.3, SNOW, 88, 11, 43.4, 17] },
  { id: 'chute box', box: [-60, SNOW, -3.6, 24, 12, 17] },
  // Steps of lolly boxes under the first ramp out, along the back wall
  ...[86, 70, 54, 38, 22].map((z, i) => ({ id: 'steps', box: [-100, SNOW, z, 14, 2.6 + i * 3.8, 15.4] as [number, number, number, number, number, number] })),
  // Worktop: the soft-serve machine. Counter: on the inside of each bend, and along the hatch. Bench
  { id: 'softserve', box: [-70, 0, -45, 38, 76, 35] },
  { id: 'cone stack', cyl: [58, 74, 7, 0, 34] }, { id: 'sauce', cyl: [109, 45, 4, 0, 22] }, { id: 'sauce', cyl: [103, 39, 4, 0, 22] }, { id: 'sprinkles', cyl: [94, 41, 3.6, 0, 11] },
  { id: 'tub', cyl: [103, -12, 11, 0, 14] }, { id: 'tub', cyl: [98, 13, 12, 0, 14] }, { id: 'scoop pot', cyl: [66, -50, 6, 0, 14] }, { id: 'wafers', cyl: [62, -29, 13.5, 0, 5.3] }, { id: 'napkins', box: [106, 0, -58, 12, 13, 17] }, { id: 'bottles', cyl: [106, -34, 6, 0, 26] },
  { id: 'cone holder', box: [37, 0, 29, 28, 16, 10] },
  { id: 'glasses', cyl: [24, 167, 4, 0, 17] }, { id: 'glasses', cyl: [14, 168, 4, 0, 17] }, { id: 'cone box', box: [-8, 0, 193, 30, 18, 10] }, { id: 'crate', box: [-96, 0, 181, 30, 24, 38] },
];

export function layout(): Layout {
  const solid = PROPS.map((p): Collider => p.cyl ? cyl(...p.cyl) : box(...p.box!));
  return { id: 'freezer', sun: SUN, windows: WINDOWS, world: { kind: 'bike', path: TRACK, laps: 2, colliders: [...solid, ...trackLayout(TRACK).colliders], gates: [], winds: [], bounds: { x: VAN.x - 2, y: VAN.ceiling, z: VAN.back }, movers: [
    /* Comes and goes on the inside of the icy bend */ { id: 'penguin', r: 2, h: 7, floor: SNOW, move: { k: 'slide', by: 'motor', a: [-80, SNOW + .05, 116], b: [-62.5, SNOW + .05, 116], time: 9, rest: .2, face: true, step: 1.4 } },
  ] } };
}
