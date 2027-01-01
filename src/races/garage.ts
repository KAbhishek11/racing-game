import { Layout, box, cyl } from '../layout';
import { Path, PathDef, clamp } from '../path';
import type { Collider } from '../racers';
import { trackLayout } from '../track';
import '../beside/garage';

export { GARAGE_ART as ART } from './garage_art';

/** Walls are at x 190 and z 150 either way, 1 unit is 1.6 cm. Top of the workbench and of the tool chest; the floor is 0. */
export const BENCH = { x0: -142, x1: 32, z0: -150, z1: -94, y: 40 }, CHEST = { x0: 86, x1: 162, z0: -148, z1: -98, y: 22 };
const B = BENCH.y + .1, C = CHEST.y + .1, F = .03;
/** Points of a round bend: middle, radius, start and end angle in degrees (0 is +x, 90 is +z). */
const arc = (x: number, z: number, r: number, a0: number, a1: number, y: number) => { const n = Math.ceil(Math.abs(a1 - a0) / 30); return Array.from({ length: n + 1 }, (_, i): [number, number, number] => { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; return [x + Math.cos(a) * r, y, z + Math.sin(a) * r]; }); };
/** Height of a board that climbs `rise` over a length `len`, `u` along it. It is bent to an even bow over the first r0 and the last r1 of it, because wheels leave the road wherever it falls away faster than they do. */
const board = (u: number, len: number, rise: number, r0: number, r1: number) => { const m = rise / (len - (r0 + r1) / 2); u = clamp(u, 0, len); return u < r0 ? m * u * u / 2 / r0 : u > len - r1 ? rise - m * (len - u) ** 2 / 2 / r1 : m * (u - r0 / 2); };
/** Points every `step` from a to b, both ends with them. */
const every = (a: number, b: number, step: number, at: (v: number) => [number, number, number]) => { const n = Math.round(Math.abs(b - a) / step); return Array.from({ length: n + 1 }, (_, i) => at(a + (b - a) * i / n)); };
/** The two jumps: where the kicker starts, its lip, the far edge and the foot of the landing, with the height of the lip over what the kicker stands on and that of the edge over the floor. */
export const LEAPS = { big: { from: 2, lip: 29, edge: 55.4, to: 121, high: 4.6, down: 37.4 }, small: { from: -30, lip: -6, edge: 7.6, to: 50, high: 4.3, down: 3.9 } };
/** Kicker, gap and landing from y0 to y1. The line in the gap is only there to lead from one to the other: it runs on straight past either end, so that the road points where the boards do right up to their edges. */
const leap = (j: typeof LEAPS.big, y0: number, y1: number, z: number, r0: number, r1: number) => {
  const up = (x: number) => y0 + board(x - j.from, j.lip - j.from, j.high, r0, 0), off = (x: number) => y1 + board(j.to - x, j.to - j.edge, j.down - y1, r1, 0), O = 3.5, a = j.lip + O, b = j.edge - O, m0 = up(j.lip) - up(j.lip - 1), m1 = off(j.edge + 1) - off(j.edge), ya = up(j.lip) + m0 * O, yb = off(j.edge) - m1 * O;
  const over = (x: number) => { const t = (x - a) / (b - a), u = t * t; return ya * (2 * u * t - 3 * u + 1) + yb * (3 * u - 2 * u * t) + (b - a) * (m0 * (u * t - 2 * u + t) + m1 * (u * t - u)); };
  return [...every(j.from, j.lip, 3.5, x => [x, up(x), z]), ...every(a, b, 3.5, x => [x, over(x), z]), ...every(j.edge, j.to, 3.5, x => [x, off(x), z])];
};
/** Folded dust sheets, one hump every 20. */
const HUMPS = { from: 36, to: -44, high: 1.1 }, hump = (x: number) => F + HUMPS.high * (.5 - .5 * Math.cos((HUMPS.from - x) / 20 * Math.PI * 2));

/**
 * Off under the family bicycle, over the folded dust sheets, up a long plank on to the workbench and past the vice; off its end
 * through the air on to a long board that leads down on to the tool chest, down a cardboard ramp, up to the bench and back round the paint tins, through the oil, round inside half an old
 * tyre, and over the coiled garden hose home.
 */
