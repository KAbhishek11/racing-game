import { Art, age, fill, grain, oval, poly, random, serif, small } from '../art';
import { Layout, box, cyl } from '../layout';
import { Path, PathDef } from '../path';
import type { Collider } from '../racers';
import { trackLayout } from '../track';
import '../beside/kitchen';

/** Tops: the stone worktops are the zero level, the butcher's block island is lower, the floor is far below. */
export const ISLAND = { x0: -114, x1: 62, z0: -30, z1: 68, y: -15 }, FLOOR = -92;
/** What carries the landing ramp: a stool from the floor, a stock pot upside down on it, two cookery books on that. y is the top of the books. */
export const PROP = { x: 93, z: 54, y: -8.2, r: 12.5, pot: -12.6, seat: FLOOR + 61.4 };
const I = ISLAND.y + .1;

/**
 * Off the island up a ramp, over a bread board to the long worktop, back past the toaster, across the hob under a swinging
 * ladle, through the flour, over the full sink on a drying rack, and off the end of the worktop
 * after a wide loop round the cake stand, down to a long ramp that brings it back to the island.
 */
export const KITCHEN: PathDef = {
  halfWidth: 6, bank: .05, banks: [{ from: [-34, -10], to: [-58, -34], bank: .012 }, { from: [-58, -80], to: [-92, -101], bank: .012 }, { from: [170, 0], to: [152, 28], bank: .03 }, { from: [150, 31], to: [142.3, 68], bank: .012 }, { from: [189.6, 81], to: [167, 54.6], bank: .03 }], // leaning less on both ends of the bridge and after the rack: the lean lifts the road, and cars would skip off it
  grounds: [
    { ...ISLAND, kind: 'wood' }, { x0: PROP.x - 12, x1: PROP.x + 12, z0: PROP.z - 8.5, z1: PROP.z + 8.5, y: PROP.y, kind: 'book' }, { x0: -150, x1: 206, z0: -160, z1: -82, y: 0, kind: 'stone' },
    // The window worktop, with a hole where the sink is.
    { x0: 128, x1: 206, z0: -90, z1: -50, y: 0, kind: 'stone' }, { x0: 128, x1: 146, z0: -50, z1: -2, y: 0, kind: 'stone' }, { x0: 194, x1: 206, z0: -50, z1: -2, y: 0, kind: 'stone' }, { x0: 128, x1: 206, z0: -2, z1: 112, y: 0, kind: 'stone' },
  ],
  points: [
    [22, I, 54], [0, I, 54], [-26, I, 54], [-52, I, 54], [-74, I, 54], [-85.6, I + .2, 49.4], [-90.5, I + .3, 38], [-85.6, I + .2, 26.6], [-74, I, 22], [-52, I, 22], [-26, I, 22], [0, I, 22], [16, I, 22],
    [29, I, 22], [40.6, I, 17.3], [45.4, I, 6], [40.6, I, -5.3], [28, I + .4, -10], [10, -11.4, -10], [-10, -6.6, -10], [-27, -2.4, -10], [-42, .1, -10.4], [-53, 1.1, -15], [-58, 1.5, -25],
    [-58, 1.5, -44], [-58, 1.5, -64], [-58, 1.5, -84], [-62, 1.2, -95.5], [-73, .7, -101], [-88, .1, -101], [-103, .1, -101], [-114.6, .1, -105.7], [-119.3, .1, -117], [-114.6, .1, -128.3], [-103, .1, -133],
    [-84, .1, -133], [-62, .1, -132.5], [-43, .1, -127], [-26, .1, -119], [-8, .1, -115.5], [14, .1, -115], [36, .1, -115], [58, .1, -112], [80, .1, -108], [102, .1, -109], [124, .1, -112],
    [143, .1, -110], [160, .1, -101.5], [169, .1, -86], [170, .1, -68], [170, .1, -48], [170, .1, -26], [170, .1, -4],
    // Round the cake stand and over itself: the ramp to the leap starts where the big bend ends.
    [168.6, .1, 6], [163, .1, 16], [154, .1, 26], [146.5, .1, 37], [143, .1, 50], [142.3, .1, 64], [143, .1, 80], [147.5, .1, 91.5], [156, .1, 99.6], [167, .1, 102.5], [178, .1, 99.6], [186, .2, 91.5], [189.6, .5, 81], [189.6, 1.4, 70], [186.2, 2.5, 61], [178, 3.7, 55.8], [167, 5, 54.6], [156, 6.2, 54.6], [142, 7.4, 54.6], [128, 8.5, 54.4],
    // The leap: 24 across, then down a long ramp that falls the way the cars do, propped on a stool by the end of the island.
    [121, 9, 54.2], [114, 3.6, 54.1], [105, -.3, 54], [92, -4, 54], [80, -7.4, 54], [68, -10.6, 54], [58, -13.1, 54], [50, -14.6, 54], [42, I, 54], [35, I, 54],
  ],
  gap: { from: [128, 54.4], to: [105, 54] },
  pads: [[-64, 22, 0], [16, -10, 0], [-80, -133, -2.4], [136, 54.5, 0], [112, -110.5, 2.4]],
  surfaces: [
    { id: 'block', kind: 'wood', from: [24, 54], to: [-60, 54], y: I },
    { id: 'block2', kind: 'wood', from: [-58, 22], to: [38, -7.2], y: I },
    { id: 'towel', kind: 'cloth', from: [-46, 22], to: [4, 22], y: I + .06 },
    { id: 'bridge', kind: 'wood', from: [-58, -24], to: [-58, -88], y: 1.5, rail: true },
    { id: 'stone', kind: 'stone', from: [-87, -101], to: [170, -52], y: .02 },
    { id: 'hob', kind: 'metal', from: [-22, -117.5], to: [38, -114.8], y: .14 },
    { id: 'drainer', kind: 'metal', from: [169.4, -83], to: [170, -52], y: .14 },
    { id: 'rack', kind: 'metal', from: [170, -51], to: [170, 1], y: .26, rail: true },
    { id: 'stone2', kind: 'stone', from: [170, 2], to: [165, 13], y: .02 },
  ],
  narrows: [{ id: 'bridge', from: [-58, -28], to: [-58, -80], halfWidth: 3.9 }, { id: 'rack', from: [170, -50], to: [170, -3], halfWidth: 4.8 }],
  patches: [
    { kind: 'milk', at: [-10, 22], d: 1.4, w: 3.8, len: 15 }, { kind: 'butter', at: [43.6, -1], d: 2.6, w: 2.2, len: 7 }, { kind: 'ice', at: [-114, -129], d: 1.6, w: 3.4, len: 13 },
    { kind: 'flour', at: [74, -109], d: .8, w: 4.8, len: 21 }, { kind: 'ice', at: [170, -68], d: -2.6, w: 2.8, len: 15 },
  ],
  hops: [{ at: [-29, 22], d: 2.6, w: 2.2, power: 1.05 }, { at: [55, -112.4], d: 2.8, w: 2.2, power: 1.25 }],
};

