import { Layout, box, cyl, gate, hoops } from '../layout';
import { Path, PathDef } from '../path';
import type { Collider } from '../racers';
import { Art, Ctx, age, cloth, fill, grain, herb, hill, oval, poly, random, serif, tree } from '../art';

/** Along the gallery, down both flights, once round the hall at knee height and once more on warm air up to the gallery. */
export const STAIRS: PathDef = {
  halfWidth: 5,
  points: [
    [-52, 121, -80], [-16, 117, -79], [16, 107, -79], [46, 93, -79.5], [70, 80, -79.5], [88, 71, -79], [102.5, 65.5, -72.5], [109, 62, -57], [102.5, 59.5, -41.5], [88, 56, -35], [70, 49, -34.5], [44, 37, -34.5],
    [14, 23, -34.5], [-20, 16, -34], [-56, 15, -31], [-91, 15.5, -13], [-102, 17, 15], [-96, 19, 49], [-65, 21, 72], [-24, 23, 78], [20, 26, 78], [62, 30.5, 75], [95, 35, 57], [107, 40, 30],
    [94, 45, 5], [56, 52, -7], [4, 61, -8], [-34, 68, -6], [-68, 74, 0], [-93, 79, 15], [-103, 84, 40], [-88, 88, 65], [-52, 92, 78], [-14, 96, 80], [24, 101, 79], [63, 106, 70],
    [91, 111, 48], [99, 115.5, 20], [84, 119, -4], [50, 121, -15], [8, 122, -17], [-40, 122.5, -17], [-80, 122.5, -23], [-110, 122, -43], [-110, 122, -67], [-86, 122, -79.5],
  ],
};
export const ROOM = { x: 130, y: 160, z: 100 };
/** Five treads to a flight, 8 up and 14 along, from x = 14 to the half-landing at x = 84. Repeated in tools/blender/room_stairs.py. */
const TREAD = 14, RISE = 8, FOOT = 84, HALF = 48, TOP = 96;
/** Length of the stair runner over one step. */ const RUNNER = 24.05;

