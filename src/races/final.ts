import { Art, Ctx, burst, cloth, fill, oval, plane, poly, racer, random, serif, small } from '../art';
import { C, INK, dots, lettering, rays } from '../kit';
import { Layout, box, cyl, gate, hoops } from '../layout';
import { At, Path, PathDef } from '../path';
import { Collider, World } from '../racers';
import { ramp } from '../ramp';
import { trackLayout } from '../track';
import '../beside/final';

/** Half-size furniture on a floor at 0, so that planes can use the whole room. The table top is at T. */
export const T = 40, TABLE = { x: 158, z: 50 };
const up = (p: [number, number, number][]) => p.map(([x, h, z]) => [x, T + h, z] as [number, number, number]);
/** Places on the ruler bridge need their height, because another stretch of road runs under it. */
const B = T + 7, deck = (x: number, z: number): At => [x, z, B];

/** The end of the runway, x and height over the table: level, then it turns up like the deck of an aircraft carrier, and past the gap a long slope falls away under the flight, down to the cloth. */
const KICK: [number, number][] = [[11, 10.5], [13, 10.56], [15.5, 10.8], [18, 11.12], [21, 11.51], [24, 11.9], [27, 12.25], [31, 11.4], [35, 9.65], [40, 8.6], [44, 7.84], [52, 6.32], [62, 4.42], [72, 2.52], [79, 1.19], [84, .45], [89, .1]];
/** Down one ramp and straight up the next, their shared end only once. */
const over = (a: [number, number, number][], b: [number, number, number][]) => [...a, ...b.slice(1)];

