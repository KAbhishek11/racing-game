import { type Art, random } from '../art';
import { Layout, OUTSIDE, box, cyl, gate, hoops } from '../layout';
import { Path, PathDef } from '../path';
import { swingTime, type Collider, type Gate, type Mover } from '../racers';
import { LIGHTHOUSE, SKY, SUNS, TOWER, TOWN } from './_town';

type P = [number, number, number];
/** Round something upright, given as turns to the left (0 is its front, +z), radius and height. */
const round = (at: { x: number; z: number }, l: P[]) => l.map(([t, r, y]): P => [at.x + Math.sin(t * Math.PI * 2) * r, y, at.z + Math.cos(t * Math.PI * 2) * r]);

/** Up round Grandma's clock tower and over her roof, down across the gardens between the paper lanterns, over the Beach House and steeply down to the sea; once round the lighthouse up to its lamp, down on its far side, round the outer boat, between the masts, past the crane, along the lit front of the Beach House, through the garden party and home by the rose arch. */
export const COURSE: PathDef = {
  halfWidth: 5,
  points: [
    [110, 48, 74], [60, 74, 78], [0, 104, 81],
    ...round(TOWER, [[0, 83, 136], [-.11, 86, 168], [-.22, 87, 200], [-.33, 85, 232], [-.44, 79, 264]]),
    [-30, 310, -76], [5, 336, -76], [48, 346, -68], [105, 330, -58], [180, 292, -52], [260, 256, -54], [340, 234, -58], [420, 224, -60], [500, 226, -60], [580, 238, -58], [660, 260, -55], [740, 286, -52], [806, 304, -50], [866, 299, -52], [930, 256, -58], [1000, 196, -72], [1070, 130, -98], [1140, 78, -132], [1210, 52, -166], [1270, 50, -188],
    ...round(LIGHTHOUSE, [[0, 48, 62], [.125, 48, 90], [.25, 48, 119], [.375, 48, 149], [.5, 48, 179], [.625, 48, 209], [.75, 48, 239], [.875, 48, 269], [1, 49, 296]]),
    [1367, 308, -180], [1401, 294, -142], [1430, 262, -84], [1448, 220, -16], [1457, 176, 58], [1457, 134, 134], [1442, 102, 205], [1402, 81, 254], [1346, 69, 257], [1302, 62, 213], [1284, 58, 154], [1263, 56, 97], [1232, 57, 46], [1188, 57, 14], [1140, 54, 36], [1096, 60, 60], [1052, 72, 82], [1000, 85, 92], [955, 93, 95], [910, 97, 106], [860, 97, 117], [790, 95, 123], [710, 86, 124],
    [635, 68, 116], [560, 48, 103], [480, 40, 96], [400, 38, 91], [330, 38, 84], [270, 36, 76], [205, 34, 71], [155, 37, 72],
  ],
};
const on = (at: { x: number; z: number }, turn: number, r: number, y: number, hoop: number): [number, number, number, number] => [...round(at, [[turn, r, y]])[0], hoop];
export const HOOPS: Parameters<typeof hoops>[1] = [
  [40, 84, 79, 10], on(TOWER, -.11, 86, 168, 10), on(TOWER, -.35, 84, 238, 10), [5, 337, -76, 10], [128, 319, -56, 10], [260, 256, -54, 10], [390, 227, -59, 10], [530, 230, -60, 10], [660, 260, -55, 10], [822, 305, -50, 10], // tower, ridge, lanterns, over the Beach House
  [930, 256, -58, 10], [1035, 163, -84, 10], [1140, 78, -132, 10], [1262, 50, -186, 10], on(LIGHTHOUSE, .25, 48, 119, 9), on(LIGHTHOUSE, .5, 48, 179, 9), on(LIGHTHOUSE, .75, 48, 239, 9), on(LIGHTHOUSE, 1, 49, 296, 9), // down to the sea, round the lighthouse
  [1424, 271, -99, 11], [1454, 196, 24, 10], [1455, 125, 153, 10], [1382, 76, 260, 9.5], [1288, 59, 169, 9], [1236, 57, 53, 9], // down past the lighthouse and round the outer boat
  [1100, 59, 58, 9], [955, 93, 95, 9], [806, 96, 122, 10], [680, 80, 122, 10], [560, 48, 103, 9], [430, 39, 93, 8.5], [315, 38, 82, 8.5], [205, 34, 71, 8.5], // crane, palm, party, arch
];

/** The two-master at its mooring: where, which way its hull lies (radians, 0 is +x, towards -z), how long, how far each mast stands from the middle, how high they are. One flies between the masts. */
export const SCHOONER = { x: 1200, z: 11, yaw: 1.92, l: 132, mast: 25, top: 150 };
/** The hoist on the quay: its foot, where its jib ends, and how far down the hook hangs. */
export const CRANE = { x: 1062, z: 134, top: 152, hook: [1058, 146, 82] as P, length: 62, angle: .3 };
/** The garden party: strings of lights from post to post across the way, over a long table. */
export const PARTY = { x: [545, 480, 415, 350], z: [99, 96, 92, 86], half: 27, top: 78, table: { x: 447, z: 94, l: 150, w: 20, h: 16 } };
/** Paper lanterns that hang in the warm air over the gardens. */
export const LANTERNS: P[] = [[215, 270, -96], [325, 250, -14], [452, 214, -92], [592, 254, -28]];
/** A warm skylight on the roof of the Beach House, with a flat top. */
export const SKYLIGHT = { x: 790, z: -96, w: 26, d: 26, y0: 258, y1: 287 };
export const BUOY: P = [1165, -5, -96];
/** The lamp's own height, and how far its beam shows. */
export const BEAM = { at: [LIGHTHOUSE.x, 313, LIGHTHOUSE.z] as P, time: 16, long: 330 };