export function layout(): Layout {
  const path = new Path(STAIRS), c: Collider[] = [];
  // Half-landing, the two flights and their banisters, one tread at a time
  c.push(box(107, 0, -57.5, 46, HALF, 85), box(107, HALF, -15, 46, 15, 2));
  for (let k = 0; k < 5; k++) {
    const x = FOOT - TREAD * (k + .5), lo = HALF - RISE * (k + 1), hi = HALF + RISE * (k + 1);
    c.push(box(x, 0, -35.5, TREAD, lo, 41), box(x, lo, -15, TREAD, 17, 2), box(x, 0, -78.5, TREAD, hi, 43), box(x, hi, -57, TREAD, 17, 2));
  }
  // Gallery on two columns, with its balustrade; newel posts
  c.push(box(-58, TOP - 8, -78.5, 144, 8, 43), box(-58, TOP, -57, 144, 15, 2), cyl(-104, -60, 3, 0, 88), cyl(-10, -60, 3, 0, 88));
  for (const [x, z, y0, y1] of [[84, -57, 48, 74], [84, -15, 48, 69], [14, -15, 0, 27], [14, -57, 88, 116]]) c.push(box(x, y0, z, 4, y1 - y0, 4));
  // Under the great window: a cushioned seat, and the cat who sleeps on it (src/cat/race.ts)
  c.push(box(125, HALF, -58, 10, 11, 58), box(124, HALF + 11, -44, 9, 6, 13));
  // Hall: grandfather clock, telephone table and lamp, radiators, coat stand, umbrellas, settle, boots, plant stand
  c.push(box(-122, 0, 38, 16, 82, 25), box(-122, 82, 38, 15, 14, 24));
  c.push(box(-123, 34, -20, 14, 3, 44)); for (const s of [-1, 1]) c.push(box(-123, 0, -20 + s * 19.5, 12, 34, 3)); c.push(cyl(-123, -33, 6.5, 37, 60), box(-123, 37, -15, 9, 8, 11));
  c.push(box(0, 3, 95, 60, 25, 7), box(0, 30, 94, 68, 2, 11), box(125.5, 3, 40, 6, 25, 50));
  c.push(cyl(108, 82, 8, 0, 4), cyl(108, 82, 1.5, 4, 88), cyl(108, 82, 9.5, 42, 84), cyl(-54, 91, 5.5, 0, 27));
  c.push(box(-52, 0, -93, 40, 15, 13), box(-52, 15, -98, 40, 24, 3), cyl(-118, 82, 6, 0, 26), cyl(-118, 82, 11, 26, 50), cyl(-20, 94, 4, 32, 50));
  // Curtains, wall lights, boots, pillows on the window seat
  for (const z of [8, 72]) c.push(box(125.5, 0, z, 6, 122, 16)); for (const [x, y] of [[-84, 56], [-20, 56], [-74, 135], [2, 135]]) c.push(box(x, y, -96, 6, 11, 8));
  c.push(box(-17, 0, -90, 10, 13, 9), box(125, HALF + 11, -77, 8, 10, 20));
  c.push(cyl(0, 34, 2.2, 146, 160)); // ceiling rose chain, above the lantern's swing

  const gates = [
    ...hoops(path, [
      [-8, 117, -79, 8.5], [92, 76, -73, 8.5], [14, 32, -34, 8.5], [-97, 17.5, 12, 8], [-20, 25, 76, 8], [102, 38, 43, 8.5],
      [12, 60, -10, 8.5, { by: [0, 3, 0], time: 8 }], [-99, 83, 38, 8.5], [14, 99, 79, 8.5], [97, 115.5, 22, 8.5], [-88, 122.4, -30, 8.5],
    ]),
    gate(path, 58, 42, -35, 6, { gold: [-9, -2] }), gate(path, -45, 15, -33, 6, { gold: [36, 12] }), gate(path, -26, 94.5, 79, 6, { gold: [-13, -13] }),
  ].sort((a, b) => a.s - b.s);
  return { id: 'stairs', sun: [1, .52, -.3], windows: [{ wall: 130, y0: 70, y1: 154, z0: -86, z1: -30 }, { wall: 130, y0: 40, y1: 112, z0: 14, z1: 66 }],
    world: { kind: 'paper', path, laps: 3, colliders: c, gates,
      movers: [
        { id: 'lantern', r: 9, h: 25, tip: [0, -94, 0], move: { k: 'swing', at: [0, 172, 34], angle: .13, time: 9.9, axis: 'x' } },
        { id: 'stairlift', r: 5, h: 17, parks: true, move: { k: 'slide', by: 'motor', a: [21, 8, -21.5], b: [77, 40, -21.5], time: 15, rest: .15 } },
        { id: 'pendulum', r: 0, h: 0, move: { k: 'swing', at: [-116.6, 66, 38], angle: .1, time: 7, axis: 'x' } },
      ],
      winds: [
        { min: [-116, 0, 0], max: [-58, 45, 60], push: [0, 8, 0] }, // cast-iron floor grate
        { min: [-116, 60, 24], max: [-36, 118, 92], push: [0, 14, 0] }, // its air, faster the higher it gets
        { min: [-20, 0, 54], max: [46, 50, 98], push: [0, 10, 0] }, // radiator by the front door
        { min: [56, 0, -4], max: [128, 80, 54], push: [0, 13, 0] }, // radiator under the hall window
        { min: [-70, 50, -26], max: [10, 100, 24], push: [0, 13, 0] }, // warm air drawn up the stairwell
        { min: [6, 90, -6], max: [114, 118, 90], push: [0, 13, 0] }, // and up to the gallery
        { min: [-108, 4, 34], max: [-46, 46, 98], push: [0, 0, -2], time: 6 }, // draught round the front door
      ],
      bounds: ROOM } };
}

