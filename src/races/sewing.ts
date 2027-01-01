import { Art, age, cloth, fill, grain, oval, poly, random, serif, small } from '../art';
import { Layout, box, cyl } from '../layout';
import { Path, PathDef } from '../path';
import type { Collider } from '../racers';
import { trackLayout } from '../track';
import '../beside/sewing';

/** The long dresser top stands a little higher than the sewing table, across a gap you can see the floor through. */
export const DRESSER = 7.5, FLOOR = -76;
const D = DRESSER + .1, B = 8.1;
/** Points of a round bend: middle, start and end angle in degrees (0 is +x, 90 is +z), height. */
const bend = (x: number, z: number, a0: number, a1: number, y: number, r = 14) => [0, 1, 2, 3].map((i): [number, number, number] => { const a = (a0 + (a1 - a0) * i / 3) * Math.PI / 180; return [x + Math.cos(a) * r, y, z + Math.sin(a) * r]; });

/**
 * Along the quilt, through the buttons and under the arm of the sewing machine, up the open sewing box, over a tape measure
 * to the dresser, out over the gap again on two yardsticks, round on top of the shirt boxes and home along a zip, past grandma's things,
 * and back over two rulers and a paper pattern in the window.
 */
export const SEWING: PathDef = {
  halfWidth: 6.2, bank: .02, base: 'felt',
  grounds: [{ x0: -125, x1: 125, z0: -42, z1: 78, y: 0, kind: 'wood' }, { x0: -126, x1: 114, z0: -114, z1: -72, y: DRESSER, kind: 'wood' }],
  points: [
    [-36, .3, 62], [-10, .3, 62], [18, .3, 62], [46, .3, 62], [72, .3, 62], [86, .3, 62], [100, .4, 62], [111, .5, 57.6], [115.6, .5, 47], [111, .5, 36.4], [100, .4, 32], [86, .3, 32], [68, .2, 32], [44, .2, 32], [22, .2, 32], [0, .2, 32], [-20, .2, 33], [-40, .2, 34],
    [-60, .3, 33.2], [-73.6, .4, 27.6], [-79.4, .5, 14.6], [-73.6, .4, 1.6], [-60, .3, -4], [-40, .2, -4], [-24, .2, -4], [-6, 1.1, -4], [13, 2.7, -4], [36, 5.4, -4], [62, 8.1, -4], [76, 8.1, -4.2], [88.5, 8.1, -8], [95.6, 8.1, -16], [98, 8.1, -27],
    [98, 8.1, -40], [98, 8.1, -58], [98, 8.1, -71], [95.4, 8, -81], [88, 7.8, -89], [77, D, -92.2],
    ...bend(62, -78.2, 270, 180, D), [48, 8, -66], [48, 8, -52], ...bend(34, -40, 0, 90, B), [19, B, -26], ...bend(4, -40, 90, 180, B), [-10, B, -52], [-10, B, -66], ...bend(-24, -80, 0, -90, D), [-38, D, -94.3], [-56, D, -95], [-76, D, -94], [-93, 7.7, -90.5], [-103.5, 7.9, -81],
    [-106, 8, -68], [-106, 8, -52], [-106, 7.9, -38], [-106, 5.4, -22], [-106, 2.2, -5], [-106, .4, 11], [-106, .2, 28], [-104, .2, 44], [-95, .2, 56.5], [-80, .2, 61.6], [-60, .3, 62],
  ],
  pads: [[50, 62, 0], [66, 32, 2.6], [-48, -4, 0], [-106, 14, 0]],
  surfaces: [
    { id: 'quilt', kind: 'cloth', from: [-56, 62], to: [80, 62], y: .3 },
    { id: 'bed', kind: 'metal', from: [21, 32], to: [-3, 32], y: .7 },
    // Short boxes and long ramps: with tops any sharper a car at full speed flies off each step into the next ramp.
    { id: 'tray1', kind: 'wood', from: [10, -4], to: [16, -4], y: 2.7, rail: true }, { id: 'tray2', kind: 'wood', from: [36, -4], to: [43, -4], y: 5.4, rail: true }, { id: 'tray3', kind: 'wood', from: [63, -4], to: [74, -4.2], y: 8.1, rail: true },
    { id: 'tape', kind: 'card', from: [97.4, -20], to: [97.8, -74], y: 8.1, rail: true },
    { id: 'sticks', kind: 'wood', from: [48, -75], to: [48, -41], y: 8, rail: true }, { id: 'boxes', kind: 'card', from: [29, -26], to: [9, -26], y: B, rail: true }, { id: 'zip', kind: 'cloth', from: [-10, -41], to: [-10, -75], y: B, rail: true },
    { id: 'lace', kind: 'cloth', from: [-27, -94], to: [-70, -94.4], y: D },
    { id: 'rulers', kind: 'wood', from: [-106, -74], to: [-106, -38], y: 8, rail: true },
    { id: 'pattern', kind: 'card', from: [-106, 13], to: [-82, 61.2], y: .1 },
  ],
  narrows: [{ id: 'tape', from: [98, -26], to: [98, -68], halfWidth: 4.2 }, { id: 'sticks', from: [48, -71], to: [48, -45], halfWidth: 4.8 }, { id: 'zip', from: [-10, -45], to: [-10, -71], halfWidth: 5 }, { id: 'rulers', from: [-106, -70], to: [-106, -42], halfWidth: 4.8 }],
  patches: [{ kind: 'crumbs', at: [48, 32], d: -1.2, w: 4.4, len: 18, say: 'Buttons!' }, { kind: 'butter', at: [-13, 32.6], d: 2.6, w: 2.8, len: 10, say: 'Oil!' }, { kind: 'honey', at: [-61, -95], d: 3, w: 2.6, len: 9 }],
  hops: [{ at: [20, 62], d: -3, w: 2.2, power: .8 }, { at: [-33, -94], d: -2.8, w: 2.2, power: 1.1 }],
};