/** Two laps of the party table: presents, the runway and its jump, wide round the cake, cheese and crackers, juice, under the rulers, close round the cake the other way about and back over them. */
export const FINAL: PathDef = {
  halfWidth: 5.2, bank: .055, grounds: [{ x0: -TABLE.x, x1: TABLE.x, z0: -TABLE.z, z1: TABLE.z, y: T, kind: 'cloth' }],
  points: up([
    [-12, 10.5, 36], [-4, 10.5, 36], [4, 10.5, 36], ...KICK.map(([x, y]): [number, number, number] => [x, y, 36]), [98, .1, 35.8], [114, .1, 34.8], [131, .1, 30.6], [145, .1, 18.4], [150.4, .1, 0], [145, .1, -18.4], [131, .1, -30.6], [119, .1, -34],
    ...ramp(.1, 1.8, [[108, -35.6], [102, -35.9], [96, -36.3], [90, -36.5]]), [83, 1.8, -36.5], [70, 1.8, -36.5], [57, 1.8, -36.3], ...over(ramp(1.8, .1, [[54, -36.2], [48, -35.7], [42, -34.8], [37.5, -34.1]]), ramp(.1, 2.2, [[37.5, -34.1], [33, -33.5], [27, -32.4], [20, -31.7]])),
    [12, 2.2, -31.6], [3, 2.2, -31.8], [-6, 2.2, -32.4], ...ramp(2.2, .1, [[-14, -33.1], [-20, -33.8], [-26, -34.6], [-33, -35.5]]), [-37, .1, -36], ...ramp(.1, 2.4, [[-41, -36.2], [-47, -36.4], [-53, -36.5], [-60, -36.4]]), [-67, 2.4, -36.3], [-76, 2.4, -36.2], [-85, 2.4, -36.1], ...ramp(2.4, .1, [[-92, -36], [-98, -36], [-104, -36.2], [-111, -36.4]]), [-117, .1, -36.5], [-127, .1, -36.5], [-138, .1, -36.5], [-144, .1, -34.9], [-148.4, .1, -30.5], [-150, .1, -24.5], [-148.4, .1, -18.5], [-144, .1, -14.1], [-138, .1, -12.5], [-125, .1, -12.5],
    [-110, .1, -12.5], [-90, .1, -13], [-68, .1, -13], [-46, .1, -12.5], [-30, .1, -10.4], [-15, .1, -5.5], [0, .1, 0], [15, .1, 5.5], [30, .1, 10.4], [46, .1, 12.5], [60, .1, 12.9], [73, .1, 13.4], [86, .1, 15.6], [99, .1, 18.4], [114, .1, 19.6], [123.8, .1, 17], [131, .1, 9.8], [133.6, .1, 0], [131, .1, -9.8], [123.8, .1, -17], [114, .1, -19.6], [99, .1, -18.4], [86, .1, -15.6],
    ...ramp(.1, 7, [[72, -12.8], [66, -12.8], [60, -12.8], [53, -12.7], [46, -12.4], [40, -12], [33, -11], [27, -9.6]]), [20, 7, -7.4], [13, 7, -4.8], [0, 7, 0], [-13, 7, 4.8], [-20, 7, 7.4], ...ramp(7, .1, [[-27, 9.6], [-33, 11], [-40, 12], [-46, 12.4], [-53, 12.7], [-60, 12.8], [-66, 12.7], [-72, 12.6]]), [-78, .1, 12.5], [-94, .1, 12.3], [-112, .1, 12.5], [-125, .1, 12.4], [-137, .1, 12.4], [-143, .1, 14], [-147.4, .1, 18.4], [-149, .1, 24.4], [-147.4, .1, 30.4], [-143, .1, 34.8], [-137, .1, 36.4],
    ...ramp(.1, 3.5, [[-126, 36.4], [-120, 36.3], [-114, 36.2], [-108, 36.1], [-102, 36]]), [-97, 3.5, 36], ...ramp(3.5, 7, [[-92, 36], [-86, 36], [-80, 36], [-74, 36], [-68, 36]]), [-63, 7, 36], ...ramp(7, 10.5, [[-58, 36], [-52, 36], [-46, 36], [-40, 36], [-34, 36]]), [-29, 10.5, 36], [-21, 10.5, 36],
  ]),
  gap: { from: [24, 36], to: [40, 36] },
  pads: [[8, 36, 0], [100, -35.4, 0], [66, 12.8, 2.2], [-104, 12.4, -2.2], [-20, -33.7, 2.4]],
  // tools/blender/room_final.py models these objects by id.
  surfaces: [
    { id: 'gift1', kind: 'card', from: [-102, 36], to: [-92, 36], y: T + 3.5, rail: true, slope: true }, { id: 'gift2', kind: 'card', from: [-68, 36], to: [-58, 36], y: T + 7, rail: true, slope: true },
    { id: 'runway', kind: 'wood', from: [-34, 36], to: [11, 36], y: T + 10.5, rail: true, slope: true },
    { id: 'cheese', kind: 'wood', from: [88, -36.5], to: [56, -36.3], y: T + 1.8, slope: true },
    { id: 'platter', kind: 'metal', from: [20, -31.7], to: [-14, -33.1], y: T + 2.2, slope: true },
    { id: 'album', kind: 'book', from: [-60, -36.4], to: [-92, -36], y: T + 2.4, slope: true },
    { id: 'napkin', kind: 'cloth', from: [-113, -12.5], to: [-76, -13], y: T + .15 },
    { id: 'rulers', kind: 'wood', from: deck(26, -9.4), to: deck(-26, 9.4), y: B, rail: true, slope: true },
  ],
  narrows: [{ id: 'rulers', from: deck(26, -9.4), to: deck(-26, 9.4), halfWidth: 3.7 }],
  patches: [
    { kind: 'flour', at: [149, 9], d: -2.4, w: 2.3, len: 13, say: 'Icing sugar!' }, { kind: 'ice', at: [40, -34.2], d: 1.8, w: 2.7, len: 11 },
    { kind: 'honey', at: [-60, -13], d: 0, w: 3.6, len: 10 }, { kind: 'crumbs', at: [-88, 12.4], d: 0, w: 4.2, len: 13 },
  ],
  hops: [{ at: [-74, -13], d: 1.8, w: 2.4 }, { at: [-76, 12.5], d: 2.4, w: 2 }],
};

