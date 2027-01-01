import { Art, Ctx, burst, fill, plane, poly, random, serif, small } from '../art';
import { C, INK, dots, lettering, rays } from '../kit';
import { Layout, box, cyl, gate, hoops } from '../layout';
import { Path, PathDef } from '../path';
import { Collider } from '../racers';

/** One lap: along the south wall, up past the window, a slam dunk, down the arcade alley, up on the fan, over the shelf, down under the basket, through the block arch, and home under the table football. */
export const GAMES: PathDef = {
  halfWidth: 5,
  points: [
    [-46, 41, 79], [-20, 46, 78], [6, 52, 71], [36, 54, 64], [68, 54, 66], [98, 56, 68], [121, 58, 55], [132, 64, 28], [134, 74, -6], [131, 84, -36], [116, 87, -61], [95, 76, -73],
    [78, 56, -78], [60, 42, -71], [44, 36, -57], [24, 34, -47], [-4, 34, -46], [-36, 34, -46], [-66, 34, -48], [-93, 35, -54.5], [-118, 38.5, -63], [-137, 46, -49], [-141, 56, -18], [-136, 67, 13],
    [-116, 76, 34], [-89, 80, 39], [-60, 82, 33], [-32, 82.5, 20], [-4, 81, 3], [27, 76, -10], [57, 65, -18], [86, 54, -23], [107, 42, -30], [115.5, 31.5, -51], [104, 24, -73], [82, 22.5, -80],
    [60, 22, -73], [44, 20, -59], [35, 18, -40], [35, 16, -20], [43, 16.5, 0], [56, 18, 9], [74, 19, 13], [87, 19, 26], [88.5, 18, 45], [79, 17, 60], [61, 15.5, 64], [39, 14, 54],
    [6, 13, 41], [-22, 13, 40], [-54, 13, 40], [-82, 14, 40], [-103, 19, 46], [-108.5, 27.5, 61], [-98, 34, 76], [-75, 37.5, 79],
  ],
};
/** The hoops of a lap: x, y, z, radius, and how it sways. */
const HOOPS: Parameters<typeof hoops>[1] = [
  [34.9, 54, 64.4, 8.5], [123, 59, 51.4, 8.5], [131.5, 81.6, -28.6, 7.6], [9.4, 35, -45.8, 8.3], [-95.5, 36, -54, 8.4],
  [-138, 64.4, 6.5, 8.2], [-57.2, 82, 32, 7.6], [30.5, 75, -11, 8], [101, 46, -27, 8.5, { by: [0, 4, 0], time: 7 }], [54, 21.6, -69, 7.7],
  [82, 18.8, 23, 8.5], [44, 15, 55, 8.5], [-52.1, 13.9, 32.1, 8.2], [-105.5, 24.5, 55, 8],
];
export const ROOM = { x: 150, y: 95, z: 95 };
export const RIM = { x: 75.5, y: 56, z: -77, r: 13.2 };
export const ARCH = { x: 35, z: -20 };
/** Arcade cabinets: x, z of the middle, and which way the screen faces. */
export const CABS: [number, number, number][] = [[-70, -76, 1], [-28, -76, 1], [14, -76, 1], [-46, -16, -1], [-8, -16, -1]];