/** Things standing on the table: x, z, radius, height. tools/blender/room_sewing.py models each one at the same spot. */
const ON_TABLE: [number, number, number, number][] = [
  [9, 15, 6.6, 30], [9, 48.5, 3.4, .5], // sewing machine: pillar, end of the bed
  [-54, 14.4, 9.5, 11], [-104, 72, 3.4, 9], [82, 47, 6.4, 5], [67, 47, 2.6, 7], [57, 47, 2.6, 7], // pin cushion, thimble tower, tin, reels
  [38, 47, 2.6, 7], [26, 47.5, 2.6, 5], [-30, 48, 3.6, 5], [-44, 48, 2.6, 7], [-62, 47, 3.4, 9], // reels, chalk, wool
  [119, 71, 5, 11], [116, 22, 7, 13], [114, 2, 5, 12], [58, 15, 5.4, 9], [32, 14, 4.4, 8], [-24, 15, 3.4, 7], // jar, wool ball, oil can
  [-88, -30, 6.4, 11], [-66, -26, 6.4, 11], [-34, -26, 5, 4], [112, -30, 5.6, 14], [-91, 31, 2.8, 7], [-92, 3, 2.8, 7],
];
/** And on the dresser. */
const ON_DRESSER: [number, number, number, number][] = [
  [62, -107, 5.4, 22], [36, -110, 3, 16], [10, -106.4, 7.6, 18], [21, -106.4, 7.6, 18], [-14, -107, 5, 11], [-44, -108.6, 5, 24], [-72, -108, 5, 9], [-104, -106, 6, 26], [106, -104, 5.6, 12], [-61, -83.6, 3.4, 6], [-40, -78, 3.6, 7], [28, -79, 3, 7], [-74, -78.6, 3, 7],
];
/** Reels and boxes under the bridges and the raised felt. */
const UNDER: [number, number, number, number, number][] = [[98, -24, 3, 0, 7.6], [98, -38, 3, 0, 7.6], [-106, -38, 5, 0, 7.4], [-106, -26, 4, 0, 5.2], [92, -11, 3, 0, 7.4], [44, -30, 3, 0, 7.6], [48, -39.4, 4, 0, 7.4], [19, -26, 7, 0, 7.4], [-6, -30, 3, 0, 7.6], [-10, -39.4, 4, 0, 7.4], [26, -4, 2.4, 0, 2.9], [53, -4, 2.4, 0, 5.6]];

