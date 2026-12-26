import { type Art, type Ctx, fill, grain, oval, poly, random, serif } from '../art';
import { Layout, box, cyl, gate } from '../layout';
import { Path, PathDef } from '../path';
import { Collider } from '../racers';

/** Upper balcony against the house (x = -186), with a sun deck one flight below it towards the sea. */
export const PLACE = { x: 186, z: 134, up: 36, edge: -35, rail: 32 };
const { x: X, z: Z, up: UP, edge: EDGE, rail: RAIL } = PLACE;

/** Along the house under the awning, dive between the towels, up over the barbecue, along the sea rail, up the wall, round the palm, over the tub and home. */
export const BALCONY: PathDef = {
  halfWidth: 5,
  points: [
    [-139, 89, 21], [-140, 87, -12], [-139, 85, -46], [-129, 84, -74], [-104, 82, -92], [-70, 80, -95], [-32, 76, -94], [5, 66, -93], [42, 55, -90], [72, 47, -79], [102, 42, -66], [131, 43, -55],
    [151, 51, -30], [157, 62, 5], [153, 65, 42], [139, 59, 74], [111, 49, 97], [77, 40, 107], [42, 34, 107], [12, 33, 95], [-6, 38, 70], [-9, 47, 37], [-6, 56, 5],
    [12, 60, -24], [42, 57, -37], [72, 52, -27], [88, 48, -1], [81, 48, 29], [58, 53, 49], [28, 63, 56], [-5, 74, 56], [-37, 83, 55], [-72, 88, 55], [-109, 90, 51], [-131, 90, 41],
  ],
};
/** x, y, z, radius. */
const RINGS: [number, number, number, number][] = [
  [-140, 86, -32, 6.6], [-70, 80, -95, 6.8], [42, 55, -90, 6.2], [102, 42, -66, 6.4], [157, 62, 5, 6.6], [111, 49, 97, 6.6], [42, 34, 107, 6.2], [-9, 47, 37, 6.6], [42, 57, -37, 6.4], [81, 48, 29, 6.4], [-37, 83, 55, 6.8],
];

/** Things that stay put, shared by the physics and tools/blender/room_balcony.py. */
export const TUB = { x: 32, z: 58, r: 20, h: 27 }, GRILL = { x: 152, z: -23, r: 13, h: 34 }, PALM = { x: 42, z: 6 }, TABLE = { x: -84, z: 97 };
const LINES = [42, 102], LINE_Y = 82;
const towel = (id: string, x: number, z: number, time: number, phase: number) => ({ id, r: 7.5, h: 27, tip: [0, -30, 0] as [number, number, number], phase, move: { k: 'swing' as const, at: [x, LINE_Y, z] as [number, number, number], angle: .3, time, axis: 'z' as const } });

