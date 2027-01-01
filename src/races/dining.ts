import { Layout, cyl } from '../layout';
import { Path, PathDef } from '../path';
import { trackLayout } from '../track';
import { Art, age, fill, grain, oval, random, serif, small } from '../art';
import '../beside/dining';

/** The table, and the tea trolley parked against its window end, a little lower. */
export const TABLE = { x: 122, z: 79 }, TROLLEY = { x0: 134, x1: 194, z0: -4, z1: 66, y: -3 };

export const DINING: PathDef = {
  halfWidth: 6, bank: .055, // Bends at the top or the foot of a slope lean less: a full bank would make a hump there that throws cars off.
  banks: [{ from: [112, 9.5], to: [96, -14], bank: .02 }, { from: [-86, -58.6], to: [-103, -35], bank: .03 }, { from: [-103, -22], to: [-84, 3], bank: .035 }, { from: [-13, -13], to: [9, 2.4], bank: .02 }, { from: [95.5, -44], to: [80, -60], bank: .03 }, { from: [67, .2], to: [62, -37], bank: .025 }, { from: [62, -37], to: [48, -13], bank: .02 }, { from: [48, 15], to: [70, 39.5], bank: .03 }],
  grounds: [{ x0: -TABLE.x, x1: TABLE.x, z0: -TABLE.z, z1: TABLE.z, y: 0 }, { ...TROLLEY, kind: 'wood' }],
  points: [
    // Runner, then a leap across to the trolley and round the teapot
    [-40, .1, 54], [-10, .1, 54], [25, .1, 54], [60, .1, 54], [90, .1, 54], [102, .1, 54], [110, .6, 54], [118, 1.75, 54], [124, 2.45, 54], [129, 1.3, 54], [134, -.65, 54], [142, -1.65, 54], [150.8, -2.55, 54], [162, -2.9, 50.5], [171.2, -2.9, 41.9], [174.5, -2.9, 31], [171, -2.6, 20], [162, -1.6, 12.3], [151, .2, 10], [139, 1.3, 10],
    // Ruler bridge home, up on to the cookbooks, down through the loop and over the jump
    [126, 1.3, 10], [112, 1.9, 9.5], [102, 3.1, 5], [97, 4, -4], [96, 4.4, -14], [96, 4.4, -30], [95.5, 4.4, -44], [91, 3.9, -55], [80, 2.7, -60], [65, 1, -60.5], [48, .1, -60],
    [24, .1, -60], [2, .1, -60], [-12, .1, -60], [-20, .8, -60], [-30, 3, -60], [-40, 5.1, -60], [-46, 6.35, -60], [-51, 6.4, -60], [-58, 4.6, -60], [-70, 4.4, -59.5], [-84, 4.4, -59], [-95, 4, -55], [-101.5, 3.3, -46], [-103, 2.4, -35],
    // Between the jars, over the towel and round the flour
    [-103, 1.3, -22], [-101.5, .3, -9], [-95, .1, 0], [-84, .1, 3], [-72, .1, 3], [-60, .1, 2], [-49, .1, -4], [-42, .1, -14], [-32, .1, -21], [-22, .1, -20.5], [-13, .1, -13], [-6, .1, -3], [4, .1, 2],
    // Tin, up round the milk carton, back over the top on the bread, down round the orange and home under the bridge
    [18, .1, 2.5], [33, 1.2, 2.5], [40, .7, 2.5], [48, .15, 2.5], [62, .1, 1.5], [71, .7, -3], [75.6, 2, -12.5], [76, 3.3, -23], [74.1, 4.2, -30], [69, 5.1, -35.1], [62, 5.9, -37], [55, 6.6, -35.1], [49.9, 7.1, -30], [48, 7.4, -22], [48, 7.6, -12], [48, 7.7, 0], [48, 7.7, 13], [48, 7.5, 21], [49, 7.3, 29.5], [52.8, 6.8, 36], [60, 5.8, 39.4], [69, 4.2, 39.6], [79, 2.2, 39.6], [85, .9, 39.5],
    [91.4, .3, 37.9], [96.2, .1, 33.2], [98, .1, 26.8], [96.2, .1, 20.4], [91.4, .1, 15.8], [85, .1, 14.4], [77, .1, 15.8], [68, .1, 19], [57, .1, 22.8], [46, .1, 25.8], [36, .3, 27.6], [26, 1.2, 28.2],
    [17, 1.6, 28], [6, 1.6, 28], [-10, 1, 28], [-28, .1, 28], [-46, .1, 28], [-64, .1, 28], [-79, .1, 28], [-90, .1, 32], [-94, .1, 41], [-90, .1, 50], [-79, .1, 54], [-60, .1, 54],
  ],
  loop: { x: 24, z: -60, radius: 8.5, shift: 14.5 },
  gap: [{ from: [120.5, 54], to: [134.5, 54] }, { from: [-43, -60], to: [-57.5, -60] }],
  pads: [[8, 54, -2.6], [62, -60.5, 0], [-8, -60, 0], [12, 28, -3]],
  // tools/blender/kitchen_soft.py, kitchen_paper.py and dining_extras.py model these objects by id.
  surfaces: [
    { id: 'runner', kind: 'cloth', from: [0, 54], to: [70, 54], y: .3 },
    { id: 'trolley', kind: 'wood', from: [158, 52], to: [174, 27], y: -2.95 },
    { id: 'rulers', kind: 'wood', from: [139, 10], to: [117, 10], y: 1.3 },
    { id: 'cookbooks', kind: 'book', from: [96, -10], to: [96, -44], y: 4.4 },
    { id: 'cereal', kind: 'card', from: [-58, -60], to: [-86, -58.6], y: 4.4 },
    { id: 'towel', kind: 'cloth', from: [-86, 2.8], to: [-62, 2.4], y: .12 },
    { id: 'flour', kind: 'cloth', from: [-55, -.4], to: [-3, -.4], y: .1 },
    { id: 'tray', kind: 'metal', from: [9, 2.4], to: [30, 2.5], y: 1.5 },
    { id: 'puddle', kind: 'table', from: [58, 2.2], to: [67, .4], y: .02 },
    { id: 'baguette', kind: 'wood', from: [48, -12], to: [48, 13.4], y: 7.7, rail: true },
    { id: 'board', kind: 'wood', from: [18, 28], to: [-5, 28], y: 1.6 },
    { id: 'crumbs', kind: 'table', from: [-20, 28], to: [-31, 28], y: .02 },
    { id: 'picturebook', kind: 'book', from: [-47, 28], to: [-76, 28], y: 1.1 },
  ],
  narrows: [
    { id: 'rulers', from: [139, 10], to: [117, 10], halfWidth: 3.8 }, { id: 'jars', from: [-103, -29], to: [-103, -17], halfWidth: 4 }, { id: 'baguette', from: [48, -12], to: [48, 20], halfWidth: 3.6 },
  ],
  patches: [
    { kind: 'honey', at: [173, 34], d: -3.4, w: 2.3, len: 10 },
    { kind: 'flour', at: [-46, -9], d: 2.6, w: 3, len: 18 }, { kind: 'flour', at: [-27, -21.5], d: -2.2, w: 3.4, len: 17 }, { kind: 'flour', at: [-10, -8], d: 2.8, w: 2.8, len: 14 },
    { kind: 'milk', at: [63, 1.3], d: -2.2, w: 2.7, len: 11 }, { kind: 'butter', at: [-1, 28], d: -2.4, w: 1.5, len: 6 }, { kind: 'crumbs', at: [-28, 28], d: -1.6, w: 4, len: 13 },
  ],
  hops: [{ at: [-18.5, 28], d: -2.2, w: 1.8 }],
};