export function layout(): Layout {
  const path = new Path(GAMES), c: Collider[] = [];
  for (const [x, z] of CABS) c.push(box(x, 0, z, 30, 70, 33));
  // Shelf of board games back to back with the two cabinets, and what stands on it
  c.push(box(-27, 0, 7.5, 84, 60, 13), box(-56, 60, 7.5, 18, 6, 11));
  // Table football: body, legs, goal ends, rods and handles
  c.push(box(-24, 27, 40, 74, 19, 40));
  for (const s of [-1, 1]) for (const t of [-1, 1]) c.push(box(-24 + s * 33, 0, 40 + t * 16.5, 5, 27, 5));
  for (let i = 0; i < 8; i++) c.push(box(-51.3 + i * 7.8, 41, 40 + (i % 2 ? 1 : -1) * 25, 2, 2.4, 11));
  // Pinball machine under the south-east corner: table and back box
  c.push(box(118, 0, 63, 32, 39, 56), box(118, 39, 87.5, 34, 37, 13));
  // Jukebox, popcorn cart, fan, window seat
  c.push(box(-136, 0, 60, 27, 66, 44), box(26, 0, 85, 24, 64, 19), cyl(-121, -14, 15, 0, 9), box(139, 0, 0, 22, 19, 106));
  // Basketball hoop: backboard, bracket and the ring itself
  c.push(box(RIM.x, 50, -92.6, 46, 34, 3), box(RIM.x, 53, -91, 8, 5, 7));
  for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; c.push(cyl(RIM.x + Math.cos(a) * RIM.r, RIM.z + Math.sin(a) * RIM.r, .8, RIM.y - .7, RIM.y + .7)); }
  // Arch of giant stacking blocks: two piers and the beam across them
  for (const t of [-1, 1]) c.push(box(ARCH.x + t * 16, 0, ARCH.z, 9, 33, 10)); c.push(box(ARCH.x, 33, ARCH.z, 44, 9, 10));
  // Beanbags, potted palm, ball basket, stool, pendant lamps over the table, disco ball
  c.push(cyl(-124, 24, 14, 0, 13), cyl(-133, -62, 13, 0, 12), cyl(68, -42, 14, 0, 13), cyl(134, -80, 8.5, 0, 17), cyl(134, -80, 13, 22, 62), cyl(52, -84, 9, 0, 17), cyl(66, 84, 6.5, 0, 25));
  for (const x of [-46, -2]) c.push(cyl(x, 40, 8.5, 66, 75));
  c.push(cyl(44, 24, 9, 74, 92));

  const gates = [...hoops(path, HOOPS), gate(path, 98, 56, 66, 5.6, { gold: [-9, -5] }), gate(path, -134, 67, 13, 5.6, { gold: [-8, 6] }), gate(path, 57, 65, -18, 5.6, { gold: [-9, 5] })];
  return { id: 'games', sun: [1, .36, .2], windows: [{ wall: 150, y0: 25, y1: 84, z0: -42, z1: 42 }],
    world: {
      kind: 'plane', path, laps: 3, colliders: c, gates: gates.sort((a, b) => a.s - b.s),
      movers: [
        { id: 'disco', r: 0, h: 0, move: { k: 'spin', at: [44, 74, 24], time: 9 } },
        { id: 'blades', r: 0, h: 0, move: { k: 'spin', at: [-121, 5.5, -14], time: .7 } },
        { id: 'chopper', r: 6, h: 6, move: { k: 'circle', at: [72, 57, 16], r: 9, time: 7, fly: true } },
        { id: 'balloon', r: 5.5, h: 13, move: { k: 'slide', by: 'air', a: [-44, 78, 62], b: [20, 72, 44], wide: 3, time: 21 } },
      ],
      winds: [{ min: [-140, 9, -34], max: [-102, 80, 8], push: [0, 13, 0], time: 6 }, { min: [96, 50, -40], max: [140, 92, 30], push: [-6, 0, 0] }],
      bounds: ROOM,
    } };
}