/** The plane lap: off the runway, over the cake, right at the open doors, through the big shelf, round by the kitchen, under the bunting, out over the armchair in the window corner, and home between the lamps, with a wide swing over the far corner of the table. */
export const FLIGHT: PathDef = {
  halfWidth: 5,
  points: [
    [-12, 57, 36], [14, 59, 36], [40, 63, 33], [66, 69, 24], [90, 76, 12], [114, 81, 4], [138, 81, 5], [157, 78, 18], [167, 74, 42], [166, 71, 68], [151, 68, 88], [126, 66, 99], [96, 67, 100],
    [66, 70, 97], [36, 73, 92], [6, 74.5, 89], [-24, 75, 88], [-56, 75, 88], [-84, 73, 87], [-110, 70, 82], [-134, 68, 68], [-150, 66, 45], [-157, 64, 16], [-155, 62, -16], [-146, 60, -46], [-128, 59, -72], [-102, 59, -88],
    [-72, 60, -94], [-40, 62, -95], [-8, 64, -95], [24, 66, -94], [56, 69, -95], [90, 73, -97], [124, 78, -95], [150, 83, -81], [161, 87, -57], [154, 91, -34], [133, 94, -20], [106, 96.5, -10], [88, 98, 0], [68, 98, 9.5], [48, 98, 14.4], [36, 98, 10.2], [24, 98, 0], [12, 98, -10.2], [0, 98, -14.4], [-12, 97.6, -10.2], [-24, 97, 0], [-36, 96, 10.2], [-49, 95, 15],
    [-64, 93, 9.5], [-78, 90.5, -12], [-94, 88, -35], [-117, 84.5, -43], [-137, 81, -28], [-144.5, 76.5, 5], [-143, 70, 36], [-128, 64, 50], [-104, 60, 49], [-80, 58, 41], [-56, 57, 37], [-34, 56.5, 36],
  ],
};
const HOOPS: Parameters<typeof hoops>[1] = [
  [-4, 59.6, 36.2, 8.3], [154.3, 78.6, 13.3, 8], [96.6, 67.2, 96, 8], [-80.3, 76.4, 87.3, 8.5, { by: [0, 4, 0], time: 7 }], [-145.7, 60.8, -28.9, 8.5],
  [-78.6, 56.3, -101.3, 7.9], [58, 69.5, -95, 8.4], [158, 85.5, -68, 8.4], [72.3, 94.3, 11.6, 7.6], [-104, 86.8, -41, 8.3], [-92.2, 59, 52.8, 8.3],
];
export const ROOM = { x: 200, y: 140, z: 135 };

/** Things standing on the table: x, z, radius, height. */
export const ON_TABLE: [number, number, number, number][] = [
  [114, 0, 13, 13], [114, 0, 8.6, 25], // cake, bottom and top tier with its candles
  [32, -22.1, 5.1, 14], [72, -46.6, 2.8, 3.2], [27, -46.5, 2, 9], // ice bucket, glass
  [-60, -24.6, 5.6, 2], [-28, -23, 5.4, 2], [62, -25, 5.6, 2], [-94, -24.6, 5, 6], [80, -3.5, 3, 2], // plates, popcorn bowl, cup cake
  [-118, -24.8, 2.4, 9], [-46, -25.6, 2, 9], [-10, -20.5, 2.4, 9], [71, .5, 2.2, 9], // glasses
  [-58, 24.6, 5.6, 2], [-28, 25, 5.6, 2], [30, 24, 5.6, 2], [62, 24.3, 5.4, 2], [88, 4, 2.6, 5], // plates and a cup cake on the south side
  [-108, 24.4, 4.6, 8], [-82, 24.4, 2.4, 9], [-6, 24.6, 2.4, 9], [46, 24.6, 2.2, 9], // sweet jar, glasses
  [152, 43, 4, 14], [152, -43, 4, 14], [-152.5, 44.5, 3.6, 13], [-153, -45, 3.4, 14], [-153, 0, 3, 8], // bottles, candles
  [-23, 8.3, 2.6, 6.2], [23, -8.3, 2.6, 6.2], // tins under the ruler bridge
];
/** Balloon arch over the start line: angle runs over the runway from one foot to the other. */
export const ARCH = Array.from({ length: 11 }, (_, i) => { const a = i / 10 * Math.PI; return { z: 36 + Math.cos(a) * 12, y: T + 3 + Math.sin(a) * 26 }; });

