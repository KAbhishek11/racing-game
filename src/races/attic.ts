import { Art, Ctx, age, burst, fill, grain, oval, plane, poly, random, serif, small } from '../art';
import { C, dots, lettering, rays } from '../kit';
import { Layout, box, cyl, gate, hoops } from '../layout';
import { Path, PathDef } from '../path';
import { Collider, Mover, Wind } from '../racers';

/** Grandma's attic: a long pitched roof with the ridge along x. Boards of the roof run from the knee wall at z = Z, y = KNEE up to y = RIDGE at z = 0. */
export const X = 195, Z = 90, KNEE = 24, RIDGE = 130, SLOPE = (RIDGE - KNEE) / Z;
/** Trusses: tie beam (y 56 to 61) with a king post up to the ridge. The course weaves between the posts. */
export const TRUSSES = [-135, -80, -25, 30, 85, 140];
/** Half the clear width under the rafters at a height. */
const clear = (y: number) => (RIDGE - y) / SLOPE - 3.6;

export const ATTIC: PathDef = {
  halfWidth: 5,
  points: [
    [8, 28, 42], [42, 27, 42], [86, 29, 41], [122, 34, 40], [150, 38, 37], [168, 41, 27], [176, 41.5, 10], [172, 40.5, -8], [157, 37, -20], [134, 32.5, -23.5], [102, 27, -24], [76, 21, -34],
    [50, 14.5, -50], [22, 13.5, -58], [-4, 18, -49], [-17, 26, -26], [-13, 34, 2], [5, 42, 20], [32, 47.5, 28], [60, 57, 28], [85, 69, 26.5], [108, 76, 26], [136, 79, 26.5], [158, 80.5, 23],
    [173.5, 81, 10], [175.5, 81, -4], [164, 81, -19], [144, 81, -25.5], [110, 81, -25.5], [80, 81, -24.5], [55, 81, -24], [30, 81, -19], [3, 81.5, 0], [-23, 82, 16], [-38, 82, 14], [-58, 81, -1],
    [-80, 79, -16], [-94, 78.5, -15], [-114, 78, 1], [-135, 77, 15.5], [-154, 74, 15], [-172, 68, 3], [-181, 59, -16], [-176, 48, -37], [-156, 37, -48], [-128, 25, -49], [-98, 18, -49], [-70, 16, -43],
    [-51, 18, -26], [-47, 22, 0], [-38, 26, 25], [-17, 28, 40],
  ],
};
/** The hoops of a lap: x, y, z, radius. */
const HOOPS: Parameters<typeof hoops>[1] = [
  [118.1, 32.6, 40.5, 8.2], [125, 31.4, -23, 8.5], [10, 15.6, -55, 8.5], [18, 43, 25, 8.5], [166, 80, 17, 8.4], [120, 81, -25.4, 8.3],
  [25.8, 79.4, -20, 8.3], [-102.5, 78, -10.2, 8.3], [-170, 63, -7, 8.2], [-113.6, 23, -51, 8.2], [0, 28.3, 38, 8.5],
];