// ---------------------------------------------------------------- printed things and screens (all invented)
const grade = (c: Ctx, w: number, h: number, ...k: string[]) => { const g = c.createLinearGradient(0, 0, 0, h); k.forEach((q, i) => g.addColorStop(i / (k.length - 1), q)); c.fillStyle = g; c.fillRect(0, 0, w, h); };
const disc = (c: Ctx, x: number, y: number, r: number, col: string) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = col; c.fill(); };
/** Chunky pixel sprite; every character of a row is a key into cols, a space is empty. */
const pix = (c: Ctx, rows: string[], x: number, y: number, s: number, cols: Record<string, string>) => rows.forEach((r, j) => [...r].forEach((k, i) => { if (cols[k]) fill(c, cols[k], x + i * s, y + j * s, s + .6, s + .6); }));
/** Score line, scan lines and the dark, rounded-off edge of an old picture tube. */
function tube(c: Ctx, w: number, h: number, score: string, best: string) {
  small(c, score, 92, 26, 25, '#ffffff'); small(c, best, w - 92, 26, 25, '#ffe27a'); for (let y = 0; y < h; y += 4) fill(c, 'rgba(0,0,0,.2)', 0, y, w, 1.6);
  const g = c.createRadialGradient(w / 2, h / 2, h * .42, w / 2, h / 2, w * .64); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,8,.85)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
}
const SHIP = ['   aa   ', '   aa   ', '  abba  ', '  abba  ', ' aabbaa ', 'aaaaaaaa', 'a cc  ca', '  cc cc '], BUG = [' a      a ', '  aa  aa  ', '  bbbbbb  ', 'abbccccbba', '  bcddcb  ', '  bcddcb  ', 'abbccccbba', '  bbbbbb  ', ' a  aa  a '];
const GOAT = ['a      a   ', 'aa    aa   ', ' abbbba    ', ' bcbbcb    ', ' bbbbbb  bb', '  bddbbbbbb', '   bbbbbbb ', '   bbbbbbb ', '   b b b b ', '   b b b b '];
/** Lit title strip over a cabinet. */
const title = (t: string, a: string, b: string, ink: string): Art => [768, 160, (c, w, h) => { fill(c, a); rays(c, w / 2, h * 1.3, 22, b, 900); dots(c, 0, 0, w, h, 16, 5, 0, 'rgba(0,0,0,.18)'); lettering(c, t, w / 2, h / 2, 100, ink, 20); }];
/** Painted side of a cabinet, one fifth of the shared sheet. */
function flank(c: Ctx, i: number, a: string, b: string, d: string) {
  const x = i * 256; c.save(); c.beginPath(); c.rect(x, 0, 256, 600); c.clip(); fill(c, a, x, 0, 256, 600);
  for (let k = 0; k < 4; k++) poly(c, [x - 20, 600 - k * 54, x + 276, 250 - k * 74, x + 276, 214 - k * 74, x - 20, 560 - k * 54], k % 2 ? b : d); dots(c, x, 330, 256, 270, 18, 0, 8, 'rgba(0,0,0,.22)');
  if (i === 0) { burst(c, x + 128, 190, 92, 11, d, 7); pix(c, SHIP, x + 76, 138, 13, { a: C.white, b: '#3a78d8', c: C.orange }); } else if (i === 1) { disc(c, x + 128, 190, 82, d); disc(c, x + 128, 190, 62, a); disc(c, x + 150, 166, 17, C.white); }
  else if (i === 2) { disc(c, x + 128, 190, 84, d); for (let k = 0; k < 5; k++) fill(c, a, x + 30, 200 + k * 16, 200, 4 + k * 2); } else if (i === 3) plane(c, x + 128, 190, 1.7, d, C.white, -.35); else { disc(c, x + 128, 180, 84, '#efe6c4'); pix(c, GOAT, x + 62, 128, 12, { a: '#6a5a46', b: C.white, c: INK, d: '#e8a0a0' }); }
  c.strokeStyle = 'rgba(255,250,235,.35)'; c.lineWidth = 5; c.strokeRect(x + 3, 3, 250, 594); c.restore();
}
/** Colours of the neon tubes, side by side: room_games.py picks one by its place in the row. */
export const NEON = ['#ff3d7f', '#ffb02e', '#35e0d0', '#5a8dff', '#ff6a2a', '#9b6bff', '#6cf07a', '#fff0d8'];