/** Paints small and scales up, so distance blurs for free. */
function blurred(c: Ctx, w: number, h: number, draw: (s: Ctx) => void) {
  const a = document.createElement('canvas'); a.width = 96; a.height = 48; draw(a.getContext('2d')!);
  const b = document.createElement('canvas'); b.width = 256; b.height = 128; const m = b.getContext('2d')!; m.imageSmoothingQuality = 'high'; m.drawImage(a, 0, 0, 256, 128); c.imageSmoothingQuality = 'high'; c.drawImage(b, 0, 0, w, h);
}
/** Dark oil ground with a warm glow behind the sitter, and fine cracks once the varnish has aged. */
function oils(c: Ctx, w: number, h: number, glow: string, dark: string, seed: number) {
  fill(c, dark); const g = c.createRadialGradient(w * .4, h * .36, 10, w * .5, h * .45, h * .62); g.addColorStop(0, glow); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  const r = random(seed); for (let i = 0; i < 260; i++) { c.globalAlpha = .06 + r() * .08; oval(c, r() * w, r() * h, 12 + r() * 40, 4 + r() * 10, i % 2 ? glow : dark, r() * 3); } c.globalAlpha = 1;
}
function varnish(c: Ctx, w: number, h: number, seed: number) {
  const r = random(seed); c.strokeStyle = 'rgba(25,14,6,.3)'; c.lineWidth = 1; for (let i = 0; i < 70; i++) { let x = r() * w, y = r() * h; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 5; k++) c.lineTo(x += (r() - .5) * 34, y += (r() - .5) * 34); c.stroke(); }
  fill(c, 'rgba(150,92,22,.13)'); grain(c, .16);
}
function face(c: Ctx, x: number, y: number, s: number, skin: string, shade: string, hair: string) {
  c.save(); c.translate(x, y); c.scale(s, s); poly(c, [-26, 40, 26, 40, 34, 110, -34, 110], shade); oval(c, 0, -8, 62, 78, hair); oval(c, 0, 4, 48, 62, skin); oval(c, 24, 10, 26, 54, shade, -.06); oval(c, -6, 6, 40, 56, skin); oval(c, -22, 22, 13, 9, 'rgba(200,90,70,.35)'); oval(c, 20, 24, 11, 8, 'rgba(180,80,60,.3)');
  for (const q of [-19, 17]) { oval(c, q, -4, 8, 5, '#f1e8d8'); oval(c, q + 1, -4, 4, 4.6, '#33251a'); c.strokeStyle = hair; c.lineWidth = 4; c.beginPath(); c.moveTo(q - 11, -16); c.quadraticCurveTo(q, -22, q + 11, -15); c.stroke(); }
  c.strokeStyle = shade; c.lineWidth = 5; c.beginPath(); c.moveTo(0, -4); c.lineTo(5, 20); c.lineTo(-4, 22); c.stroke(); c.strokeStyle = '#8e3f34'; c.lineWidth = 5; c.beginPath(); c.moveTo(-14, 40); c.quadraticCurveTo(0, 46, 15, 38); c.stroke(); c.restore();
}