/** Things that glow by themselves: thin paper with a flame below it, and the fire on the beach. */
export const ART: Record<string, Art> = {
  neonlantern: [256, 256, (c, w, h) => {
    const g = c.createLinearGradient(0, h, 0, 0), r = random(7); ([[0, '#ffc766'], [.18, '#f79a3c'], [.5, '#d9682a'], [.85, '#a8431f'], [1, '#7d3018']] as const).forEach(([k, v]) => g.addColorStop(k, v)); c.fillStyle = g; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i++) { c.fillStyle = 'rgba(90,30,8,.32)'; c.fillRect(i * w / 8, 0, 2.5, h); } for (let i = 0; i < 260; i++) { c.fillStyle = i % 2 ? 'rgba(255,220,150,.10)' : 'rgba(110,40,10,.10)'; c.fillRect(r() * w, r() * h, 3 + r() * 26, 1 + r() * 2); }
  }],
  neonflame: [32, 128, (c, w, h) => { const g = c.createLinearGradient(0, h, 0, 0); ([[0, '#c9421a'], [.2, '#ffb44a'], [.5, '#ff8f2a'], [1, '#b8300f']] as const).forEach(([k, v]) => g.addColorStop(k, v)); c.fillStyle = g; c.fillRect(0, 0, w, h); }],
};

function solids(): Collider[] {
  const s = SCHOONER, out: Collider[] = [], hx = Math.cos(s.yaw), hz = -Math.sin(s.yaw);
  for (let i = -3; i <= 3; i++) out.push(cyl(s.x + hx * i * s.l / 7, s.z + hz * i * s.l / 7, i > 1 || i < -2 ? 8 : 13, 0, 22));
  for (const k of [-1, 1]) out.push(cyl(s.x + hx * k * s.mast, s.z + hz * k * s.mast, 2, 0, s.top));
  out.push(cyl(CRANE.x, CRANE.z, 13, 0, 14), cyl(CRANE.x, CRANE.z, 4, 14, CRANE.top), box(CRANE.x - 2, CRANE.top - 6, (CRANE.z + 12 + CRANE.hook[2] - 6) / 2, 7, 7, CRANE.z + 18 - CRANE.hook[2]));
  PARTY.x.forEach((x, i) => { for (const k of [-1, 1]) out.push(cyl(x, PARTY.z[i] + k * PARTY.half, 1.6, 0, PARTY.top)); out.push(box(x, PARTY.top - 14, PARTY.z[i], 3, 10, PARTY.half * 2)); });
  const t = PARTY.table; out.push(box(t.x, 0, t.z, t.l, t.h, t.w), box(SKYLIGHT.x, SKYLIGHT.y0, SKYLIGHT.z, SKYLIGHT.w, SKYLIGHT.y1 - SKYLIGHT.y0, SKYLIGHT.d));
  return out;
}

export function layout(): Layout {
  const path = new Path(COURSE), gates: Gate[] = [...hoops(path, HOOPS),
    gate(path, 455, 224, -60, 6, { gold: [0, -20] }),    // below the lanterns
    gate(path, 1205, 53, -164, 6, { gold: [-14, -26] }), // down on the waves
    gate(path, 755, 91, 124, 6, { gold: [-16, -14] }),   // close along the lit windows
  ].sort((a, b) => a.s - b.s);
  const movers: Mover[] = [
    { id: 'beam', r: 0, h: 0, move: { k: 'spin', at: BEAM.at, time: BEAM.time } },
    { id: 'hook', r: 6, h: 15, tip: [0, -70, 0], move: { k: 'swing', at: CRANE.hook, angle: CRANE.angle, time: swingTime(CRANE.length, CRANE.angle), axis: 'x' } },
    { id: 'buoy', r: 0, h: 0, move: { k: 'swing', at: BUOY, angle: .13, time: swingTime(14, .13), axis: 'z' } },
    ...LANTERNS.map(([x, y, z], i): Mover => ({ id: `lantern${i}`, r: 11, h: 32, phase: i * .29, move: { k: 'slide', by: 'air', a: [x, y - 13, z - 5], b: [x + 4, y + 13, z + 5], time: 9 + i * .7, wide: 4 } })),
    ...[0, 1, 2].map((i): Mover => ({ id: `gull${i}`, r: 0, h: 0, phase: i * .31, move: { k: 'circle', at: [LIGHTHOUSE.x + i * 6, 338 + i * 11, LIGHTHOUSE.z], r: 84 + i * 13, time: 24 + i * 5, fly: true } })),
  ];
  return { id: 'lighthouse', sun: SUNS.dusk, windows: [OUTSIDE], open: { haze: '#a58aa6', clear: 700, far: 4200 }, /** From the fire on the beach, drifting off the course. */ airs: [{ kind: 'smoke', at: [1010, 14, 150], size: [24, 96], drift: [3, 10, 5], color: '#6b5650', much: .4 }], world: { kind: 'copter', path, laps: 1, colliders: [...TOWN, ...solids()], gates, movers, winds: [], bounds: SKY } };
}
