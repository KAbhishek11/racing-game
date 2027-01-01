import { type Art, age, fill, grain, oval, poly, random, serif, small } from '../art';
import { Layout, type Window, box, cyl } from '../layout';
import { Path, PathDef } from '../path';
import { type Collider, swingTime } from '../racers';
import { ramp } from '../ramp';
import { trackLayout } from '../track';
import { VAN_ART } from './_van_art';
import { DASH, SEATS, TOPS, VAN, WINDOWS } from './_van';
import '../beside/cab';

type P3 = [number, number, number];
/** Heights: the dashboard, the carton of cones on the passenger seat, the lid of the cool box between the seats; the counters are at 0. */
const D = DASH.y + .1, C = -5 + .1, LID = -12 + .1, W = .1;
/** What stands in the cab to carry the road: middle x and z, width, height from y0, depth. The room script reads the same numbers from the colliders. */
export const CARTON = { x0: -86, x1: -27, z0: -174, z1: -142, y0: -31, y: -5 }, COOLBOX = { x0: -23.5, x1: 14, z0: -177, z1: -136, y0: -52, y: -12 };
/** The leap: off the wafer boxes on the counter, along this direction, over the shelf board that bridges the aisle, on to the price board. */
export const LIP = { x: 47, z: -62, y: 14, dx: -.482, dz: -.876, gap: 24 };

/** The price board that catches the cars: its height u units past the lip. */
export const BOARD = (u: number) => 7.2 - (u - LIP.gap) * .3;

/** Part of a circle round (x, z), from one angle to the other in degrees; 0 is +x, 90 is +z. */
const arc = (x: number, z: number, r: number, a: number, b: number, y: number, n = 5): P3[] => Array.from({ length: n }, (_, i) => { const t = (a + (b - a) * i / (n - 1)) * Math.PI / 180; return [x + r * Math.cos(t), y, z + r * Math.sin(t)]; });
const flat = (p: P3[]): [number, number][] => p.map(([x, , z]) => [x, z]);
/** Along the leap, u units past the lip. */
const leap = (u: number, y: number): P3 => [LIP.x + LIP.dx * u, y, LIP.z + LIP.dz * u];
const on = (u: number): [number, number] => [LIP.x + LIP.dx * u, LIP.z + LIP.dz * u];
/** Run-up from the hairpin by the hatch: up over the stacked wafer boxes, a little flatter at the lip. */
const RUN: P3[] = [[74, W, 4], [74, .7, -1.5], ...arc(29, -1.4, 45, -6, -23, 0, 3), ...[-38, -30, -22, -14].map(u => leap(u, 0)), leap(-7, 0), leap(0, 0)];
{ let s = 0; const all = RUN.map((p, i) => s += i ? Math.hypot(p[0] - RUN[i - 1][0], p[2] - RUN[i - 1][2]) : 0), l = all.at(-1)!, k = (LIP.y - W + .6) / (l - 5); RUN.forEach((p, i) => { const u = all[i], e = l - u; p[1] = W + (u < 10 ? k * u * u / 20 : k * (u - 5)) - (e < 10 ? .6 * (1 - e / 10) ** 2 : 0); }); }

/**
 * Along the windscreen and through the loop, over the road map and the carton of cones on the passenger seat, through the doorway to the worktop and round the melted ice cream,
 * over the aisle on a shelf board, along under the hatch and round the till, up the wafer boxes and off: back through the doorway in one leap, down the price board between the seats, under a charm on a string and over the log book behind the wheel.
 */
