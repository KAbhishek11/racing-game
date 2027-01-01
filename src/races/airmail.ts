import { type Art, fill, grain, oval, poly, random } from '../art';
import { type Air, Layout, box, cyl, gate, hoops } from '../layout';
import { Path, PathDef } from '../path';
import { type Collider, swingTime } from '../racers';
import { INLAND, PASSAGES, SKY, SUNS, TOWN } from './_town';

/**
 * A letter to Grandma: out along the front of the Family Home from the bedroom window, down over the hedge and between the sheets, through her rose garden and the arch at her gate, round the letter box,
 * in at the front of her garden room and out at the back. Her answer: up on the smoke of the kitchen, round the tower, a long glide out over the green and down to the street, home under the blossom and round over the lawn to the same window.
 */
export const AIRMAIL: PathDef = {
  halfWidth: 5,
  points: [
    [-800, 134, 80], [-760, 131, 82], [-710, 124, 82], [-655, 110, 78], [-600, 92, 69], [-548, 76, 59], [-500, 64, 50], [-460, 59, 46], [-420, 57, 50], [-375, 56, 62], [-325, 55, 73], [-275, 52, 76],
    [-225, 48, 73], [-175, 46, 70], [-124, 46, 72], [-80, 45, 75], [-40, 44, 76], [-6, 43, 80], [20, 42, 92], [34, 42, 114], [36, 42, 150], [36, 43, 190], [36, 44, 236], [37, 45, 284],
    [48, 46, 322], [75, 47, 344], [108, 47, 342], [132, 47, 316], [140, 46, 278], [141, 46, 230], [141, 46, 180], [140, 46, 130], [140, 46, 80], [140, 45, 30], [140, 45, -20], [140, 45, -70],
    [140, 46, -118], [138, 50, -156], [126, 58, -192], [100, 69, -218], [64, 82, -231], [24, 97, -234], [-18, 114, -233], [-62, 132, -229], [-106, 149, -217], [-146, 165, -194], [-174, 180, -158], [-187, 192, -114],
    [-190, 200, -66], [-190, 205, -16], [-190, 202, 34], [-187, 195, 86], [-182, 186, 140], [-180, 176, 195], [-183, 166, 250], [-196, 156, 303], [-226, 147, 345], [-272, 139, 366], [-324, 131, 364], [-374, 122, 344],
    [-424, 112, 316], [-480, 102, 287], [-540, 93, 268], [-600, 86, 262], [-660, 80, 265], [-720, 78, 266], [-780, 79, 266], [-840, 81, 266], [-900, 86, 263], [-960, 91, 261], [-1018, 98, 249], [-1066, 105, 221],
    [-1088, 113, 180], [-1084, 121, 138], [-1055, 128, 104], [-1008, 133, 86], [-956, 136, 79], [-904, 137, 81], [-850, 136, 78],
  ],
};
/** Bed sheets on two lines across the drying green between the gardens, the letter goes between them: x and z of each, its top edge at LINE, w wide along the line and `long` down. */
export const LINE = 88, SHEET = { w: 34, long: 42 }, SHEETS = [{ x: -492, z: 14 }, { x: -492, z: 88 }, { x: -418, z: 12 }, { x: -418, z: 86 }], POSTS = [-14, 116];
/** Round the letter box the letter turns; its flag is up. */
export const BOX = { x: 90, z: 212, r: 12, h: 58 };
/** Clipped hedge along the Family Home's garden, and Grandma's back kitchen with the flue of its stove. */
export const HEDGE = { x: -548, z0: -120, z1: 108, w: 20, h: 44 }, KITCHEN = { x: -29, z: -178, w: 84, d: 56, h: 86 }, FLUE = { x: -58, z: -203, y: 116 };
/** Cherry trees in blossom along both kerbs: crown radius r, from half its height up. */
export const CHERRIES: { x: number; z: number; r: number; h: number }[] = [[-566, 205], [-650, 204], [-734, 206], [-818, 204], [-606, 327], [-692, 326], [-776, 328], [-856, 326]].map(([x, z], i) => ({ x, z, r: [31, 34, 32, 35][i % 4], h: [112, 122, 116, 126][i % 4] }));

/** What one sees of the winds: each lies in the wind that carries. Steam out of the garden room and smoke of the kitchen stove; seeds going up the sunny wall and off the lawn; petals along the street. */
const AIRS: Air[] = [
  { kind: 'smoke', at: [130, 40, -164], size: [56, 78], drift: [-5, 11, -4], color: '#b4babc', much: .07 }, { kind: 'smoke', at: [FLUE.x, FLUE.y, FLUE.z], size: [46, 124], drift: [-4, 12, -3], color: '#e6e9ee', much: .7 },
  { kind: 'petals', at: [-173, 181, -121], size: [106, 102, 202], drift: [0, 10, 0], color: '#fff6ea', much: .8 }, { kind: 'petals', at: [-1012, 106, 166], size: [225, 92, 208], drift: [0, 9, 0], color: '#fff6ea', much: .85 },
  { kind: 'petals', at: [-707, 83, 266], size: [330, 90, 90], drift: [-7, -3, 0], color: '#ffc4d4', much: .95 },
];