/** Things standing on the stone: x, z, radius, height. tools/blender/room_kitchen.py models each one at the same spot. */
const ON_STONE: [number, number, number, number][] = [
  [-70, -150, 8, 19], [-60, -150, 8, 19], [-50, -150, 8, 19], // toaster
  [-98, -117, 6.2, 9], [-85, -117, 2.2, 5.5], // butter dish, egg cup
  [-138, -146, 8.5, 24], [-139, -96, 6.4, 13], // bread bin side, ice bucket
  [-136, -121, 3.4, 2.4], // ice cube tray, tipped over
  [-7, -139, 11, 17], [22, -139, 9, 9], // stock pot and saucepan on the back rings
  [-32, -92, 3.4, 12], [48, -97, 3.4, 9.5], [44, -139, 4.2, 23], [55, -146, 4.2, 23], // salt mill, spice jar, oil and vinegar
  [77, -132, 8.4, 25], [93, -130, 2.6, 4.6], [100, -127, 2.6, 4.6], [107, -124, 2.6, 4.6], // flour bag, rolling pin
  [66, -91, 7.6, 7], [84, -90, 2.6, 5.2], [89, -90, 2.6, 5.2], // mixing bowl, eggs
  [141, -137, 10.6, 22], [168, -138, 6, 18], [186, -128, 6.6, 27], [184, -146, 6.6, 27], [196, -110, 4.6, 14], // kettle, tea, coffee and pasta jars, mug
  [140, -88, 3.6, 11], [199, -58, 3, 15], // glass, washing-up liquid
  [140, 10, 8.6, 9], [166, 36, 4.2, 8], [193, 20, 9, 30], [166, 80, 10.4, 10], [181, 37, 6, 21], [172, 29, 4, 7], // fruit bowl, lemon, herb pot, cake stand, milk bottle, apple
];
/** The same for the island. */
const ON_ISLAND: [number, number, number, number][] = [
  [-74, 38, 6.6, 10], [-46, 38, 4.4, 6], [-32, 38, 4.4, 6], [-10, 38, 7.6, 9], [14, 38, 5, 11], [28, 5, 6.4, 8], [-100, 58, 4.2, 23], [-104, 10, 7.4, 14], [-90, -8, 6, 9], [54, 34, 3.6, 12], [54, -20, 4.4, 12], [-24, 6, 4.4, 8], [4, 5, 3, 5],
];

