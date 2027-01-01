import { Layout, box, cyl, gate, hoops } from '../layout';
import { Path, PathDef, V } from '../path';
import { Collider } from '../racers';

/** Low past the television, up into the sun, a dive through the shelf, along the sofa, under the lamp, through the box, all the way round the toy railway, under the table, wide and low beneath the window, up along the television wall, beneath the fan, out over the sofa and home round the balloon. */
export const LIVING: PathDef = {
  halfWidth: 5,
  points: [
    [-34, 32, 54], [0, 29, 56], [38, 27, 57], [74, 31, 56], [99, 40, 43], [109, 49, 18], [108, 45, -4], [101, 34, -20], [88, 31, -31], [67, 36, -34.5], [46, 36, -41], [22, 32, -54],
    [-8, 32, -60], [-46, 37, -62], [-70, 44, -72], [-96, 46, -82], [-116, 44, -66], [-117, 34, -44], [-106, 20, -26], [-98, 13, -6], [-98, 12, 14], [-97, 13, 38], [-94.5, 14, 55], [-82, 15, 66],
    [-65, 14.5, 66], [-50, 12.5, 54], [-43, 10, 35], [-34, 8.6, 12], [-16, 8, 2.5], [12, 8, -2], [35, 9, -1], [55, 10.8, 8], [76, 12.5, 11.5], [99, 14.5, 13.5], [113, 17.5, 28], [114.5, 21, 49],
    [100, 33, 71], [79, 43, 77.5], [52, 52, 75], [31, 57, 71], [9, 60, 57], [0, 60, 38], [-1, 59.5, 17], [1, 61, -9], [-1, 64, -34], [-14, 67, -54], [-37, 70, -62], [-60, 71, -55],
    [-79, 70.5, -39], [-93, 70, -22], [-104, 67, -5], [-107.5, 60, 13], [-104, 53, 28], [-90, 42, 46], [-66, 35, 53],
  ],
};
/** The hoops of a lap: x, y, z, radius. */
const HOOPS: Parameters<typeof hoops>[1] = [
  [3.6, 25.3, 60.6, 8.4], [87.7, 37, 48.8, 8.5], [80, 33.5, -34, 8.4], [-48.9, 45.1, -67.3, 8.2], [-99.8, 9.7, -10.7, 8.2],
  [-39, 10.7, 23, 8.2], [74.6, 11.8, 11.5, 7.6], [93, 37.5, 72, 8.4], [11, 59.8, 58.5, 8.2], [-6, 65.5, -43, 8.2], [-83, 70.4, -34, 8.2], [-105, 45.1, 39.3, 8.2],
];
export const ROOM = { x: 130, y: 92, z: 96 };
/** Wooden railway on the floor, the balloon hanging from the ceiling and the ceiling fan. room_living.py builds them from these. */
const RAIL = { x: -58, z: 50, r: 15 }, BALLOON = { x: -86, z: 12, string: 34 }, FAN = { x: -4, z: 26 };