export const GARAGE: PathDef = {
  halfWidth: 5.6, bank: 0, base: 'stone',
  grounds: [{ x0: -180, x1: 180, z0: -92, z1: 122, y: 0, kind: 'stone' }, { ...BENCH, kind: 'wood' }, { ...CHEST, kind: 'metal' }],
  points: [
    // Under the bicycle and over the sheets
    [70, F, 76], [54, F, 76], [44, F, 76], [38.5, F, 76], ...Array.from({ length: 17 }, (_, i): [number, number, number] => [HUMPS.from - i * 5, hump(HUMPS.from - i * 5), 76]), [-46.5, F, 76], [-52, F, 76], [-62, F, 76], [-78, F, 76], ...arc(-95, 53, 23, 90, 180, F), [-118, F, 49],
    // Up the plank, round the corner of the bench and along it
    ...every(44, -92, 4, z => [-118, board(44 - z, 136, B, 14, 30), z]), ...arc(-95, -99, 23, 180, 270, B),
    [-74, B, -122], [-58, B, -122], [-46, B, -121], [-34, B, -120], [-20, B, -121], [-8, B, -122], [-3, B, -122],
    // Through the air to the chest, and down the cardboard
    ...leap(LEAPS.big, B, C, -122, 12, 12), ...arc(124, -102, 20, 270, 360, C), ...every(-98, -22, 4, z => [144, C - board(z + 98, 76, C - F, 22, 11), z]), ...arc(122, -14, 22, 0, 90, F),
    // Up to the bench and back round the paint tins, past the last of them, tyre, hose
    ...arc(102, -14, 22, 90, 180, F), [80, F, -28], [80, F, -43], ...arc(57, -58, 23, 0, -180, F), [34, F, -44], [34, F, -31], ...arc(12, -20, 22, 0, 90, F), [-6, F, 0], [-22, F, -6], [-36, F, -15], ...arc(-50, 7, 25, 270, 90, F), [-38, F, 32],
    ...leap(LEAPS.small, F, F, 32, 12, 10), [56, F, 32], [68, F, 32], [88, F, 32], ...arc(110, 54, 22, 270, 450, F), [90, F, 76],
  ],
  gap: [{ from: [LEAPS.big.lip, -122], to: [LEAPS.big.edge, -122] }, { from: [LEAPS.small.lip, 32], to: [LEAPS.small.edge, 32] }],
  pads: [[62, 32, 2.6], [-118, 32, 0], [-60, -122, 0], [-34, 32, 0]],
  surfaces: [
    { id: 'whoops', kind: 'cloth', from: [HUMPS.from, 76], to: [HUMPS.to, 76], y: 1, slope: true },
    { id: 'plank', kind: 'wood', from: [-118, 44], to: [-118, -97], y: 20, slope: true, rail: true },
    { id: 'bench', kind: 'wood', from: [-118, -98], to: [1, -122], y: B, slope: true },
    { id: 'launch', kind: 'wood', from: [2, -122], to: [28, -122], y: 42, slope: true, rail: true }, { id: 'slide', kind: 'wood', from: [56, -122], to: [120, -122], y: 29, slope: true, rail: true },
    { id: 'chest', kind: 'metal', from: [121, -122], to: [144, -100], y: C, slope: true, rail: true },
    { id: 'cardboard', kind: 'card', from: [144, -99], to: [144, -24], y: 11, slope: true, rail: true },
    { id: 'tyre', kind: 'felt', from: [-48, -18], to: [-48, 32], y: 1, slope: true, rail: true },
    { id: 'kicker', kind: 'wood', from: [-30, 32], to: [-7, 32], y: 3, slope: true, rail: true }, { id: 'landing', kind: 'wood', from: [9, 32], to: [49, 32], y: 3, slope: true, rail: true },
  ],
  banks: [{ from: [-48, -18], to: [-48, 32], bank: .085 }],
  narrows: [{ id: 'vice', from: [-48, -121], to: [-24, -121], halfWidth: 4.4 }],
  patches: [
    { kind: 'crumbs', at: [-70, -122], d: -1.6, w: 3, len: 12, say: 'Nuts and bolts!' }, { kind: 'milk', at: [80, -36], d: -2.4, w: 2.8, len: 13, say: 'Paint!' }, { kind: 'oil', at: [-4, -1], d: 1.4, w: 3.6, len: 16 },
  ],
  hops: [{ at: [-86, -122], d: -.9, w: 2.6 }, { at: [52, 32], d: -1.4, w: 2.6, power: .8 }],
};
const TRACK = new Path(GARAGE);