export function layout(): Layout {
  const path = new Path(BALCONY), c: Collider[] = [];
  // Upper balcony: slab, front wall and its railing, with a gap where the steps go down
  c.push(box((EDGE - X) / 2, 0, 0, X + EDGE, UP, Z * 2)); c.push(box(EDGE - 1.5, UP, 14, 3, RAIL, Z * 2 - 28 - 2));
  for (let i = 0; i < 4; i++) c.push(box(EDGE + 5 + i * 9, 0, -Z + 14, 9.4, UP - 7.2 * (i + 1), 27)); // steps
  // Awning on folding arms, stepped to follow its slope
  for (let i = 0; i < 3; i++) c.push(box(-174 + i * 24, 124 - i * 6, -14, 24.4, 5, 134));
  // Table and parasol, two chairs
  c.push(cyl(TABLE.x, TABLE.z, 21, UP + 31, UP + 34), cyl(TABLE.x, TABLE.z, 3, UP, UP + 31), cyl(TABLE.x, TABLE.z, 1.4, UP + 34, 130), cyl(TABLE.x, TABLE.z, 41, 116, 124), cyl(TABLE.x, TABLE.z, 24, 124, 131));
  c.push(box(-122, UP, 106, 20, 20, 20), box(-131, UP + 20, 106, 3.4, 22, 20), box(-50, UP, 112, 20, 20, 20), box(-41, UP + 20, 112, 3.4, 22, 20));
  // Pots, bicycle, surfboards by the house
  c.push(cyl(-170, 74, 9, UP, UP + 18), cyl(-170, 74, 17, UP + 18, UP + 62), cyl(-52, -46, 7, UP, UP + 14), cyl(-52, -46, 10, UP + 14, UP + 30), box(-120, UP, -126, 62, 36, 9), box(-180, UP, -108, 8, 84, 30));
  // Sun deck: sea rail, washing lines, barbecue, tub, palm, loungers, low table, plant boxes
  c.push(box(X - 1.5, 0, 0, 3, 30, Z * 2));
  for (const x of LINES) c.push(cyl(x, -Z + 3, 1.4, 0, LINE_Y + 4), cyl(x, -28, 1.4, 0, LINE_Y + 4));
  c.push(cyl(GRILL.x, GRILL.z, GRILL.r, 14, GRILL.h), cyl(TUB.x, TUB.z, TUB.r, 0, TUB.h), cyl(PALM.x, PALM.z, 11, 0, 17), cyl(PALM.x, PALM.z, 2.6, 17, 82));
  c.push(box(122, 0, 40, 60, 15, 21), box(94, 15, 40, 9, 13, 21), box(116, 0, 6, 60, 15, 21), box(88, 15, 6, 9, 13, 21), cyl(160, 23, 6, 0, 13));
  for (const x of [-12, 137]) c.push(box(x, 0, 126, 44, 13, 12));

  // Poles of the lantern string, jug and drink, the gull on the rail
  for (const [x, z] of [[EDGE - 1.5, Z - 2], [X - 1.5, Z - 2], [X - 1.5, 2 - Z]]) c.push(cyl(x, z, 1.3, x > 0 ? 30 : UP + RAIL, 118));
  c.push(cyl(TABLE.x - 9, TABLE.z + 6, 3.6, UP + 34, UP + 47), cyl(160, 23, 1.8, 13, 20), cyl(X - 2, 72, 6, 30, 45));
  c.push(cyl(TABLE.x + 8, TABLE.z + 9, 2, UP + 34, UP + 43), cyl(TABLE.x + 1, TABLE.z - 13, 2, UP + 34, UP + 43), box(-181, UP, -58, 9, 74, 28), box(-181, UP, 26, 9, 74, 28), box(TUB.x - 24.6, 0, TUB.z, 9, 5.6, 17)); // glasses, open doors, step of the tub

  const gates = [...RINGS.map(([x, y, z, r], i) => gate(path, x, y, z, r, i === 7 ? { sway: { by: [0, 7, 0], time: 6 } } : {})),
    gate(path, 5, 66, -93, 4.6, { gold: [11, -9] }), gate(path, 153, 65, 42, 4.6, { gold: [-9, 14] }), gate(path, 12, 60, -24, 4.6, { gold: [-10, 10] })].sort((a, b) => a.s - b.s);
  return { id: 'balcony', sun: [1, .62, .36], windows: [{ wall: X + 34, y0: -20, y1: 420, z0: -420, z1: 420 }],
    world: { kind: 'paper', path, laps: 3, colliders: c, gates, bounds: { x: X, y: 190, z: Z },
      movers: [
        towel('towel_a', LINES[0], -114, 5, 0), towel('towel_b', LINES[0], -66, 5.6, .2), towel('towel_c', LINES[1], -96, 5.3, .5), towel('towel_d', LINES[1], -39, 4.8, .7),
        { id: 'chime', r: 2.6, h: 13, tip: [0, -19, 0], move: { k: 'swing', at: [-120, 110, -16], angle: .16, time: 3.4, axis: 'x' } },
        { id: 'spinner', r: 0, h: 0, move: { k: 'spin', at: [6, 13, 126], time: 2.2 } },
      ],
      winds: [
        { min: [GRILL.x - 20, 20, GRILL.z - 24], max: [GRILL.x + 20, 120, GRILL.z + 34], push: [0, 12, 0] }, // hot air off the barbecue
        { min: [EDGE, 4, -10], max: [16, 90, 90], push: [0, 10, 0] }, // sea wind turned up by the wall
        { min: [TUB.x - 24, 30, TUB.z - 24], max: [TUB.x + 26, 96, TUB.z + 24], push: [0, 11, 0] }, // steam off the tub
        { min: [35, 8, 77], max: [162, 90, 131], push: [-9, 2, 0], time: 7 }, // gusts along the sea rail
        { min: [-184, 40, -70], max: [-98, 112, 23], push: [-6, 0, 0], time: 5 }, // and under the awning, towards the house
      ] } };
}