export function layout(): Layout {
  const path = new Path(ATTIC), c: Collider[] = [];
  // Roof: steps no plane can feel, set at the face of the rafters. Ridge board on top
  for (let y = KNEE; y < RIDGE - 4; y += 4) for (const s of [-1, 1]) c.push(box(0, y, s * (clear(y + 2) + 6), 2 * X, 4, 12));
  // Trusses
  for (const x of TRUSSES) { c.push(box(x, 56, 0, 5, 5, 122), box(x, 61, 0, 5, RIDGE - 61, 5)); }
  // Chimney stack with its wider foot
  c.push(box(57, 0, 0, 24, RIDGE, 24), box(57, 0, 0, 29, 14, 29));
  // Wardrobe with its back missing: two sides, drawer base, top, open doors
  c.push(box(104, 0, -43, 28, 71, 2), box(104, 0, -3, 28, 71, 2), box(104, 0, -23, 28, 12, 42), box(104, 67, -23, 31, 5, 45), box(127.5, 12, -44, 18, 54, 1.6), box(127.5, 12, -2, 18, 54, 1.6));
  // Dressmaker's dummy, open trunk with its lid back
  c.push(cyl(132, 11, 8.5, 30, 62), cyl(132, 11, 1.6, 0, 30), cyl(132, 11, 8, 0, 5));
  c.push(box(78, 0, 62, 34, 14, 20), box(78, 14, 73.5, 34, 13, 3));
  // Brass bed: head against the gable, foot, rails, bare mattress
  c.push(box(-190, 0, -10, 3, 42, 40), box(-143, 0, -10, 3, 27, 40), box(-166.5, 9, -10, 44, 7, 38));
  // Ladder laid across two stacks of tea chests: under it
  c.push(box(-118, 0, -67, 22, 38, 13), box(-118, 0, -29, 20, 38, 14), box(-118, 38, -48, 12, 3, 54));
  // The empty gilt frame, hung on ropes across the way
  const fx = -48.5, fz = -12, fy = 20.5; c.push(box(fx, fy - 18, fz, 41, 4.5, 2.6), box(fx, fy + 13.5, fz, 41, 4.5, 2.6), box(fx - 18.25, fy - 18, fz, 4.5, 36, 2.6), box(fx + 18.25, fy - 18, fz, 4.5, 36, 2.6));
  // Lamps on their flex, skittles, a dolls' house, a pile of books
  c.push(cyl(-6, 6, 7, 47, 56), cyl(-150, 36, 7, 47, 56), cyl(-90, 35, 6, 0, 9), box(-166, 0, -76, 28, 30, 17), box(-148.5, 0, 66, 13, 8, 15));
  // Rocking horse: rockers, body, neck and head
  c.push(box(20, 0, 8, 38, 11, 13), box(19, 11, 8, 24, 15, 9), box(34, 22, 8, 12, 17, 6));
  // Along the eaves: suitcases, tea chest, boxes, rolled rugs, hatboxes, cane chair, frames leaning on the wall
  c.push(box(-2, 0, 72, 30, 25, 18), box(34, 0, 74, 20, 19, 20), box(122, 0, 70, 24, 20, 22), box(148, 0, 74, 20, 15, 18), box(124, 20, 70, 17, 13, 16), box(-40, 0, 77, 26, 27, 9), box(-84, 0, 60, 34, 24, 24), box(-120, 0, 56, 22, 40, 22), box(-164, 0, 58, 32, 20, 26));
  c.push(box(-32, 0, -76, 34, 20, 18), cyl(-62, -76, 9, 0, 21), box(-39, 20, -75, 6, 10, 6), box(78, 0, -76, 38, 11, 14), box(152, 0, -64, 22, 26, 26), box(176, 0, 62, 24, 23, 24), box(180, 0, -46, 18, 38, 22));
  // Train set: station and tunnel
  c.push(box(22, 0, -47, 15, 6, 8), box(22, 0, -71, 15, 12, 13));

  const gates = [
    ...hoops(path, HOOPS),
    gate(path, 78, 29, 42, 5.6, { gold: [17, -8] }),       // down into the mouth of the trunk
    gate(path, 5, 42, 20, 5.6, { gold: [-14, -6] }),       // over the saddle of the rocking horse
    gate(path, -150, 34, -49, 5.6, { gold: [-10, -14] }),  // low along the eaves, past the foot of the brass bed
  ].sort((a, b) => a.s - b.s);
  const train = (phase: number, id: string): Mover => ({ id, r: 3.4, h: 8, phase, move: { k: 'circle', at: [22, 1, -47], r: 24, time: 9 } });
  const movers: Mover[] = [
    { id: 'cage', r: 8, h: 20, tip: [0, -46, 0], phase: .5, move: { k: 'swing', at: [-54, 121, 19], angle: .3, time: 6.7, axis: 'x' } },
    train(0, 'loco'), train(-.088, 'coach'), train(-.166, 'coach'),
  ];
  // Draught through the slipped tiles above the birdcage
  const winds: Wind[] = [{ min: [-76, 62, -30], max: [-36, 108, 40], push: [0, -5, -9], time: 6.7 }];
  return { id: 'attic', sun: [1, .45, .4], windows: [{ wall: X, y0: 58, y1: 98, z0: -20, z1: 20 }],
    world: { kind: 'plane', path, laps: 3, colliders: c, gates, movers, winds, bounds: { x: X, y: RIDGE - 4, z: Z } } };
}