const TRACK = new Path(DINING);
/** The baking mat under the flour, in table coordinates; tools/blender/dining_extras.py lays it there. */
const MAT = { x0: -60, x1: 2, z0: -30, z1: 10 }, K = 24;

/** Smooth noise, about 0..1. */
function noise(seed: number) {
  const r = random(seed), g = Float32Array.from({ length: 4096 }, r);
  return (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u *= u * (3 - 2 * u); v *= v * (3 - 2 * v); const q = (a: number, b: number) => g[(a & 63) + (b & 63) * 64]; return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v; };
}

export const ART: Record<string, Art> = {
  // Silicone baking mat with its printed guides, then the flour: thick by the spills and the bag, thinning to single specks
  diningmat: [(MAT.x1 - MAT.x0) * K, (MAT.z1 - MAT.z0) * K, (c, w, h) => {
    fill(c, '#2f5350'); const ink = 'rgba(236,228,206,.8)', X = (x: number) => (x - MAT.x0) * K, Z = (z: number) => (z - MAT.z0) * K; c.strokeStyle = ink; c.lineWidth = 3; c.strokeRect(34, 34, w - 68, h - 68);
    for (let i = 0; i <= 58; i++) for (const y of [34, h - 34]) { const l = i % 5 ? 11 : 22, x = 48 + i * K; fill(c, ink, x, y === 34 ? 34 : y - l, 2, l); if (i % 5 === 0 && i) small(c, `${i}`, x, y === 34 ? 72 : y - 36, 17, ink); }
    for (let i = 0; i <= 36; i++) for (const x of [34, w - 34]) { const l = i % 5 ? 11 : 22; fill(c, ink, x === 34 ? 34 : x - l, 48 + i * K, l, 2); }
    c.lineWidth = 2.5; for (const r of [4, 6, 8, 10]) { c.beginPath(); c.arc(X(-24), Z(-9), r * K, 0, 7); c.stroke(); small(c, `${r * 2} cm`, X(-24), Z(-9 - r) + 20, 17, ink); } serif(c, 'Pastry & Bread', X(-49), Z(-24.6), 46, ink, 'italic 700'); small(c, 'NON-STICK  \u00b7  WIPE CLEAN', X(-49), Z(-22.6), 17, ink);
    // centre line of the road
    c.strokeStyle = 'rgba(240,234,214,.85)'; c.lineWidth = 6; c.setLineDash([3 * K, 4 * K]); c.beginPath(); for (const p of TRACK.pos) if (p.x > MAT.x0 - 1 && p.x < MAT.x1 + 1 && p.z > MAT.z0 && p.z < MAT.z1 && p.y < .5) c.lineTo(X(p.x), Z(p.z)); c.stroke(); c.setLineDash([]); grain(c, .1);
    // how much flour lies where
    const big = noise(5), mid = noise(8), r = random(77), D = new Float32Array(w * h), lx = -28.5, lz = 1.1, ax = -.754, az = -.657;
    const spots = TRACK.patches.filter(p => p.kind === 'flour').map(p => { const i = TRACK.index(p.s), o = TRACK.pos[i], t = TRACK.tan[i], q = TRACK.right[i]; return { x: o.x + q.x * p.d, z: o.z + q.z * p.d, tx: t.x, tz: t.z, a: p.len / 2, b: p.w }; });
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const x = MAT.x0 + i / K, z = MAT.z0 + j / K, n = big(x * .42, z * .42) * .55 + mid(x * 1.6 + 9, z * 1.6) * .3 + mid(x * 4.3, z * 4.3 + 7) * .15; let d = .06;
      for (const s of spots) { const u = (x - s.x) * s.tx + (z - s.z) * s.tz, v = (x - s.x) * -s.tz + (z - s.z) * s.tx, q = Math.hypot(u / s.a, v / s.b); d = Math.max(d, 2.15 - q * 1.08); }
      const u = (x - lx) * ax + (z - lz) * az, v = (x - lx) * -az + (z - lz) * ax; d = Math.max(d, 2.1 - Math.hypot(Math.max(0, u - 1) / 9, v / (6.5 + Math.max(0, u) * .5)) * 1.15 - (u < 0 ? -u * .12 : 0)); D[i + j * w] = d + (n - .5) * .85;
    }
    const layer = document.createElement('canvas'); layer.width = w; layer.height = h; const f = layer.getContext('2d')!, img = f.createImageData(w, h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const k = i + j * w, d = D[k], g = r(), lit = (D[Math.max(0, k - 2)] - D[Math.min(w * h - 1, k + 2)] + D[Math.max(0, k - 2 * w)] - D[Math.min(w * h - 1, k + 2 * w)]) * 90;
      const a = Math.min(1, Math.max(0, d * 1.15 - .22)) ** 1.5 + (g < d * .24 ? .55 * g / .24 + .15 : 0), v = 240 - Math.max(-22, Math.min(10, lit)) * -1 + (r() - .5) * 9; img.data.set([v, v * .985, v * .945, Math.min(1, a) * 255], k * 4);
    }
    f.putImageData(img, 0, 0);
    // wheels and small fingers have been through it
    f.globalCompositeOperation = 'destination-out'; f.lineCap = 'round';
    const rut = (d: number, a: number, from: number, to: number) => { f.beginPath(); TRACK.pos.forEach((p, i) => { const s = i * TRACK.ds; if (p.y > .5 || p.x < MAT.x0 - 2 || p.x > MAT.x1 + 2 || p.z < MAT.z0 || p.z > MAT.z1) return; const t = (p.x - MAT.x0) / (MAT.x1 - MAT.x0); if (t < from || t > to) return; const o = d + Math.sin(s * .16 + a) * .9, q = TRACK.right[i]; f.lineTo(X(p.x + q.x * o), Z(p.z + q.z * o)); }); };
    for (const [d, a, from, to] of [[-2.4, 0, 0, 1], [1.1, 2, 0, .8], [2.9, 4, .25, 1]]) for (const e of [-.62, .62]) { rut(d + e, a, from, to); f.lineWidth = .34 * K; f.strokeStyle = 'rgba(0,0,0,.42)'; f.setLineDash([]); f.stroke(); f.lineWidth = .3 * K; f.strokeStyle = 'rgba(0,0,0,.4)'; f.lineCap = 'butt'; f.setLineDash([4, 5]); f.stroke(); f.lineCap = 'round'; }
    f.setLineDash([]); f.strokeStyle = 'rgba(0,0,0,.8)'; f.lineWidth = .7 * K; for (const [x, z, s] of [[-39, -2.5, 1], [-14, -23.5, -1]]) for (let i = 0; i < 3; i++) { f.beginPath(); f.moveTo(X(x + i * .95), Z(z + i * .3)); f.bezierCurveTo(X(x + i * .95 - s), Z(z - 1.6), X(x + i + s * 1.4), Z(z - 2.8), X(x + i + .3), Z(z - 4.6 + i * .3)); f.stroke(); }
    c.drawImage(layer, 0, 0);
  }],
  // Paper flour bag, both big faces and the sides; its mouth is at the top
  diningbag: [1024, 512, (c, w, h) => {
    fill(c, '#ece2cb'); const r = random(19); for (let i = 0; i < 260; i++) { c.globalAlpha = .05; c.strokeStyle = i % 2 ? '#b79f74' : '#fffdf4'; c.lineWidth = 1 + r() * 3; const x = r() * w, y = r() * h, a = r() * 6.3, l = 14 + r() * 60; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); } c.globalAlpha = 1;
    fill(c, '#a83a2a', 0, 352, w, 96); fill(c, '#d9a63c', 0, 340, w, 7); fill(c, '#d9a63c', 0, 453, w, 7);
    for (const x of [256, 768]) {
      for (const s of [-1, 1]) { c.save(); c.translate(x + s * 26, 250); c.scale(s, 1); c.strokeStyle = '#b98a2e'; c.lineWidth = 5; c.beginPath(); c.moveTo(6, 78); c.quadraticCurveTo(96, 60, 128, -60); c.stroke(); for (let i = 0; i < 8; i++) { const t = .35 + i * .085, px = 12 * (1 - t) + 128 * t + 26 * Math.sin(t * 3), py = 78 - 138 * t * t; oval(c, px + 9, py, 15, 6.5, '#d9a63c', -.5); oval(c, px - 9, py - 4, 15, 6.5, '#c9942f', -2.4); } c.restore(); }
      serif(c, 'WINDY LANE', x, 200, 30, '#7d2a1e'); serif(c, 'Flour', x, 258, 72, '#7d2a1e', 'italic 700'); serif(c, 'PLAIN  WHITE', x, 402, 42, '#f7eed8'); small(c, 'STONE GROUND  \u00b7  1.5 KG', x, 484, 20, '#7d2a1e');
    }
    for (const x of [8, 512, 1016]) { small(c, 'STORE', x, 220, 20, '#8a6a48'); small(c, 'DRY', x, 246, 20, '#8a6a48'); }
    grain(c, .12); age(c, .06);
  }],
};