export const CAB: PathDef = {
  halfWidth: 5.2, bank: .05, banks: [{ from: [74, 6], to: [47, -62, LIP.y], bank: .012 }, { from: [-64, -231], to: [-80, -198], bank: 0 }, { from: [86, -209], to: [74, -235], bank: 0 },
    { from: [-66, -57], to: [-46, -71], bank: .034 }], // flatter where the road leaves the worktop: leaning more, its outer edge is a hump that cars should fly off
  grounds: [
    { ...DASH, y: DASH.y, kind: 'table' }, { x0: CARTON.x0, x1: -62, z0: CARTON.z0, z1: CARTON.z1, y: CARTON.y, kind: 'card' }, { ...COOLBOX, y: COOLBOX.y, kind: 'table' },
    { ...TOPS.worktop, y: 0, kind: 'metal' }, { ...TOPS.counter, y: 0, kind: 'stone' },
  ],
  points: [
    [42, D, -235], [28, D, -234.6], [14, D, -233.2], [2, D, -232], [-10, D, -231.2], [-22, D, -231], [-38, D, -231], [-50, D, -231], [-64, D, -231],
    ...arc(-76, -216, 15, -90, -200, D), ...arc(-76, -216, 15, -212, -225, D, 2), ...ramp(D, C, flat([[-83, 0, -201.8], [-79.2, 0, -197.6], ...arc(-98, -182.7, 24, -26, 0, 0, 3), [-74, 0, -176], [-74, 0, -169.4]])),
    [-74, C, -162], [-74, C, -153], ...ramp(C, W, [[-74, -145], [-74, -138], [-73.8, -131], [-73.6, -124], [-73.6, -116.5]]), [-74.4, W, -108], [-78, W, -97], [-84.4, W, -85], [-91, W, -73.5], [-96, W, -62],
    ...arc(-82, -48, 16, 180, 0, W, 7), [-66, W, -54], ...arc(-52, -57, 14, 180, 270, W, 4), [-40, 1, -71], [-20, 1, -71], [0, 1, -71], [20, 1, -71], [38, 1, -71],
    [52, 1, -71], [66, W, -71], [82, W, -71], ...arc(84, -55, 16, -75, 0, W, 4), [100, W, -44], [100, W, -28], [100, W, -10], [100, W, 4], [100.6, W, 18], [102.6, W, 32], [104.8, W, 46], [106, W, 60],
    // Far along the counter and round the till
    ...arc(82, 78, 24, 0, 180, W, 8), [58, W, 64], [58, W, 52], [59.4, W, 41], [64, W, 29], [70, W, 17],
    ...RUN, leap(8, 12.6), leap(16, 10), ...[24, 32, 42, 52, 62, 72, 80].map(u => leap(u, BOARD(u))), leap(88, LID + .5), leap(94, LID), leap(102, LID), leap(116, LID), leap(128, LID), leap(138, LID),
    ...arc(-8.5, -194, 15, 151.2, 270, D, 6), [2, D, -209], ...ramp(D, D + 5, [[12, -209], [19, -209], [26, -209], [33, -209], [40, -209]]), [49, D + 5, -209], ...ramp(D + 5, D, [[58, -209], [65, -209], [72, -209], [79, -209], [85, -209]]),
    ...arc(86, -222, 13, 80, -90, D, 6), [74, D, -235], [58, D, -235],
  ],
  loop: { x: -30, z: -231, radius: 8.5, shift: 13 },
  pads: [[32, -234.7, 0], [-74, -128, 0], [58, 58, 0]],
  // tools/blender/room_cab.py models these objects by id.
  surfaces: [
    { id: 'mat', kind: 'felt', from: [72, -235], to: [12, -233], y: D }, { id: 'dash', kind: 'table', from: [-70, -231], to: [-84, -203], y: D, slope: true },
    { id: 'map', kind: 'card', from: [-83, -201.8], to: [-74, -172], y: C, slope: true, rail: true }, { id: 'carton', kind: 'card', from: [-74, -170.6], to: [-74, -144.6], y: C, slope: true }, { id: 'flap', kind: 'card', from: [-74, -143], to: [-73.6, -118], y: C, slope: true, rail: true },
    { id: 'steel', kind: 'metal', from: [-75, -106], to: [-66, -57], y: .06 }, { id: 'plank', kind: 'wood', from: [-44, -71], to: [50, -71], y: 1, rail: true }, { id: 'counter', kind: 'stone', from: [100, -50], to: [104, 40], y: .04 },
    { id: 'logbook', kind: 'book', from: [41, -209], to: [57, -209], y: D + 5, slope: true }, { id: 'bend', kind: 'table', from: [89, -209.4], to: [76, -235], y: D },
    { id: 'ramp', kind: 'metal', from: on(-43), to: on(-1.5), y: 5, slope: true, rail: true }, { id: 'board', kind: 'wood', from: on(25), to: on(85), y: 0, slope: true, rail: true }, { id: 'lid', kind: 'table', from: on(90), to: on(125), y: LID, slope: true },
  ],
  narrows: [{ id: 'plank', from: [-40, -71], to: [46, -71], halfWidth: 4 }],
  patches: [
    { kind: 'crumbs', at: [-74, -157], d: 1.6, w: 3, len: 14, say: 'Wafer crumbs!' }, { kind: 'milk', at: [-94, -67], d: -1.6, w: 3.2, len: 15, say: 'Melted ice cream!' },
    { kind: 'honey', at: [100, -17], d: 2, w: 2.6, len: 9, say: 'Toffee sauce!' }, { kind: 'ice', at: on(116), d: 2.2, w: 2.5, len: 15 },
  ],
  hops: [{ at: [100, -41], d: -2.6, w: 2.2, power: .9 }],
  gap: { from: [LIP.x, LIP.z, LIP.y], to: on(LIP.gap) },
};

