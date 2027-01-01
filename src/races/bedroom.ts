import { Layout, box, cyl, gate, hoops } from '../layout';
import { Path, PathDef } from '../path';
import type { Collider } from '../racers';
import { Art, Ctx, age, burst, cloth, crayon, fill, grain, oval, poly, random, small } from '../art';
import { C, lettering } from '../kit';

/** Off the top bunk, out into the room and all the way round the mobile, round the desk lamp and through the castle, back between the bunks, through the den, then up on the radiator's warm air. */
export const BEDROOM: PathDef = {
  halfWidth: 5,
  points: [
    [-4, 88, -84], [30, 87, -84], [63, 85, -83], [90, 82, -76], [106, 79.5, -57], [106, 77.5, -34], [88, 75.5, -19], [60, 73.5, -14], [30, 71, -5], [9, 68.5, 12], [8, 66, 36], [28, 63.5, 52],
    [57, 61.5, 52], [84, 59.7, 46], [106, 58, 51], [117.5, 57.3, 67], [112, 57, 82.5], [93, 56, 90], [68, 53.5, 91], [44, 52.5, 92], [20, 51.5, 87], [-10, 50, 80], [-44, 48, 74], [-70, 46, 56],
    [-82, 45, 26], [-82, 44, -8], [-76, 43, -40], [-60, 42, -68], [-32, 41, -81], [4, 40.5, -82], [40, 39, -82], [72, 36, -76], [95, 31, -56], [107, 24, -29], [107, 19, -2], [96, 16.5, 20],
    [74, 15.5, 31], [48, 15, 26], [24, 15.5, 17], [-2, 16, 15], [-30, 16, 15], [-58, 17, 17], [-84, 20, 21], [-106, 27, 13], [-117, 36, -7], [-118, 47, -32], [-107, 60, -58], [-84, 72, -77],
    [-48, 82, -86],
  ],
};
export const ROOM = { x: 140, y: 104, z: 110 };
/** Shared with tools/blender/room_bedroom.py; positions are repeated there. */
const DEN = { x: -30, z: 15, w: 44, d: 44 };