/** Everything solid, shared by both legs. */
function solids(road: Path): Collider[] {
  const c: Collider[] = ON_TABLE.map(([x, z, r, h]) => cyl(x, z, r, T, T + h));
  for (const { y, z } of ARCH) c.push(cyl(-12, z, 2.9, y - 2.9, y + 2.9));
  // Table with its cloth, presents and the runway
  c.push(box(0, T - 4, 0, TABLE.x * 2, 4, TABLE.z * 2), box(-97, T, 36, 11, 3.4, 15), box(-63, T, 36, 11, 6.9, 15.5), box(-11.5, T + 9.4, 36, 46, 1, 14));
  for (const s of [-1, 1]) for (const t of [-1, 1]) c.push(box(s * 146, 0, t * 40, 6, T - 4, 6));
  // Chairs
  for (const x of [-110, -66, -22, 22, 66, 110]) for (const s of [-1, 1]) c.push(box(x, 0, s * 63, 22, 25, 22), box(x, 25, s * 73, 22, 26, 3));
  // Big shelf the planes fly through: two cells wide, four high
  for (const z of [73, 103, 133]) c.push(box(-40, 0, z, 16, 122, 2)); for (const y of [0, 30, 60, 90, 120]) c.push(box(-40, y, 103, 16, 2, 62));
  for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1], [1, 2], [0, 3], [1, 3]]) c.push(box(-40, j * 30 + 2, 88 + i * 30, 13, 27, 28));
  // Kitchen along the west wall: counter, wall cupboards, hood
  c.push(box(-186, 0, -4, 28, 46, 170), box(-192, 80, -58, 16, 38, 62), box(-192, 80, 50, 16, 38, 62), box(-190, 76, -4, 20, 64, 30));
  // Sofa, side tables, lamp, media chest, armchair
  c.push(box(-62, 0, -116, 104, 20, 34), box(-62, 20, -128, 104, 20, 12), box(-112, 20, -116, 9, 10, 34), box(-12, 20, -116, 9, 10, 34), cyl(8, -118, 9, 0, 24), cyl(8, -118, 9, 34, 50), box(140, 0, -104, 34, 20, 34), box(149, 20, -113, 34, 22, 12));
  // Sideboard, surfboard, plants
  c.push(box(52, 0, 122, 96, 42, 24), box(82, 42, 126, 16, 15, 12), box(28, 42, 126, 16, 10, 12), box(-104, 0, 131, 22, 108, 6), cyl(178, 114, 9, 0, 22), cyl(178, 114, 17, 26, 74), cyl(182, -118, 8, 0, 20), cyl(182, -118, 14, 24, 60));
  // Lamps over the table, a little wider than their cane rims for tall planes banking past; bunting, ceiling beams
  for (const x of [-48, 0, 48]) c.push(cyl(x, 0, 10.3, 92, 106), cyl(x, 0, .6, 106, 140));
  for (const [z, y] of [[-128, 100], [-114, 88], [-100, 82], [-86, 82], [-72, 88], [-58, 100]]) c.push(box(-8, y - 6, z, 2, 8, 14));
  return [...c, ...trackLayout(road).colliders];
}