export function layout(): Layout {
  const path = new Path(KITCHEN), y = ISLAND.y;
  const colliders: Collider[] = [...ON_STONE.map(([x, z, r, h]) => cyl(x, z, r, 0, h)), ...ON_ISLAND.map(([x, z, r, h]) => cyl(x, z, r, y, y + h)), box(6, 50, -138, 64, 20, 44), cyl(PROP.x, PROP.z, PROP.r, PROP.seat, PROP.pot), cyl(PROP.x, PROP.z, 16.5, PROP.seat - 3.4, PROP.seat), ...trackLayout(path).colliders];
  return { id: 'kitchen', sun: [1, .34, .12], windows: [{ wall: 206, y0: 22, y1: 112, z0: -104, z1: 30 }, { wall: 206, y0: 22, y1: 112, z0: 50, z1: 108 }, { wall: 206, y0: -84, y1: 112, z0: 140, z1: 206 }],
    world: { kind: 'car', path, laps: 3, colliders, gates: [], winds: [], bounds: { x: 206, y: 200, z: 160 }, movers: [
      { id: 'ladle', r: 2.7, h: 8, tip: [0, -40.5, 0], move: { k: 'swing', at: [8, 44, -115], angle: .3, time: 6.4, axis: 'x' } },
      { id: 'vacuum', r: 0, h: 0, floor: FLOOR, move: { k: 'circle', at: [95, FLOOR, 9], r: 11, time: 11 } },
    ] } };
}