export function layout(): Layout {
  const path = new Path(LIVING), c: Collider[] = [];
  // Sofa: base, back, arms, seat and back cushions, then pillows and the teddy
  c.push(box(0, 3, -76, 104, 13, 36), box(0, 16, -88, 104, 24, 12));
  for (const s of [-1, 1]) c.push(box(s * 55, 3, -75, 9, 21, 40), box(s * 25, 16, -73, 47, 4, 27), box(s * 25, 20, -80.5, 46, 20.5, 10));
  c.push(box(-41, 20, -75, 18, 16.5, 9), box(-31.5, 20, -71.5, 18, 15.5, 11), box(41, 20, -74.5, 18, 16.5, 11), cyl(9, -74, 5.5, 20, 34));
  // Coffee table with books, mug and a vase of flowers: fly under it
  c.push(box(2, 17.5, 0, 66, 3, 42), box(-12, 20.5, 5, 16, 6.6, 11), cyl(18, -4, 5.6, 20.5, 33.5), cyl(18.5, -4, 6, 33.5, 47), cyl(-19.6, -11, 3, 20.5, 26));
  for (const a of [-1, 1]) for (const b of [-1, 1]) c.push(box(2 + a * 29, 0, b * 17.5, 3.4, 17, 3.4));
  // Shelf divider: one cell left open on the course
  const sx = 67, z0 = -72, cw = 25, ch = 24;
  for (let i = 0; i <= 3; i++) c.push(box(sx, 0, z0 + i * cw, 13, ch * 3 + 2, 2));
  for (let j = 0; j <= 3; j++) c.push(box(sx, j * ch, z0 + cw * 1.5, 13, 2, cw * 3 + 2));
  for (const [i, j] of [[0, 0], [1, 0], [2, 0], [2, 1], [0, 2], [1, 2]]) c.push({ t: 'box', min: V(sx - 5, j * ch, z0 + i * cw), max: V(sx + 5, (j + 1) * ch, z0 + (i + 1) * cw) });
  // Low things in its two half-open cells, and what stands on top
  c.push(box(sx, 26, -60, 10, 10, 14), box(sx, 50, -10, 10, 4.5, 15), cyl(sx + 1, -9, 4.5, 54, 64), cyl(sx, -61, 5.4, 74, 82), box(sx, 74, -14, 12, 11, 18.5), box(sx - .5, 74, -37, 6, 10, 11));
  // Floor lamp; the shade narrows upwards
  c.push(cyl(-97, -62, 9, 0, 2), cyl(-97, -62, 1.4, 2, 68)); for (let i = 0; i < 4; i++) c.push(cyl(-97, -62, 12.8 - i * .8, 62 + i * 4, 66 + i * 4));
  // Cardboard box tunnel with its flaps: side flaps swung out, one top flap up and one folded back
  const bx = -98, bz = 12, bw = 32, bd = 36, bh = 27;
  c.push(box(bx - bw / 2, 0, bz, 1.4, bh, bd), box(bx + bw / 2, 0, bz, 1.4, bh, bd), box(bx, bh, bz, bw + 1.4, 1.4, bd));
  for (const q of [-1, 1]) for (const s of [-1, 1]) for (const k of [1.6, 5, 8.6]) c.push(box(bx + q * (bw / 2 + k * .75), 1, bz + s * (bd / 2 + k * .66), 3, 25, 2.6));
  c.push(box(bx, bh + 1, bz - bd / 2 - 3, bw, 10, 6), box(bx, bh + 1.4, bz + bd / 2 - 5.7, bw, 2.4, 11.4));
  // TV wall
  c.push(box(0, 0, 84, 96, 17, 20), box(0, 17, 88, 20, 2, 8), box(0, 19, 88, 66, 38, 3.4), box(-42, 17, 82, 7, 14, 8), box(42, 17, 82, 7, 14, 8), cyl(29.5, 85, 3.6, 17, 30));
  // Window wall: curtains, sill, radiator. Door handle.
  for (const z of [-13, 67]) c.push(box(126.3, 1, z, 7.4, 91, 26)); c.push(box(127.4, 19, 27, 5.4, 3, 78), box(127, 3, 27, 6.4, 14.4, 52), box(-111, 37.5, 94, 8, 3, 4));
  // Wall shelves, and the castle of blocks by the television
  c.push(box(-126, 55, -56, 8, 20, 28), box(8, 63, 92, 48, 20, 8), box(72, 0, 86, 24.5, 12, 6), box(72, 12, 86, 21, 10, 6));
  // Ceiling fan: rod, motor, and the blades as one solid disc (round enough with three slabs)
  c.push(cyl(FAN.x, FAN.z, 1.2, 80, 92), cyl(FAN.x, FAN.z, 5, 73, 80)); for (const [w, d] of [[52, 22], [40, 40], [22, 52]]) c.push(box(FAN.x, 76.8, FAN.z, w, 2.6, d));
  // Toys on the floor: blocks, dinosaur and tail, ring stacker, ball, basket, plant, pouf, sneakers
  c.push(cyl(96, 70, 7, 0, 11), cyl(107, 73, 7, 0, 11), cyl(101, 71, 7, 11, 22), cyl(-60, 81, 7, 0, 11), cyl(24, 38, 6, 0, 17), cyl(29.5, 45.5, 2.8, 0, 6));
  c.push(cyl(117, -34, 5, 0, 11), cyl(117, -34, 1.8, 11, 15.4), cyl(116, 82, 6.6, 0, 14), cyl(93, -83, 9.8, 0, 13), cyl(93, -83, 7.5, 13, 17), cyl(115, -80, 9, 0, 15), cyl(115, -78.5, 8, 26, 76));
  c.push(cyl(-73, -48, 12, 0, 10.8), box(-119, 0, 57.5, 6, 7.2, 12.5), box(-114.5, 0, 65.5, 6, 7.2, 12.5));
  // Paper stars on threads
  for (const [x, y, z] of STARS) c.push(cyl(x, z, 4.2, y - 6, y + 2));

  const g = (x: number, y: number, z: number, r: number, more = {}) => gate(path, x, y, z, r, more);
  const gates = [
    ...hoops(path, HOOPS),
    g(108.8, 49, 20, 4.4, { gold: [4, 14] }), // up in the breeze from the tilted window
    g(-45, 12.6, 57.5, 4, { gold: [-12, -6], face: [-25, 0] }), // inside the ring of rails, off to the left: slip in between two passes of the train
    g(-4, 60, 27, 4.2, { gold: [14, 8.6] }), // right under the fan blades, against the downdraught
  ].sort((a, b) => a.s - b.s);
  return { id: 'living', sun: [1, .62, .42], windows: [{ wall: 130, y0: 22, y1: 88, z0: -8, z1: 62 }],
    world: { kind: 'plane', path, laps: 3, colliders: c, gates, movers: [
      { id: 'fan', r: 0, h: 0, move: { k: 'spin', at: [FAN.x, 78, FAN.z], time: 1.26 } },
      { id: 'train', r: 3.4, h: 9, move: { k: 'circle', at: [RAIL.x, .9, RAIL.z], r: RAIL.r, time: 7 } },
      { id: 'wagon', r: 3.2, h: 6.6, phase: -.125, move: { k: 'circle', at: [RAIL.x, .9, RAIL.z], r: RAIL.r, time: 7 } },
      { id: 'wagon', r: 3.2, h: 6.6, phase: -.25, move: { k: 'circle', at: [RAIL.x, .9, RAIL.z], r: RAIL.r, time: 7 } },
      { id: 'balloon', r: 6.4, h: 22, tip: [0, -BALLOON.string - 22, 0], move: { k: 'swing', at: [BALLOON.x, 107, BALLOON.z], angle: .24, time: 7.7, axis: 'x' } },
    ], winds: [
      { min: [FAN.x - 27, 34, FAN.z - 27], max: [FAN.x + 27, 76, FAN.z + 27], push: [0, -8, 0] },
      { min: [92, 34, -6], max: [130, 84, 60], push: [-7, -2, 0], time: 5 },
    ], bounds: { x: ROOM.x, y: ROOM.y, z: ROOM.z } } };
}
/** x, y of the thread's knot, z. */
export const STARS: [number, number, number][] = [[84, 66, 10], [94, 62, -14], [-60, 68, -34], [-40, 72, -44], [30, 70, -40], [-118, 74, 56]];