const grade = (c: Ctx, x: number, y: number, w: number, h: number, ...k: string[]) => { const g = c.createLinearGradient(0, y, 0, y + h); k.forEach((q, i) => g.addColorStop(i / (k.length - 1), q)); c.fillStyle = g; c.fillRect(x, y, w, h); };
/** Snapshot in the album: white border, a sunset or a noon beach, and somebody's favourite toy. */
function photo(c: Ctx, x: number, y: number, w: number, h: number, turn: number, kind: number) {
  c.save(); c.translate(x, y); c.rotate(turn); fill(c, 'rgba(60,40,20,.25)', -w / 2 + 4, -h / 2 + 6, w, h); fill(c, '#fffaf0', -w / 2, -h / 2, w, h); const a = w - 20, b = h - 34; c.beginPath(); c.rect(-a / 2, -h / 2 + 10, a, b); c.clip(); const t = -h / 2 + 10;
  if (kind % 2) grade(c, -a / 2, t, a, b, '#5d5a94', '#ef8a5f', '#ffd98f'); else grade(c, -a / 2, t, a, b, '#58a9d8', '#bfe3ee'); fill(c, kind % 2 ? '#8a5870' : '#2f8fa8', -a / 2, t + b * .55, a, b * .2); fill(c, kind % 2 ? '#a8755a' : '#ecd6a0', -a / 2, t + b * .7, a, b * .3);
  if (kind === 0) racer(c, 0, t + b * .78, w / 210, '#e2472f', '#ffd23a'); else if (kind === 1) plane(c, 0, t + b * .36, w / 210, '#f4efe4', '#e2472f'); else if (kind === 2) { poly(c, [-60, t + b * .86, -44, t + b * .5, -30, t + b * .5, -22, t + b * .62, 8, t + b * .62, 16, t + b * .44, 34, t + b * .44, 54, t + b * .86], '#d9b46a', 3); poly(c, [24, t + b * .44, 24, t + b * .2, 50, t + b * .27, 24, t + b * .34], '#e2472f', 3); }
  else { oval(c, -a * .2, t + b * .55, 10, 10, '#ffe9a8'); poly(c, [0, t + b * .66, 34, t + b * .14, 34, t + b * .66], '#fff6e2', 3); poly(c, [-14, t + b * .68, 62, t + b * .68, 46, t + b * .8, 0, t + b * .8], '#2f5f8a', 3); } c.restore();
}

