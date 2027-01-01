import { Layout, box, cyl } from '../layout';
import { Art, Ctx, fill, grain, oval, random, serif, small } from '../art';
import { Path, PathDef } from '../path';
import type { Collider } from '../racers';
import { trackLayout } from '../track';
import { SUN, TOPS, VAN, WINDOWS } from './_van';
import { VAN_ART } from './_van_art';
import '../beside/counter';

/** The freezer is shut in this race: its lid of frosted glass, and the two flaps that close the aisle between worktop and counter, all but a gap in the middle. */
export const LID = { x0: -113, x1: -28, z0: -18, z1: 154, y: 3.4 }, FLAP = { z0: -114, z1: -86, gap: 9 };
/** The turning rack of sauces and toppings in the big corner: middle, radius, and how far the long spoon reaches that sticks out of it. The road goes round at 32. */
export const RACK = { x: 66, z: 148, r: 14, spoon: 28.6 };
/** A folding table set up in the aisle, as high as the bench and close against it. */
export const TABLE = { x0: -25.4, x1: TOPS.counter.x0, z0: 81, z1: TOPS.bench.z0 };
const T = .1, G = LID.y + .1, RAD = Math.PI / 180;
type P = [number, number, number];
/** Points on a bend round x, z, from one angle to another (0 is +x, 90 is +z), climbing evenly from y0 to y1. */
const bend = (x: number, z: number, r: number, from: number, to: number, y0: number, y1 = y0): P[] => { const n = Math.max(2, Math.round(Math.abs(to - from) * RAD * r / 6)); return Array.from({ length: n + 1 }, (_, i) => { const a = (from + (to - from) * i / n) * RAD; return [x + Math.cos(a) * r, y0 + (y1 - y0) * i / n, z + Math.sin(a) * r]; }); };
/** Change of lane along z in two equal bends, both ends left out. It stays level for the first part, `hold`, and then falls evenly to y1. */
const shift = (x0: number, z0: number, x1: number, z1: number, y0: number, y1 = y0, hold = 0): P[] => { const n = 8, r = ((z1 - z0) ** 2 + (x1 - x0) ** 2) / (4 * (x1 - x0)); return Array.from({ length: n - 1 }, (_, k) => { const t = (k + 1) / n, u = t < .5 ? t : 1 - t, off = r - Math.sign(r) * Math.sqrt(r * r - (u * (z1 - z0)) ** 2); return [t < .5 ? x0 + off : x1 - off, y0 + (y1 - y0) * Math.max(0, t - hold) / (1 - hold), z0 + (z1 - z0) * t]; }); };

/**
 * Down the serving counter in the sun: round the tubs, past the till, under the leaning cones and through the sauce; round the turning rack to the bench, out on to the folding table and back round the scales,
 * over the freezer's glass lid, up a spiral and over itself on a wafer; past the soft-serve machine, and across the aisle with a leap from flap to flap.
 */
