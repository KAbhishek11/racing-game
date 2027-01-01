import { type Art, type Ctx, age, fill, grain, hill, oval, poly, random, serif, small } from '../art';
import { Layout, cyl } from '../layout';
import { Path, PathDef } from '../path';
import { Collider, Mover } from '../racers';
import { ramp } from '../ramp';
import { trackLayout } from '../track';
import '../beside/pool';

/** Playing surface half size, top of the rail, and how far the rail reaches past the felt (cushion, then hardwood). */
export const FELT = { x: 125, z: 65 }, RAIL = { y: 4.6, cushion: 5, out: 23 };
const R = RAIL.y, BRIDGE = 6.6, F0 = .04, MATS = 1.5;
/** Points of a round bend: middle, radius, start and end angle in degrees (0 is +x, 90 is +z). */
const arc = (x: number, z: number, r: number, a0: number, a1: number, y: number) => { const n = Math.ceil(Math.abs(a1 - a0) / 30); return Array.from({ length: n + 1 }, (_, i): [number, number, number] => { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; return [x + Math.cos(a) * r, y, z + Math.sin(a) * r]; }); };

/**
 * The jump over the side pocket, dead straight: x and height. A hollow, a straight kicker at about 14 degrees, then thin air, and a long landing that falls away
 * under the flight. Even without the launcher anybody clears it; at full boost one comes down before the landing runs out.
 */