const ear = (c: Parameters<Art[2]>[0], x: number, y: number, s: number, lean: number, col: string) => {  // one ear of wheat
  c.save(); c.translate(x, y); c.rotate(lean); c.strokeStyle = col; c.lineWidth = 3 * s; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(6 * s, 60 * s, 0, 150 * s); c.stroke();
  for (let i = 0; i < 7; i++) for (const d of [-1, 1]) oval(c, d * 9 * s, (6 + i * 13) * s, 6 * s, 13 * s, col, d * .5); oval(c, 0, -10 * s, 6 * s, 14 * s, col); c.restore();
};
export const ART: Record<string, Art> = {
  // Printed front of the flour bag
  flourbag: [400, 504, (c, w, h) => {
    fill(c, '#d3b588'); c.strokeStyle = '#8c2f22'; c.lineWidth = 9; c.strokeRect(20, 20, w - 40, h - 40); c.lineWidth = 2.5; c.strokeRect(33, 33, w - 66, h - 66);
    small(c, 'STONE GROUND', w / 2, 74, 27, '#8c2f22'); serif(c, 'Windmill', w / 2, 132, 66, '#8c2f22', 'italic 700'); serif(c, 'PLAIN FLOUR', w / 2, 190, 38, '#3d2a1b');
    poly(c, [172, 402, 184, 282, 216, 282, 228, 402], '#3d2a1b'); poly(c, [178, 284, 200, 256, 222, 284], '#8c2f22');
    for (let i = 0; i < 4; i++) { c.save(); c.translate(200, 286); c.rotate(.5 + i * Math.PI / 2); c.strokeStyle = '#8c2f22'; c.lineWidth = 4; c.strokeRect(4, -8, 62, 17); for (let k = 1; k < 5; k++) { c.beginPath(); c.moveTo(4 + k * 12, -8); c.lineTo(4 + k * 12, 9); c.stroke(); } c.restore(); }
    for (const d of [-1, 1]) { ear(c, 200 + d * 112, 270, .9, d * .12, '#8a6426'); ear(c, 200 + d * 84, 292, .7, d * -.1, '#a07a35'); }
    small(c, 'KEEP COOL AND DRY', w / 2, 428, 19, '#3d2a1b'); small(c, '1.5 KG', w / 2, 458, 26, '#8c2f22'); grain(c, .12); age(c, .2);
  }],
  // Handwritten label on the jam
  jam: [320, 230, (c, w, h) => {
    fill(c, '#f3e9d0'); c.strokeStyle = '#a5282e'; c.lineWidth = 6; c.strokeRect(14, 14, w - 28, h - 28); serif(c, 'Plum', w / 2, 82, 64, '#33406b', 'italic 700'); serif(c, 'jam', w / 2, 138, 50, '#33406b', 'italic 700'); serif(c, 'from the garden', w / 2, 186, 24, '#6d5a48', 'italic 400');
    oval(c, 52, 60, 17, 20, '#5b2350', .2); oval(c, 272, 170, 15, 18, '#5b2350', -.3); oval(c, 266, 146, 5, 13, '#5c7a3c', .9); oval(c, 60, 36, 5, 13, '#5c7a3c', 1); grain(c, .06);
  }],
  // Calendar on the fridge, with a few days ringed
  calendar: [352, 484, (c, w, h) => {
    fill(c, '#f6f1e4'); fill(c, '#7fb0bf', 0, 0, w, 210); oval(c, 262, 62, 30, 30, '#f6d98a'); oval(c, 70, 226, 170, 74, '#6f9a58'); oval(c, 280, 236, 190, 70, '#88ad62'); poly(c, [96, 160, 96, 116, 126, 92, 156, 116, 156, 160], '#efe3cb'); poly(c, [88, 120, 126, 86, 164, 120], '#b1482f'); fill(c, '#f6f1e4', 0, 210, w, h);
    serif(c, 'September', w / 2, 240, 36, '#8c2f22', 'italic 700'); const r = random(9);
    for (let i = 0; i < 30; i++) { const x = 40 + (i + 2) % 7 * 45, y = 290 + Math.floor((i + 2) / 7) * 40; small(c, String(i + 1), x, y, 18, (i + 2) % 7 > 4 ? '#b1482f' : '#3c4650'); if (i < 11) { c.strokeStyle = 'rgba(60,70,120,.6)'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(x - 12, y - 10 + r() * 5); c.lineTo(x + 12, y + 9 + r() * 5); c.stroke(); } }
    c.strokeStyle = '#d0402e'; c.lineWidth = 4; c.beginPath(); c.ellipse(40 + 15 % 7 * 45, 290 + 2 * 40, 21, 17, .2, 0, 6.6); c.stroke(); small(c, 'RACE DAY', 40 + 15 % 7 * 45 + 66, 290 + 2 * 40 - 22, 13, '#d0402e'); grain(c, .05);
  }],
};