export function layout(): Layout {
  const path = new Path(SEWING);
  const colliders: Collider[] = [...ON_TABLE.map(([x, z, r, h]) => cyl(x, z, r, 0, h)), ...ON_DRESSER.map(([x, z, r, h]) => cyl(x, z, r, DRESSER, DRESSER + h)), ...UNDER.map(([x, z, r, a, b]) => cyl(x, z, r, a, b, true)), box(9, 16, 28, 11, 11, 44), ...trackLayout(path).colliders];
  return { id: 'sewing', sun: [-1, .35, .1], windows: [{ wall: -170, y0: 2, y1: 106, z0: -98, z1: -14 }, { wall: -170, y0: 2, y1: 106, z0: 6, z1: 90 }],
    world: { kind: 'car', path, laps: 3, colliders, gates: [], winds: [], bounds: { x: 126, y: 200, z: 114 }, movers: [
      { id: 'needle', r: 1.3, h: 12, move: { k: 'slide', a: [9, 6.5, 36.2], b: [9, .9, 36.2], time: 1.9 } },
      { id: 'pendulum', r: 0, h: 0, move: { k: 'swing', at: [150, 62, -150], angle: .16, time: 6.1, axis: 'z' } },
    ] } };
}

const curl = (c: Parameters<Art[2]>[0], x: number, y: number, s: number, flip: number) => {  // one gilt scroll with its leaves
  c.save(); c.translate(x, y); c.scale(flip * s, s); c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(40, -46, 96, -40, 104, -8); c.bezierCurveTo(108, 18, 76, 26, 70, 6); c.bezierCurveTo(68, -8, 84, -12, 88, -2); c.stroke();
  c.beginPath(); c.moveTo(10, 6); c.bezierCurveTo(50, 40, 110, 40, 150, 4); c.stroke(); for (let i = 0; i < 5; i++) oval(c, 34 + i * 26, 27 + (i === 0 || i === 4 ? -7 : 2), 10, 4, c.strokeStyle as string, .5 - i * .25); c.restore();
};
const portrait = (c: Parameters<Art[2]>[0], w: number, h: number, back: string) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#cbb48d'); g.addColorStop(1, back); c.fillStyle = g; c.fillRect(0, 0, w, h); };
const person = (c: Parameters<Art[2]>[0], x: number, y: number, s: number, coat: string, hair: string, long: boolean) => {
  c.save(); c.translate(x, y); c.scale(s, s); poly(c, [-74, 190, -62, 96, -26, 72, 26, 72, 62, 96, 74, 190], coat); poly(c, [-14, 56, 14, 56, 20, 86, 0, 100, -20, 86], '#bd9c72'); if (long) oval(c, 0, 16, 50, 58, hair); oval(c, 0, 14, 34, 45, '#d3b388'); oval(c, 0, -22, 40, 24, hair); poly(c, [-20, 80, 0, 104, 20, 80, 26, 92, 0, 124, -26, 92], '#e8d9b8');
  for (const d of [-1, 1]) { oval(c, d * 13, 10, 4, 3.4, '#33261a'); c.strokeStyle = '#6b5036'; c.lineWidth = 3; c.beginPath(); c.arc(d * 13, 6, 9, 3.6, 5.8); c.stroke(); } c.beginPath(); c.arc(0, 26, 11, .4, 2.7); c.stroke(); c.restore();
};
export const ART: Record<string, Art> = {
  // The tape measure across the gap: 21 inches, read from the table side
  tape: [160, 1024, (c, w, h) => {
    fill(c, '#e8bb3d'); const one = h / 21;
    for (let i = 0; i < 21 * 8; i++) { const y = h - i * one / 8, l = i % 8 === 0 ? w : i % 4 === 0 ? 40 : i % 2 === 0 ? 27 : 17; c.fillStyle = '#2b2119'; c.fillRect(0, y - 1, l, i % 8 ? 1.6 : 2.4); if (i % 8) c.fillRect(w - l, y - 1, l, 1.6); }
    for (let i = 1; i <= 21; i++) small(c, String(i), w / 2, h - (i - .5) * one, 34, i % 12 === 0 ? '#b1332a' : '#2b2119'); grain(c, .07); age(c, .12);
  }],
  // Gilt name and scrolls on the arm of the machine
  machine: [640, 200, (c, w, h) => {
    fill(c, '#141315'); c.strokeStyle = '#d2a24a'; c.lineWidth = 3; c.strokeRect(10, 10, w - 20, h - 20); c.lineWidth = 1.5; c.strokeRect(18, 18, w - 36, h - 36); serif(c, 'Larkfield', w / 2, 112, 76, '#dcae57', 'italic 700'); small(c, 'SILENT  STITCH', w / 2, 146, 20, '#d2a24a');
    c.strokeStyle = '#d2a24a'; c.lineWidth = 3.4; curl(c, 164, 62, .84, -1); curl(c, 476, 62, .84, 1); curl(c, 164, 150, .6, -1); curl(c, 476, 150, .6, 1);
  }],
  // Label on the button tin and the tea caddy
  tin: [512, 256, (c, w, h) => {
    fill(c, '#6f8f86'); for (let i = 0; i < 9; i++) for (let j = 0; j < 5; j++) { const x = 28 + i * 58 + (j % 2) * 29, y = 24 + j * 52; for (let k = 0; k < 5; k++) oval(c, x + Math.cos(k * 1.2566) * 8, y + Math.sin(k * 1.2566) * 8, 6.4, 6.4, j % 2 ? '#e8cdbd' : '#f0e3c4'); oval(c, x, y, 5, 5, '#c98f3a'); }
    oval(c, w / 2, h / 2, 158, 80, '#b1864a'); oval(c, w / 2, h / 2, 150, 73, '#f3e8cf'); serif(c, 'Assorted', w / 2, 122, 42, '#7a3b2c', 'italic 700'); serif(c, 'BUTTONS', w / 2, 168, 40, '#2f4a45'); grain(c, .08); age(c, .2);
  }],
  // Cross-stitch sampler in a frame
  sampler: [418, 506, (c, w, h) => {
    fill(c, '#efe5cf'); const q = 11, x = (i: number, j: number, col: string) => { c.strokeStyle = col; c.lineWidth = 3.4; c.beginPath(); c.moveTo(i * q + 2, j * q + 2); c.lineTo(i * q + q - 1, j * q + q - 1); c.moveTo(i * q + q - 1, j * q + 2); c.lineTo(i * q + 2, j * q + q - 1); c.stroke(); };
    for (let i = 1; i < 37; i++) { for (const j of [1, 44]) x(i, j, i % 3 ? '#a5453a' : '#5d7f4e'); } for (let j = 1; j < 45; j++) for (const i of [1, 36]) x(i, j, j % 3 ? '#a5453a' : '#5d7f4e');
    ['.....###.....', '....#####....', '...#######...', '..#########..', '.###########.', '..ooooooooo..', '..owwoooowwo.', '..owwoddowwo.', '..ooooddoooo.', '..ooooddoooo.'].forEach((r, j) => [...r].forEach((k, i) => { const col = { '#': '#a5453a', o: '#d9a944', w: '#4f7f8f', d: '#6b4429' }[k]; if (col) x(i + 12, j + 21, col); }));
    for (let i = 4; i < 34; i++) x(i, 31, '#5d7f4e'); for (const [a, b] of [[6, 26], [29, 26]]) for (let j = 0; j < 5; j++) for (let i = -2; i < 3; i++) if (Math.abs(i) + Math.abs(j - 2) < 4) x(a + i, b + j - 2, '#6a9850'); for (const a of [6, 29]) for (const j of [29, 30]) x(a, j, '#6b4429');
    for (let k = 0; k < 6; k++) { const a = 6 + k * 5; for (const [i, j] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) x(a + i, 36 + j, k % 2 ? '#a4557a' : '#4f7f8f'); x(a, 36, '#d9a944'); }
    small(c, 'HOME', w / 2, 86, 74, '#4f7f8f'); small(c, 'SWEET HOME', w / 2, 158, 46, '#a5453a'); small(c, 'A STITCH IN TIME', w / 2, 446, 28, '#6b4429'); cloth(c, .16, 0, 0, w, h);
  }],
  // Pattern envelope with two frocks, framed by the door
  fashion: [400, 540, (c, w, h) => {
    fill(c, '#e6d9bd'); fill(c, '#a5453a', 0, 0, w, 78); serif(c, 'Home Dressmaker', w / 2, 52, 40, '#f3e8cf', 'italic 700'); fill(c, '#cfdcd6', 26, 100, w - 52, 356);
    for (const [x, a, b, hair] of [[138, '#c97f95', '#f3e6dc', '#5a3520'], [266, '#4f7f8f', '#efe6d4', '#b9803c']] as const) {
      poly(c, [x - 9, 160, x + 9, 160, x + 12, 186, x - 12, 186], '#e2bd96'); oval(c, x, 142, 19, 24, '#e2bd96'); oval(c, x, 128, 24, 17, hair); oval(c, x - 20, 142, 7, 15, hair); oval(c, x + 20, 142, 7, 15, hair); poly(c, [x - 34, 184, x + 34, 184, x + 44, 236, x + 32, 238, x + 21, 250, x + 66, 398, x - 66, 398, x - 21, 250, x - 32, 238, x - 44, 236], a);
      poly(c, [x - 16, 184, x, 208, x + 16, 184], b); fill(c, b, x - 22, 246, 44, 9); for (let i = 0; i < 26; i++) { const t = (i * 37 % 100) / 100, y = 268 + (i * 53 % 124), s = 21 + (y - 250) * .29; oval(c, x + (t * 2 - 1) * s, y, 4, 4, b); } for (const d of [-1, 1]) { poly(c, [x + d * 12 - 5, 398, x + d * 12 + 5, 398, x + d * 12 + 4, 432, x + d * 12 - 4, 432], '#e2bd96'); oval(c, x + d * 15, 436, 12, 6, '#3a2a22'); }
    }
    small(c, 'SIZE 12   4 PIECES', w / 2, 482, 24, '#4a3a2c'); small(c, 'EASY TO SEW', w / 2, 512, 20, '#a5453a'); grain(c, .1); age(c, .26);
  }],
  // Glowing tuning scale of the wireless
  dial: [350, 260, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h, 20, w / 2, h, 300); g.addColorStop(0, '#fbe3a4'); g.addColorStop(1, '#d9a95c'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.strokeStyle = '#5a3018'; c.lineWidth = 3;
    for (const r of [120, 168, 212]) { c.beginPath(); c.arc(w / 2, h - 14, r, Math.PI * 1.08, Math.PI * 1.92); c.stroke(); } for (let i = 0; i <= 28; i++) { const a = Math.PI * (1.08 + i * .03), l = i % 4 ? 10 : 22; c.beginPath(); c.moveTo(w / 2 + Math.cos(a) * 212, h - 14 + Math.sin(a) * 212); c.lineTo(w / 2 + Math.cos(a) * (212 - l), h - 14 + Math.sin(a) * (212 - l)); c.stroke(); }
    ['LONG', 'MEDIUM', 'SHORT'].forEach((t, i) => small(c, t, w / 2, h - 34 - [44, 88, 132][i], 20, '#5a3018')); c.strokeStyle = '#b1332a'; c.lineWidth = 5; c.beginPath(); c.moveTo(w / 2, h - 14); c.lineTo(w / 2 + 116, h - 204); c.stroke(); oval(c, w / 2, h - 14, 16, 16, '#5a3018');
  }],
  // Two old photographs: a wedding pair, and a dog in the garden
  photo: [360, 512, (c, w, h) => { portrait(c, w, h, '#6d573c'); const r = random(4); for (let i = 0; i < 70; i++) { c.globalAlpha = .12; oval(c, r() * w, r() * 300, 20 + r() * 34, 14 + r() * 22, '#5a4830'); } c.globalAlpha = 1; person(c, 118, 206, 1.35, '#2f2419', '#33261a', false); person(c, 246, 246, 1.25, '#efe2c4', '#5a4028', true); for (let i = 0; i < 9; i++) oval(c, 246 + Math.cos(i * 2.4) * 6 * Math.sqrt(i) * 2, 452 + Math.sin(i * 2.4) * 6 * Math.sqrt(i) * 1.6, 11, 10, i % 2 ? '#f0e4c8' : '#c9ae82'); grain(c, .16); age(c, .4); }],
  photo2: [384, 256, (c, w, h) => { portrait(c, w, h, '#7a6242'); fill(c, '#8d7650', 0, 168, w, 88); for (let i = 0; i < 11; i++) fill(c, '#a38c64', i * 36, 92, 24, 82); fill(c, '#a38c64', 0, 112, w, 9); oval(c, 200, 178, 66, 34, '#3a2a1c'); oval(c, 262, 138, 29, 26, '#3a2a1c'); oval(c, 288, 146, 18, 12, '#4d3926'); oval(c, 246, 140, 9, 23, '#241910', .3); oval(c, 304, 142, 5, 4, '#120c07'); oval(c, 268, 130, 3.4, 3.4, '#e8d9b8'); for (const x of [152, 172, 228, 248]) poly(c, [x - 7, 190, x + 7, 190, x + 6, 234, x - 6, 234], '#33251a'); c.strokeStyle = '#3a2a1c'; c.lineWidth = 9; c.lineCap = 'round'; c.beginPath(); c.moveTo(138, 168); c.quadraticCurveTo(108, 150, 112, 116); c.stroke(); grain(c, .16); age(c, .4); }],
};