const JUMP = -74.5, KICK: [number, number][] = [[-24, R], [-20, 4.87], [-16, 5.62], [-12, 6.62], [-8, 7.62], [-5, 8.32], [0, 8.1], [4, 6.95], [8, 6.6], [14, 6.27], [22, 5.83], [34, 5.17], [44, 4.72], [52, R]];
/** One lap: felt, ramp, west rail, past a corner pocket, jump the side pocket, east rail, cue bridge, round the loose balls at the far end, back through the rack, under the bridge twice. */
export const POOL: PathDef = {
  halfWidth: 5.6, bank: 0, base: 'felt', grounds: [{ x0: -FELT.x, x1: FELT.x, z0: -FELT.z, z1: FELT.z, y: 0, kind: 'felt' }],
  points: [
    [62, F0, 46], [36, F0, 46], [8, F0, 42.5], [-20, F0, 45.5], [-50, F0, 46.5], [-76, F0, 46], ...ramp(F0, R, [[-85, 45.8], [-91, 45.7], [-97, 45.6], [-103, 45.5], [-109, 45.5], [-115, 45.5]]), ...arc(-119, 26, 19.5, 90, 180, R),
    [-138.5, R, -5], [-138.5, R, -34], ...arc(-125.5, -65.5, 13, 180, 270, R),
    [-104, R, -78.5], [-84, R, -78.3], [-66, R, -76.8], [-50, R, -75], [-38, R, JUMP], [-30, R, JUMP], ...KICK.map(([x, y]): [number, number, number] => [x, y, JUMP]),
    [66, R, -75], [82, R, -76.8], [98, R, -78.4], [110, R, -78.5], ...arc(125.5, -65.5, 13, 270, 360, R), [138.5, R, -46], ...arc(123.5, -28, 15, 0, 90, R).slice(0, -1),
    ...ramp(R, BRIDGE, [[123.5, -13], [118, -13], [112, -13], [105, -13]]), [98, BRIDGE, -13], [80, BRIDGE, -13], [56, BRIDGE, -13], [46, BRIDGE, -13], ...ramp(BRIDGE, F0, [[39, -13], [34, -13], [29, -13], [24, -13], [19, -13], [14, -13], [9, -13], [4, -13]]), [-14, F0, -13.2], [-26, F0, -13.2], ...arc(-36, -27.7, 14.5, 90, 180, F0), ...arc(-66, -33, 15.5, 0, -90, F0), [-79, F0, -48.5], ...arc(-92, -32.5, 16, 270, 180, F0), [-108, F0, -17], ...arc(-90.5, -2, 17.5, 180, 90, F0), [-74, F0, 15.5], [-56, F0, 15.4],
    ...ramp(F0, MATS, [[-41, 15.4], [-36.5, 15.4], [-32, 15.4], [-27.5, 15.4], [-23, 15.4]]), [-17, MATS, 15.4], [-11, MATS, 15.4], [-5, MATS, 15.4], ...ramp(MATS, F0, [[1, 15.4], [6, 15.4], [10.5, 15.4], [15, 15.3]]), [21, F0, 15.2], ...arc(28, 1.2, 14, 90, 0, F0).slice(1), [42, F0, -14], ...arc(56.5, -29.5, 14.5, 180, 270, F0),
    [72, F0, -44], ...arc(87.5, -29.5, 14.5, 270, 360, F0), [102, F0, -8], [102, F0, 12], ...arc(85.5, 29.5, 16.5, 0, 90, F0),
  ],
  gap: { from: [-7.6, JUMP], to: [7.8, JUMP] },
  pads: [[-40, JUMP, 0], [28, 45, 2.7], [70, -13, 0, BRIDGE], [-108, -24, 2.6], [102, 8, -2.6]],
  narrows: [
    { id: 'rail', from: [-120, 45.4], to: [122, -13.8], halfWidth: 4.5 },
    { id: 'cues', from: [112, -13, BRIDGE], to: [20, -13, 3.4], halfWidth: 3.5 },
  ],
  surfaces: [
    { id: 'slate', kind: 'stone', from: [-36, 46.3], to: [-62, 47], y: .9 },
    { id: 'west rail', kind: 'wood', from: [-121, 45.4], to: [-37, JUMP], y: R, rail: true, slope: true },
    { id: 'kicker', kind: 'wood', from: [-35, JUMP], to: [-8.8, JUMP], y: R, rail: true, slope: true }, { id: 'landing', kind: 'wood', from: [8.8, JUMP], to: [62, JUMP], y: R, rail: true, slope: true },
    { id: 'east rail', kind: 'wood', from: [64, JUMP], to: [129, -16], y: R, rail: true, slope: true },
    { id: 'cues', kind: 'wood', from: [105, -13], to: [39, -13], y: BRIDGE, rail: true, slope: true },
    { id: 'beermats', kind: 'card', from: [-22, 15.4], to: [0, 15.5], y: 1.5, slope: true },
    { id: 'towel', kind: 'cloth', from: [56, -43], to: [86, -43.2], y: .22 },
  ],
  patches: [
    { kind: 'flour', at: [2, 43], d: 1.6, w: 3.6, len: 15, say: 'Sand!' }, // sand off somebody's feet
    { kind: 'crumbs', at: [-138.5, -26], d: -1, w: 3, len: 15 }, { kind: 'ice', at: [86, -77.2], d: 1.7, w: 2.3, len: 13 },
    { kind: 'crumbs', at: [-79, -48.5], d: -2, w: 3, len: 11 }, { kind: 'ice', at: [74, -44], d: -2.4, w: 2.6, len: 10 }, { kind: 'crumbs', at: [102, 24], d: 2, w: 3, len: 11 },
  ],
  hops: [{ at: [22, 44.3], d: -2.6, w: 2.3 }, { at: [-138.5, 14], d: 1.6, w: 2.3, power: .8 }, { at: [-76, 15.5], d: -2.6, w: 2.3 }],
};