export const COUNTER: PathDef = {
  halfWidth: 6, bank: .05, banks: [{ from: [-70, 26], to: [-88, 90], bank: .028 }, { from: [-92, 88], to: [-95, 60], bank: .028 }, { from: [-95, -4], to: [-64, -56], bank: .006 }, { from: [-64, -80], to: [-46, -100], bank: .02 }], // leaning less where it also climbs or falls: the lean lifts the road
 
  grounds: [
    { ...TOPS.counter, y: 0, kind: 'metal' }, { ...TOPS.bench, y: 0, kind: 'metal' }, { ...TOPS.worktop, y: 0, kind: 'metal' }, { x0: LID.x0, x1: LID.x1, z0: LID.z0, z1: LID.z1, y: LID.y, kind: 'stone' }, { ...TABLE, y: 0, kind: 'metal' },
    { x0: -48, x1: -FLAP.gap, z0: FLAP.z0, z1: FLAP.z1, y: 0, kind: 'wood' }, { x0: FLAP.gap, x1: 48, z0: FLAP.z0, z1: FLAP.z1, y: 0, kind: 'wood' },
  ],
  points: [
    // Along the hatch: start, till, cones, sauce; then round the rack to the bench
    [98, T, 54], [98, T, 68], [98, T, 84], [98, T, 100], [98, T, 116], [98, T, 134], ...bend(66, 148, 32, 0, 90, T), [54, T, 180],
    // Out over the aisle on the table and back
    ...bend(42, 162, 18, 90, 180, T), [24, T, 150], [24, T, 137], [24, T, 124], ...bend(3, 112, 21, 0, -180, T), [-18, T, 124], [-18, T, 137], [-18, T, 150], ...bend(-36, 162, 18, 0, 90, T),
    // Up on to the glass, under the wafer, and up the spiral
    ...bend(-50, 158, 22, 90, 180, .6, G), [-72, G, 142], [-72, G, 126], [-72, G, 110], [-72, G, 94], [-72, G, 78], [-72, G, 62], [-72, G, 46], ...bend(-55.5, 34, 16.5, 180, 360, G, 6.4), [-39, 7.6, 47], [-39, 8.8, 61], ...bend(-55.5, 74, 16.5, 0, 90, 9.8, 11), [-68, 11, 90.5], ...bend(-81, 76.5, 14, 90, 180, 11, 9.6), [-95, 8.1, 64], [-95, 6.1, 50], [-95, 4.3, 37], [-95, G, 25], [-95, G, 10], [-95, G, -4],
    // Down to the worktop, past the machine
    ...shift(-95, -4, -64, -52, G, T, .4), [-64, T, -52], [-64, T, -68], ...bend(-48, -84, 16, 180, 270, T, .2),
    // The leap, from flap to flap
    [-40, .9, -100], [-30, 2.4, -100], [-20, 4.4, -100], [-9, 6.8, -100], [0, 5.8, -100], [9, 3.3, -100], [17, 2.3, -100], [27, 1.1, -100], [38, .3, -100], [52, T, -100], [68, T, -100], ...bend(82, -84, 16, -90, 0, T),
    // Round the tubs
    [98, T, -78], ...shift(98, -78, 65, -31, T), [65, T, -31], [65, T, -17], ...shift(65, -17, 98, 30, T), [98, T, 30], [98, T, 42],
  ],
  gap: { from: [-9, -100], to: [9, -100] },
  pads: [[98, 76, 0], [-18, 120, 3.6], [-95, 14, 0], [-47, -99.8, 0]],
  surfaces: [
    { id: 'steel', kind: 'metal', from: [98, 32], to: [24, 151], y: .02 },
    { id: 'napkins', kind: 'cloth', from: [24, 150], to: [24, 130], y: .12 },
    { id: 'bench', kind: 'metal', from: [24, 129], to: [-28, 180], y: .02 },
    { id: 'glass', kind: 'stone', from: [-72, 142], to: [-72, 38], y: LID.y + .02 },
    { id: 'wafer', kind: 'card', from: [-56, 90.5], to: [-81, 90.5], y: 11, rail: true },
    { id: 'glass2', kind: 'stone', from: [-95, 25], to: [-95, -5], y: LID.y + .02 },
    { id: 'worktop', kind: 'metal', from: [-64, -54], to: [-63, -88], y: .02 },
    { id: 'steel2', kind: 'metal', from: [54, -100], to: [98, 31], y: .02 },
  ],
  narrows: [{ id: 'wafer', from: [-57, 90.5], to: [-80, 90.5], halfWidth: 4.2 }],
  patches: [
    { kind: 'honey', at: [98, 124], d: 1.8, w: 3.4, len: 17, say: 'SAUCE' },
    { kind: 'crumbs', at: [-18, 136], d: -1.4, w: 4, len: 13, say: 'SPRINKLES' },
    { kind: 'ice', at: [-72, 116], d: 2.6, w: 2.9, len: 16, say: 'FROST' }, { kind: 'ice', at: [-72, 72], d: -2.6, w: 2.9, len: 16, say: 'FROST' },
    { kind: 'milk', at: [-64, -66], d: -2.2, w: 3.2, len: 13, say: 'SOFT SERVE' }, { kind: 'milk', at: [65, -24], d: 2.4, w: 3, len: 15, say: 'MELTED' },
  ],
  hops: [{ at: [-18, 122], d: -2.6, w: 2, power: 1.05 }],
};
export const TRACK = new Path(COUNTER);