/** Printed things of this race, drawn at run time; tools/blender/room_final.py uses them as art_<name>. */
export const ART: Record<string, Art> = {
  sky_final: [1280, 640, (c, w, h) => { // the sun just above the sea
    grade(c, 0, 0, w, 360, '#3d5488', '#8a77a0', '#e58f7c', '#ffb868', '#ffe0a0'); const r = random(11);
    for (let i = 0; i < 38; i++) { c.globalAlpha = .12 + r() * .18; oval(c, r() * w, 60 + r() * 250, 70 + r() * 220, 4 + r() * 12, i % 3 ? '#ffcf9a' : '#6d6090', -.02); }
    for (let i = 6; i >= 0; i--) { c.globalAlpha = .13; oval(c, 540, 300, 30 + i * 32, 30 + i * 32, '#fff1bc'); } c.globalAlpha = 1; oval(c, 540, 300, 30, 30, '#fffbe2');
    grade(c, 0, 360, w, 190, '#ffc07c', '#c98272', '#5f7391', '#3e6f88'); for (let i = 0; i < 260; i++) { const y = 362 + r() ** 1.6 * 180, k = (y - 355) * .5; c.globalAlpha = .2 + r() * .5; fill(c, r() < .62 ? '#ffe2ac' : '#466286', i % 2 ? 540 + (r() - .5) * (80 + k * 5) : r() * w, y, 14 + k, 1 + k * .045); } c.globalAlpha = 1;
    poly(c, [900, 361, 960, 344, 1050, 336, 1120, 318, 1200, 330, 1280, 322, 1280, 361], '#77658a'); poly(c, [196, 352, 210, 296, 210, 352], '#fff3dc'); poly(c, [186, 354, 234, 354, 226, 362, 194, 362], '#5a4a66');
    grade(c, 0, 536, w, 104, '#e3b27e', '#c08a63'); for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(0, 536 + k * 7); for (let x = 0; x <= w; x += 40) c.lineTo(x, 536 + k * 7 + Math.sin(x * .02 + k * 2) * 5); c.lineWidth = 5 - k; c.strokeStyle = `rgba(255,246,226,${.8 - k * .22})`; c.stroke(); }
    for (let i = 0; i < 120; i++) { const x = r() * w; poly(c, [x, 640, x + 5, 640, x + (r() - .5) * 34, 640 - 26 - r() * 44], i % 2 ? '#7d7a4c' : '#a3935a'); }
  }],
  runway: [1024, 192, (c, w, h) => { fill(c, '#474b55'); const r = random(5); for (let i = 0; i < 1500; i++) fill(c, i % 2 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.1)', r() * w, r() * h, 4, 3); for (const y of [10, h - 18]) fill(c, '#f1ead6', 0, y, w, 8);
    for (const x of [24, w - 104]) for (let i = 0; i < 8; i++) if (i !== 3 && i !== 4) fill(c, '#f1ead6', x, 28 + i * 18, 80, 10); for (let x = 250; x < 800; x += 92) fill(c, '#f1ead6', x, h / 2 - 4, 54, 8);
    for (const [x, a, t] of [[172, Math.PI / 2, '36'], [w - 172, -Math.PI / 2, '18']] as const) { c.save(); c.translate(x, h / 2); c.rotate(a); small(c, t, 0, 0, 72, '#f1ead6'); c.restore(); } for (const x of [330, 420, 520]) for (const y of [70, 122]) { c.globalAlpha = .28; oval(c, x, y, 70, 4, '#15161a'); c.globalAlpha = 1; } }],
  wrap1: [256, 256, c => { fill(c, '#1f6f78'); for (const [x, y] of [[64, 64], [192, 192]]) burst(c, x, y, 40, 5, '#f4c44e', 0); for (const [x, y] of [[192, 64], [64, 192]]) { oval(c, x, y, 16, 16, '#f4efe2'); oval(c, x, y, 8, 8, '#e2664a'); } }],
  wrap2: [256, 256, c => { fill(c, '#f3e6cf'); for (let i = 0; i < 4; i++) { fill(c, '#d5503a', i * 64, 0, 24, 256); fill(c, '#e9a63a', i * 64 + 32, 0, 6, 256); } }],
  wrap3: [256, 256, c => { fill(c, '#3b4a86'); for (const [x, y] of [[64, 70], [192, 198]]) plane(c, x, y, .8, '#f4efe2', '#f0a83c'); for (const [x, y] of [[192, 70], [64, 198]]) { oval(c, x, y, 24, 11, '#cdd9ee'); oval(c, x - 14, y + 6, 18, 8, '#cdd9ee'); } }],
  flags: [960, 192, (c, _w, h) => [...'HOORAY'].forEach((t, i) => { const [a, b, k] = [['#d5503a', '#e77a5a', C.white], ['#f0b03c', '#f8ca6c', '#7a2f22'], ['#2b7f86', '#4a9ea0', C.white], ['#f3e6cf', '#e3cfa6', '#d5503a'], ['#3b4a86', '#5b6cac', '#f8ca6c'], ['#c86a8c', '#dd8ea8', C.white]][i]; fill(c, a, i * 160, 0, 160, h); dots(c, i * 160 + 8, 8, 144, h - 16, 26, 4, 4, b); serif(c, t, i * 160 + 80, 88, 84, k); })],
  album: [1024, 400, (c, w, h) => { for (const x of [0, w / 2]) { grade(c, x, 0, w / 2, h, '#efe2c4', '#e8d8b6'); } const g = c.createLinearGradient(w / 2 - 60, 0, w / 2 + 60, 0); g.addColorStop(0, 'rgba(90,60,30,0)'); g.addColorStop(.5, 'rgba(90,60,30,.5)'); g.addColorStop(1, 'rgba(90,60,30,0)'); c.fillStyle = g; c.fillRect(w / 2 - 60, 0, 120, h);
    ([[130, 150, 200, 170, -.05, 0], [360, 240, 210, 176, .06, 1], [650, 146, 206, 172, .04, 2], [880, 244, 200, 170, -.06, 3]] as const).forEach(([x, y, a, b, t, k]) => photo(c, x, y, a, b, t, k)); serif(c, 'High tide', 140, 290, 30, '#5a4030', 'italic 700'); serif(c, 'First flight!', 370, 84, 30, '#5a4030', 'italic 700'); serif(c, 'It lasted an hour', 660, 296, 28, '#5a4030', 'italic 700'); serif(c, 'Our boat', 880, 100, 30, '#5a4030', 'italic 700'); }],
  tag: [256, 128, (c, w, h) => { fill(c, '#f6ecd6'); c.lineWidth = 5; c.strokeStyle = '#c9543c'; c.strokeRect(10, 10, w - 20, h - 20); serif(c, 'for you', w / 2 + 6, h / 2 + 12, 46, '#4a3428', 'italic 700'); }],
  card: [360, 480, (c, w, h) => { fill(c, '#f0b03c'); rays(c, w / 2, 210, 18, '#f7c766', 600); burst(c, w / 2, 205, 130, 11, C.white, 7); racer(c, w / 2, 222, 1.5, '#d5503a', '#2b7f86'); lettering(c, 'GO!', w / 2, 92, 90, C.red, 16); serif(c, 'Another year faster', w / 2, h - 60, 34, '#4a2a1c'); }],
  fizz: [512, 160, (c, w, h) => { fill(c, '#1e6a72'); for (const x of [w / 4, w * 3 / 4]) { oval(c, x, h / 2, 108, 62, '#f3e6cf'); serif(c, 'Lighthouse', x, 76, 34, '#1e6a72'); small(c, 'LEMON FIZZ', x, 102, 22, '#d5503a'); } fill(c, '#e9a63a', 0, 0, w, 10); fill(c, '#e9a63a', 0, h - 10, w, 10); }],
  napkin: [512, 512, (c, w, h) => { fill(c, '#f6efe0'); c.globalAlpha = .5; for (let i = 0; i < 8; i++) { fill(c, '#5a93a8', i * 64, 0, 32, h); fill(c, '#5a93a8', 0, i * 64, w, 32); } c.globalAlpha = 1; cloth(c, .1, 0, 0, w, h); }],
  chart: [900, 600, (c, w, h) => { // a made-up coast
    fill(c, '#efe4c8'); fill(c, '#bfd8d6', 24, 24, w - 48, h - 48); for (let k = 3; k >= 0; k--) { const e = k * 16; poly(c, [24, 24, 340 + e, 24, 300 + e, 110, 372 + e, 190, 300 + e, 270, 344 + e, 360, 250 + e, 430 + e, 180 + e, 520 + e, 24, 560 + e / 2], ['#e8d5a0', '#d3e4d6', '#c9dfdb', '#c4dbd8'][k]); poly(c, [610 - e, 150, 690, 96 - e, 780 + e, 150, 760 + e, 240, 670, 280 + e, 610 - e, 220], ['#e8d5a0', '#d3e4d6', '#c9dfdb', '#c4dbd8'][k]); }
    c.strokeStyle = 'rgba(70,90,110,.35)'; c.lineWidth = 2; for (let i = 1; i < 6; i++) { c.beginPath(); c.moveTo(i * 150, 24); c.lineTo(i * 150, h - 24); c.stroke(); } for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(24, i * 150); c.lineTo(w - 24, i * 150); c.stroke(); }
    burst(c, 590, 440, 62, 8, '#c9543c', 0); burst(c, 590, 440, 36, 4, '#33506a', 0); serif(c, 'Sandpiper Bay', 480, 330, 40, '#33506a', 'italic 700'); serif(c, 'Button Island', 694, 196, 30, '#6a4a30', 'italic 700'); c.lineWidth = 7; c.strokeStyle = '#33506a'; c.strokeRect(24, 24, w - 48, h - 48); }],
  print: [512, 700, (c, w, h) => { grade(c, 0, 0, w, h * .62, '#2f5a86', '#e8916a', '#ffd694'); oval(c, 360, 330, 62, 62, '#fff0c0'); fill(c, '#2f6a80', 0, 420, w, 130); poly(c, [0, 560, 0, 400, 130, 380, 250, 440, 330, 520, w, 545, w, h, 0, h], '#3a3f4e'); poly(c, [96, 400, 116, 180, 164, 180, 184, 400], C.white, 6);
    for (const y of [220, 300]) poly(c, [112 - (y - 220) * .09, y + 40, 114 - (y - 220) * .09, y, 166 + (y - 220) * .09, y, 168 + (y - 220) * .09, y + 40], '#d5503a', 4); poly(c, [108, 180, 172, 180, 166, 140, 114, 140], '#ffe08a', 6); poly(c, [104, 142, 140, 106, 176, 142], INK); lettering(c, 'LAST LIGHT', w / 2, 610, 66, C.cream, 0); small(c, 'SUMMER AT THE POINT', w / 2, 660, 26, '#e8c890'); }],
  surf: [192, 900, (c, w, h) => { fill(c, '#f3e6cf'); fill(c, '#2b7f86', 0, 0, w, 250); fill(c, '#f0b03c', 0, 250, w, 34); fill(c, '#d5503a', 0, 300, w, 34); fill(c, '#d5503a', 0, 700, w, 200); fill(c, '#8a5a34', w / 2 - 3, 0, 6, h); burst(c, w / 2, 520, 62, 9, '#f0b03c', 0); }],
};