export function layout(): Layout {
  const path = new Path(AIRMAIL), c: Collider[] = [...TOWN], G = PASSAGES.conservatory.at[0];
  c.push(box(HEDGE.x, 0, (HEDGE.z0 + HEDGE.z1) / 2, HEDGE.w, HEDGE.h, HEDGE.z1 - HEDGE.z0), cyl(BOX.x, BOX.z, BOX.r, 0, BOX.h));
  c.push(box(KITCHEN.x, 0, KITCHEN.z, KITCHEN.w, KITCHEN.h, KITCHEN.d), cyl(FLUE.x, FLUE.z, 3.4, KITCHEN.h, FLUE.y));
  for (const x of new Set(SHEETS.map(s => s.x))) for (const z of POSTS) c.push(cyl(x, z, 1.8, 0, LINE + 5));
  for (const t of CHERRIES) c.push(cyl(t.x, t.z, 3.6, 0, t.h * .5), cyl(t.x, t.z, t.r * .8, t.h * .36, t.h * .5), cyl(t.x, t.z, t.r, t.h * .5, t.h * .8), cyl(t.x, t.z, t.r * .66, t.h * .8, t.h));

  const gates = [
    ...hoops(path, [
      [-690, 119, 81, 8.5], [-575, 84, 64, 8.5], [-455, 59, 47, 8.5], [-325, 55, 73, 8.5], [-195, 47, 71, 8.5], [-62, 44, 76, 8.5], [36, 42, 164, 9], [56, 46.5, 331, 9.5], [140, 46, 268, 9], [141, 46, 160, 9], [140, 45, 44, 8.5], [140, 45, -98, 8.5],
      [82, 75, -226, 9], [-40, 123, -232, 8.5], [-160, 172, -178, 8.5], [-190, 201, -60, 8.5], [-188, 196, 80, 8.5], [-180, 172, 218, 8.5], [-222, 147.5, 341, 8.8], [-352, 126, 354, 8.8], [-480, 102, 287, 8.5], [-616, 84, 262, 8.5], [-756, 78, 266, 8.5], [-884, 84, 264, 8.5], [-1017, 98, 249, 8.5], [-1088, 119, 151, 9], [-984, 135, 81, 8.5], [-850, 136, 78, 8.5],
    ]),
    gate(path, -260, 51, 76, 5, { gold: [-6, 14] }), gate(path, 20, 98, -234, 5, { gold: [6, 13] }), gate(path, -690, 79, 265, 5, { gold: [13, 6] }), gate(path, -1088, 114, 172, 5, { gold: [-12, 8] }),
  ].sort((a, b) => a.s - b.s);
  return { id: 'airmail', sun: SUNS.morning, windows: [INLAND], open: { haze: '#cfe2ec', clear: 600, far: 4600 }, airs: AIRS, world: {
    kind: 'paper', path, laps: 1, colliders: c, gates, bounds: SKY,
    movers: SHEETS.map((t, i) => ({ id: 'sheet_' + 'abcd'[i], r: 13, h: SHEET.long - 4, tip: [0, 2 - SHEET.long, 0] as [number, number, number], phase: [0, .13, .3, .46][i], move: { k: 'swing' as const, at: [t.x, LINE, t.z] as [number, number, number], angle: .2, time: swingTime(SHEET.long * 2 / 3, .2), axis: 'z' as const } })),
    winds: [
      { min: [-520, 34, -10], max: [-330, 108, 112], push: [0, 0, 2.4], time: 7 }, // a gust through the gap between the houses, in the washing
      { min: [0, 12, 222], max: [172, 64, 366], push: [0, 5, 0] }, // warm air over the sunny street, round the letter box
      { min: [G - 60, 24, -262], max: [G + 40, 120, -126], push: [0, 13, 0] }, // warm, damp air out of the garden room's back door
      { min: [-120, 70, -262], max: [G - 60, 220, -199], push: [0, 14, 0] }, // over the kitchen, with the smoke of the flue
      { min: [-226, 130, -222], max: [-120, 232, -20], push: [0, 11, 0] }, // up the tower's wall, which the sun is on
      { min: [-870, 50, 236], max: [-545, 116, 296], push: [-2.4, 0, 0] }, // the breeze along the street, with the blossom
      { min: [-1125, 60, 62], max: [-900, 152, 270], push: [0, 10, 0] }, // off the lawn in the sun
    ] } };
}