/** Printed, woven and painted things in this room. */
export const ART: Record<string, Art> = {
  // Late sun over an old garden wall and tall trees.
  sky_stairs: [512, 256, (c, w, h) => blurred(c, w, h, s => {
    const g = s.createLinearGradient(0, 0, 0, 48); ([[0, '#a9c0d6'], [.3, '#e6dcc6'], [.5, '#ffe6b0'], [.62, '#d9b878'], [1, '#5f5f3c']] as const).forEach(([k, v]) => g.addColorStop(k, v)); s.fillStyle = g; s.fillRect(0, 0, 96, 48);
    const r = random(17); for (let i = 0; i < 80; i++) { const x = r() * 96, tall = 14 + 9 * Math.sin(x * .13); s.globalAlpha = .55; oval(s, x, tall + r() * 26, 2 + r() * 5, 2 + r() * 4, ['#6f7a45', '#a58a3c', '#4f5c36', '#c79a48', '#8d8f55'][i % 5]); } s.globalAlpha = 1; fill(s, '#9a6a4c', 0, 38, 96, 10);
  })],
  // One repeat of the wallpaper: climbing stems on old gold.
  wallpaper: [512, 640, (c, w, h) => {
    fill(c, '#cfbd93'); const r = random(4); for (let i = 0; i < 60; i++) { c.globalAlpha = .07; fill(c, i % 2 ? '#fff6da' : '#8d7648', 0, r() * h, w, 1 + r() * 2); } c.globalAlpha = 1;
    for (const [ox, oy] of [[128, 0], [384, 320]]) for (const dy of [-h, 0, h]) {
      c.save(); c.translate(ox, oy + dy); c.strokeStyle = '#8a9270'; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(90, 110, -90, 210, 0, 320); c.bezierCurveTo(90, 430, -90, 530, 0, 640); c.stroke();
      for (let i = 0; i < 10; i++) { const y = 32 + i * 64, x = Math.sin(y / 320 * Math.PI * 2) * 30, s = i % 2 ? 1 : -1; c.shadowColor = 'transparent'; herb(c, x, y, 78, s > 0 ? -.5 : Math.PI + .5, i % 3 ? '#8b9572' : '#9da682', 'rgba(210,200,140,.5)'); }
      for (const [x, y, q] of [[52, 150, 40], [-52, 470, 40], [-34, 300, 22], [40, 610, 22]]) { for (let n = 0; n < 7; n++) oval(c, x + Math.cos(n * .9) * q * .62, y + Math.sin(n * .9) * q * .62, q * .46, q * .3, n % 2 ? '#b98a72' : '#c79c84', n * .9); oval(c, x, y, q * .3, q * .3, '#e9dcb4'); } c.restore();
    }
    grain(c, .16);
  }],
  // Two by two glazed floor tiles: cream octagons, small dark and brick-red squares between them.
  hallfloor: [512, 512, (c) => {
    fill(c, '#6f6555'); const r = random(12), tone = ['#d8ccb2', '#d2c5a9', '#ddd2ba', '#cfc3aa'];
    for (let i = 0; i < 4; i++) { const x = (i % 2) * 256, y = (i >> 1) * 256, k = 74, e = 4; poly(c, [x + k, y + e, x + 256 - k, y + e, x + 256 - e, y + k, x + 256 - e, y + 256 - k, x + 256 - k, y + 256 - e, x + k, y + 256 - e, x + e, y + 256 - k, x + e, y + k], tone[i]); }
    for (let i = 0; i <= 2; i++) for (let j = 0; j <= 2; j++) { const x = i * 256, y = j * 256, k = 68; poly(c, [x, y - k, x + k, y, x, y + k, x - k, y], (i + j) % 2 ? '#8f4430' : '#2c2a2b'); }
    for (let i = 0; i < 90; i++) { c.globalAlpha = .05; oval(c, r() * 512, r() * 512, 10 + r() * 50, 4 + r() * 16, i % 2 ? '#ffffff' : '#5a4a30', r() * 3); } c.globalAlpha = 1; grain(c, .1);
  }],
  // The great window: flowers in three lights under a rising sun. 'neon' in the name makes the game light it from behind. room_stairs.py repeats the colours for the baked light.
  neonglass: [768, 1152, (c, w, h) => {
    const u = w / 56, Y = (y: number) => h - y * u, lead = (lw = 3) => { c.strokeStyle = '#120e0a'; c.lineWidth = lw; c.stroke(); }, r = random(6);
    const pane = (p: number[], col: string, lw = 3) => { c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i] * u, Y(p[i + 1])); c.closePath(); c.fillStyle = col; c.fill(); lead(lw); };
    fill(c, '#120e0a');
    for (const [k, a, b] of [[0, 1, 18], [1, 19.5, 36.5], [2, 38, 55]] as const) {
      c.save(); c.beginPath(); c.rect(a * u, Y(52), (b - a) * u, 51 * u); c.clip();
      for (let j = -1; j < 9; j++) for (let i = -1; i < 5; i++) for (const o of [0, 1]) { const x = a + (i + o * .5) * 4.25 + 2.1, y = 1 + (j + o * .5) * 6.4 + 3.2; pane([x, y - 3.2, x + 2.125, y, x, y + 3.2, x - 2.125, y], ['#f2e3ae', '#e9dcb0', '#dbe6c0', '#f6e9c2'][Math.floor(r() * 4)], 2.5); }
      for (let j = 0; j < 13; j++) for (const x of [a, b - 2]) pane([x, 1 + j * 4, x + 2, 1 + j * 4, x + 2, 5 + j * 4, x, 5 + j * 4], ['#a81f24', '#24489c', '#d99a26'][(j + k) % 3]);
      c.restore(); const x = (a + b) / 2, stem = k === 1 ? 33 : 28;
      c.strokeStyle = '#120e0a'; c.lineWidth = 13; c.beginPath(); c.moveTo(x * u, Y(4)); c.lineTo(x * u, Y(stem)); c.stroke(); c.strokeStyle = '#3f8f3c'; c.lineWidth = 7; c.stroke();
      for (const [y, s] of [[8, 1], [12, -1], [16.5, 1], [21, -1]]) { c.beginPath(); c.moveTo(x * u, Y(y)); c.quadraticCurveTo((x + s * 6.4) * u, Y(y + 1), (x + s * 5.6) * u, Y(y + 8)); c.quadraticCurveTo((x + s * .6) * u, Y(y + 5), x * u, Y(y)); c.fillStyle = s > 0 ? '#3f9a48' : '#2c7d4f'; c.fill(); lead(); }
      for (let n = 0; n < 8; n++) { const t = n * Math.PI / 4; c.beginPath(); c.ellipse((x + Math.cos(t) * 3.6) * u, Y(stem + 3 + Math.sin(t) * 3.6), 3 * u, 1.7 * u, -t, 0, 7); c.fillStyle = (k === 1 ? ['#c3262c', '#e0603a'] : ['#3a62c4', '#7a4bb0'])[n % 2]; c.fill(); lead(); } c.beginPath(); c.arc(x * u, Y(stem + 3), 2 * u, 0, 7); c.fillStyle = '#f5bd35'; c.fill(); lead();
    }
    const wedge = (r0: number, r1: number, a0: number, a1: number, col: string) => { c.beginPath(); c.arc(28 * u, Y(56), r1 * u, -a0, -a1, true); c.arc(28 * u, Y(56), r0 * u, -a1, -a0); c.closePath(); c.fillStyle = col; c.fill(); lead(4); };
    for (let i = 0; i < 14; i++) { const q = Math.PI / 14; wedge(9.5, 20, i * q, (i + 1) * q, ['#f0a92c', '#f6d272'][i % 2]); wedge(20, 27.6, i * q, (i + 1) * q, ['#2f59b4', '#7fb2d8', '#c8383a'][i % 3]); } wedge(0, 9.5, 0, Math.PI, '#e8592a');
    c.globalAlpha = .1; for (let i = 0; i < 260; i++) oval(c, r() * w, r() * h, 3 + r() * 16, 2 + r() * 5, i % 3 ? '#ffffff' : '#201810', r() * 3); c.globalAlpha = 1;
  }],
  // Stair runner, exactly one step of it: from the foot of a riser (below) over the edge and along the tread. Lengths as in RUG and REPEAT in tools/blender/room_stairs.py.
  runner: [512, 464, (c, w, h) => {
    const u = w / 26, L = h / RUNNER;
    fill(c, '#7d2a28'); for (const [x, q, k] of [[0, 20, '#2b2a38'], [20, 8, '#d0ab62'], [34, 30, '#4d5a43'], [70, 6, '#d0ab62']] as [number, number, string][]) { fill(c, k, x, 0, q, h); fill(c, k, w - x - q, 0, q, h); }
    for (let j = 0; j < 8; j++) for (const x of [49, w - 49]) { const y = (j + .5) * h / 8; poly(c, [x, y - 18, x + 11, y, x, y + 18, x - 11, y], '#d9b973'); }
    for (const [s, xs] of [[2.95, [6.9, 13, 19.1]], [13, [9.95, 16.05]], [19.2, [6.9, 13, 19.1]]] as const) for (const a of xs) { const x = a * u, y = h - s * L; for (const [q, k] of [[1, '#2f3550'], [.72, '#d0ab62'], [.45, '#8f302b']] as const) poly(c, [x, y - 46 * q, x + 40 * q, y, x, y + 46 * q, x - 40 * q, y], k); oval(c, x, y, 6, 6, '#efe0b4'); }
    cloth(c, .34, 0, 0, w, h); grain(c, .16);
  }],
  hallrug: [1024, 704, (c, w, h) => {
    fill(c, '#28304a'); const band = (d: number, col: string) => fill(c, col, d, d, w - 2 * d, h - 2 * d); band(24, '#c9a35c'); band(34, '#7a2927'); band(112, '#c9a35c'); band(122, '#e2d2a6'); band(150, '#28304a'); band(160, '#8a322c');
    const bud = (x: number, y: number, q: number, a: string, b: string) => { for (let n = 0; n < 8; n++) oval(c, x + Math.cos(n * .785) * q, y + Math.sin(n * .785) * q, q * .55, q * .32, n % 2 ? a : b, n * .785); oval(c, x, y, q * .55, q * .55, '#e8d39a'); oval(c, x, y, q * .3, q * .3, b); };
    for (let i = 0; i < 12; i++) for (const y of [73, h - 73]) bud(74 + i * 79.6, y, 21, i % 2 ? '#c9a35c' : '#5d7a72', '#28304a'); for (let i = 1; i < 7; i++) for (const x of [73, w - 73]) bud(x, 74 + i * 79.4, 21, i % 2 ? '#c9a35c' : '#5d7a72', '#28304a');
    for (const [q, k] of [[1, '#c9a35c'], [.95, '#28304a'], [.74, '#c9a35c'], [.7, '#5d7a72'], [.44, '#e2d2a6'], [.4, '#7a2927']] as [number, string][]) { const a = 330 * q, b = 176 * q; c.beginPath(); for (let i = 0; i <= 96; i++) { const t = i / 96 * Math.PI * 2, s = 1 + .06 * Math.cos(t * 12); c.lineTo(w / 2 + Math.cos(t) * a * s, h / 2 + Math.sin(t) * b * s); } c.fillStyle = k; c.fill(); }
    bud(w / 2, h / 2, 38, '#e2d2a6', '#28304a'); for (let i = 0; i < 12; i++) bud(w / 2 + Math.cos(i * .5236) * 192, h / 2 + Math.sin(i * .5236) * 102, 15, '#e2d2a6', '#8a322c'); for (const x of [210, w - 210]) for (const y of [210, h - 210]) bud(x, y, 26, '#c9a35c', '#28304a');
    cloth(c, .32, 0, 0, w, h); grain(c, .2);
  }],
  // Four family portraits and a harbour, none of them of anyone.
  portrait1: [448, 560, (c, w, h) => {
    oils(c, w, h, '#8a6a3c', '#2c2118', 5); poly(c, [60, 560, 96, 400, 180, 350, 270, 350, 356, 400, 396, 560], '#2f3b3a'); poly(c, [186, 352, 226, 420, 266, 352, 250, 330, 200, 330], '#e9ddc4'); oval(c, 226, 372, 13, 16, '#b08a3e'); oval(c, 226, 372, 8, 11, '#e8d5b0');
    face(c, 226, 230, 1.35, '#e3bb95', '#b98662', '#c9c3b8'); oval(c, 226, 116, 54, 38, '#d6d0c4'); oval(c, 216, 108, 36, 22, '#e6e1d6'); varnish(c, w, h, 9);
  }],
  portrait2: [448, 560, (c, w, h) => {
    oils(c, w, h, '#6f6a48', '#201d18', 11); poly(c, [40, 560, 84, 410, 178, 356, 280, 356, 372, 410, 414, 560], '#3a2a26'); poly(c, [190, 356, 230, 470, 268, 356], '#efe6d2'); poly(c, [216, 380, 230, 368, 244, 380, 238, 460, 222, 460], '#7a2a28');
    face(c, 230, 226, 1.36, '#d9a980', '#a87350', '#5b4636'); oval(c, 230, 286, 44, 17, '#5b4636'); oval(c, 230, 126, 70, 30, '#5b4636', -.08); varnish(c, w, h, 21);
  }],
  portrait3: [448, 560, (c, w, h) => { // the dog who chewed the banister
    oils(c, w, h, '#7a5c3a', '#241a13', 13); oval(c, 224, 500, 132, 170, '#7c4a28'); oval(c, 224, 440, 74, 120, '#e6d3b0'); oval(c, 224, 250, 98, 104, '#7c4a28'); oval(c, 224, 236, 26, 92, '#e6d3b0'); oval(c, 224, 312, 58, 48, '#ecdcbc'); oval(c, 224, 288, 25, 17, '#1d1411'); oval(c, 218, 282, 8, 4, '#6a5a50');
    for (const s of [-1, 1]) { oval(c, 224 + s * 100, 262, 36, 90, '#57301a', -s * .24); oval(c, 224 + s * 44, 230, 15, 14, '#1d1411'); oval(c, 220 + s * 44, 225, 4, 4, '#f5ecd8'); } c.strokeStyle = '#3c2418'; c.lineWidth = 5; c.beginPath(); c.moveTo(192, 330); c.quadraticCurveTo(224, 350, 256, 330); c.stroke(); fill(c, '#7a2a28', 152, 366, 144, 20); oval(c, 224, 398, 15, 15, '#d0a24a'); varnish(c, w, h, 31);
  }],
  harbour: [768, 512, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, '#8fa0a8'); g.addColorStop(.42, '#ecd6a4'); g.addColorStop(.5, '#d9b27a'); g.addColorStop(.52, '#7f938e'); g.addColorStop(1, '#2f4a4c'); fill(c, '#2f4a4c'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    const r = random(23); for (let i = 0; i < 160; i++) { c.globalAlpha = .2; oval(c, r() * w, r() * 220, 20 + r() * 80, 4 + r() * 10, i % 2 ? '#f6e6c0' : '#8c8f92', -.04); } for (let i = 0; i < 300; i++) { c.globalAlpha = .3; const y = 262 + r() * 250; oval(c, r() * w, y, 8 + (y - 250) * .16, 1 + (y - 250) * .012, i % 3 ? '#f0dcae' : '#24393c'); } c.globalAlpha = 1;
    for (const [x, y, s] of [[300, 330, 1], [560, 296, .55], [120, 290, .42]]) { c.save(); c.translate(x, y); c.scale(s, s); poly(c, [-90, 0, 100, 0, 74, 40, -66, 40], '#3a261b'); fill(c, '#3a261b', -4, -210, 7, 214); poly(c, [6, -200, 92, -20, 6, -14], '#e9d9b4'); poly(c, [-8, -180, -74, -16, -8, -12], '#c9b088'); c.restore(); } varnish(c, w, h, 41);
  }],
  cottage: [768, 512, (c, w, h) => {
    fill(c, '#dfd3b0'); const g = c.createLinearGradient(0, 0, 0, 260); g.addColorStop(0, '#8fb0c0'); g.addColorStop(1, '#f1e2ba'); c.fillStyle = g; c.fillRect(0, 0, w, 270); hill(c, x => 230 + 26 * Math.sin(x * .009), '#93a372', ['#aab682', '#7f9262'], 5, w, h); hill(c, x => 330 + 22 * Math.sin(x * .007 + 2), '#7b8f4e', ['#94a75c', '#647b40', '#b7ad5e'], 6, w, h);
    poly(c, [300, 350, 300, 276, 460, 276, 460, 350], '#efe0c0'); poly(c, [284, 282, 326, 222, 436, 222, 478, 282], '#8f5a3c'); fill(c, '#5d3b2a', 366, 306, 26, 44); fill(c, '#5d6f78', 320, 300, 24, 20); fill(c, '#5d6f78', 416, 300, 24, 20); for (const [x, y, s] of [[180, 360, 1.3], [560, 350, 1.1], [660, 380, 1.5]]) tree(c, x, y, s, ['#a9a552', '#74863f', '#4c6232'], x); varnish(c, w, h, 51);
  }],
  clockface: [512, 640, (c, w, h) => { // moon dial in the arch, chapter ring below
    fill(c, '#c9a35c'); oval(c, 256, 170, 196, 150, '#25345a'); const r = random(2); for (let i = 0; i < 40; i++) oval(c, 80 + r() * 350, 40 + r() * 120, 2, 2, '#f4e6b8'); oval(c, 300, 104, 40, 40, '#f0dba0'); oval(c, 290, 98, 4, 6, '#8a6a34'); oval(c, 312, 98, 4, 6, '#8a6a34'); c.strokeStyle = '#8a6a34'; c.lineWidth = 3; c.beginPath(); c.arc(300, 106, 18, .5, 2.6); c.stroke();
    oval(c, 256, 390, 226, 226, '#f4ecd8'); c.strokeStyle = '#3a2a1a'; c.lineWidth = 4; for (const q of [218, 200, 140]) { c.beginPath(); c.arc(256, 390, q, 0, 7); c.stroke(); } for (let i = 0; i < 60; i++) { const a = i * Math.PI / 30; c.beginPath(); c.moveTo(256 + Math.sin(a) * 201, 390 - Math.cos(a) * 201); c.lineTo(256 + Math.sin(a) * 216, 390 - Math.cos(a) * 216); c.stroke(); }
    ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((t, i) => { c.save(); c.translate(256, 390); c.rotate(i * Math.PI / 6); serif(c, t, 0, -152, 44, '#2a1c10'); c.restore(); }); for (const [x, y] of [[44, 190], [468, 190], [44, 596], [468, 596]]) oval(c, x, y, 26, 26, '#8a5c26'); age(c, .05);
  }],
};