/** Open tubs of ice cream, with what is in them: x, z, radius, height. The mounds stand higher than the rim. */
export const TUBS: [number, number, number, number, string][] = [[70, -73, 11.5, 12, 'strawberry'], [89, -24, 12.5, 12, 'pistachio'], [67, 24, 11, 12, 'vanilla'], [101.6, -46, 6.5, 9, 'lemon']];
/** The stack of nested cones: its foot in the holder, and where it leans on the frame of the hatch, high over the road. */
export const CONES = { foot: [78, 7, 98], top: [112, 50, 138.5], r: 4.6 } as const;
/** Everything else that stands about: x, z, radius, height, what it stands on if not steel. tools/blender/room_counter.py has each of them at the same spot. */
const STANDING: [number, number, number, number, number?][] = [
  [RACK.x, RACK.z, RACK.r + .5, 24], [63, 66, 8, 32], [81, 66, 8, 32], [63, 80, 8, 32], [81, 80, 8, 32], // turning rack, till
  [CONES.foot[0], CONES.foot[2], 7.5, 12], [66, 113, 4.2, 8.4], [73, 113, 4.2, 8.4], [80, 113, 4, 8], [86, 113.6, 2.2, 4], // cone holder, tipped sauce bottle
  [110.4, 74, 4.2, 12], [110, 26, 4.5, 13], [110.2, 116, 3.6, 19], [109.6, -9, 4.6, 14], [109.6, 0, 4.6, 14], [109.6, 9, 4.6, 14], // napkins, a cup of ice cream, chocolate sauce, cones in their rack
  [53.4, -51, 6.4, 10], [53.4, -41, 6.4, 10], [52.8, -29.6, 4.6, 13], [53.4, -20, 4, 14], [53.6, -4, 4.6, 12], [103, -109, 5.5, 12], [109.5, -109, 5.5, 12], // a carton of cups, some out of it, the cone that fell, scoops in water, box of flakes
  [94, 190, 4.6, 16], [102, 190, 4.6, 16], [110, 189, 4.6, 16], // radio
  [30, 193, 4, 33], [20, 194, 4, 33], [10, 193, 4, 33], [44, 164, 5.2, 9.4], [-.4, 135, 3.8, 7.4], [-5, 135, 3.4, 7.4], [3, 111, 9.4, 20], // syrups, tea, tipped jar of sprinkles, scales
  [-104, 175, 8.5, 22], [-88, 175, 8.5, 22], [-104, 187, 8.5, 22], [-88, 187, 8.5, 22], // the box the cat sleeps on
  [-44, 120, 6, 13, LID.y], [-44, 134, 6, 13, LID.y], [-55.5, 46, 7, 5, LID.y], [-55.5, 53, 7, 5, LID.y], [-55.5, 71, 4.6, 10, LID.y], [-84, 104, 4, 26, LID.y], // lollies, peas, a cup, cleaning spray
  ...[119, 130, 141].flatMap(z => [[-106, z, 8, 24, LID.y], [-92, z, 8, 24, LID.y]] as [number, number, number, number, number][]), // crate
];

/** The leaning stack as a few short pieces; all of it over the road is far above a car. */
const leaning = () => Array.from({ length: 8 }, (_, i) => { const t = (i + 1.5) / 9, [x, y, z] = CONES.foot.map((v, k) => v + (CONES.top[k] - v) * t); return cyl(x, z, CONES.r, y - 7, y + 7); });

/** Ice cream seen from above through the glass of the lid: x, z, width, depth of a tub, and what is in it. */
const UNDER: [number, number, number, number, string][] = ['#f1a7b6', '#7a4a35', '#f7e6b4', '#a9cfa0', '#f3c35f', '#f8f1e4', '#d9889f', '#9fd0c8', '#c99663', '#f6b98a', '#b9a3d6', '#f2dc7c'].map((c, i) => [-90 + (i % 3) * 19.5, 6 + Math.floor(i / 3) * 40, 17.5, 36, c]);
/** Draws at a twelfth of the size and stretches it: how things look through a frosted pane. */
const frosted = (c: Ctx, w: number, h: number, k: number, draw: (q: Ctx) => void) => { const s = document.createElement('canvas'); s.width = Math.round(w / k); s.height = Math.round(h / k); const q = s.getContext('2d')!; q.scale(s.width / w, s.height / h); draw(q); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(s, 0, 0, w, h); };