/** Pool balls lying still: x, z, number. */
export const BALLS: [number, number, number][] = [
  [-87, 0, 1], [-96, -14, 2], [-73, -24, 3], [-64, 27, 4], [-108, 24, 5], [-46, -51, 6], [-86, -35, 7], [-20, -46, 8], [4, -34, 9], [22, -52, 10], [61, 29, 13], [82, -27, 14], [-6.6, 30, 15], [-15.4, 29.6, 1], [-15.4, .9, 10], [-6.6, 1.2, 6], [116, -56, 11], [28, -27, 2], [118, 50, 3],
];
/** Other things on the felt: x, z, radius, height. */
const PROPS: [number, number, number, number][] = [
  [-11, 1.8, 1.6, 8], [-11, 29, 1.6, 8], // the rack, stood on edge across the road
  [54, 59, 3.4, 9], [64.5, -57, 3.3, 6.4], [70.5, -57, 3.3, 6.4], [72, 11, 5, 4.4], // a beaker, another tipped over, a bag of crisps
  [-96, 59.5, 2, 2.4], [16, 31, 1.7, 2.3], [-64, -14, 1.7, 2.3], [86, 24, 1.7, 2.3], // chalk
];
/** Trestles under the cue bridge and blocks under the ramps. */
const FEET: [number, number][] = [[118, -13], [88, -13], [58, -13], [30, -13], [-109, 45.6], [-117, 45]];
/** Rubber doorstops lying on the felt, which send the rolling balls back: middle of the thick part. */
const STOPS: [number, number][] = [[-30, 27], [24, 0], [60, 0], [83, 11]];

/** Rolls from the toe of one doorstop, or a cushion, to the next: see tools/blender/room_pool.py for the four wedges. */
const roll = (id: string, a: [number, number], b: [number, number], time: number, slope: [number, number], phase = 0): Mover => ({ id, r: 2.9, h: 5.72, phase, move: { k: 'slide', by: 'roll', ball: 2.86, a: [a[0], 0, a[1]], b: [b[0], 0, b[1]], time, slope } });

export function layout(): Layout {
  const path = new Path(POOL);
  const colliders: Collider[] = [...BALLS.map(([x, z]) => cyl(x, z, 2.86, 0, 5.72)), ...PROPS.map(([x, z, r, h]) => cyl(x, z, r, 0, h)), ...FEET.map(([x, z]) => cyl(x, z, 1.6, 0, 3.6, true)), ...STOPS.map(([x, z]) => cyl(x, z, 2.4, 0, 3)), ...trackLayout(path).colliders];
  return { id: 'pool', sun: [-1, .36, -.2], windows: [{ wall: -245, y0: -70, y1: 104, z0: -132, z1: -16 }, { wall: -245, y0: -70, y1: 104, z0: 4, z1: 120 }],
    world: { kind: 'car', path, laps: 3, colliders, gates: [], winds: [], bounds: { x: FELT.x + RAIL.out, y: 200, z: FELT.z + RAIL.out },
      movers: [roll('cue_ball', [-30, 36.4], [-30, 62.1], 13, [.25, 0]), roll('red_ball', [33.4, 0], [50.6, 0], 11, [.25, .25], .3), roll('blue_ball', [92.4, 11], [122.1, 11], 15, [.25, 0], .6)] } };
}