// ---------------------------------------------------------------- printed things, all of them old
const fox = (c: Ctx, w: number, h: number, seed: number) => { const r = random(seed); for (let i = 0; i < 60; i++) { c.globalAlpha = .05 + r() * .16; oval(c, r() * w, r() * h, 2 + r() * 13, 2 + r() * 11, '#8a5a2a'); } c.globalAlpha = 1; };
export const ART: Record<string, Art> = {
  // Studio photograph of somebody's great-grandfather, in brown
  atticportrait: [384, 512, (c, w, h) => {
    const g = c.createRadialGradient(200, 200, 30, 192, 250, 330); g.addColorStop(0, '#cdb48b'); g.addColorStop(.6, '#8d7350'); g.addColorStop(1, '#4a3825'); fill(c, '#8d7350'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    poly(c, [40, 512, 66, 408, 146, 352, 238, 352, 322, 408, 348, 512], '#2f2419'); poly(c, [152, 356, 192, 440, 232, 356], '#e6d6b4'); poly(c, [184, 372, 200, 372, 206, 440, 192, 462, 178, 440], '#241a12');
    poly(c, [166, 300, 218, 300, 224, 366, 192, 392, 160, 366], '#b08f66'); oval(c, 192, 238, 58, 78, '#cfae80'); oval(c, 210, 232, 34, 62, 'rgba(238,212,166,.45)'); oval(c, 192, 176, 62, 34, '#3a2b1c'); oval(c, 134, 226, 8, 34, '#4a3724'); oval(c, 250, 226, 8, 34, '#4a3724');
    for (const x of [168, 216]) { oval(c, x, 232, 10, 5, '#efe2c4'); oval(c, x, 232, 4.5, 4.5, '#241a12'); c.strokeStyle = '#3a2b1c'; c.lineWidth = 5; c.beginPath(); c.arc(x, 232, 17, 3.7, 5.7); c.stroke(); }
    c.strokeStyle = '#8b6842'; c.lineWidth = 4; c.beginPath(); c.moveTo(194, 236); c.lineTo(188, 264); c.lineTo(200, 268); c.stroke(); poly(c, [146, 292, 168, 276, 192, 282, 216, 276, 238, 292, 214, 291, 192, 288, 170, 291], '#33251a'); grain(c, .16); fox(c, w, h, 4); age(c, .3);
  }],
  // Oil painting of a boat in a blow, gone dark with varnish
  atticsea: [640, 448, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, 270); g.addColorStop(0, '#4f5a5c'); g.addColorStop(.7, '#c39a5c'); g.addColorStop(1, '#e2be7c'); fill(c, '#33443f'); c.fillStyle = g; c.fillRect(0, 0, w, 272); const r = random(11);
    for (let i = 0; i < 90; i++) { c.globalAlpha = .1 + r() * .2; oval(c, r() * w, r() * 210, 30 + r() * 90, 6 + r() * 20, r() > .5 ? '#e6cfa0' : '#3a4648', -.12); }
    for (let i = 0; i < 260; i++) { const y = 262 + r() * 186; c.globalAlpha = .2 + r() * .4; c.strokeStyle = ['#6d8577', '#24332f', '#cdbf8d', '#44594f'][i % 4]; c.lineWidth = 1.5 + r() * 4; const x = r() * w, l = 16 + r() * 60; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + l / 2, y - 9, x + l, y + 2); c.stroke(); }
    c.globalAlpha = 1; poly(c, [236, 292, 420, 286, 396, 324, 262, 326], '#3c2416'); c.strokeStyle = '#2b1a10'; c.lineWidth = 5; c.beginPath(); c.moveTo(326, 292); c.lineTo(318, 98); c.stroke(); poly(c, [314, 112, 312, 272, 226, 268], '#d9c69c'); poly(c, [326, 108, 408, 258, 332, 270], '#b98d55'); poly(c, [240, 322, 420, 318, 440, 338, 220, 342], '#cfd2b4'); grain(c, .2); fox(c, w, h, 9); age(c, .1);
  }],
  // Stencil on the side of a tea chest
  attictea: [512, 512, (c, w, h) => {
    fill(c, '#c79f6b'); const r = random(3); for (let i = 0; i < 240; i++) { c.globalAlpha = .08 + r() * .14; c.strokeStyle = i % 3 ? '#8a5f34' : '#e6c795'; c.lineWidth = 1 + r() * 4; const y = r() * h; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(170, y + r() * 14 - 7, 340, y + r() * 14 - 7, w, y + r() * 8); c.stroke(); } c.globalAlpha = .82;
    serif(c, 'HILLTOP', 256, 150, 88, '#33251a'); serif(c, 'GARDEN TEA', 256, 218, 58, '#33251a'); fill(c, '#33251a', 86, 240, 340, 6); serif(c, 'No 47', 256, 330, 76, '#8a2f20'); serif(c, 'KEEP DRY   112 LB', 256, 400, 36, '#33251a'); c.lineWidth = 7; c.strokeStyle = '#33251a'; c.strokeRect(52, 58, 408, 380);
    c.globalAlpha = 1; grain(c, .22); fox(c, w, h, 21); age(c, .1);
  }],
  // Lid of a toy plane's box: the comic look
  atticbox: [640, 384, (c, w, h) => {
    fill(c, '#f3a81c'); rays(c, 330, 420, 18, '#ffc94a', 900); dots(c, 0, 0, w, h, 16, 6, 0, '#e2681c'); burst(c, 400, 236, 176, 14, C.yellow, 8); plane(c, 380, 230, 3.4, '#d8332c', '#fff4d6', -.2); lettering(c, 'LOOP', 150, 92, 104, C.white, 22); lettering(c, 'ACE', 128, 186, 104, '#58c8f0', 22);
    fill(c, '#23346e', 0, h - 50); small(c, 'BALSA FLYER  NO GLUE NEEDED', 320, h - 24, 30, C.yellow); grain(c, .16); fox(c, w, h, 33); age(c, .4);
  }],
  // Newspaper used as packing
  atticnews: [512, 640, (c, w, h) => {
    fill(c, '#d9c69a'); serif(c, 'The Evening Post', 256, 74, 58, '#2b2620'); fill(c, '#2b2620', 28, 90, 456, 4); serif(c, 'TOWN BAND PLAYS ON', 256, 146, 40, '#2b2620'); serif(c, 'through the rain', 256, 184, 32, '#2b2620', 'italic 400'); fill(c, '#8f7f60', 180, 206, 304, 190); oval(c, 260, 330, 36, 60, '#5f523d'); oval(c, 350, 322, 34, 66, '#4c4131'); oval(c, 430, 336, 32, 56, '#5f523d');
    const r = random(7); for (let k = 0; k < 3; k++) for (let y = k ? 414 : 214; y < 616; y += 10) { c.globalAlpha = .62; fill(c, '#3b342b', 28 + k * 154, y, 142 * (r() > .86 ? .5 : .93 + r() * .07), 4); } c.globalAlpha = 1; grain(c, .14); fox(c, w, h, 17); age(c, .2);
  }],
  // Old luggage labels
  atticlabelA: [256, 192, (c, w, h) => { fill(c, '#e9ddbe'); fill(c, '#1f5f6b', 10, 10, w - 20, h - 20); oval(c, 180, 74, 34, 34, '#f2b84a'); poly(c, [10, 182, 10, 130, 70, 74, 116, 122, 150, 92, 246, 160, 246, 182], '#e9ddbe'); serif(c, 'GRAND', 84, 52, 34, '#f4ead0'); serif(c, 'HOTEL ALTO', 128, 174, 29, '#a8372c'); grain(c, .2); age(c, .4); }],
  atticlabelB: [256, 256, (c, w, h) => { fill(c, '#a8372c'); oval(c, 128, 128, 116, 116, '#efe3c4'); oval(c, 128, 128, 102, 102, '#c2502f'); poly(c, [70, 150, 186, 150, 170, 176, 86, 176], '#efe3c4'); poly(c, [108, 146, 108, 96, 124, 96, 124, 146], '#efe3c4'); poly(c, [136, 146, 136, 84, 152, 84, 152, 146], '#efe3c4'); serif(c, 'BY SEA', 128, 78, 36, '#f6d98a'); serif(c, 'PORT ROSA', 128, 206, 24, '#f6d98a'); grain(c, .2); age(c, .3); }],
};