export const ART: Record<string, Art> = {
  ...VAN_ART,
  // The lid from above, x -112 to -29 and z -18 to 154: tubs in the cold below, frost ferns creeping in from the frame, the road wiped clear by hand
  coldlid: [1024, 2048, (c, w, h) => {
    const K = w / 83, Z = h / 172, X = (x: number) => (x + 112) * K, Y = (z: number) => (z + 18) * Z, r = random(17);
    frosted(c, w, h, 10, q => {
      fill(q, '#a9bfc6', 0, 0, w, h); for (const [x, z, a, b, col] of UNDER) { fill(q, '#6f8a93', X(x - a / 2 - 1), Y(z - b / 2 - 1), (a + 2) * K, (b + 2) * Z); fill(q, '#f4f1ea', X(x - a / 2), Y(z - b / 2), a * K, b * Z); fill(q, col, X(x - a / 2 + 1.2), Y(z - b / 2 + 1.2), (a - 2.4) * K, (b - 2.4) * Z); for (let i = 0; i < 5; i++) { const u = X(x + (r() - .5) * a * .5), v = Y(z + (r() - .5) * b * .7), s = (3 + r() * 3) * K; oval(q, u, v, s, s * .9, i % 2 ? 'rgba(255,255,255,.2)' : 'rgba(80,40,30,.08)'); } }
    });
    frosted(c, w, h, 5, q => { for (let i = 0; i < 260; i++) { const e = r(), x = r() * w, y = r() * h; oval(q, x, y, 20 + e * 70, 20 + r() * 60, `rgba(236,246,250,${.05 + e * .09})`); } });
    // where hands and wheels have wiped it
    c.lineCap = 'round'; for (const [a, wide] of [[.05, 15], [.05, 12.6], [.06, 10]]) { c.strokeStyle = `rgba(70,96,108,${a})`; c.lineWidth = wide * K; c.beginPath(); let on = false; for (const p of TRACK.pos) { if (p.y > 3.8 || p.x > LID.x1 || p.z < LID.z0 || p.z > LID.z1) { on = false; continue; } if (on) c.lineTo(X(p.x), Y(p.z)); else c.moveTo(X(p.x), Y(p.z)); on = true; } c.stroke(); }
    // ferns of ice from the edges and from both sides of the middle bar
    const fern = (x: number, y: number, a: number, l: number, d: number) => { if (l < 9 || d > 3) return; c.lineWidth = d ? 1.4 : 2.6; c.beginPath(); c.moveTo(x, y); const n = Math.floor(l / 9); let u = x, v = y, t = a; for (let i = 0; i < n; i++) { t += (r() - .5) * .16; u += Math.cos(t) * 9; v += Math.sin(t) * 9; c.lineTo(u, v); } c.stroke(); u = x; v = y; t = a; for (let i = 1; i < n; i++) { u += Math.cos(a) * 9; v += Math.sin(a) * 9; if (r() < .75) for (const s of [-1, 1]) fern(u, v, a + s * (.85 + r() * .25), l * (.42 - .3 * i / n), d + 1); } };
    c.strokeStyle = 'rgba(250,254,255,.6)'; for (let i = 0; i < 46; i++) { const y = r() * h, s = i % 2; fern(s ? w : 0, y, (s ? Math.PI : 0) + (r() - .5) * 1.1, 50 + r() * 150, 0); } for (let i = 0; i < 34; i++) { const s = i % 4, y = [0, h, Y(68), Y(68)][s]; fern(r() * w, y, (s % 2 ? -1 : 1) * Math.PI / 2 + (r() - .5) * 1.1, 40 + r() * 110, 0); }
    c.strokeStyle = 'rgba(40,60,70,.14)'; for (let i = 0; i < 90; i++) { const x = r() * w, y = r() * h, a = r() * 6.3, l = 20 + r() * 130; c.lineWidth = .8 + r(); c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); } grain(c, .07);
  }],
  // Bands round the four tubs, one under the other, each half way round
  tubband: [1024, 1024, c => {
    [['Strawberry', '#df5b83', '#b0305a', '#fff3ee'], ['Pistachio', '#6ba277', '#3f7450', '#fbf6e2'], ['Vanilla', '#5f9dbd', '#2f6d8f', '#fff8e4'], ['Lemon', '#e6b63a', '#b07c12', '#fffbe8']].forEach(([name, col, dark, card], i) => {
      const y = i * 256, m = y + 128; c.save(); c.beginPath(); c.rect(0, y, 1024, 256); c.clip(); fill(c, col, 0, y, 1024, 256);
      for (let k = 0; k < 40; k++) for (let j = 0; j < 7; j++) oval(c, 13 + k * 26 + (j % 2) * 13, y + 26 + j * 34, 6, 6, 'rgba(255,255,255,.34)'); fill(c, card, 0, y, 1024, 12); fill(c, card, 0, y + 244, 1024, 12); fill(c, dark, 0, y + 12, 1024, 5); fill(c, dark, 0, y + 239, 1024, 5);
      for (const x of [262, 774]) { oval(c, x, m, 208, 92, dark); oval(c, x, m, 200, 85, card); c.strokeStyle = dark; c.lineWidth = 2.5; c.beginPath(); c.ellipse(x, m, 190, 76, 0, 0, 7); c.stroke(); serif(c, name, x, m + 10, 56, dark, 'italic 700'); small(c, 'MADE TODAY', x, m + 52, 17, dark); for (const s of [-1, 0, 1]) oval(c, x + s * 26, m - 46 - (s ? 0 : 8), 12, 11, s ? col : dark); }
      c.restore();
    }); grain(c, .1);
  }],
};

export function layout(): Layout {
  const path = TRACK, colliders: Collider[] = [...TUBS.map(([x, z, r, h]) => cyl(x, z, r, 0, h)), box(-98.5, 0, -59, 33, 66, 31), box(-77.2, 0, -59, 9.6, 2.6, 26), ...leaning(), ...STANDING.map(([x, z, r, h, y = 0]) => cyl(x, z, r, y, y + h)), ...trackLayout(path).colliders];
  return { id: 'counter', sun: SUN, windows: WINDOWS, world: { kind: 'car', path, laps: 3, colliders, gates: [], winds: [], bounds: { x: VAN.x, y: 200, z: 255 }, movers: [
    { id: 'rack', r: 2, h: 4, tip: [RACK.spoon, .3, 0], move: { k: 'spin', at: [RACK.x, 0, RACK.z], time: 9 } },
  ] } };
}