/** Solid things by name: what the room models at the same spot. Upright cylinders are x, z, radius, foot, top; boxes are middle x, foot, middle z, width, height, depth. */
export const PROPS: { id: string; cyl?: [number, number, number, number, number]; box?: [number, number, number, number, number, number] }[] = [
  // The family bicycle upside down over the start: rear axle over (47.6, 44.1), front axle over (67.7, 105.9), which is 18 degrees off z. These three stand on the floor, all else of it is over 17 high
  { id: 'bicycle saddle', cyl: [51.8, 57, 6, 0, 14] }, { id: 'bicycle grip', cyl: [79.6, 87.4, 2, 0, 10] }, { id: 'bicycle grip', cyl: [47.2, 97.9, 2, 0, 10] },
  // Being mended: bowl of water for the puncture, open metal toolbox
  { id: 'water bowl', cyl: [16, 54, 9, 0, 8] }, { id: 'toolbox', box: [-22, 0, 54, 32, 14, 14] },
  // On the bench: vice on the front edge, jars of screws, radio, drill, mug of pencils, tin of brushes, oil can, wood glue, box of nails
  { id: 'vice', cyl: [-36, -104, 7.6, 40, 56] }, { id: 'screw jar', cyl: [-62, -136, 4, 40, 50] }, { id: 'screw jar', cyl: [-52, -137, 4, 40, 50] }, { id: 'screw jar', cyl: [-42, -136, 4, 40, 50] }, { id: 'screw jar', cyl: [-32, -138, 4, 40, 50] },
  { id: 'radio', box: [2, 40, -140, 26, 16, 9] }, { id: 'drill', cyl: [-84, -139, 6, 40, 56] }, { id: 'pencil mug', cyl: [-108, -141, 3.2, 40, 48] }, { id: 'brush tin', cyl: [-122, -140, 4, 40, 50] }, { id: 'oil can', cyl: [-86, -104, 4, 40, 51] }, { id: 'wood glue', cyl: [14, -105, 2.8, 40, 54] }, { id: 'nail box', box: [-64, 40, -103, 12, 4, 9] },
  // Paint tins on the inside of each bend, and three small ones by them
  { id: 'paint tin', cyl: [54, -30, 6.6, 0, 13] }, { id: 'paint tin', cyl: [-6, -15, 6.6, 0, 13] }, { id: 'paint tin', cyl: [104, -18, 6.6, 0, 13] }, { id: 'paint tin', cyl: [50, -53, 6.6, 0, 13] }, { id: 'paint tin', cyl: [64, -58, 6.6, 0, 13] }, { id: 'small tin', cyl: [66, -36, 3.6, 0, 8] }, { id: 'small tin', cyl: [10, -19, 3.6, 0, 8] }, { id: 'small tin', cyl: [60, -45, 3.6, 0, 8] }, { id: 'small tin', cyl: [-18, -20, 3.6, 0, 8] },
  // Lies in the hole of the tyre bend; the coil of green hose lies under the second jump
  { id: 'football', cyl: [-50, 7, 6.9, 0, 13.8] }, { id: 'hose', cyl: [.8, 32, 5.6, 0, 2.6] },
  // Round the edge of the course. The cat sleeps on the crate, on a folded blanket, in the sun
  { id: 'cat crate', box: [-24, 0, -55, 36, 20, 30] },
  { id: 'tyre pile', cyl: [-156, 40, 20, 0, 48] }, { id: 'box fort', box: [-50, 0, 124, 84, 40, 40] }, { id: 'lawn mower', box: [160, 0, 70, 34, 34, 54] }, { id: 'watering can', cyl: [163, -22, 8, 0, 22] }, { id: 'flower pots', cyl: [154, 12, 8, 0, 18] },
  // The furniture itself
  { id: 'bench', box: [-55, 35.5, -122, 174, 4.5, 56] }, /* holds up the head of the landing */ { id: 'parts cabinet', box: [68, 0, -122, 20, 30, 40] }, { id: 'tool chest', box: [124, 0, -123, 76, 22, 50] },
];

export function layout(): Layout {
  const solid = PROPS.map((p): Collider => p.cyl ? cyl(...p.cyl) : box(...p.box!)), pane = (z0: number) => ({ wall: 190, y0: 88, y1: 112, z0, z1: z0 + 32 });
  return { id: 'garage', sun: [1, .36, .3], windows: [pane(-78), { wall: 190, y0: 50, y1: 100, z0: 108, z1: 144 }, pane(-36), pane(4), pane(46)],
    world: { kind: 'bike', path: TRACK, laps: 3, colliders: [...solid, ...trackLayout(TRACK).colliders], gates: [], winds: [], bounds: { x: 188, y: 148, z: 148 }, movers: [
      /* Walks in and out of the left half only: bikes come off the last hump just before it */ { id: 'robot', r: 2, h: 7.5, floor: 0, move: { k: 'slide', by: 'motor', a: [-76, 0, 79], b: [-76, 0, 92], time: 7, rest: .22, face: true, step: 1.6 } },
    ] } };
}