export function layout(): Layout {
  const path = new Path(BEDROOM), c: Collider[] = [];
  // Bunk beds along the back wall: posts, end boards, mattresses with their duvets, guard rail, ladder
  const bx = 12, bz = -82;
  for (const s of [-1, 1]) {
    for (const q of [-1, 1]) c.push(box(bx + s * 53, 0, bz + q * 23, 4, 80, 4));
    c.push(box(bx + s * 53, 6, bz, 2.4, 23, 42), box(bx + s * 53, 54, bz, 2.4, 23, 42));
  }
  c.push(box(bx, 8, bz, 104, 16, 48), box(bx, 53, bz, 104, 16, 48), box(bx - 8, 69, bz + 23, 88, 7, 2.4), box(bx, 69, bz - 23, 104, 7, 2.4));
  c.push(box(-28, 24, bz, 15, 5, 30), box(-28, 69, bz - 1, 15, 5, 30), cyl(-14, -94, 4.4, 24, 38), box(-37, 42, -100, 6, 7, 9)); // pillows, a rabbit and a reading lamp in the corner of the lower bunk
  c.push(box(50, 0, -56, 14, 78, 3.4)); // ladder
  // Desk under the picture wall, an anglepoise reaching over the course, a cardboard castle with the course between its towers, a globe
  c.push(box(75, 34, 93, 82, 3, 32), box(36, 0, 93, 4, 34, 30), box(103, 4, 94, 20, 30, 27));
  c.push(cyl(92, 103, 5, 37, 39), cyl(92, 103, 1.4, 39, 76), box(92, 74, 88, 2.4, 3, 32), cyl(92, 71, 6, 62, 74));
  c.push(box(45, 37, 104.5, 10, 31, 9), box(45, 37, 81, 10, 27, 8), box(45, 37, 92.5, 6, 9, 15), cyl(108, 101, 7.5, 37, 55), cyl(57, 103, 5.6, 37, 52)); // the last is a desk fan
  c.push(box(74, 19, 66, 18, 3, 17), box(74, 22, 58, 18, 20, 2.4)); for (const a of [-1, 1]) for (const b of [-1, 1]) c.push(box(74 + a * 8, 0, 66 + b * 7.4, 1.8, 19, 1.8)); // chair
  // Den: a sheet over a wooden house frame, open at both ends
  for (const s of [-1, 1]) {
    c.push(box(DEN.x, 0, DEN.z + s * DEN.d / 2, DEN.w, 27, 1.6));
    for (let i = 0; i < 4; i++) c.push(box(DEN.x, 26 + i * 5, DEN.z + s * (DEN.d / 2 - 2.6 - i * 5.4), DEN.w, 5, 5.6));
  }
  for (const z of [-3, 32]) c.push(box(-30, 0, z, 34, 14, 7)); // cushions inside
  // Window wall: radiator, sill, curtains; humidifier on a stool by the den's far end
  c.push(box(-136, 3, -5, 6, 19, 74), box(-137, 25, -5, 8, 2, 100)); for (const z of [-60, 50]) c.push(box(-133.5, 2, z, 8, 92, 22));
  c.push(box(-133, 27, 20, 5, 70, 26)); // sheer curtain
  c.push(cyl(-72, 44, 7, 0, 18), cyl(-72, 44, 4.6, 18, 31));
  // Chest of drawers, bookcase, toy box, beanbag
  c.push(box(-115, 0, -97, 44, 40, 22), box(130, 0, -6, 18, 46, 56), box(-118, 0, 97, 36, 19, 20), cyl(-60, 92, 13, 0, 14));
  c.push(cyl(-124, -98, 5, 40, 58), box(-105, 40, -99, 14, 11, 8)); // night light, music box
  // On the floor: blocks, a digger, a ball
  c.push(cyl(30, 52, 5.5, 0, 9), cyl(40, 57, 5.5, 0, 9), cyl(35, 54.5, 5.2, 9, 18), box(20, 0, -26, 17, 10, 9), cyl(118, 62, 7, 0, 14));
  // Planets' hub and rod
  c.push(cyl(82, 8, 1, 72, 104), cyl(82, 8, 6.4, 60, 73));

  const gates = [
    ...hoops(path, [
      [32, 87.2, -84, 8.5], [107.2, 78.8, -44.5, 8.5], [20, 70, 1, 8.5], [97, 58.8, 47.6, 8.5], [64.5, 53.7, 90.9, 8.5], [-60, 47, 68, 8.5, { by: [0, 3, 0], time: 8 }], [-64, 41, -56, 8.5],
      [73, 36.5, -76, 8.5], [95, 20, 20, 8.5], [-66, 25, 17, 8.5], [-81, 65, -77, 8.5],
    ]),
    gate(path, 45, 52.5, 92, 5, { gold: [0, 0] }), gate(path, -82, 44.8, 2, 6, { gold: [-22, 7] }), gate(path, 63, 15, 30, 6, { gold: [-16, 8] }),
  ].sort((a, b) => a.s - b.s);
  /** Planets hang from one turning mobile; each is solid on its own. */
  const planet = (id: string, r: number, reach: number, drop: number, phase: number) => ({ id, r, h: r * 2, tip: [reach, drop, 0] as [number, number, number], phase, move: { k: 'spin' as const, at: [82, 82, 8] as [number, number, number], time: 17 } });
  return { id: 'bedroom', sun: [-1, .43, .16], windows: [{ wall: -140, y0: 27, y1: 92, z0: -45, z1: 35 }],
    world: { kind: 'paper', path, laps: 3, colliders: c, gates,
      movers: [planet('saturn', 4.6, 21, -26, 0), planet('jupiter', 5, 20, -19, .34), planet('mars', 3.4, 17, -30, .67), { id: 'biplane', r: 6.5, h: 7, tip: [0, -62, 0], move: { k: 'swing', at: [-36, 116, 76], angle: .42, time: 8.6, axis: 'x' } }, { id: 'sheer', r: 0, h: 0, move: { k: 'swing', at: [-134.5, 98, 20], angle: .07, time: 7.6, axis: 'z' } }],
      winds: [
        { min: [-136, 0, -30], max: [-86, 72, 36], push: [0, 18, 0] }, // radiator under the window
        { min: [-136, 34, -106], max: [-32, 104, -26], push: [0, 19, 0] }, // its warm air, gathered in the corner: from the last hoop up over the end of the bunk
        { min: [-96, 0, -8], max: [-34, 46, 56], push: [0, 14, 0] }, // humidifier
        { min: [-132, 26, -46], max: [-90, 72, 36], push: [3, 0, 0], time: 7.6 }, // breeze through the open window
        { min: [-30, 44, 62], max: [34, 62, 104], push: [-5, 0, 0] }, // desk fan
      ],
      bounds: ROOM } };
}