export function layout(): Layout {
  const road = new Path(FINAL), path = new Path(FLIGHT), colliders = solids(road);
  const gates = hoops(path, HOOPS);
  gates.push(gate(path, 138, 81, 5, 5.6, { gold: [-9, 6] }), gate(path, -157, 64, 16, 5.6, { gold: [8, 8] }), gate(path, 0, 98, -14.4, 5.6, { gold: [9, 9] }));
  const toy: World['movers'] = [{ id: 'mouse', floor: T + .1, r: 1.9, long: 1.2, h: 4, move: { k: 'slide', by: 'motor', a: [-87.5, T + .1, 2], b: [-87.5, T + .1, -20.5], time: 9, rest: .16, face: true } }];
  const drift: World['movers'] = [
    { id: 'balloonR', r: 6, h: 14, tip: [0, -7, 0], move: { k: 'slide', by: 'air', a: [82, 62, 84], b: [74, 88, 82], wide: 2.5, time: 13 } },
    { id: 'balloonY', r: 6, h: 14, tip: [0, -7, 0], phase: .4, move: { k: 'slide', by: 'air', a: [24, 66, 109], b: [40, 90, 107], wide: 2.5, time: 14 } },
    { id: 'balloonB', r: 6, h: 14, tip: [0, -7, 0], phase: .7, move: { k: 'slide', by: 'air', a: [-108, 80, 26], b: [-116, 66, 28], wide: 2.5, time: 10 } },
  ];
  return { id: 'final', sun: [1, .3, -.16], windows: [{ wall: 200, y0: 3, y1: 116, z0: -100, z1: -8 }, { wall: 200, y0: 3, y1: 116, z0: 0, z1: 92 }],
    world: { kind: 'car', path: road, laps: 2, colliders, gates: [], movers: toy, winds: [], bounds: { x: TABLE.x, y: 200, z: TABLE.z } },
    next: {
      kind: 'plane', path, laps: 2, colliders, gates: gates.sort((a, b) => a.s - b.s), movers: drift,
      winds: [{ min: [130, 45, 2], max: [200, 110, 90], push: [-10, 2, 0], time: 5 }], bounds: ROOM,
    } };
}