// ---------------------------------------------------------------- printed and chalked things
/** Chalk: a few thin passes that miss each other, on top of old wiped marks. */
function chalk(c: Ctx, t: string, x: number, y: number, size: number, col = '#eef0ea') { c.save(); for (let i = 0; i < 3; i++) { c.globalAlpha = .42; serif(c, t, x + i * 1.3 - 1, y + (i % 2) * 1.6, size, col, 'italic 400'); } c.restore(); }
function wiped(c: Ctx, w: number, h: number, seed: number) {
  fill(c, '#2b3234'); const r = random(seed); c.save(); c.lineCap = 'round'; for (let i = 0; i < 46; i++) { const x = r() * w, y = r() * h, l = 60 + r() * 240, a = r() * .6 - .3; c.globalAlpha = .02 + r() * .035; c.strokeStyle = '#eef3ee'; c.lineWidth = 16 + r() * 46; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + l * .5, y + l * a, x + l, y + l * a * .4); c.stroke(); }
  c.restore(); grain(c, .1);
}
/** Five-bar gate of chalk strokes. */
function tally(c: Ctx, n: number, x: number, y: number, s: number) { c.save(); c.strokeStyle = '#eef0ea'; c.lineCap = 'round'; c.lineWidth = s * .1; c.globalAlpha = .86; for (let i = 0; i < n; i++) { const g = Math.floor(i / 5), k = i % 5, u = x + g * s * 1.35; c.beginPath(); if (k < 4) { c.moveTo(u + k * s * .24, y - s); c.lineTo(u + k * s * .24 + (i % 3) * 2, y); } else { c.moveTo(u - s * .16, y - s * .2); c.lineTo(u + s * .9, y - s * .82); } c.stroke(); } c.restore(); }
/** Sun going down over the bay, soft as seen past the focus of the camera. */
function bay(c: Ctx, w: number, h: number) {
  const n = h * .56, g = c.createLinearGradient(0, 0, 0, n); g.addColorStop(0, '#7fb0d2'); g.addColorStop(.45, '#c9d6d4'); g.addColorStop(.78, '#f6d6a6'); g.addColorStop(1, '#ffc27c'); c.fillStyle = g; c.fillRect(0, 0, w, n + 2);
  const q = c.createLinearGradient(0, n, 0, h); q.addColorStop(0, '#d9a878'); q.addColorStop(.12, '#7fa3a8'); q.addColorStop(.55, '#3f7c8c'); q.addColorStop(1, '#2f6675'); c.fillStyle = q; c.fillRect(0, n, w, h - n);
  const r = random(17), sun = w * .62; c.save(); c.filter = 'blur(6px)'; const s = c.createRadialGradient(sun, n * .62, 4, sun, n * .62, h * .5); s.addColorStop(0, 'rgba(255,250,225,1)'); s.addColorStop(.12, 'rgba(255,236,180,.9)'); s.addColorStop(1, 'rgba(255,200,120,0)'); c.fillStyle = s; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 26; i++) { c.globalAlpha = .25; oval(c, r() * w, n * (.12 + r() * .6), 30 + r() * 110, 4 + r() * 9, i % 3 ? '#fff0d8' : '#eab996', -.04); }
  c.globalAlpha = .95; poly(c, [0, n + 2, 0, n * .80, w * .06, n * .74, w * .14, n * .82, w * .22, n * .86, w * .30, n * .96, w * .36, n + 2], '#7d8f86'); poly(c, [w, n + 2, w, n * .9, w * .93, n * .88, w * .86, n * .95, w * .8, n + 2], '#a5a294');
  c.globalAlpha = .55; for (let i = 0; i < 150; i++) { const t = r(), y = n + 3 + t * t * (h - n), x = sun + (r() - .5) * (40 + t * 260); oval(c, x, y, 6 + t * 40, 1 + t * 2.6, '#ffe3b0'); }
  c.globalAlpha = .25; for (let i = 0; i < 90; i++) { const t = r(); oval(c, r() * w, n + 4 + t * (h - n), 14 + t * 60, 1 + t * 2, i % 2 ? '#a9cdd0' : '#24505f'); }
  c.restore(); for (const [x, y, k] of [[.2, .66, 1], [.42, .7, .7]]) { c.globalAlpha = .9; poly(c, [w * x, n + 6, w * x, n * y, w * x + 26 * k, n + 2], '#fff6e4'); poly(c, [w * x - 3, n + 4, w * x - 3, n * (y + .06), w * x - 18 * k, n + 2], '#f3dcc0'); poly(c, [w * x - 20 * k, n + 5, w * x + 26 * k, n + 5, w * x + 18 * k, n + 12 * k + 3, w * x - 14 * k, n + 12 * k + 3], '#6b3f2c'); } c.globalAlpha = 1;
}
const SUITS = ['♥', '♠', '♦', '♣'], PIPS: Record<number, [number, number][]> = { 2: [[.5, .22], [.5, .78]], 3: [[.5, .2], [.5, .5], [.5, .8]], 5: [[.3, .22], [.7, .22], [.5, .5], [.3, .78], [.7, .78]], 6: [[.3, .22], [.7, .22], [.3, .5], [.7, .5], [.3, .78], [.7, .78]], 9: [[.3, .18], [.7, .18], [.3, .39], [.7, .39], [.5, .5], [.3, .61], [.7, .61], [.3, .82], [.7, .82]] };