// ---------------------------------------------------------------- printed and painted things
export const ART: Record<string, Art> = {
  // Four bed sheets side by side: ticking stripes, big checks, sprigs of flowers, plain with a broad hem
  sheets: [1024, 316, (c, _w, h) => {
    const at = (i: number, ground: string, f: () => void) => { c.save(); c.beginPath(); c.rect(i * 256, 0, 256, h); c.clip(); c.translate(i * 256, 0); fill(c, ground, 0, 0, 256, h); f(); c.restore(); }, r = random(9);
    at(0, '#f7f5ee', () => { for (let i = 0; i < 9; i++) { fill(c, '#6f93b5', 8 + i * 29, 0, 7, h); fill(c, '#a9c0d4', 18 + i * 29, 0, 2, h); } });
    at(1, '#f7f4ea', () => { c.globalAlpha = .5; for (let i = 0; i < 5; i++) fill(c, '#e6a24a', 13 + i * 51, 0, 25, h); for (let i = 0; i < 7; i++) fill(c, '#e6a24a', 0, 10 + i * 51, 256, 25); c.globalAlpha = 1; });
    at(2, '#f5efe9', () => { for (let i = 0; i < 40; i++) { const x = 16 + (i % 5) * 52 + (Math.floor(i / 5) % 2) * 26, y = 18 + Math.floor(i / 5) * 40 + r() * 6; poly(c, [x, y, x - 9, y + 13, x - 5, y + 14], '#7f9f6a'); poly(c, [x, y, x + 8, y + 11, x + 10, y + 7], '#7f9f6a'); for (let k = 0; k < 5; k++) oval(c, x + Math.cos(k * 1.257) * 4.6, y + Math.sin(k * 1.257) * 4.6, 4, 4, '#dd7f95'); oval(c, x, y, 2.6, 2.6, '#f4cf6a'); } });
    at(3, '#dfe9ec', () => { fill(c, '#f8f6f0', 0, 0, 256, 34); fill(c, '#f8f6f0', 0, h - 44, 256, 44); for (const y of [40, 46, h - 52, h - 58]) fill(c, '#8fb0bd', 0, y, 256, 2); });
    grain(c, .05);
  }],
  // Blossom, close together, darker in the gaps. A seamless tile of 480 that runs 48 over on every side, for `tiled` in room_airmail.py
  blossom: [576, 576, (c, w, h) => {
    const r = random(21), T = 480, all = (x: number, y: number, f: (x: number, y: number) => void) => { for (const a of [-T, 0, T]) for (const b of [-T, 0, T]) if (Math.abs(x + a - w / 2) < w / 2 + 32 && Math.abs(y + b - h / 2) < h / 2 + 32) f(x + a, y + b); };
    fill(c, '#dca6b4', 0, 0, w, h);
    for (let i = 0; i < 260; i++) { const x = 48 + r() * T, y = 48 + r() * T, q = 10 + r() * 22, k = ['#c98a9b', '#e4b2bf', '#bd8492', '#b39a7c'][i % 4]; all(x, y, (a, b) => oval(c, a, b, q, q * .7, k)); }
    for (let i = 0; i < 1500; i++) {
      const x = 48 + r() * T, y = 48 + r() * T, q = 5 + r() * 5, turn = r() * 6, back = i < 500, k = back ? ['#e2a9b8', '#dba0b0'][i % 2] : ['#fbdfe6', '#fdeef1', '#f6cdd8', '#fff8f9'][i % 4], squash = .6 + r() * .4;
      all(x, y, (a, b) => { for (let p = 0; p < 5; p++) oval(c, a + Math.cos(turn + p * 1.257) * q * .7, b + Math.sin(turn + p * 1.257) * q * .7 * squash, q * .52, q * .46, k); if (!back) oval(c, a, b, q * .26, q * .22, i % 3 ? '#d9698a' : '#e8c065'); });
    }
  }],
  // The front of an envelope: striped edge, a stamp, lines of an address too far off to read
  letter: [384, 260, (c, w, h) => { fill(c, '#f6f0e0'); for (let i = -2; i < 26; i++) for (const [y, k] of [[0, 1], [h - 18, 1]] as const) poly(c, [i * 34, y + 18 * k, i * 34 + 14, y, i * 34 + 29, y, i * 34 + 15, y + 18 * k], i % 2 ? '#c8463c' : '#3f6fa5'); fill(c, '#fffaf0', w - 104, 36, 74, 84); fill(c, '#6fa58a', w - 97, 43, 60, 70); oval(c, w - 67, 82, 20, 20, '#f4cf6a'); c.strokeStyle = '#4a4650'; c.lineWidth = 4; for (let i = 0; i < 3; i++) { c.beginPath(); for (let x = 0; x <= 150 - i * 26; x += 6) c.lineTo(60 + x, 142 + i * 28 + Math.sin(x * .3 + i) * 4); c.stroke(); } grain(c, .05); }],
};
