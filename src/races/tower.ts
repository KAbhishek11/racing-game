import { Layout, box, cyl, gate, hoops } from '../layout';
import { Path, PathDef } from '../path';
import type { Collider, Mover, Wind } from '../racers';

export { ART } from './tower_art';

/** Inner radius of the round tower, planks of the clock-room floor (top, underside of the joists), and how high one can fly. Angles are degrees, atan2(z, x): 0 is the sunny wall at +x, 90 is +z. */
export const R = 90, FLOOR = 134, UNDER = 126, TOP = 178;
const at = (a: number, r: number): [number, number] => [Math.cos(a * Math.PI / 180) * r, Math.sin(a * Math.PI / 180) * r];
/** Points given as angle, radius, height. */
const ring = (l: [number, number, number][]) => l.map(([a, r, y]): [number, number, number] => { const [x, z] = at(a, r); return [x, y, z]; });

/** Low across the rug, right-handed up the wall, through the hatch, between the wheels, round the bell in front of the clock face, down through the well beside the pendulum, left-handed to the rug again. */
export const TOWER: PathDef = {
  halfWidth: 5,
  points: [
    [-8, 12, -1], [12, 12, -1], [30, 12.5, -1], [49, 13.8, 4],
    ...ring([[20, 65, 17], [37, 68, 23], [56, 66, 33], [80, 63, 43], [103, 63.5, 46.5], [126, 61.5, 47], [149, 65, 47], [170, 65, 47], [187, 65, 48.5], [208, 65, 53], [230, 64, 65], [254, 64, 78], [280, 64, 87], [306, 66, 91], [333, 70, 93], [358, 73, 94.5],
      [384, 73, 99], [404, 70, 107], [424, 66, 118], [444, 62, 132], [464, 61, 145]]),
    [-40, 153, 47], [-59, 156, 36], [-66, 157.2, 18], [-56, 158, 3], [-32, 158, 0], [0, 159, 3], [21, 161, 7], [39, 163, 15], [58, 164, 13], [70, 164.5, -2], [70, 164, -22], [56, 163, -42],
    [33, 158, -47], [10, 146, -44], [-11, 128, -41], [-32, 111, -34],
    ...ring([[203, 55, 98.5], [178, 63, 90], [150, 65, 83], [125, 61.5, 76.5], [92, 66, 66], [60, 67, 56], [30, 67, 46], [0, 66, 36.5], [-26, 62.5, 27], [-48, 63.5, 20], [-70, 64, 15.5], [-90, 61, 13.5], [-107, 59, 13]]),
    [-37, 13, -53], [-54, 13, -43], [-62, 13, -24], [-54, 12.5, -7], [-33, 12, -1],
  ],
};

/** Upright wheels of the clock. Disc of this radius and thickness round `at`, turning about `axis`; as many teeth as units of radius. */
export const GEARS: { id: string; at: [number, number, number]; r: number; thick: number; axis: 'x' | 'z'; time: number }[] = [
  { id: 'gear_a', at: [0, 160, -15], r: 24, thick: 4, axis: 'z', time: 40 }, { id: 'gear_b', at: [0, 160, 21], r: 24, thick: 4, axis: 'z', time: -40 }, { id: 'gear_c', at: [-36, 160, -15], r: 12, thick: 4, axis: 'z', time: -20 },
];
/** The stair on the wall: from `from` degrees at y0 to `to` degrees at y1, treads r0 to R, rail on the inside. */
export const STAIR = { from: 257, to: 100, y0: 0, y1: FLOOR, r0: 74 };
/** Openings in the clock-room floor: the hatch the way goes up through, and the round well it comes down through. */
export const TRAP = { x0: -44, x1: 46, z0: 42 }, WELL = { x: -10, z: -20, r: 36 };
/** Curved bookshelves on the wall, r 78 to R. */
export const SHELVES = [{ a0: 264, a1: 322, y0: 0, y1: 120 }, { a0: 130, a1: 176, y0: 0, y1: 40 }, { a0: 188, a1: 250, y0: 84, y1: 122 }];
export const BELL = { x: 38, z: -9, r: 9.5, y0: 150, y1: 172 }, FACE = { at: [88, 160, 0], r: 27 }, PENDULUM = { at: [0, 136, 0] as [number, number, number], bob: 81, r: 7, h: 14 };
/** Furniture, for tools/blender/room_tower.py: blocks by centre and foot (x, y, z, wide, high, deep), round things by x, z, r, y0, y1. */
export const PROPS: Record<string, Collider> = {
  armchair: box(0, 0, 35.5, 38, 21, 31), armchairBack: box(0, 21, 46, 38, 19, 9), // seat towards the rug
  sideTable: cyl(27, 30, 6.5, 0, 20), tableLamp: cyl(27, 30, 5, 20, 36),
  archPost: cyl(-28.7, 41, 2.5, 0, 63), stairPost: cyl(-41.9, 59.8, 2.5, 0, 109), // the arch under the stair at 125 degrees: a beam at y 58 joins them, the drop goes over it
  globe: cyl(5, -22, 8, 0, 27),
  stove: cyl(28, 76, 8.5, 0, 31), stovePipe: cyl(30, 81, 2.5, 31, 58),
  windowSeat: box(84.5, 0, 0, 11, 20, 38),
  telescope: cyl(68.6, -35, 5, 0, 36), logBasket: cyl(46, 70, 5, 0, 9),
  girder: box(-10, FLOOR, -20.5, 80, 4, 3), postA: box(-28, FLOOR, -20.5, 4, 29, 3), postC: box(8, FLOOR, -20.5, 4, 29, 3), postB1: box(-8, FLOOR, 24.5, 4, 29, 3), postB2: box(24, FLOOR, 24.5, 4, 29, 3), // iron frames of the wheels
  weightA: cyl(-6, -12, 3.5, 76, 143), weightB: cyl(6, -12, 3.5, 98, 143), drum: box(0, 139, -9, 28, 8, 8), // with their ropes
  workBench: box(-27, FLOOR, -78, 34, 16, 12), crates: cyl(-83, -13, 9, FLOOR, 152),
  pendulumBeam: box(-8, FLOOR, 0, 96, 6, 6),
};