/** Things standing about: x, z, radius, height from the top they stand on. tools/blender/room_cab.py models each one at the same spot. */
export const ON_DASH: [number, number, number, number][] = [
  [28, -221.6, 5.2, 9], [66, -222, 3.6, 10], // nodding dog, paper cup
  [-48, -208, 5, 8], [-61, -211, 3.2, 3], [-99, -239, 4.6, 5], [101, -240, 3.2, 7], // snow globe, tin of mints, parcel tape, lip balm
], ON_WORKTOP: [number, number, number, number][] = [
  [-60, -96, 8.6, 15], [-82, -48, 7, 11], [-109, -90, 4.4, 24], [-108, -106, 4.4, 20], // ice cream tub, scoops in their water pot, cones in a stack
], ON_COUNTER: [number, number, number, number][] = [
  [87, -20, 3.2, 17], [87, -31, 3.2, 17], [87, -43, 5, 11], [58, -14, 4.6, 12], [57, -92, 6.4, 13], [101, -100, 7, 15], // sauce bottles, cone holder, sprinkles, jar of flakes, tub
  [74, 57, 7.5, 24], [90, 57, 7.5, 24], [74, 71, 7.5, 32], [90, 71, 7.5, 32], [85, 27, 7, 13], // till, napkins
];
/** The charm hangs from the mirror: where it is tied, and how far down its weight is. The dog's head rocks on its neck. */
const HOOK: P3 = [6, 66, -204], CORD = 71, NECK: P3 = [28, DASH.y + 6.1, -220];
/** Late sun from ahead and to the right, in through the windscreen: what leaves past the nose's side counts as window too. */
const SUN: [number, number, number] = [1, .55, -1.05], LIGHT: Window[] = [{ wall: VAN.x, y0: 6, y1: 130, z0: -420, z1: VAN.nose }, WINDOWS[1], WINDOWS[0]];

export function layout(): Layout {
  const path = new Path(CAB), on = (list: [number, number, number, number][], y: number) => list.map(([x, z, r, h]) => cyl(x, z, r, y, y + h)), b = (c: typeof CARTON) => box((c.x0 + c.x1) / 2, c.y0, (c.z0 + c.z1) / 2, c.x1 - c.x0, c.y - c.y0 - .1, c.z1 - c.z0);
  const colliders: Collider[] = [...on(ON_DASH, DASH.y), ...on(ON_WORKTOP, 0), ...on(ON_COUNTER, 0), b(CARTON), b(COOLBOX), box(SEATS[0].x, -45, SEATS[0].z + 20, SEATS[0].w * 2, SEATS[0].top + 45, 10), ...trackLayout(path).colliders];
  return { id: 'cab', sun: SUN, windows: LIGHT, world: { kind: 'car', path, laps: 3, colliders, gates: [], movers: [
    { id: 'charm', r: 2.2, h: 6, tip: [0, -CORD - 3.4, 0], move: { k: 'swing', at: HOOK, angle: .1, time: +swingTime(CORD, .1).toFixed(2), axis: 'x' } },
    { id: 'nodder', r: 0, h: 0, move: { k: 'swing', at: NECK, angle: .16, time: +swingTime(2.4, .16).toFixed(2), axis: 'x' } },
  ], winds: [], bounds: { x: 115, y: 200, z: 255 } } };
}

