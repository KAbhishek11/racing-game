import { box, cyl } from '../layout';
import type { Window } from '../layout';
import type { Collider, World } from '../racers';

/**
 * The street with the three houses, out of doors, shared by the races over the rooftops and by tools/blender/town.py. y 0 is the ground.
 * It is a toy plane's street: a metre is only K units, so that a house goes by in a few seconds. The street runs along x with the houses on its far side, their fronts to +z. The sea begins beyond the Beach House.
 */
export const K = 33;
/** Middle of each house's plot, how wide (x) and deep (z) it is, and the height of the ridge. The same houses as in tools/blender/houses.py. */
export const PLOTS = { family: { x: -760, z: 0, w: 400, d: 300, top: 240 }, grandma: { x: 0, z: -20, w: 390, d: 300, top: 312 }, beach: { x: 780, z: 0, w: 370, d: 290, top: 276 } };
/** The street, and where the land ends: a line of x, z with land to its left (towards -x). The sea lies at SEA, a little below the ground. */
export const ROAD = { z0: 225, z1: 305, x0: -1500, x1: 1010 }, COAST: [number, number][] = [[1010, 620], [1060, 330], [1090, 120], [1075, -80], [1010, -260], [930, -420], [860, -620]], SEA = -7;
/** On its rocks in the sea: the tower's radius at its foot, the height of its gallery (which reaches `rail` out), the tip of its roof. */
export const LIGHTHOUSE = { x: 1330, z: -240, r: 34, gallery: 292, rail: 34, top: 360 };
/** How far one may fly. */
export const SKY: World['bounds'] = { x: 1480, y: 460, z: 600 };
/** Towards the sun at each time of day. In the morning it stands inland, so that race takes INLAND for its one window instead of OUTSIDE. */
export const SUNS: Record<'afternoon' | 'morning' | 'dusk', [number, number, number]> = { afternoon: [.8, .46, .5], morning: [-.6, .55, .55], dusk: [1, .19, .42] };

/** All of the sky on the land's side, for a sun with a negative x. */
export const INLAND: Window = { wall: -1e5, y0: -1e9, y1: 1e9, z0: -1e9, z1: 1e9 };

type Way = { at: [number, number, number]; w: number; h: number; along: 'x' | 'z'; long: number };
/** Ways through for something that flies: the middle of the opening, half its width and half its height, which way it runs, and how far it goes on like that, half to each side of the middle. */
export const PASSAGES = {
  /** Family Home's garage, its doors up at the front and the back. */ garage: { at: [-624.7, 35, -63], w: 37, h: 35, along: 'z', long: 128 },
  /** Between the piles below the deck of the Beach House, from the street to the back; and the other way, from its garden side to the sea. */ under: { at: [772, 27, -20], w: 28, h: 26, along: 'z', long: 205 }, across: { at: [795, 27, 34], w: 38, h: 26, along: 'x', long: 230 },
  /** Grandma's garden room, both its glass doors folded back. */ conservatory: { at: [140, 45, -64.5], w: 32, h: 24, along: 'z', long: 112 },
  /** The big rose arch at the side of Grandma's front garden, on the way to the beach. */ arch: { at: [205, 32, 71], w: 20, h: 31, along: 'x', long: 16 }, /** The one at her front gate. */ gate: { at: [37, 33, 107], w: 18, h: 33, along: 'z', long: 16 },
} satisfies Record<string, Way>;