/** Solid ring on the wall, as upright posts close together. */
function arc(a0: number, a1: number, r: number, y0: number, y1: number) { const out: Collider[] = [], w = (R - r) / 2 + 2, n = Math.ceil((a1 - a0) / 8); for (let i = 0; i <= n; i++) out.push(cyl(...at(a0 + (a1 - a0) * i / n, r + w), w, y0, y1)); return out; }
/** The clock-room floor in strips, with its two openings left out. */
function planks() {
  const out: Collider[] = [], D = 6;
  for (let z = -R; z < R; z += D) {
    const m = z + D / 2, w = R; let from: number | undefined;
    for (let x = -w; x <= w; x += 2) { const open = x >= w || m > TRAP.z0 && x >= TRAP.x0 && x < TRAP.x1 || Math.hypot(x + 1 - WELL.x, m - WELL.z) < WELL.r; if (!open) from ??= x; else if (from !== undefined) { out.push(box((from + x) / 2, UNDER, m, x - from, FLOOR - UNDER, D)); from = undefined; } }
  }
  return out;
}

export function layout(): Layout {
  const path = new Path(TOWER), c: Collider[] = [...Object.values(PROPS), ...planks(), ...SHELVES.flatMap(s => arc(s.a0, s.a1, 78, s.y0, s.y1))];
  for (let r = 52; r < 74; r += 5) c.push(cyl(...at(125, r), 2.5, 58, 63));
  const steps = Math.round((STAIR.from - STAIR.to) / 9);
  for (let i = 0; i < steps; i++) { const k = (i + .5) / steps, a = STAIR.from + (STAIR.to - STAIR.from) * k, y = STAIR.y0 + (STAIR.y1 - STAIR.y0) * k; c.push(cyl(...at(a, 82.5), 8.5, Math.max(0, y - 14), y + 4), cyl(...at(a, 75.5), 1.5, y, y + 20)); }
  for (let a = 60; a <= 100; a += 10) c.push(cyl(...at(a, 82.5), 8.5, 130, FLOOR), cyl(...at(a, 75.5), 1.5, FLOOR, 148)); // landing at the head of the stair
  for (const g of GEARS) c.push(box(g.at[0], g.at[1] - g.r, g.at[2], g.r * 1.5, g.r * 2, g.thick), box(g.at[0], g.at[1] - g.r * .7, g.at[2], g.r * 2, g.r * 1.4, g.thick));
  c.push(cyl(BELL.x, BELL.z, BELL.r, BELL.y0, BELL.y1));
  const gates = [
    ...hoops(path, [
      [44, 14, 3, 11], [33, 34, 57, 10], [-45.5, 47.2, 43, 11], [-38, 67, -51, 11], [38, 90.5, -51.5, 11, { by: [0, 2.5, 0], time: 7 }], [66, 98.6, 30, 11],
      [10.8, 132, 60, 10.5], [-64, 156.8, 22, 11.5], [10, 160, 5, 11], [70, 164, -13, 11], [8, 145, -43, 11],
      [-49, 98, -17, 11], [-29, 74, 53, 11], [38, 53, 52, 11], [62, 30, -22, 11], [16, 15.5, -60, 11, { by: [2.5, 0, 2.5], time: 6 }], [-59, 13, -33, 11],
    ]),
    gate(path, 5, 44, 63, 5.8, { gold: [17, 5] }), // over the back of the armchair
    gate(path, 65, 93, -28, 5.8, { gold: [-9, -14] }), // down in the sunbeam, close to the glass
    gate(path, -15, 119, -34, 5.8, { gold: [0, -18] }), // for whoever stops in the well and sinks straight down
  ].sort((a, b) => a.s - b.s);
  const movers: Mover[] = [
    ...GEARS.map(({ id, at, time, axis }): Mover => ({ id, r: 0, h: 0, move: { k: 'spin', at, time, axis } })),
    { id: 'pendulum', r: PENDULUM.r, h: PENDULUM.h, tip: [0, -PENDULUM.bob, 0], move: { k: 'swing', at: PENDULUM.at, angle: .2, time: 9.9, axis: 'z' } },
  ];
  const winds: Wind[] = [{ min: [6, 26, 44], max: [52, 70, 88], push: [0, 9, 0] }]; // warm air over the stove
  return { id: 'tower', sun: [1, .5, .3], windows: [{ wall: 89, y0: 24, y1: 68, z0: -11, z1: 11 }, { wall: 89, y0: 86, y1: 122, z0: -11, z1: 11 }, { wall: 88, y0: 136, y1: 184, z0: -24, z1: 24 },
    { wall: 83, y0: 30, y1: 66, z0: 27, z1: 40 }, { wall: 82, y0: 30, y1: 66, z0: -43, z1: -30 }, { wall: 63, y0: 80, y1: 116, z0: 57, z1: 70 }],
    world: { kind: 'copter', path, laps: 3, colliders: c, gates, movers, winds, bounds: { x: R, y: TOP, z: R, round: true } } };
}