/** A road drawn on a map: dark edge, then its colour. */
const lane = (c: CanvasRenderingContext2D, p: number[], w: number, col: string, edge = '#8a7a62') => { c.lineJoin = c.lineCap = 'round'; for (const [k, l] of [[edge, w + 3], [col, w]] as const) { c.strokeStyle = k; c.lineWidth = l; c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length - 2; i += 2) c.quadraticCurveTo(p[i], p[i + 1], (p[i] + p[i + 2]) / 2, (p[i + 1] + p[i + 3]) / 2); c.lineTo(p.at(-2)!, p.at(-1)!); c.stroke(); } };
/** Chalk: the letters twice, a little apart, with grain over them later. */
const chalk = (c: CanvasRenderingContext2D, t: string, x: number, y: number, size: number, col: string, align: CanvasTextAlign = 'center') => { for (const o of [0, 1.6]) { c.globalAlpha = o ? .45 : .85; serif(c, t, x + o, y + o, size, col, 'italic 700', align); } c.globalAlpha = 1; };
export const ART: Record<string, Art> = { ...VAN_ART,
  // This race looks straight into the evening: the same sky, darker, so that its clouds and hills are not lost in the light.
  sky_cab: [VAN_ART.sky_cab[0], VAN_ART.sky_cab[1], (c, w, h) => { VAN_ART.sky_cab[2](c, w, h); c.globalCompositeOperation = 'multiply'; fill(c, '#a39c9e'); c.globalCompositeOperation = 'source-over'; }],
  // The round on a road map, with today's stops marked in red pencil. Its foot is where the cars drive on.
  cab_map: [384, 1536, (c, w, h) => {
    fill(c, '#d9d3b0'); const r = random(17); for (const [x, y, a, b, k] of [[60, 260, 120, 150, '#c3d8a0'], [330, 620, 130, 190, '#c3d8a0'], [40, 980, 110, 160, '#b7d096'], [350, 1330, 140, 130, '#c3d8a0'], [250, 120, 70, 60, '#b7d096']] as const) oval(c, x, y, a, b, k, .3);
    lane(c, [0, 470, 90, 520, 170, 470, 260, 560, 300, 700, 240, 830, 300, 960, 384, 990], 17, '#8fc3dd', '#6fa6c4'); poly(c, [384, 0, 384, 330, 330, 300, 300, 210, 330, 90, 310, 0], '#8fc3dd'); for (let i = 0; i < 60; i++) fill(c, '#d3c7ab', 20 + r() * 340, 40 + r() * 1460, 5 + r() * 7, 5 + r() * 6);
    for (const p of [[0, 700, 90, 690, 170, 760, 384, 720], [60, 1536, 70, 1300, 20, 1160, 0, 1120], [384, 1180, 260, 1150, 170, 1210, 0, 1330], [120, 0, 80, 130, 130, 300, 0, 380]]) lane(c, p, 6, '#ffffff', '#a99c86');
    lane(c, [250, 1536, 230, 1380, 150, 1250, 190, 1060, 110, 900, 190, 720, 150, 520, 230, 330, 190, 160, 230, 0], 17, '#f2b733'); lane(c, [384, 420, 260, 400, 170, 440, 0, 610], 12, '#d9604c');
    const town = (x: number, y: number, t: string, n: number) => { oval(c, x, y, n * .42, n * .42, '#6b5a4a'); oval(c, x, y, n * .26, n * .26, '#fff7e2'); serif(c, t, x + n * .7, y + n * .3, n, '#3a322b', '700', 'left'); };
    town(150, 1240, 'Cone Hill', 34); town(112, 905, 'Little Dripping', 36); town(155, 535, 'Sprinkle Green', 32); town(196, 168, 'Wafer Bay', 36); town(24, 700, 'Flake', 24);
    c.strokeStyle = 'rgba(70,110,150,.35)'; c.lineWidth = 1.5; for (let i = 1; i < 8; i++) { c.beginPath(); c.moveTo(0, i * 192); c.lineTo(w, i * 192); c.stroke(); } for (const x of [128, 256]) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
    c.strokeStyle = '#c8322b'; c.lineWidth = 6; for (const [x, y] of [[150, 1240], [112, 905], [155, 535], [196, 168]]) { c.beginPath(); c.ellipse(x, y, 34, 28, .3, .3, 6.7); c.stroke(); }
    for (let i = 1; i < 6; i++) { const y = i * 256, g = c.createLinearGradient(0, y - 26, 0, y + 26); g.addColorStop(0, 'rgba(60,40,20,0)'); g.addColorStop(.48, i % 2 ? 'rgba(60,40,20,.28)' : 'rgba(255,255,255,.4)'); g.addColorStop(.52, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, y - 26, w, 52); }
    age(c); grain(c, .12);
  }],
  // Yesterday's prices in chalk, read by whoever comes down the board.
  cab_board: [384, 2048, (c, w, h) => {
    fill(c, '#2c3a36'); const r = random(29); c.globalAlpha = .05; for (let i = 0; i < 60; i++) oval(c, r() * w, r() * h, 40 + r() * 120, 12 + r() * 40, '#ffffff', r() * 3); c.globalAlpha = 1;
    const rows: [string, string, string][] = [['Plain cone', '1.20', '#fbf3df'], ['With a flake', '1.60', '#ffd98a'], ['Mint chip', '1.80', '#a9e0c2'], ['Two scoops', '2.10', '#f7b3c6'], ['Sundae', '2.90', '#fbf3df'], ['Ice lolly', '0.90', '#a9d4ef']];
    chalk(c, "TODAY'S", w / 2, 130, 74, '#fbf3df'); chalk(c, 'ICES', w / 2, 236, 104, '#ffb0c8'); fill(c, '#e9dfc8', 60, 270, w - 120, 5);
    rows.forEach(([a, b, k], i) => { const y = 400 + i * 268; chalk(c, a, w / 2, y, 56, k); chalk(c, b, w / 2, y + 84, 82, k); c.strokeStyle = 'rgba(240,232,210,.5)'; c.lineWidth = 4; c.setLineDash([3, 13]); c.beginPath(); c.moveTo(46, y + 124); c.lineTo(w - 46, y + 124); c.stroke(); c.setLineDash([]); });
    grain(c, .3); c.globalAlpha = .12; for (let i = 0; i < 40; i++) { c.strokeStyle = '#ffffff'; c.lineWidth = 1 + r() * 2; const x = r() * w, y = r() * h; c.beginPath(); c.moveTo(x, y); c.lineTo(x + r() * 60 - 30, y + 60 + r() * 200); c.stroke(); } c.globalAlpha = 1;
  }],
  // The book in which every litre and every mile is written down
  cab_log: [480, 384, (c, w, h) => {
    fill(c, '#a8433a'); c.strokeStyle = '#e9c98a'; c.lineWidth = 5; c.strokeRect(26, 26, w - 52, h - 52); c.lineWidth = 2; c.strokeRect(38, 38, w - 76, h - 76); fill(c, '#f3e6c8', 90, 80, w - 180, 150); small(c, 'LOG BOOK', w / 2, 126, 50, '#3a2a22'); fill(c, '#b99f78', 120, 160, w - 240, 3); serif(c, 'miles & scoops', w / 2, 204, 34, '#7a3b30', 'italic 700'); small(c, 'VAN No. 7', w / 2, 290, 34, '#e9c98a');
    oval(c, 380, 300, 40, 38, 'rgba(60,20,12,.18)'); oval(c, 380, 300, 33, 31, '#a8433a'); age(c, .12); grain(c, .16);
  }],
};