type Spot = { x: number; z: number };
/** Tops of the chimneys, where warm air rises; `lit`: with a fire below. */
export const CHIMNEYS: (Spot & { y: number; lit: boolean })[] = [{ x: -706.4, y: 283, z: -87.5, lit: true }, { x: 47.9, y: 347, z: -119, lit: true }];
/** Grandma's tower: its middle, the radius of its wall and of its eaves, where the roof begins, its tip and the tip of the weathervane. */
export const TOWER = { x: -67.7, z: -.2, r: 40, eaves: 52, roof: 232, top: 340, vane: 378 };
/** Broad trees (crown from .3 of the height, radius r) and slim poplars. */
export const TREES: (Spot & { h: number; r: number; kind: 'oak' | 'poplar' })[] = [
  { x: -1155, z: 60, h: 215, r: 78, kind: 'oak' }, { x: -1165, z: -190, h: 240, r: 86, kind: 'oak' }, { x: -1015, z: -365, h: 200, r: 70, kind: 'oak' }, { x: -480, z: -350, h: 215, r: 72, kind: 'oak' },
  { x: -365, z: -315, h: 285, r: 34, kind: 'poplar' }, { x: -300, z: -350, h: 310, r: 36, kind: 'poplar' }, { x: 60, z: -350, h: 225, r: 78, kind: 'oak' }, { x: 330, z: -270, h: 200, r: 68, kind: 'oak' },
  { x: 480, z: -130, h: 170, r: 56, kind: 'oak' }, { x: -640, z: -530, h: 200, r: 66, kind: 'oak' }, { x: -1290, z: 170, h: 220, r: 76, kind: 'oak' }, { x: -250, z: 480, h: 175, r: 60, kind: 'oak' },
  { x: 560, z: 440, h: 140, r: 46, kind: 'oak' }, { x: -960, z: 490, h: 205, r: 72, kind: 'oak' }, { x: -1390, z: -250, h: 230, r: 78, kind: 'oak' }, { x: 260, z: -530, h: 230, r: 76, kind: 'oak' },
];
export const PALMS: (Spot & { h: number })[] = [{ x: 955, z: 116, h: 160 }, { x: 958, z: -125, h: 185 }, { x: 640, z: -150, h: 150 }, { x: 905, z: 400, h: 150 }];
/** Street lamps, all 140 high, their arm-less heads 9 wide. */
export const LAMPS: Spot[] = [{ x: -1180, z: 212 }, { x: -900, z: 318 }, { x: -470, z: 212 }, { x: -180, z: 318 }, { x: 300, z: 212 }, { x: 560, z: 318 }, { x: 880, z: 212 }];
/** Telegraph poles along the lane behind the gardens; two wires hang between each and the next, `sag` lower in the middle. */
export const POLES = { z: -440, top: 205, wire: 196, sag: 11, x: [-1430, -1130, -830, -530, -190, 150, 450, 720] };
/** Cottages of the neighbours: middle, wide (x), deep (z), height of the eaves and of the ridge, which runs along x. */
export const COTTAGES = [{ x: -1210, z: -565, w: 250, d: 180, h: 120, top: 190 }, { x: -860, z: -575, w: 220, d: 170, h: 125, top: 190 }, { x: -420, z: -570, w: 250, d: 180, h: 118, top: 186 }, { x: -1390, z: 460, w: 200, d: 170, h: 120, top: 186 }];
/** A jetty from the beach out over the water, its boards `y` high. */
export const PIER = { x0: 985, x1: 1265, z: 440, w: 40, y: 27 };
/** At anchor: middle, length of the hull, height of the mast, which way the bow points (radians, 0 is +x). */
export const BOATS: (Spot & { l: number; mast: number; yaw: number })[] = [{ x: 1215, z: 130, l: 84, mast: 165, yaw: -.5 }, { x: 1395, z: 190, l: 96, mast: 190, yaw: .7 }, { x: 1180, z: -420, l: 84, mast: 165, yaw: .3 }];
/** The ice cream van, parked at the end of the street with its nose to -x. */
export const VAN_AT = { x: 948, z: 262, l: 132, w: 56, h: 66 };

// ---------------------------------------------------------------- what is solid
type Plot = { x: number; z: number };
/** A block of a house in the metres of houses.py: x along the street, y away from it, z up. */
const part = (p: Plot, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): Collider => box(p.x + K * (x0 + x1) / 2, K * z0, p.z - K * (y0 + y1) / 2, K * (x1 - x0), K * (z1 - z0), K * (y1 - y0));
const pole = (p: Plot, x: number, y: number, r: number, z0: number, z1: number): Collider => cyl(p.x + K * x, p.z - K * y, K * r, K * z0, K * z1);
/** A pitched roof as thin layers. x0, x1, y0, y1 at the height z0 of its eaves, ridge at z1 along `ridge`. Each layer is as wide as the roof is at its middle. */
function pitched(p: Plot, ridge: 'x' | 'y', x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, step = .16) {
  const n = Math.ceil((z1 - z0) / step), out: Collider[] = [];
  for (let i = 0; i < n; i++) { const a = z0 + (z1 - z0) * i / n, b = z0 + (z1 - z0) * (i + 1) / n, t = (i + .5) / n / 2; out.push(ridge === 'x' ? part(p, x0, x1, y0 + (y1 - y0) * t, y1 - (y1 - y0) * t, a, b) : part(p, x0 + (x1 - x0) * t, x1 - (x1 - x0) * t, y0, y1, a, b)); }
  return out;
}
/** Something round that gets thinner: r0 at y0, r1 at y1, all in units. */
const cone = (x: number, z: number, r0: number, r1: number, y0: number, y1: number, step = 7) => { const n = Math.ceil((y1 - y0) / step); return Array.from({ length: n }, (_, i) => cyl(x, z, r0 + (r1 - r0) * (i + .5) / n, y0 + (y1 - y0) * i / n, y0 + (y1 - y0) * (i + 1) / n)); };