export const ART: Record<string, Art> = {
  sky_pool: [1024, 512, bay],
  score: [1024, 602, (c, w, h) => {
    wiped(c, w, h, 5); chalk(c, 'Best of the summer', w / 2, 92, 72); c.globalAlpha = .7; fill(c, '#eef0ea', 180, 114, 664, 3); c.globalAlpha = 1;
    [['Nan', 13], ['Theo', 9], ['Mum', 11], ['Bea', 17], ['the dog', 1]].forEach(([t, n], i) => { const y = 196 + i * 82; chalk(c, t as string, 230, y, 62, i === 3 ? '#f6d58a' : '#eef0ea'); tally(c, n as number, 430, y, 50); });
  }],
  tally: [1024, 425, (c, w, h) => {
    wiped(c, w, h, 9); c.save(); c.translate(560, h / 2); c.rotate(Math.PI / 2); chalk(c, 'this way!', 0, 10, 92); c.restore(); c.save(); c.strokeStyle = '#eef0ea'; c.lineCap = c.lineJoin = 'round'; c.globalAlpha = .8; c.lineWidth = 15;
    for (const x of [130, 700, 830]) { c.beginPath(); c.moveTo(x, 96); c.lineTo(x + 84, h / 2); c.lineTo(x, h - 96); c.stroke(); } c.restore();
  }],
  mats: [1024, 512, (c, _w, h) => {
    fill(c, '#e8d9b4'); for (const [x, a, b, t, u] of [[0, '#c9472f', '#f3e3bd', 'GINGER', 'FIZZ'], [512, '#24606f', '#f3e3bd', 'LOW TIDE', 'LEMONADE']] as const) {
      c.save(); c.beginPath(); c.rect(x, 0, 512, h); c.clip(); oval(c, x + 256, 256, 236, 236, a); oval(c, x + 256, 256, 212, 212, b); oval(c, x + 256, 256, 200, 200, a); for (let i = 0; i < 24; i++) { const q = i / 24 * Math.PI * 2; poly(c, [x + 256, 256, x + 256 + Math.cos(q) * 196, 256 + Math.sin(q) * 196, x + 256 + Math.cos(q + .12) * 196, 256 + Math.sin(q + .12) * 196], i % 2 ? 'rgba(255,240,200,.22)' : 'rgba(255,240,200,.12)'); }
      c.save(); c.translate(x + 256, 256); c.rotate(x ? .3 : -.2); fill(c, b, -214, -74, 428, 148); serif(c, t, 0, -8, 66, a); serif(c, u, 0, 54, 56, a, 'italic 700'); c.restore(); c.strokeStyle = 'rgba(110,66,26,.3)'; c.lineWidth = 9; c.beginPath(); c.arc(x + 300, 226, 150, .4, 5.4); c.stroke(); c.restore();
    } grain(c, .16);
  }],
  balls: [1024, 1024, c => { fill(c, '#f4efe2'); for (let i = 0; i < 16; i++) { const x = (i % 4) * 256 + 128, y = (i >> 2) * 256 + 128; small(c, String(i % 15 + 1), x, y + 8, 158, '#1b1a1c'); if (i === 5 || i === 8) fill(c, '#1b1a1c', x - 40, y + 72, 80, 10); } }],
  cards: [1024, 716, c => {
    fill(c, '#f7f3e8'); [[5, 0], [9, 1], [0, 2], [3, 3], [6, 0], [2, 1], [9, 2], [5, 3]].forEach(([n, s], i) => {
      const x = (i % 4) * 256, y = (i >> 2) * 358, col = s % 2 ? '#1d1c22' : '#b8281f', mark = (u: number, v: number, z: number) => { c.save(); c.translate(x + u * 256, y + v * 358); if (v > .5) c.rotate(Math.PI); c.font = `${z}px serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(SUITS[s], 0, 0); c.restore(); };
      c.strokeStyle = '#cfc6b2'; c.lineWidth = 3; c.strokeRect(x + 5, y + 5, 246, 348); for (const k of [0, 1]) { c.save(); c.translate(x + (k ? 226 : 30), y + (k ? 318 : 40)); if (k) c.rotate(Math.PI); serif(c, n ? String(n) : 'A', 0, 12, 44, col); c.restore(); mark(k ? .885 : .115, k ? .78 : .22, 34); }
      if (n) for (const [u, v] of PIPS[n]) mark(u, v, 58); else mark(.5, .5, 150);
    }); grain(c, .06);
  }],
  regatta: [724, 1024, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, 640); g.addColorStop(0, '#2d6c8c'); g.addColorStop(1, '#f3c98c'); fill(c, '#f3c98c'); c.fillStyle = g; c.fillRect(0, 0, w, 640); oval(c, 510, 420, 96, 96, '#f8e2ac'); hill(c, x => 610 - 40 * Math.sin(x * .006 + .5), '#7f9c94', ['#8fada2', '#6d8c86'], 3, w, 700);
    fill(c, '#1f5a73', 0, 650, w, h); const r = random(3); for (let i = 0; i < 120; i++) { c.globalAlpha = .35; oval(c, r() * w, 660 + r() * 240, 20 + r() * 70, 2 + r() * 3, i % 3 ? '#3f8198' : '#f1dcb0'); } c.globalAlpha = 1;
    for (const [x, y, k, a, b] of [[560, 690, .55, '#f6ecd2', '#d9573d'], [180, 720, .7, '#e9b13e', '#f6ecd2'], [360, 800, 1.35, '#f6ecd2', '#c8432f']] as const) { c.save(); c.translate(x, y); c.scale(k, k); poly(c, [4, -20, 4, -330, 150, -30], a); poly(c, [-6, -24, -6, -300, -110, -34], b); fill(c, '#4a2a1a', -3, -340, 6, 330); poly(c, [-120, -14, 160, -14, 122, 26, -88, 26], '#7a3b22'); poly(c, [-120, -14, 160, -14, 154, -4, -116, -4], '#f6ecd2'); c.restore(); }
    serif(c, 'Gull Bay', w / 2, 128, 128, '#f6ecd2', 'italic 700'); small(c, 'HOUSE REGATTA', w / 2, 190, 48, '#f6ecd2'); fill(c, '#f6ecd2', 0, 930, w, 94); small(c, 'ALL WEEK, FROM THE JETTY', w / 2, 980, 36, '#1f5a73'); grain(c, .16); age(c);
  }],
  tides: [750, 1024, (c, w, h) => {
    fill(c, '#ece3cb'); serif(c, 'Tides & Moons', w / 2, 100, 78, '#26475c'); fill(c, '#26475c', 60, 128, w - 120, 4);
    for (let i = 0; i < 8; i++) { const x = 90 + i * 81, k = Math.cos(i / 8 * Math.PI * 2); oval(c, x, 200, 28, 28, '#26475c'); c.save(); c.beginPath(); c.arc(x, 200, 25, 0, 7); c.clip(); oval(c, x + (i < 4 ? -1 : 1) * (1 + k) * 26, 200, 27, 27, '#f3e6bd'); c.restore(); }
    for (let j = 0; j < 4; j++) { const y = 340 + j * 160; c.strokeStyle = 'rgba(38,71,92,.35)'; c.lineWidth = 2; for (let i = 0; i <= 14; i++) { c.beginPath(); c.moveTo(60 + i * 45, y - 60); c.lineTo(60 + i * 45, y + 60); c.stroke(); } const p = [60, y + 60]; for (let x = 0; x <= 630; x += 6) p.push(60 + x, y - Math.sin(x * .07 + j) * (24 + 20 * Math.sin(x * .008 + j * 1.4))); p.push(690, y + 60); c.globalAlpha = .75; poly(c, p, j % 2 ? '#5f9aa6' : '#3f7480'); c.globalAlpha = 1; }
    serif(c, 'low water, good shells', w / 2, h - 34, 34, '#8a5a3a', 'italic 400'); grain(c, .14); age(c, .3);
  }],
  dart: [768, 768, (c, w) => {
    const m = w / 2, ring = (a: number, b: number, i: number, col: string) => { const q = (i - .5) / 10 * Math.PI, e = (i + .5) / 10 * Math.PI; c.beginPath(); c.arc(m, m, b, q, e); c.arc(m, m, a, e, q, true); c.closePath(); c.fillStyle = col; c.fill(); }; fill(c, '#191a19'); oval(c, m, m, 380, 380, '#141414');
    for (let i = 0; i < 20; i++) { const o = i % 2; ring(28, 300, i, o ? '#e3d3a6' : '#20201e'); ring(164, 182, i, o ? '#2d7a4a' : '#b9352a'); ring(282, 300, i, o ? '#2d7a4a' : '#b9352a'); const a = i / 10 * Math.PI; small(c, String([6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5, 20, 1, 18, 4, 13][i]), m + Math.cos(a) * 338, m + Math.sin(a) * 338, 44, '#e9e1cc'); }
    oval(c, m, m, 30, 30, '#2d7a4a'); oval(c, m, m, 13, 13, '#b9352a'); const r = random(12); for (let i = 0; i < 260; i++) { const a = r() * 6.3, d = Math.pow(r(), .7) * 290; c.globalAlpha = .6; oval(c, m + Math.cos(a) * d, m + Math.sin(a) * d, 1.6, 1.6, '#0d0d0c'); } c.globalAlpha = 1; grain(c, .2);
  }],
  crisps: [512, 538, (c, w, h) => { fill(c, '#d8572f'); for (let i = 0; i < 9; i++) poly(c, [w / 2, h * .62, i * 70 - 60, h + 20, i * 70 - 24, h + 20], 'rgba(255,214,120,.35)'); c.save(); c.translate(w / 2, 180); c.rotate(-.07); fill(c, '#f6e6bd', -226, -92, 452, 184); serif(c, 'Sea Salt', 0, -6, 92, '#a8301c'); serif(c, 'crinkle crisps', 0, 62, 58, '#24606f', 'italic 700'); c.restore(); const r = random(8); for (let i = 0; i < 9; i++) { const x = 90 + r() * 330, y = 340 + r() * 140; oval(c, x, y, 58, 40, '#c98a2a', r() * 3); oval(c, x - 3, y - 4, 52, 34, '#f0c766', r()); } }],
  surf: [724, 921, (c, w, h) => { fill(c, '#f1e3c0'); oval(c, w * .5, h * .44, 210, 210, '#e8743b'); for (let i = 0; i < 5; i++) { const p = [0, h]; for (let x = 0; x <= w; x += 12) p.push(x, h * .5 + i * 78 + Math.sin(x * .013 + i * 1.3) * 34); p.push(w, h); poly(c, p, ['#8fc0bd', '#5f9fa6', '#3f7f8f', '#2a6277', '#1d4a5e'][i]); } serif(c, 'The Long', w / 2, 118, 104, '#1d4a5e'); serif(c, 'Shore Break', w / 2, 212, 104, '#1d4a5e', 'italic 700'); small(c, 'A SUMMER MYSTERY', w / 2, h - 52, 36, '#f1e3c0'); grain(c, .16); age(c); }],
};
