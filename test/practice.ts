/** A made-up lap for the driving tests, so they never depend on how a real race is laid out. It has one of everything. */
import { cyl } from '../src/layout';
import { HopDef, PatchDef, Path, PathDef, V } from '../src/path';
import { Mover, World } from '../src/racers';

const PATCHES: PatchDef[] = [
  { kind: 'flour', at: [-20, 60], d: -2, w: 2.6, len: 16 }, { kind: 'honey', at: [22, 60], d: 2.4, w: 2.4, len: 11 }, { kind: 'crumbs', at: [66, 60], d: 0, w: 4, len: 14 },
  { kind: 'butter', at: [48, -16], d: 2.4, w: 2, len: 10 }, { kind: 'milk', at: [122, -40], d: 1, w: 2.8, len: 15 }, { kind: 'ice', at: [-124, -46], d: -1.5, w: 3, len: 16 },
];
const HOPS: HopDef[] = [{ at: [96, -67], d: 0, w: 1.8 }, { at: [2, 60], d: -3.2, w: 1.8, power: 1.2 }, { at: [-88, -68], d: -2.5, w: 1.6, power: .7 }];
const MOVERS: Mover[] = [
  { id: 'cross', r: 1.6, h: 3, move: { k: 'slide', a: [84, 0, -22], b: [84, 0, -10], time: 5 } },
  { id: 'round', r: 1.4, h: 3, phase: .3, move: { k: 'circle', at: [-62, 0, -68], r: 4, time: 6 } },
  { id: 'spoon', r: 1.2, h: 2, tip: [0, 0, 6], move: { k: 'spin', at: [-84, 0, -16], time: 4 } },
  { id: 'post', r: 1, h: 4, move: { k: 'still', at: [-46, 0, 57] } },
  { id: 'show', r: 0, h: 3, move: { k: 'still', at: [0, 0, 60] } }, // only for looking at
];
const DEF: PathDef = {
  halfWidth: 6, bank: .05, grounds: [{ x0: -170, x1: 170, z0: -110, z1: 100, y: 0 }],
  points: [
    [-70, .1, 60], [-40, .1, 60], [0, .1, 60], [40, .1, 60], [80, .1, 60], [100, .1, 60], [115.5, .1, 53.5], [122, .1, 38], [115.5, 1, 22.5], [100, 2.4, 16], [80, 3, 16], [55, 3, 16], [30, 1.4, 16], [18.7, .4, 11.3], [14, .1, 0], [18.7, .1, -11.3], [30, .1, -16],
    [60, .1, -16], [100, .1, -16], [118.4, .1, -23.6], [126, .1, -42], [118.4, .1, -60.4], [100, .1, -68], [70, .1, -68], [40, .1, -68], [8, .1, -68], [-2, .5, -68], [-10, 2, -68], [-20, 4.6, -68], [-33, 3, -68], [-40, 2, -68], [-48, 1.4, -68], [-80, .1, -68], [-104, .1, -66],
    [-121, .1, -57], [-126, .1, -42], [-116, .1, -25], [-93, .1, -14], [-74, .1, -1], [-71, .1, 16], [-86, .1, 27], [-108, .1, 31], [-120, .1, 41], [-114, .1, 55], [-96, .1, 60],
  ],
  loop: { x: 45, z: -68, radius: 8.5, shift: 16 }, gap: { from: [-17, -68], to: [-31, -68] }, pads: [[92, 60, 0], [30, -16, 2.5], [-30, 60, 3]],
  surfaces: [
    { id: 'cloth', kind: 'cloth', from: [-56, 60], to: [40, 60], y: .2 }, { id: 'board', kind: 'wood', from: [36, -16], to: [98, -16], y: 1 },
    { id: 'tray', kind: 'metal', from: [-46, -68], to: [-100, -66.5], y: 1.4 }, { id: 'mat', kind: 'felt', from: [-114, -24], to: [-72, 6], y: .3 },
  ],
  narrows: [{ id: 'bridge', from: [88, 16], to: [50, 16], halfWidth: 3.1 }],
};
const PROPS: [number, number, number, number][] = [[-10, 70, 2.5, 8], [30, 49, 3, 8], [66, -27, 2, 6], [-70, -80, 3, 9], [-88, 2, 2, 5]];

/** full: with spills, spring pads and moving obstacles; without, only the road. `more` swaps parts of the course. */
export function practice(full = true, more: Partial<PathDef> = {}, movers = full ? MOVERS : []): World {
  const path = new Path({ ...DEF, ...(full && { patches: PATCHES, hops: HOPS }), ...more });
  return { kind: 'car', path, laps: 3, colliders: PROPS.map(([x, z, r, h]) => cyl(x, z, r, 0, h)), gates: [], movers, winds: [], bounds: { x: 170, y: 200, z: 110 } };
}
/** Distance along the lap of the place nearest x, z, on the ground. */
export const mark = (w: World, x: number, z: number, y = 0) => w.path.nearest(V(x, y, z)).s;