function familyHome(): Collider[] {
  const p = PLOTS.family, b = (...a: [number, number, number, number, number, number]) => part(p, ...a);
  return [
    b(-2.65, 2.65, -.35, 4.25, 0, 4.85), ...pitched(p, 'x', -3.08, 3.08, -.72, 4.62, 4.8, 7.42), b(-2.4, 0, -1, -.3, 0, 4.85), ...pitched(p, 'y', -2.68, .28, -1.32, 1.4, 4.65, 7), b(-2.3, -.1, -1.62, -1, 0, 2.5), b(-1.9, -.5, -1.4, -1, 2.5, 3), // house, front gable, bay
    b(-.1, 2.9, -1.8, -.3, 2.42, 2.9), b(-.05, 2.75, -1.62, -.3, 0, .36), ...[.12, .5, 1.72, 2.6].map(x => pole(p, x, -1.5, .08, .3, 2.45)), // porch
    b(1.25, 2, 2.3, 3, 6.5, 8.28), pole(p, 1.47, 2.65, .1, 8.2, 8.6), pole(p, 1.77, 2.65, .1, 8.2, 8.6), pole(p, -1.9, 2, .05, 7.3, 8.35), b(-2.42, -1.38, 1.7, 2.3, 8.15, 8.25), // chimney, aerial
    b(2.62, 2.95, .05, 3.75, 0, 2.45), b(5.25, 5.6, .05, 3.75, 0, 2.45), b(2.62, 5.6, .05, 3.75, 2.15, 2.5), ...pitched(p, 'y', 2.32, 5.88, -.22, 3.95, 2.3, 3.78), b(3.7, 4.5, -.18, -.05, 2.5, 3.2), b(3.92, 4.28, -.5, -.18, 2.6, 2.72), // garage, hoop over its door
    pole(p, -4.75, 3.45, .16, 0, 2.6), ...ball(p.x - 4.75 * K, p.z - 3.45 * K, 1.5 * K, 1.95 * K, 4.95 * K), b(-5.75, -3.05, -.7, -.4, 1.95, 2.15), // apple tree, bar of the swings
    b(-6.05, .5, -3.9, -3.8, 0, .92), b(1.7, 2.85, -3.9, -3.8, 0, .92), b(-6.05, -5.95, -3.85, 4.6, 0, .92), b(5.8, 5.9, -3.85, 4.6, 0, .92),
  ];
}
function grandmas(): Collider[] {
  const p = PLOTS.grandma, b = (...a: [number, number, number, number, number, number]) => part(p, ...a), T = TOWER;
  return [
    b(-2.05, 2.35, -.55, 3.95, 0, 5.3), ...pitched(p, 'y', -2.42, 2.72, -.94, 4.22, 5.12, 9.58), b(.1, .2, -.94, 4.2, 9.5, 9.9), // house, crest of the roof
    b(-2, .1, 1.5, 3.1, 5.6, 7.6), ...pitched(p, 'x', -2, -.2, 1.5, 3.1, 7.2, 8.2), b(1.1, 1.8, 2.5, 3.5, 7, 10.1), pole(p, 1.45, 2.78, .13, 10.1, 10.58), pole(p, 1.45, 3.23, .13, 10.1, 10.58), // dormer, chimney
    cyl(T.x, T.z, T.r + 2.5, 0, T.roof), ...cone(T.x, T.z, T.eaves, 1.5, T.roof, T.top), cyl(T.x, T.z, 1.5, T.top, T.vane), box(T.x, T.top + 32, T.z, 32, 12, 8), // tower
    b(-.2, 2.7, -2.2, -.5, 2.42, 2.9), b(-.2, 2.5, -2, -.5, 0, .5), ...[.05, .5, 1.74, 2.42].map(x => pole(p, x, -1.9, .1, .5, 2.45)), // porch
    b(2.7, 3.2, -.35, 3.05, 0, 2.3), b(5.3, 5.8, -.35, 3.05, 0, 2.3), b(3.2, 5.3, -.35, 3.05, 0, .6), b(3.2, 5.3, -.38, -.22, 2.12, 2.3), b(3.2, 5.3, 2.92, 3.08, 2.12, 2.3), ...glassRoof(p), // garden room
    ...rose(p.x + 1.12 * K, p.z + 3.85 * K, .82 * K, 1.75 * K, .2 * K, 'z'), ...rose(PASSAGES.arch.at[0], PASSAGES.arch.at[2], .95 * K, 1.6 * K, .2 * K, 'x'), // the arch at the gate, and the big one
    b(-6.05, .35, -3.9, -3.8, 0, .87), b(1.9, 6, -3.9, -3.8, 0, .87), b(-6.05, -5.95, -3.85, 4.6, 0, .87), b(5.95, 6.05, -1.7, 4.6, 0, .87),
    b(-5.38, -5.22, 0, 3.5, .7, 2.1), pole(p, -5.3, -.4, .06, 0, 2.15), pole(p, -5.3, 3.6, .06, 0, 2.15), pole(p, -4, 3.1, .16, 0, 2.2), ...ball(p.x - 4 * K, p.z - 3.1 * K, 1.15 * K, 1.65 * K, 4.15 * K), cyl(p.x - 3.76 * K, p.z + 2.38 * K, 14.5, 0, 28.5), // washing line, little tree, bird bath
  ];
}
/** The four slopes of the garden room are glass 2 thick: one flies in below them, never through. */
function glassRoof(p: Plot): Collider[] { const out: Collider[] = [], n = 7; for (let i = 0; i < n; i++) { const t = i / n, u = (i + 1) / n, z0 = 2.3 + .95 * t, z1 = 2.3 + .95 * u + .06, a = 1.5, d = 1.65; for (const s of [-1, 1]) { out.push(part(p, ...(s < 0 ? [2.75 + a * t * .67, 2.75 + a * u * .67] : [5.75 - a * u * .67, 5.75 - a * t * .67]) as [number, number], -.3 + d * t, 3 - d * t, z0, z1), part(p, 2.75 + a * t * .67, 5.75 - a * t * .67, ...(s < 0 ? [-.3 + d * t, -.3 + d * u] : [3 - d * u, 3 - d * t]) as [number, number], z0, z1)); } } return out; }
/** A rose arch `half` wide each side to the middle of its frame, round above `foot`, thick all round with roses. `through`: the way one goes. */
function rose(x: number, z: number, half: number, foot: number, deep: number, through: 'x' | 'z'): Collider[] {
  const t = 6.5, B = (u: number, w: number, y0: number, y1: number) => through === 'z' ? box(x + u, y0, z, w, y1 - y0, deep * 2) : box(x, y0, z + u, deep * 2, y1 - y0, w), out = [B(-half, t * 2, 0, foot), B(half, t * 2, 0, foot)], n = 6;
  for (let i = 0; i < n; i++) { const y0 = (half + t) * i / n, y1 = (half + t) * (i + 1) / n, ym = (y0 + y1) / 2, far = Math.sqrt(Math.max(0, (half + t) ** 2 - ym * ym)), near = ym < half - t ? Math.sqrt((half - t) ** 2 - ym * ym) : 0; if (near) for (const s of [-1, 1]) out.push(B(s * (near + far) / 2, far - near, foot + y0, foot + y1)); else out.push(B(0, far * 2, foot + y0, foot + y1)); }
  return out;
}
function beachHouse(): Collider[] {
  const p = PLOTS.beach, b = (...a: [number, number, number, number, number, number]) => part(p, ...a), F = 1.9, Z2 = F + 2.5, ZT = Z2 + 2.4;
  return [
    ...[-2.85, -1.25, .75, 2.3, 3.8].flatMap(x => [-2.35, .3, 3.5].map(y => pole(p, x, y, .13, 0, F))), b(-3.05, 3.95, -2.55, 3.75, F - .25, F + .02), // piles, deck
    b(-1.75, 3.95, -.65, 3.75, F, ZT), ...pitched(p, 'y', -2.2, 4.4, -1.35, 4.02, ZT - .24, ZT + 1.75), b(-1.8, 4, -2, -.6, Z2 - .14, Z2 + .1), b(-1.8, 4, -2, -1.9, Z2, Z2 + .98), ...[-1.6, 3.8].map(x => pole(p, x, -1.85, .08, F, ZT)), // house, roof, balcony
    b(-3.02, .9, -2.5, -2.4, F, F + 1), b(2.35, 3.95, -2.5, -2.4, F, F + 1), b(-3, -2.9, -2.5, 3.7, F, F + 1), b(3.85, 3.95, -2.5, -.6, F, F + 1), pole(p, -2.25, -.2, .05, F, F + 1.7), pole(p, -2.25, -.2, 1, F + 1.68, F + 2.1), pole(p, -2.25, -.2, .5, F + 2.1, F + 2.3), // rails, sunshade
    ...Array.from({ length: 9 }, (_, i) => b(.92, 2.32, -2.72 - i * .2, -2.5 - i * .2, 0, F - .2 * i - .06)), b(-2.95, -1.35, -3.3, -2.55, 0, 2.5), // steps, surfboards
    pole(p, 4.6, -.6, .05, 0, 6.05), b(4.62, 5.5, -.72, -.58, 5.35, 5.95), // flag
  ];
}
/** A round crown as three cylinders between y0 and y1. */
function ball(x: number, z: number, r: number, y0: number, y1: number): Collider[] { const h = y1 - y0; return [cyl(x, z, r * .72, y0, y0 + h * .2), cyl(x, z, r * .97, y0 + h * .2, y0 + h * .68), cyl(x, z, r * .78, y0 + h * .68, y0 + h * .87), cyl(x, z, r * .45, y0 + h * .87, y1)]; }