/** Paints small and scales up, so distance blurs for free. */
function blurred(c: Ctx, w: number, h: number, draw: (s: Ctx) => void) {
  const a = document.createElement('canvas'); a.width = 96; a.height = 48; draw(a.getContext('2d')!);
  const b = document.createElement('canvas'); b.width = 256; b.height = 128; const m = b.getContext('2d')!; m.imageSmoothingQuality = 'high'; m.drawImage(a, 0, 0, 256, 128); c.imageSmoothingQuality = 'high'; c.drawImage(b, 0, 0, w, h);
}
const star = (c: Ctx, x: number, y: number, r: number, col: string, a = 0) => { const p: number[] = []; for (let i = 0; i < 10; i++) { const q = i % 2 ? r * .45 : r, t = a + i * Math.PI / 5; p.push(x + Math.sin(t) * q, y - Math.cos(t) * q); } poly(c, p, col); };

/** Printed things in this room. The Blender file knows them as art_<name>. */
export const ART: Record<string, Art> = {
  // Low sun over the back gardens: gold at the horizon, first lilac above.
  sky_bedroom: [512, 256, (c, w, h) => blurred(c, w, h, s => {
    const g = s.createLinearGradient(0, 0, 0, 48); ([[0, '#8d8fc0'], [.25, '#d9a9b4'], [.42, '#ffcb8c'], [.55, '#ffe2a2'], [.62, '#f3b670'], [1, '#6d5a48']] as const).forEach(([k, v]) => g.addColorStop(k, v)); s.fillStyle = g; s.fillRect(0, 0, 96, 48);
    const sun = s.createRadialGradient(62, 22, 0, 62, 22, 22); sun.addColorStop(0, 'rgba(255,250,215,1)'); sun.addColorStop(.18, 'rgba(255,232,160,.85)'); sun.addColorStop(1, 'rgba(255,200,120,0)'); s.fillStyle = sun; s.fillRect(0, 0, 96, 48);
    const r = random(31); for (let i = 0; i < 16; i++) { s.globalAlpha = .35; oval(s, r() * 96, 5 + r() * 14, 5 + r() * 12, .6 + r() * 1.1, i % 2 ? '#ffdcb0' : '#e8a49a', -.06); } s.globalAlpha = 1;
    for (let i = 0; i < 7; i++) { const x = i * 15 - 4, y = 27 + (i * 5) % 4; poly(s, [x, 48, x, y, x + 5, y - 4, x + 10, y, x + 10, 48], ['#8a5a4c', '#7a5550', '#96664e'][i % 3]); if (i % 2) fill(s, '#ffd98a', x + 3, y + 3, 1.6, 2); fill(s, '#6d4a44', x + 7, y - 5, 1.4, 4); }
    for (let i = 0; i < 46; i++) { s.globalAlpha = .7; oval(s, r() * 96, 34 + r() * 12, 2 + r() * 4, 2 + r() * 3, ['#5d6240', '#7c7446', '#4b5238', '#a08448'][i % 4]); } s.globalAlpha = 1;
  })],
  // Woven play rug: a small town to push cars round.
  playmat: [1024, 716, (c, w, h) => {
    fill(c, '#7fa668'); const r = random(8); for (let i = 0; i < 300; i++) { c.globalAlpha = .18; oval(c, r() * w, r() * h, 10 + r() * 40, 8 + r() * 26, i % 2 ? '#94b878' : '#6b9459'); } c.globalAlpha = 1;
    oval(c, 770, 210, 128, 78, '#5d9dbf', .2); oval(c, 764, 204, 104, 60, '#79b5d0', .2); for (const [x, y] of [[730, 200], [800, 220]]) { oval(c, x, y, 13, 8, '#fbf6e8'); oval(c, x + 10, y - 8, 6, 6, '#fbf6e8'); poly(c, [x + 15, y - 9, x + 24, y - 6, x + 15, y - 4], '#e8932c'); }
    const road = (q: (c: Ctx) => void) => { c.lineCap = c.lineJoin = 'round'; for (const [k, v, d] of [['#e9e2cf', 92, []], ['#6f6d72', 80, []], ['#f4eeda', 5, [26, 20]]] as [string, number, number[]][]) { c.strokeStyle = k; c.lineWidth = v; c.setLineDash(d); c.beginPath(); q(c); c.stroke(); } c.setLineDash([]); };
    road(c => { c.moveTo(-60, 560); c.bezierCurveTo(200, 560, 190, 330, 360, 330); c.bezierCurveTo(520, 330, 520, 560, 700, 540); c.bezierCurveTo(860, 520, 880, 420, 1090, 400); }); road(c => { c.moveTo(360, -60); c.bezierCurveTo(350, 120, 370, 200, 360, 330); });
    for (let i = 0; i < 6; i++) fill(c, '#f4eeda', 326 + i * 13, 236, 7, 46);
    const house = (x: number, y: number, s: number, wall: string, roof: string) => { fill(c, wall, x, y, 96 * s, 78 * s); poly(c, [x - 10 * s, y, x + 48 * s, y - 52 * s, x + 106 * s, y], roof); fill(c, '#5b4336', x + 38 * s, y + 34 * s, 22 * s, 44 * s); for (const q of [10, 66]) fill(c, '#fff0b8', x + q * s, y + 18 * s, 20 * s, 20 * s); };
    house(80, 140, 1.25, '#f0dcb0', '#c4503a'); house(480, 100, 1.15, '#d9e3e6', '#3f6f96'); house(520, 600, .9, '#f2c9a4', '#8a4f7d'); house(180, 610, .8, '#f4ecd2', '#d08a34'); house(860, 560, 1.15, '#e3b9a8', '#4c7f59');
    for (const [x, y, q] of [[250, 90, 34], [620, 260, 38], [450, 480, 40], [930, 110, 36], [60, 420, 38], [400, 640, 30], [760, 650, 36], [980, 280, 30], [640, 420, 24]]) { oval(c, x + 5, y + 7, q, q * .95, '#50773f'); oval(c, x, y, q, q * .95, '#8dbb64'); oval(c, x - q * .25, y - q * .3, q * .45, q * .4, '#a7cf7c'); }
    c.strokeStyle = '#d8643f'; c.lineWidth = 22; c.strokeRect(11, 11, w - 22, h - 22); c.strokeStyle = '#f0d68e'; c.lineWidth = 6; c.strokeRect(27, 27, w - 54, h - 54); cloth(c, .22, 0, 0, w, h); grain(c, .1);
  }],
  // Night-sky duvet for the top bunk.
  duvetnight: [1024, 1024, (c, w, h) => {
    fill(c, '#33456f'); const r = random(12); for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) { const x = i * 114 + 57 + (j % 2) * 57, y = j * 114 + 57, k = (i * 3 + j * 5) % 7; if (k === 0) { oval(c, x, y, 28, 28, '#f3d98f'); oval(c, x + 12, y - 7, 24, 24, '#33456f'); } else if (k === 3) { oval(c, x, y, 20, 20, '#d98a6a'); oval(c, x, y, 36, 8, '#f0cfa0', -.35); oval(c, x, y - 4, 19, 11, '#d98a6a'); } else star(c, x, y, 14 + r() * 12, k % 2 ? '#f6ecd0' : '#e9c46a', r()); }
    for (let i = 0; i < 260; i++) oval(c, r() * w, r() * h, 2.2, 2.2, '#c9d2e8'); cloth(c, .14, 0, 0, w, h); grain(c, .08);
  }],
  // Patchwork quilt for the bottom bunk: 8 by 6 pieces of old shirts and dresses.
  quilt: [1024, 768, (c, w, h) => {
    const cols = ['#c8574a', '#e7c069', '#5f8f8c', '#f0e3c8', '#7f6a9a', '#d98a5a', '#8fae7a', '#4d6b94'], r = random(77);
    for (let i = 0; i < 8; i++) for (let j = 0; j < 6; j++) {
      const x = i * 128, y = j * 128, a = cols[(i * 3 + j * 5) % 8], b = cols[(i * 5 + j * 3 + 2) % 8], k = (i + j * 2) % 5; c.save(); c.beginPath(); c.rect(x, y, 128, 128); c.clip(); fill(c, a, x, y, 128, 128); c.globalAlpha = .8;
      if (k === 0) for (let q = 0; q < 8; q++) fill(c, b, x + q * 18, y, 7, 128); else if (k === 1) for (let q = 0; q < 25; q++) oval(c, x + 14 + (q % 5) * 25, y + 14 + Math.floor(q / 5) * 25, 6, 6, '#fbf4e2'); else if (k === 2) { c.globalAlpha = .4; for (let q = 0; q < 5; q++) { fill(c, b, x + q * 30, y, 14, 128); fill(c, b, x, y + q * 30, 128, 14); } } else if (k === 3) for (let q = 0; q < 12; q++) { const u = x + r() * 128, v = y + r() * 128; for (let n = 0; n < 5; n++) oval(c, u + Math.cos(n * 1.257) * 6, v + Math.sin(n * 1.257) * 6, 4, 4, '#fff3dc'); oval(c, u, v, 3, 3, b); }
      c.restore(); c.strokeStyle = 'rgba(40,25,20,.38)'; c.lineWidth = 4; c.strokeRect(x, y, 128, 128); c.setLineDash([9, 7]); c.strokeStyle = 'rgba(255,250,235,.8)'; c.lineWidth = 2; c.strokeRect(x + 9, y + 9, 110, 110); c.setLineDash([]);
    }
    cloth(c, .14, 0, 0, w, h); grain(c, .1);
  }],
  planetposter: [512, 704, (c, w, h) => {
    fill(c, '#1f2747'); const r = random(3); for (let i = 0; i < 200; i++) { c.globalAlpha = .3 + r() * .7; oval(c, r() * w, r() * h, 1 + r() * 1.6, 1 + r() * 1.6, '#f6ecd0'); } c.globalAlpha = 1; oval(c, w / 2, -120, 260, 220, '#f2b13c'); oval(c, w / 2, -130, 236, 200, '#ffd36a');
    c.strokeStyle = 'rgba(246,236,208,.4)'; c.lineWidth = 2; [190, 270, 350, 440, 530].forEach(q => { c.beginPath(); c.ellipse(w / 2, -120, q * 1.25, q + 40, 0, 0, 7); c.stroke(); });
    ([[150, 160, 18, '#b9a690'], [350, 214, 26, '#e0a860'], [170, 300, 30, '#4f93b8'], [380, 372, 22, '#c9573a'], [200, 478, 62, '#d8a878']] as const).forEach(([x, y, q, k]) => { oval(c, x, y, q, q, k); c.save(); c.beginPath(); c.arc(x, y, q, 0, 7); c.clip(); c.globalAlpha = .35; for (let n = 0; n < 4; n++) oval(c, x, y - q + n * q * .62, q * 1.1, q * .12, n % 2 ? '#fff4dc' : '#5b3a2c', .12); oval(c, x + q * .6, y + q * .5, q, q, '#0e1330'); c.restore(); });
    lettering(c, 'PLANETS', w / 2, 616, 84, C.yellow, 18); small(c, 'AND HOW TO VISIT THEM', w / 2, 672, 25, '#f6ecd0'); age(c);
  }],
  rocketposter: [512, 704, (c, w, h) => {
    fill(c, '#e8604a'); burst(c, 256, 330, 236, 15, '#ffd35a', 0); c.save(); c.translate(256, 330); c.rotate(.24);
    poly(c, [-46, 110, -24, 210, 0, 160, 22, 220, 46, 110], '#ff8a1a', 8); poly(c, [-54, 40, -108, 134, -50, 112], '#2f6fae', 8); poly(c, [54, 40, 108, 134, 50, 112], '#2f6fae', 8); poly(c, [-54, 116, -62, 10, -44, -90, 0, -176, 44, -90, 62, 10, 54, 116], '#fbf4e2', 9); poly(c, [-42, -92, 0, -176, 42, -92], '#2f6fae', 8); oval(c, 0, -26, 32, 32, '#17101f'); oval(c, 0, -26, 24, 24, '#8fd6ee'); c.restore();
    lettering(c, 'BED BY 8', 256, 632, 92, C.white, 20); age(c);
  }],
  // Felt pen on corrugated card: stones, arrow slits and a door.
  castle: [512, 512, (c, w, h) => {
    fill(c, '#b99a70'); for (let y = 0; y < h; y += 7) { c.globalAlpha = .1; fill(c, '#7d6242', 0, y, w, 3); } c.globalAlpha = 1; const r = random(6);
    for (let j = 0; j < 9; j++) for (let i = -1; i < 6; i++) { if (r() < .22) continue; const x = i * 96 + (j % 2) * 48 + 8, y = j * 57 + 7, k = 80 + r() * 6; crayon(c, [x, y, x + k, y + r() * 5, x + k, y + 42, x, y + 41, x + 1, y], '#4a4650', 4); }
    fill(c, '#2b2430', 238, 170, 36, 104); fill(c, '#2b2430', 214, 204, 84, 24); age(c, .1);
  }],
  kidmap: [640, 460, (c, w, h) => {
    fill(c, '#efe2c2'); crayon(c, [120, 90, 260, 60, 420, 84, 520, 160, 500, 300, 380, 390, 220, 380, 110, 300, 90, 180, 120, 90], '#3f78a8', 10); c.globalAlpha = .5; oval(c, 306, 226, 190, 142, '#a9c27a'); c.globalAlpha = 1;
    crayon(c, [170, 300, 210, 250, 270, 270, 320, 210, 380, 220, 430, 150], '#2b2733', 5); crayon(c, [412, 132, 450, 172], '#d8342c', 13); crayon(c, [450, 132, 412, 172], '#d8342c', 13); for (const x of [220, 262, 300]) crayon(c, [x, 160, x + 20, 116, x + 42, 160], '#7a5a3a', 8); crayon(c, [530, 380, 530, 320, 516, 340, 530, 320, 546, 340], '#2b2733', 6); small(c, 'N', 530, 300, 30, '#2b2733'); age(c);
  }],
};