// ---------------------------------------------------------------- printed and painted things
/** The backdrop is a dome drawn all the way round: these turn a direction in degrees (0 out to sea, + to the south; up from the horizon) into 0..1 of the picture. room_balcony.py uses the same two bends. */
const bend = (v: number, p: [number, number][]) => { let i = 1; while (i < p.length - 1 && v > p[i][0]) i++; const [a, x] = p[i - 1], [b, y] = p[i]; return x + (y - x) * (v - a) / (b - a); };
const AZ: [number, number][] = [[-180, 0], [-130, .04], [130, .96], [180, 1]], EL: [number, number][] = [[-40, 0], [0, .36], [36, .86], [90, 1]];
/** Out of doors the game shows the sky about nine times as bright as painted, so it is painted dark. Raise or lower this if the baked room says so. */
const DIM = .58;
/** Late afternoon over the bay: sun to the south-west, headlands either side, islands, sails. */
function bay(c: Ctx, w: number, h: number) {
  const X_ = (a: number) => bend(a, AZ) * w, Y_ = (e: number) => (1 - bend(e, EL)) * h, n = Y_(0), r = random(23), grad = (y0: number, y1: number, s: [number, string][]) => { const g = c.createLinearGradient(0, y0, 0, y1); s.forEach(([k, q]) => g.addColorStop(k, q)); return g; };
  c.fillStyle = grad(0, n, [[0, '#4f8fc6'], [.2, '#6ba5d3'], [.55, '#a9cbe0'], [.82, '#e3e2d2'], [1, '#fbdfb4']]); c.fillRect(0, 0, w, n + 1);
  const sx = X_(20), sy = Y_(30), glow = (rad: number, a: number, q: string) => { const g = c.createRadialGradient(sx, sy, 0, sx, sy, rad); g.addColorStop(0, `rgba(${q},${a})`); g.addColorStop(.35, `rgba(${q},${a * .35})`); g.addColorStop(1, `rgba(${q},0)`); c.fillStyle = g; c.fillRect(0, 0, w, n); };
  glow(h * .9, .75, '255,226,170'); glow(h * .3, .9, '255,244,214');
  // Fair-weather cloud: soft puffs, warm on the side of the sun and grey underneath, smaller and paler towards the horizon
  const puff = (x: number, y: number, a: number, b: number, q: string, k: number) => { c.save(); c.translate(x, y); c.scale(a, b); const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgba(${q},${k})`); g.addColorStop(.45, `rgba(${q},${k * .72})`); g.addColorStop(1, `rgba(${q},0)`); c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore(); };
  const cloud = (x: number, y: number, s: number, k: number) => { const m = 26, p = Array.from({ length: m }, () => { const t = r() + r() - 1, top = (1 - t * t) * (.35 + r() * .65); return [x + t * s * 1.7, top * s * .42, s * (.16 + r() * .2) * (1 - Math.abs(t) * .5)]; }), sun = Math.sign(sx - x);
    for (const [px, up, pr] of p) puff(px, y - up * .5 + s * .07, pr * 1.7, pr * .62, '176,172,180', .3 * k); for (const [px, up, pr] of p) puff(px, y - up, pr * 1.35, pr * .85, '244,232,216', .42 * k); for (const [px, up, pr] of p) if (up > s * .1) puff(px + sun * pr * .3, y - up - pr * .24, pr * .85, pr * .55, '255,248,232', .55 * k); };
  for (const [a, e, s, k] of [[-122, 5, 34, .6], [-104, 11, 88, .9], [-88, 4, 40, .5], [-70, 6.5, 46, .7], [-52, 13, 76, .85], [-40, 3.6, 30, .5], [-30, 5.4, 38, .6], [-12, 9, 52, .7], [0, 3.4, 26, .45], [40, 4.4, 34, .5], [52, 12, 82, .85], [64, 5, 44, .6], [80, 9, 62, .8], [97, 15, 104, .9], [112, 5, 44, .6], [126, 10, 70, .8]]) cloud(X_(a), Y_(e), s, k);
  for (let i = 0; i < 60; i++) { puff(r() * w, Y_(24 + r() * 40), 90 + r() * 240, 3 + r() * 9, '255,250,240', .05 + r() * .12); }
  // Sea: pale at the horizon, deep and green close in
  c.globalAlpha = 1; c.fillStyle = grad(n, h, [[0, '#a9c3c4'], [.05, '#6fa6b4'], [.3, '#3b8397'], [.7, '#256a80'], [1, '#1f5c6c']]); c.fillRect(0, n, w, h - n);
  for (let i = 0; i < 900; i++) { const t = r() ** 1.7, y = n + 2 + t * (h - n); c.globalAlpha = .10 + r() * .14; oval(c, r() * w, y, 5 + t * 46, .5 + t * 3, i % 3 ? '#1d5a6e' : '#a7d2d4'); }
  for (let i = 0; i < 520; i++) { const t = r() ** 1.3, y = n + 1 + t * (h - n) * .95; c.globalAlpha = .35 + r() * .5; oval(c, sx + (r() + r() - 1) * (34 + t * 240), y, 3 + t * 22, .6 + t * 2.4, '#ffe9bd'); }
  // Far shore, two islands, and headlands closing the bay
  const land = (a0: number, a1: number, hi: number, col: string, rough: number, lo = 0) => { const p = [X_(a0), n + 2]; for (let i = 0; i <= 40; i++) { const t = i / 40, a = a0 + (a1 - a0) * t; p.push(X_(a), Y_(lo + hi * Math.max(0, Math.sin(Math.PI * t)) ** .8 * (1 + rough * (Math.sin(t * 17 + a0) * .5 + Math.sin(t * 41 + a1) * .25)))); } p.push(X_(a1), n + 2); c.globalAlpha = 1; poly(c, p, col); };
  land(-120, -44, 3.2, '#b3bfc4', .2); land(46, 130, 3.8, '#c2c1b6', .2); land(-34, -23, 1.5, '#a9b9be', .3); land(-20, -16, .6, '#a3b4ba', .3); land(-178, -70, 7.5, '#8a9c92', .2); land(72, 178, 8.4, '#99a08c', .18);
  for (let i = 0; i < 1500; i++) { const s = i % 2 ? 1 : -1, t = .03 + r() * .94, a = s * (72 + t * 106), e = r() * .92 * (s > 0 ? 7.4 : 6.4) * Math.sin(Math.PI * t) ** .8; c.globalAlpha = .16 + r() * .2; oval(c, X_(a), Y_(e), 2 + r() * 5, 1 + r() * 2.6, ['#5d7260', '#6f8068', '#a9ab8c'][i % 3]); }
  for (let i = 0; i < 46; i++) { const s = i % 2 ? 1 : -1, a = s * (84 + r() * 34), e = .3 + r() * r() * 3, q = 2.5 + r() * 3.5; c.globalAlpha = .8; const x = X_(a), y = Y_(e); fill(c, '#fff3df', x, y - q, q * 1.5, q); fill(c, '#d9c3a8', x + q * 1.05, y - q, q * .45, q); fill(c, '#c4704a', x - 1, y - q - 2, q * 1.5 + 2, 1.8); }
  c.globalAlpha = .7; for (const [a0, a1] of [[-100, -82], [84, 102]]) { c.fillStyle = '#f1e7d2'; c.fillRect(X_(a0), n + 1, X_(a1) - X_(a0), 2.4); }
  c.globalAlpha = 1; for (const [a, b] of [[Y_(5), n + 2]]) { c.fillStyle = grad(a, b, [[0, 'rgba(250,226,190,0)'], [1, 'rgba(250,226,190,.42)']]); c.fillRect(0, a, w, b - a); } c.fillStyle = grad(n, n + 60, [[0, 'rgba(250,226,190,.4)'], [1, 'rgba(250,226,190,0)']]); c.fillRect(0, n, w, 60);
  // Sails
  for (const [a, k, q] of [[-52, .6, '#fffaf0'], [-44, .4, '#f3e4cc'], [-12, .85, '#fffaf0'], [4, .45, '#f2d9bd'], [37, .7, '#fff6e6'], [58, .5, '#e9825e'], [-68, .5, '#fffaf0']] as const) { const x = X_(a), y = n + 4 + k * 7; c.globalAlpha = 1; poly(c, [x, y - 2, x, y - 34 * k, x + 13 * k, y - 4 * k], q); poly(c, [x - 2, y - 4 * k, x - 2, y - 27 * k, x - 10 * k, y - 4 * k], '#e6d5bb'); poly(c, [x - 13 * k, y - 2, x + 15 * k, y - 2, x + 10 * k, y + 4 * k, x - 9 * k, y + 4 * k], '#5e4236'); c.globalAlpha = .25; oval(c, x, y + 9 * k, 12 * k, 3 * k, '#fff6e6'); }
  c.globalAlpha = 1 - DIM; fill(c, '#000', 0, 0, w, h); c.globalAlpha = 1;
}
/** Glazed floor tile, one of two patterns that take turns, quarter turns making the big star. */
function tile(c: Ctx, x: number, y: number, s: number, k: number) {
  c.save(); c.translate(x + s / 2, y + s / 2); fill(c, '#a89f8e', -s / 2, -s / 2, s, s); const q = s * .485; fill(c, '#efe9db', -q, -q, q * 2, q * 2); c.beginPath(); c.rect(-q, -q, q * 2, q * 2); c.clip();
  for (let i = 0; i < 4; i++) { c.rotate(Math.PI / 2);
    if (k) { oval(c, q, q, q * .74, q * .74, '#2f6f8e'); oval(c, q, q, q * .52, q * .52, '#efe9db'); oval(c, q, q, q * .3, q * .3, '#d79a4a'); poly(c, [0, 0, q * .2, q * .34, 0, q * .86, -q * .2, q * .34], '#2f6f8e'); }
    else { poly(c, [q, q, q * .28, q, q, q * .28], '#2f6f8e'); poly(c, [q * .12, q, -q * .12, q, 0, q * .62], '#d79a4a'); oval(c, q * .42, q * .42, q * .3, q * .13, '#7fb0bb', Math.PI / 4); oval(c, q * .42, q * .42, q * .18, q * .06, '#efe9db', Math.PI / 4); } }
  oval(c, 0, 0, q * .2, q * .2, k ? '#d79a4a' : '#2f6f8e'); oval(c, 0, 0, q * .09, q * .09, '#efe9db'); c.restore();
}

export const ART: Record<string, Art> = {
  sky_balcony: [2048, 1024, bay],
  tiles: [1024, 1024, (c, w, h) => { const r = random(6), s = w / 4; for (let i = 0; i < 16; i++) { const x = i % 4, y = i >> 2; tile(c, x * s, y * s, s, (x + y) % 2); c.globalAlpha = r() * .13; fill(c, i % 3 ? '#6b5638' : '#ffffff', x * s + 4, y * s + 4, s - 8, s - 8); c.globalAlpha = 1; }
    c.save(); c.globalAlpha = .10; for (let i = 0; i < 60; i++) oval(c, r() * w, r() * h, 10 + r() * 90, 6 + r() * 40, i % 2 ? '#7a6242' : '#fff7e6', r() * 3); c.restore(); }],
  // Four beach towels side by side: cabana stripes, a sun, fish, waves
  towels: [1024, 512, (c, _w, h) => {
    const at = (i: number, f: () => void) => { c.save(); c.beginPath(); c.rect(i * 256, 0, 256, h); c.clip(); c.translate(i * 256, 0); f(); c.restore(); };
    at(0, () => { fill(c, '#f4ead4', 0, 0, 256, h); for (let i = 0; i < 6; i++) fill(c, i % 2 ? '#e9b13e' : '#d9573d', 0, 20 + i * 84, 256, 42); });
    at(1, () => { fill(c, '#e8743b', 0, 0, 256, h); c.save(); c.translate(128, 226); for (let i = 0; i < 16; i++) { c.rotate(Math.PI / 8); poly(c, [-13, -84, 13, -84, 0, i % 2 ? -176 : -140], '#f7d25a'); } oval(c, 0, 0, 72, 72, '#fbe6a2'); c.restore(); for (let i = 0; i < 3; i++) fill(c, '#fbe6a2', 0, 446 + i * 20, 256, 9); });
    at(2, () => { fill(c, '#2f7f93', 0, 0, 256, h); for (let i = 0; i < 12; i++) { const x = 56 + (i % 3) * 84 - (i % 6 > 2 ? 34 : 0), y = 76 + Math.floor(i / 3) * 118; oval(c, x, y, 32, 15, i % 2 ? '#f4ead4' : '#f0a04a'); poly(c, [x - 26, y, x - 48, y - 15, x - 48, y + 15], i % 2 ? '#f4ead4' : '#f0a04a'); oval(c, x + 18, y - 3, 3.4, 3.4, '#1d3d48'); } });
    at(3, () => { fill(c, '#f1e6cf', 0, 0, 256, h); c.lineWidth = 20; for (let i = 0; i < 9; i++) { c.strokeStyle = ['#1f5c78', '#4d9aa6', '#a4ccc8'][i % 3]; c.beginPath(); for (let x = -10; x <= 266; x += 8) c.lineTo(x, 44 + i * 54 + Math.sin(x / 256 * Math.PI * 4 + i) * 13); c.stroke(); } });
    grain(c, .1);
  }],
  // Paperback left on the lounger, and the house's name on a glazed plate
  novel: [384, 560, (c, w, h) => { fill(c, '#1f5a63'); oval(c, w * .5, h * .46, 118, 118, '#f3cf79'); for (let i = 0; i < 5; i++) fill(c, '#1f5a63', 0, h * .48 + i * 26, w, 6 + i * 3); poly(c, [150, 330, 192, 190, 200, 330], '#f5ead2'); poly(c, [206, 330, 206, 214, 252, 330], '#e2633f'); poly(c, [130, 338, 266, 338, 240, 366, 154, 366], '#3a2a26'); serif(c, 'The Paper', w / 2, 74, 58, '#f5ead2'); serif(c, 'Skipper', w / 2, 128, 58, '#f5ead2'); serif(c, 'a novel of small winds', w / 2, h - 46, 25, '#f3cf79', 'italic 400'); grain(c, .1); }],
  plate: [512, 320, (c, w, h) => { fill(c, '#efe9db'); c.strokeStyle = '#2f6f8e'; c.lineWidth = 16; c.strokeRect(20, 20, w - 40, h - 40); c.lineWidth = 4; c.strokeRect(40, 40, w - 80, h - 80); serif(c, 'Gull House', w / 2, 150, 78, '#24566f'); for (const x of [150, 256, 362]) { c.lineWidth = 7; c.beginPath(); c.arc(x - 21, 236, 21, 3.6, 6.1); c.stroke(); c.beginPath(); c.arc(x + 21, 236, 21, 3.3, 5.8); c.stroke(); } }],
  // Round mosaic table top
  mosaic: [768, 768, (c, w) => { fill(c, '#bdb39e'); const r = random(3), m = w / 2; for (let k = 0; k < 17; k++) { const q = 14 + k * 22, n = Math.max(4, Math.round(q * 6.28 / 25)); for (let i = 0; i < n; i++) { const a = (i + r() * .25) / n * 6.283, star = Math.cos(a * 8) * 40 + 190, col = q > 330 ? '#2f6f8e' : q < star ? (q < 80 ? '#d9573d' : '#e9b13e') : q < star + 60 ? '#3f8f9b' : '#f1ead9'; c.save(); c.translate(m + Math.cos(a) * q, m + Math.sin(a) * q); c.rotate(a + r() * .16); c.globalAlpha = .8 + r() * .2; fill(c, col, -9, -10.5, 18.5, 21); c.restore(); } } }],
};