/** Things standing about: x, z, radius, height, and what they stand on if not the table. */
const STANDING: [number, number, number, number, number?][] = [
  [22, -28, 8.5, 30], [30.5, -24.9, 4, 10], // dinosaur and its head
  [-76, -25, 8.4, 3], [30, 69.6, 8, 3], // plates
  [-8, -41, 5.2, 11], [-2.6, -44.7, 2, 9], // mug and handle
  [-48.9, -39.5, 4.4, 22], [-43.1, -40.5, 4.4, 22], // cereal box
  [62, -22.5, 5.2, 20], [64.4, -12.4, 3, 6], [62.6, -8.9, 3, 6], // milk carton, tipped glass
  [-29, 2, 6, 10], [-22, 6, 6, 10], [-17, 12, 6, 10], // bag of flour
  [-112.4, -22.5, 4.4, 13], [-93.6, -22.5, 4.4, 13], // jars
  [48, -8.8, 3.9, 5], [48, 13.9, 3.9, 5], // tins under the bread
  [-112, 64, 3.2, 15], [-105, 67, 3.2, 15], [113, -65, 3.2, 15], // bottles
  [86, 27, 5, 9], [100, 69, 4.7, 9], // fruit
  [-112, -62, 3.9, 12], [-101, -70, 3.9, 6], [113, 31, 3.9, 12], [73.5, 28.4, 3.9, 6], [-10, 41, 3.9, 6], [24, 41, 3.9, 6], [-112, 14, 3.9, 12], // blocks
  [32.6, 41.6, 2.2, 1.1], [37.5, 41.4, .6, 1.2], [41.5, 41.2, .6, 1], [45.5, 41, .6, 1], [49.8, 40.8, .6, 1], [5.2, 41, 2.5, 3.6], // wooden spoon, lemon
  [-62.2, 15, 2.2, 6.7], [-66.6, 15, 1.7, .6], [-70, 15.1, .4, .9], [-74, 15.4, .4, .6], // egg cup, teaspoon
  [150, 31, 7.6, 14, -3], [140.5, 31, 2.4, 11, -3], [159, 31, 1.6, 11, -3], [162.4, 38, 2.9, 7, -3], [187, 58.5, 3.4, 7, -3], [186, 4, 5, 6, -3], // teapot, honey, sugar bowl, cup
];

export function layout(): Layout {
  const path = TRACK;
  const colliders = [...STANDING.map(([x, z, r, h, y = 0]) => cyl(x, z, r, y, y + h)), ...trackLayout(path).colliders];
  return { id: 'dining', sun: [1, .4, .3], windows: [{ wall: 230, y0: -12, y1: 112, z0: -92, z1: -4 }, { wall: 230, y0: -12, y1: 112, z0: 14, z1: 102 }],
    world: { kind: 'car', path, laps: 3, colliders, gates: [], movers: [{ id: 'chick', r: 2, h: 6, floor: .3, move: { k: 'slide', by: 'motor', a: [44, .3, 46.6], b: [44, .3, 61.4], time: 8, rest: .2, face: true, step: 1.5 } }], winds: [], bounds: { x: TABLE.x, y: 200, z: TABLE.z } } };
}