export const ART: Record<string, Art> = {
  // The sea just after sunset, with the lights of the bay and two palms
  sky_games: [1024, 640, (c, w, h) => {
    grade(c, w, h, '#33406e', '#6a5a86', '#c9747a', '#f6a765', '#ffd48e', '#ffd48e'); const r = random(7);
    for (let i = 0; i < 26; i++) { c.globalAlpha = .13 + r() * .16; c.beginPath(); c.ellipse(r() * w, 90 + r() * 250, 60 + r() * 190, 5 + r() * 13, -.03, 0, 7); c.fillStyle = i % 3 ? '#ffc48a' : '#5d4f7c'; c.fill(); } c.globalAlpha = 1;
    for (let i = 5; i >= 0; i--) { c.globalAlpha = .14; disc(c, 610, 372, 34 + i * 30, '#fff0b4'); } c.globalAlpha = 1; disc(c, 610, 372, 32, '#fff6cf');
    poly(c, [0, 400, 0, 366, 120, 352, 260, 374, 380, 386, 470, 400], '#5b4a6d'); const g = c.createLinearGradient(0, 400, 0, 560); g.addColorStop(0, '#f0a56c'); g.addColorStop(.3, '#a66a77'); g.addColorStop(1, '#3b4468'); c.fillStyle = g; c.fillRect(0, 400, w, 160);
    for (let i = 0; i < 150; i++) { const y = 402 + Math.pow(r(), 1.5) * 150, k = (y - 395) * .5; c.globalAlpha = .25 + r() * .5; fill(c, r() < .6 ? '#ffd79a' : '#4a4a70', 610 + (r() - .5) * (90 + k * 6), y, 10 + k, 1 + k * .05); } c.globalAlpha = 1;
    for (let i = 0; i < 16; i++) disc(c, 14 + i * 24 + r() * 12, 386 - r() * 12, 1.6 + r(), '#ffe9a8'); fill(c, '#6d5148', 0, 556, w, 84); fill(c, '#4d3a3b', 0, 590, w, 50);
    for (const [x, y, s] of [[190, 600, 1], [880, 620, 1.25]]) { c.strokeStyle = '#2a2436'; c.lineCap = 'round'; c.lineWidth = 11 * s; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 30 * s, y - 180 * s, x + 12 * s, y - 330 * s); c.stroke();
      for (let k = 0; k < 9; k++) { const a = -Math.PI * (k + .5) / 9, l = 120 * s, X = x + 12 * s, Y = y - 330 * s; c.beginPath(); c.moveTo(X, Y); c.quadraticCurveTo(X + Math.cos(a) * l * .7, Y + Math.sin(a) * l * .9 - 14, X + Math.cos(a) * l * 1.15, Y + Math.sin(a) * l * .35 + 34 * s); c.quadraticCurveTo(X + Math.cos(a) * l * .6, Y + Math.sin(a) * l * .5, X, Y + 8); c.fillStyle = '#2a2436'; c.fill(); } }
  }],
  tv_game1: [512, 400, (c, w, h) => { fill(c, '#070a22'); const r = random(3); for (let i = 0; i < 90; i++) fill(c, ['#ffffff', '#7fb4ff', '#ffd98a'][i % 3], r() * w, r() * h, 2.6, 2.6); disc(c, 420, 110, 60, '#4b3a9c'); disc(c, 402, 98, 44, '#6a55c8');
    for (let i = 0; i < 8; i++) { const k = i - 3.5; pix(c, BUG, 236 + k * 54, 70 + Math.abs(k) * 26, 4.6, { a: '#ffe27a', b: ['#ff5a7a', '#4fe0c0'][i % 2], c: '#8a2f6a', d: '#ffffff' }); }
    pix(c, SHIP, 226, 316, 7, { a: '#f4f7ff', b: '#4aa3ff', c: '#ff8a2a' }); for (const [x, y] of [[250, 280], [250, 236], [142, 250], [372, 268]]) fill(c, '#fff27a', x, y, 6, 22); burst(c, 304, 226, 30, 9, '#ffb02e', 0); burst(c, 304, 226, 17, 9, '#fffbe0', 0); tube(c, w, h, '014250', 'BEST 098700'); }],
  tv_game2: [512, 400, (c, w, h) => { grade(c, w, h, '#0fa3b8', '#0a5f92', '#0a2b5c'); for (let i = 0; i < 7; i++) poly(c, [i * 84 - 30, 400, i * 84 + 10, 330 - (i % 3) * 26, i * 84 + 60, 400], i % 2 ? '#d9577a' : '#e8953a'); const r = random(11); for (let i = 0; i < 34; i++) { c.globalAlpha = .75; disc(c, r() * w, 50 + r() * 330, 3 + r() * 9, '#bff4ff'); } c.globalAlpha = 1;
    c.beginPath(); c.ellipse(210, 205, 84, 46, 0, 0, 7); c.fillStyle = '#ffd13a'; c.fill(); fill(c, '#ffd13a', 190, 132, 40, 40); fill(c, '#e2562f', 126, 198, 168, 13); for (const x of [178, 214, 250]) { disc(c, x, 190, 14, '#0b3a66'); disc(c, x + 3, 187, 8, '#bff4ff'); } poly(c, [128, 204, 96, 168, 96, 240], '#e2562f');
    for (const [x, y, k] of [[380, 130, '#ff7a4a'], [430, 250, '#8dff8a'], [350, 296, '#ff7a4a']] as [number, number, string][]) { c.beginPath(); c.ellipse(x, y, 34, 19, 0, 0, 7); c.fillStyle = k; c.fill(); poly(c, [x + 28, y, x + 54, y - 18, x + 54, y + 18], k); disc(c, x - 16, y - 4, 5, INK); } tube(c, w, h, 'AIR 72', 'DEPTH 310'); }],
  tv_game3: [512, 400, (c, w, h) => { grade(c, w, h, '#2b1650', '#8a2f86', '#ff6f61', '#ffc35a', '#ffc35a'); for (let k = 0; k < 6; k++) { disc(c, 256, 184, 82 - k * .5, k ? 'rgba(0,0,0,0)' : '#fff0a0'); fill(c, '#ff7a5c', 170, 172 + k * 12, 172, 2 + k); } poly(c, [0, 214, 60, 150, 130, 205, 190, 214], '#3a1f5c'); poly(c, [512, 214, 440, 140, 376, 200, 330, 214], '#3a1f5c'); fill(c, '#3d8f4a', 0, 214, w, 186); for (let k = 0; k < 7; k++) if (k % 2) fill(c, '#4fae58', 0, 214 + k * k * 3.8, w, 5 + k * 7);
    poly(c, [240, 214, 272, 214, 470, 400, 42, 400], '#4a4654'); for (let k = 0; k < 6; k++) { const a = k * k * 5.2 + 214, b = a + 6 + k * 5, f = (y: number) => (y - 214) / 186; poly(c, [256 - 2 - f(a) * 5, a, 256 + 2 + f(a) * 5, a, 256 + 2 + f(b) * 5, b, 256 - 2 - f(b) * 5, b], '#fff6d8'); poly(c, [240 - f(a) * 198, a, 246 - f(a) * 180, a, 246 - f(b) * 180, b, 240 - f(b) * 198, b], k % 2 ? '#e2372f' : '#ffffff'); poly(c, [272 + f(a) * 198, a, 266 + f(a) * 180, a, 266 + f(b) * 180, b, 272 + f(b) * 198, b], k % 2 ? '#e2372f' : '#ffffff'); }
    poly(c, [196, 372, 206, 330, 226, 306, 306, 306, 326, 330, 336, 372], '#e6342c', 6); poly(c, [228, 326, 238, 311, 294, 311, 304, 326], '#bfeaff', 4); fill(c, INK, 200, 368, 34, 20); fill(c, INK, 298, 368, 34, 20); fill(c, '#ffd13a', 210, 342, 24, 10); fill(c, '#ffd13a', 298, 342, 24, 10); tube(c, w, h, 'LAP 2/3', '1:04.88'); }],
  tv_game4: [512, 400, (c, w, h) => { grade(c, w, h, '#2f8fe0', '#7cc7f5', '#d9f2ff'); for (const [x, y, s] of [[90, 120, 1], [400, 90, .8], [300, 330, 1.3], [60, 340, 1]]) for (const [a, b, q] of [[-40, 6, 24], [0, -8, 36], [38, 6, 26]]) disc(c, x + a * s, y + b * s, q * s, '#ffffff'); plane(c, 180, 236, 1.6, '#e6342c', '#ffd13a', -.2); plane(c, 394, 168, 1, '#2b8f54', '#ffffff', .1); plane(c, 420, 280, .9, '#6a4bc0', '#ffffff', -.1); for (let i = 0; i < 4; i++) fill(c, '#fff27a', 274 + i * 28, 208 - i * 6, 14, 6); burst(c, 330, 120, 26, 9, '#ff8a2a', 0); tube(c, w, h, 'WAVE 05', 'P1 x3'); }],
  tv_game5: [512, 400, (c, w, h) => { fill(c, '#141233'); const r = random(5); for (let i = 0; i < 60; i++) fill(c, '#cfd4ff', r() * w, r() * 300, 2.4, 2.4); disc(c, 400, 100, 46, '#5a8dff'); disc(c, 386, 90, 30, '#8fc0ff'); for (const [x, y, l] of [[0, 356, 200], [250, 356, 262], [60, 262, 130], [250, 216, 120], [400, 286, 90]]) { fill(c, '#efe0a8', x, y, l, 12); fill(c, '#b99d62', x, y + 12, l, y === 356 ? 40 : 14); for (let k = 0; k * 34 < l - 20; k++) disc(c, x + 16 + k * 34, y + 17, 5, '#94783f'); }
    pix(c, GOAT, 268, 136, 8, { a: '#c9b48a', b: '#ffffff', c: INK, d: '#ff9a9a' }); for (const [x, y] of [[90, 236], [126, 236], [162, 236], [430, 258], [466, 258]]) { disc(c, x, y, 10, '#ffd13a'); disc(c, x, y, 5, '#fff3a8'); } pix(c, BUG, 384, 310, 5, { a: '#d8ffb0', b: '#4fc46a', c: '#2a6a3a', d: '#ffffff' }); tube(c, w, h, 'MOON 1-4', '000830'); }],
  neon_title1: title('STAR HOP', '#1c2a7a', '#2f45b8', C.yellow), neon_title2: title('BUBBLE SUB', '#0f8fa8', '#22b6c8', C.white), neon_title3: title('DUST ROAD', '#d8452f', '#f0702e', C.yellow), neon_title4: title('SKY MOB', '#e6a018', '#ffc23a', C.white), neon_title5: title('MOON GOAT', '#5a35a8', '#7a50d0', '#ffe9a8'),
  neon_tubes: [256, 32, (c, w, h) => NEON.forEach((k, i) => fill(c, k, i * w / 8, 0, w / 8 + 1, h))],
  cabsides: [1280, 600, c => { flank(c, 0, '#22307f', '#3a55c8', '#ffcf3a'); flank(c, 1, '#0f7f94', '#25b5c4', '#ffb53a'); flank(c, 2, '#b8362a', '#e8662f', '#ffd36a'); flank(c, 3, '#d98f18', '#f6bd3c', '#d23a2c'); flank(c, 4, '#4a2c90', '#7a52cc', '#4fd0c0'); }],
  carpet: [512, 512, c => { // wool carpet with thrown confetti; the pattern stays clear of the edges, so tiles meet unseen
    fill(c, '#46536b'); const r = random(19); for (let i = 0; i < 2600; i++) fill(c, r() < .5 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.09)', r() * 512, r() * 512, 3, 3);
    const k = ['#c4633f', '#d2a04a', '#4f8f8c', '#8a6aa0', '#c8bda4']; for (let i = 0; i < 36; i++) { const x = 46 + (i % 6) * 84 + (r() - .5) * 46, y = 46 + Math.floor(i / 6) * 84 + (r() - .5) * 46, a = r() * 6, q = 9 + r() * 10; c.save(); c.translate(x, y); c.rotate(a); c.globalAlpha = .8; c.lineWidth = 6; c.strokeStyle = k[i % 5]; c.lineCap = 'round';
      const f = Math.floor(r() * 4); if (f === 0) { c.beginPath(); c.arc(0, 0, q * .8, 0, 7); c.stroke(); } else if (f === 1) poly(c, [-q, q * .7, 0, -q, q, q * .7], k[(i + 1) % 5]); else if (f === 2) { c.beginPath(); c.moveTo(-q * 1.5, 0); c.lineTo(-q * .5, -q * .7); c.lineTo(q * .5, q * .5); c.lineTo(q * 1.5, -q * .3); c.stroke(); } else fill(c, k[(i + 2) % 5], -q * 1.2, -3, q * 2.4, 7); c.restore(); } }],
  gamebox: [1024, 768, (c, w) => { // eight box sides, one strip each
    const t: [string, string, string, string][] = [['HARBOUR KINGS', '#1f4f6b', '#f2c14e', 's'], ['Mole Patrol', '#7a4a2a', '#ffe0a0', 'l'], ['THE LAST TRAIN', '#2b2a38', '#e2574a', 's'], ['Squid Pro', '#c8452f', '#fff3d6', 'l'], ['WORD ORCHARD', '#4d7a43', '#fdf3cf', 's'], ['Lava Lunch', '#e08a22', '#3a1c14', 'l'], ['1000 PIECES', '#6d8fa6', '#ffffff', 's'], ['Goblin Bank', '#54407a', '#a8f0b0', 'l']];
    t.forEach(([n, a, b, f], i) => { const y = i * 96; fill(c, a, 0, y, w, 96); poly(c, [0, y + 96, 0, y + 58, 260, y + 96], b); poly(c, [w, y, w, y + 44, w - 330, y], 'rgba(255,255,255,.13)'); f === 's' ? serif(c, n, w / 2, y + 66, 56, b) : small(c, n, w / 2, y + 50, 58, b); disc(c, 940, y + 48, 26, b); small(c, String(2 + i % 4) + '-' + (4 + i % 5), 940, y + 50, 26, a); fill(c, 'rgba(0,0,0,.28)', 0, y + 92, w, 4); }); }],
  dart: [512, 512, (c, w) => { fill(c, '#17151a'); const o = w / 2, n = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5]; const seg = (i: number, a: number, b: number, k: string) => { const t = (i - .5) * Math.PI / 10 - Math.PI / 2; c.beginPath(); c.arc(o, o, b, t, t + Math.PI / 10); c.arc(o, o, a, t + Math.PI / 10, t, true); c.closePath(); c.fillStyle = k; c.fill(); };
    n.forEach((q, i) => { const d = i % 2; seg(i, 22, 196, d ? '#e8dcb8' : '#1d1b1c'); seg(i, 108, 122, d ? '#2f7a45' : '#b83227'); seg(i, 184, 198, d ? '#2f7a45' : '#b83227'); const a = i * Math.PI / 10 - Math.PI / 2; small(c, String(q), o + Math.cos(a) * 225, o + Math.sin(a) * 225, 32, '#e8dcb8'); }); disc(c, o, o, 22, '#2f7a45'); disc(c, o, o, 10, '#b83227'); c.strokeStyle = 'rgba(200,200,205,.7)'; c.lineWidth = 2; for (const r of [10, 22, 108, 122, 184, 198]) { c.beginPath(); c.arc(o, o, r, 0, 7); c.stroke(); } }],
  pitch: [768, 400, (c, w, h) => { for (let i = 0; i < 12; i++) fill(c, i % 2 ? '#2f7d43' : '#37894b', i * 64, 0, 65, h); c.strokeStyle = 'rgba(255,255,250,.85)'; c.lineWidth = 5; c.strokeRect(14, 14, w - 28, h - 28); c.beginPath(); c.moveTo(w / 2, 14); c.lineTo(w / 2, h - 14); c.moveTo(w / 2 + 58, h / 2); c.arc(w / 2, h / 2, 58, 0, 7); c.stroke(); for (const x of [14, w - 124]) c.strokeRect(x, 100, 110, 200); for (const x of [14, w - 64]) c.strokeRect(x, 146, 50, 108); disc(c, w / 2, h / 2, 6, '#fffffa'); }],
  pinfield: [512, 900, (c, w, h) => { grade(c, w, h, '#2a1a5e', '#5a2a80', '#c23a5c', '#f08a35'); rays(c, 256, 420, 20, 'rgba(255,210,90,.22)', 900); disc(c, 256, 300, 150, '#f6c23a'); disc(c, 256, 300, 126, '#e2472f'); poly(c, [256, 196, 282, 270, 358, 272, 298, 318, 320, 392, 256, 348, 192, 392, 214, 318, 154, 272, 230, 270], '#fff3c4', 6); for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; disc(c, 256 + Math.cos(a) * 190, 300 + Math.sin(a) * 190, 15, i % 2 ? '#4fe0d0' : '#ffe27a'); }
    for (let i = 0; i < 5; i++) poly(c, [150 + i * 48, 570, 174 + i * 48, 530, 198 + i * 48, 570], ['#4fe0d0', '#ffe27a', '#ff6a9a', '#ffe27a', '#4fe0d0'][i], 4); lettering(c, 'COMET', 256, 650, 92, C.white, 20); poly(c, [30, 700, 60, 700, 180, 800, 160, 830], '#33205f', 5); poly(c, [482, 700, 452, 700, 332, 800, 352, 830], '#33205f', 5); }],
  tv_pinback: [640, 640, (c, w, h) => { grade(c, w, h, '#1b1244', '#4a2378', '#d2455a', '#ffb347'); const r = random(9); for (let i = 0; i < 60; i++) disc(c, r() * w, r() * 380, 1 + r() * 2.6, '#fff3d0'); poly(c, [40, 90, 470, 300, 430, 390], '#ffd98a'); poly(c, [130, 160, 470, 310, 440, 380], '#fff6d4'); burst(c, 452, 346, 92, 14, '#ff7a2a', 8); burst(c, 452, 346, 56, 12, '#fff0a0', 0); lettering(c, 'COMET', 300, 500, 150, C.yellow, 34); fill(c, '#120c22', 90, 580, 460, 46); small(c, '0 4 7 1 2 0 0', 320, 604, 36, '#ff8a3a'); }],
  tv_juke: [512, 300, (c, w, h) => { grade(c, w, h, '#fff1cc', '#ffd890'); for (let i = 0; i < 3; i++) for (let j = 0; j < 6; j++) { const x = 14 + i * 166, y = 12 + j * 47; fill(c, '#fffaf0', x, y, 154, 40); fill(c, ['#d8452f', '#1f7f8c', '#d99a2a'][(i + j) % 3], x, y + 17, 154, 6); fill(c, '#4a3a30', x + 14, y + 7, 70 + (i * 31 + j * 17) % 56, 4); fill(c, '#4a3a30', x + 14, y + 30, 60 + (i * 19 + j * 29) % 60, 4); } }],
  popsign: [640, 160, (c, w, h) => { fill(c, '#b52a22'); c.strokeStyle = '#f4d38a'; c.lineWidth = 9; c.strokeRect(12, 12, w - 24, h - 24); serif(c, 'POPCORN', w / 2, 112, 104, '#fbe7b4'); }],
  tv_score: [512, 256, (c, w) => { fill(c, '#14161c'); small(c, 'HOME', 120, 40, 34, '#e8e4d8'); small(c, 'AWAY', 392, 40, 34, '#e8e4d8'); small(c, '24', 120, 130, 128, '#ff5a3a'); small(c, '21', 392, 130, 128, '#ff5a3a'); small(c, '3:07', w / 2, 220, 50, '#ffc23a'); }],
  backboard: [768, 568, (c, w, h) => { fill(c, '#efece2'); c.strokeStyle = '#c0392b'; c.lineWidth = 26; c.strokeRect(13, 13, w - 26, h - 26); c.lineWidth = 16; c.strokeRect(w / 2 - 128, 236, 256, 210); const r = random(4); for (let i = 0; i < 60; i++) { c.globalAlpha = .1; disc(c, 180 + r() * 420, 160 + r() * 330, 9 + r() * 20, '#8a6a50'); } c.globalAlpha = 1; }],
  print1: [512, 700, (c, w, h) => { grade(c, w, h, '#1f2a5c', '#d2455a', '#ffb347'); disc(c, 256, 330, 150, '#ffe08a'); poly(c, [90, 700, 190, 420, 322, 420, 422, 700], '#2a2036'); fill(c, '#7fe0ff', 200, 440, 112, 86); poly(c, [170, 548, 342, 548, 360, 590, 152, 590], '#e2472f'); disc(c, 210, 566, 12, '#ffe27a'); disc(c, 300, 566, 12, '#4fe0d0'); lettering(c, 'FAMILY', 256, 90, 96, C.white, 22); lettering(c, 'HIGH SCORE', 256, 178, 70, C.yellow, 18); small(c, 'EVERY FRIDAY, LOSER WASHES UP', 256, 670, 25, '#ffe9c0'); }],
  print2: [512, 700, (c, w, h) => { fill(c, '#efe4cc'); disc(c, 256, 300, 190, '#d2603a'); c.strokeStyle = '#2a2320'; c.lineWidth = 9; c.beginPath(); c.arc(256, 300, 190, 0, 7); c.moveTo(66, 300); c.lineTo(446, 300); c.moveTo(256, 110); c.lineTo(256, 490); c.moveTo(120, 166); c.quadraticCurveTo(230, 300, 120, 434); c.moveTo(392, 166); c.quadraticCurveTo(282, 300, 392, 434); c.stroke(); serif(c, 'Driveway', 256, 590, 74, '#2a2320'); serif(c, 'CHAMPIONS', 256, 650, 46, '#d2603a'); fill(c, '#2a2320', 80, 670, 352, 4); void h; void w; }],
};