/** Everything solid, in the shape one sees. The ground itself is the floor of the sky. */
export const TOWN: Collider[] = [
  ...familyHome(), ...grandmas(), ...beachHouse(),
  ...TREES.flatMap(t => t.kind === 'oak' ? [cyl(t.x, t.z, t.h * .035, 0, t.h * .36), ...ball(t.x, t.z, t.r, t.h * .3, t.h)] : [cyl(t.x, t.z, t.r, t.h * .12, t.h * .6), cyl(t.x, t.z, t.r * .74, t.h * .6, t.h * .82), cyl(t.x, t.z, t.r * .36, t.h * .82, t.h)]),
  box(-815, 0, -157, 286, 37, 22), // the hedge behind the Family Home, open behind the garage
  ...PALMS.flatMap(t => [cyl(t.x, t.z, 5, 0, t.h), cyl(t.x, t.z, 46, t.h - 14, t.h + 14)]),
  ...LAMPS.flatMap(t => [cyl(t.x, t.z, 2, 0, 120), cyl(t.x, t.z, 7, 118, 140)]),
  ...POLES.x.map(x => cyl(x, POLES.z, 3.6, 0, POLES.top)), ...POLES.x.map(x => box(x, POLES.wire - 3, POLES.z, 5, 5, 34)),
  ...POLES.x.slice(1).flatMap((x, i) => { const a = POLES.x[i], n = 6, l = (x - a) / n; return Array.from({ length: n }, (_, k) => { const u = (k + .5) / n, y = POLES.wire - POLES.sag * 4 * u * (1 - u); return [-14, 14].map(z => box(a + (k + .5) * l, y - 2.5, POLES.z + z, l, 5, 2)); }).flat(); }),
  ...COTTAGES.flatMap(c => [box(c.x, 0, c.z, c.w, c.h, c.d), ...pitched({ x: c.x, z: c.z }, 'x', -(c.w / 2 + 10) / K, (c.w / 2 + 10) / K, -(c.d / 2 + 12) / K, (c.d / 2 + 12) / K, (c.h - 8) / K, c.top / K, .3), box(c.x + c.w * .3, c.top - 40, c.z - c.d * .1, 26, 74, 24)]),
  box((PIER.x0 + PIER.x1) / 2, PIER.y - 5, PIER.z, PIER.x1 - PIER.x0, 5, PIER.w),
  ...BOATS.flatMap(b => [cyl(b.x, b.z, b.l * .3, 0, b.l * .16), ...[-1, 1].map(s => cyl(b.x + s * Math.cos(b.yaw) * b.l * .28, b.z - s * Math.sin(b.yaw) * b.l * .28, b.l * .17, 0, b.l * .16)), cyl(b.x, b.z, 2, 0, b.mast), cyl(b.x - Math.cos(b.yaw) * b.l * .22, b.z + Math.sin(b.yaw) * b.l * .22, b.l * .2, b.mast * .18, b.mast * .5), cyl(b.x - Math.cos(b.yaw) * b.l * .1, b.z + Math.sin(b.yaw) * b.l * .1, b.l * .1, b.mast * .5, b.mast * .85)]),
  box(VAN_AT.x, 0, VAN_AT.z, VAN_AT.l, VAN_AT.h, VAN_AT.w), cyl(VAN_AT.x + 22, VAN_AT.z, 11, VAN_AT.h, VAN_AT.h + 34),
  ...(({ x, z, r, gallery: g, rail, top }) => [cyl(x, z, 96, 0, 9), cyl(x, z, 74, 9, 19), cyl(x, z, 48, 19, 30), ...cone(x, z, r, 23, 30, g - 4, 24), cyl(x, z, rail, g - 5, g + 1), cyl(x, z, rail, g + 14, g + 18), cyl(x, z, 17, g, g + 40), ...cone(x, z, 21, 2, g + 40, top)])(LIGHTHOUSE),
];
