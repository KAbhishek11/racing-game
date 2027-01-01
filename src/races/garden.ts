import { Art, age, burst, fill, grain, oval, poly, random, serif } from '../art';
import { C, dots, lettering, rays } from '../kit';
import { Layout, box, cyl, gate, hoops } from '../layout';
import { Path, PathDef } from '../path';
import { Collider, Mover, Wind } from '../racers';

/** Glass garden room. The house wall is at x = -X; the other three sides and the roof are iron and glass on a low brick wall. */
export const X = 138, Z = 110, H = 96, WALL = 13;
/** Spiral stair: the course climbs one and a half turns round it. A gallery joins its top to the house. */
export const STAIR = { x: -86, z: -57, r: 11, top: 74 };
export const PALMS: [number, number, number, number][] = [[62, 4, 72, 2.6], [-6, 6, 50, 2.4], [43, -96, 56, 2.2], [15, -71, 47, 2.2], [122, -92, 60, 2.4], [-122, 94, 56, 2.4]];
const LEDGE = [[134, -30], [134, -8], [134, 14], [134, 62], [-60, 106], [-32, 106], [0, 106], [30, 106], [-60, -106], [-28, -106]];

export const GARDEN: PathDef = {
  halfWidth: 5,
  points: [
    [-72, 30, 84], [-32, 26, 83], [11, 22, 79], [48, 21.5, 78], [81, 23.5, 76.5], [106, 28.5, 61], [111.5, 32, 36], [110.5, 34, 9], [108, 34, -20], [109, 32, -50], [102, 28.5, -73], [82, 24, -88],
    [56, 21.5, -85], [20, 19, -88], [-13, 18, -82], [-39, 18, -79], [-60, 20.5, -88], [-86, 25, -89], [-109, 30, -80], [-117, 34.5, -57], [-108.5, 39, -35], [-86, 43.5, -26], [-63, 48, -35], [-54, 52, -57],
    [-63, 56, -80], [-86, 60, -89], [-106, 62.5, -79], [-114, 64.5, -57], [-106, 66.5, -36], [-84, 67.5, -24], [-52, 70, -17], [-22, 71, -19], [9, 71, -28], [38, 69, -32], [66, 66, -40], [94, 64, -36],
    [115, 62.5, -14], [120, 62, 12], [111, 61.8, 35], [92, 60, 48], [69, 53, 48], [48, 47, 40], [28, 41.5, 34], [9, 36, 36], [-19, 27, 39], [-50, 20.5, 27], [-78, 22.5, 16], [-103, 27, 14],
    [-121, 31, 30], [-121, 33, 56], [-103, 32, 77],
  ],
};
/** The hoops of a lap: x, y, z, radius, and how it sways. */
const HOOPS: Parameters<typeof hoops>[1] = [
  [-42.2, 28, 83.7, 8.5], [72.3, 22.6, 78, 8.5], [109.5, 33.6, -12, 8.5, { by: [0, 4, 0], time: 7 }], [44.6, 20.8, -83.5, 7.9], [-72, 22.6, -88, 7.6],
  [-90.7, 42.8, -26.8, 7.6], [-59.6, 55, -74, 7.8], [-112.6, 65, -50.2, 8.4], [-21.5, 69, -19, 8.4], [80.4, 64.6, -38, 8.2],
  [117.5, 62, 20, 8.5], [36.9, 43.6, 36.4, 8.4], [-74.8, 22.4, 17.5, 8.2],
];

export function layout(): Layout {
  const path = new Path(GARDEN), c: Collider[] = [];
  // Low brick wall on the three glass sides, with a tiled ledge
  c.push(box(X - 2, 0, 0, 6, WALL, 2 * Z), box(0, 0, Z - 2, 2 * X, WALL, 6), box(0, 0, -Z + 2, 2 * X, WALL, 6));
  // Spiral stair and gallery with its rails
  const s = STAIR, gx = -118; c.push(cyl(s.x, s.z, s.r, 0, s.top + 2), box(gx, s.top, s.z, 42, 2.4, 22), box(gx, s.top + 2.4, s.z - 10.5, 42, 12, 1.2), box(gx, s.top + 2.4, s.z + 10.5, 42, 12, 1.2));
  for (const i of [-1, 1]) c.push(box(-133, 54, s.z + i * 10.5, 10, 8, 2), box(-123.5, 62, s.z + i * 10.5, 9, 12, 2));
  // Fountain: basin, stem, bowl, finial
  c.push(cyl(-4, -34, 21, 0, 9), cyl(-4, -34, 4, 9, 24), cyl(-4, -34, 11, 24, 29), cyl(-4, -34, 2.6, 29, 40));
  // Palms: tub, trunk, heart of the crown
  for (const [x, z, h, r] of PALMS) c.push(cyl(x, z, 8, 0, 12), cyl(x, z, r, 12, h), cyl(x, z, 5, h - 3, h + 5));
  // Potting bench: worktop, shelf overhead, slatted top shelf, four posts, pots at the ends of the shelves
  const bx = 62, bz = 77; c.push(box(bx, 7.5, bz, 18, 2.5, 46), box(bx, 34, bz, 12, 2, 46), box(bx, 57, bz, 12, 2, 46));
  for (const i of [-1, 1]) for (const j of [-1, 1]) c.push(box(bx + i * 5, 0, bz + j * 22, 2, 59, 2));
  for (const j of [-1, 1]) c.push(box(bx, 10, bz + j * 16.5, 10, 11, 8), box(bx, 36, bz + j * 16.5, 9, 10, 8));
  // Vine arch across the course
  c.push(box(88, 0, 38, 4, 50, 9), box(126, 0, 38, 4, 50, 9), box(107, 48, 38, 42, 6, 9));
  // Trestle table to fly under, with its pots
  c.push(box(-54, 34, 27, 34, 2.4, 44)); for (const i of [-1, 1]) for (const j of [-1, 1]) c.push(box(-54 + i * 14, 0, 27 + j * 19.5, 2.4, 34, 2.4));
  c.push(cyl(-48, 13, 5, 36.4, 47), cyl(-59, 27, 6, 36.4, 49), cyl(-50, 42, 4.5, 36.4, 45));
  // Wicker chair, tea table, citrus tub, seed trays, big pots, stone trough
  c.push(box(-76, 0, -6, 26, 15, 24), box(-76, 15, -16, 26, 26, 5), cyl(24, 4, 14, 24, 26), cyl(24, 4, 3, 0, 24), cyl(24, 4, 6, 26, 34), cyl(116, 88, 8, 0, 14), cyl(116, 88, 8, 27, 44), box(22, 0, 52, 15, 13, 9), cyl(80, -34, 8, 0, 19), cyl(-122, -4, 7, 0, 22), box(62, 0, -50, 20, 12, 12));
  // Pots standing on the ledge
  for (const [x, z] of LEDGE) c.push(cyl(x, z, 3.2, WALL, WALL + 8));
  // Ceiling fan, hub only: its own wind keeps planes off the blades
  c.push(cyl(63, -28, 1.2, 88, H + 2), cyl(63, -28, 5, 84, 89));

  const gates = [
    ...hoops(path, HOOPS),
    gate(path, 80, 24, 74, 5.6, { gold: [10, 14] }),       // steep up from the worktop, on the outside of the bend
    gate(path, -8, 18, -83, 5.6, { gold: [-24, 3] }),     // skimming the fountain
    gate(path, 9, 71, -28, 5.6, { gold: [0, -17] }),       // under the baskets
  ].sort((a, b) => a.s - b.s);
  const movers: Mover[] = [
    { id: 'basketA', r: 8, h: 12, tip: [0, -30, 0], move: { k: 'swing', at: [-22, 98, -3], angle: .3, time: 5.8, axis: 'x' } },
    { id: 'basketB', r: 8, h: 12, tip: [0, -32, 0], phase: .3, move: { k: 'swing', at: [28, 98, -44], angle: .3, time: 6, axis: 'x' } },
    { id: 'seat', r: 8, h: 6, tip: [0, -70, 0], move: { k: 'swing', at: [-19, 96, 53], angle: .2, time: 9.2, axis: 'x' } },
    { id: 'fan', r: 0, h: 0, move: { k: 'spin', at: [63, 88, -28], time: 1.1 } },
    { id: 'butterflyA', r: 0, h: 0, move: { k: 'circle', at: [78, 40, 52], r: 13, time: 7 } },
    { id: 'butterflyB', r: 0, h: 0, move: { k: 'circle', at: [-22, 30, -62], r: 9, time: -5.6 } },
  ];
  // The fan really blows
  const winds: Wind[] = [{ min: [38, 24, -53], max: [88, 86, -3], push: [0, -13, 0] }];
  return { id: 'garden', sun: [1, .8, .35], windows: [{ wall: X, y0: WALL, y1: 250, z0: -Z, z1: Z }],
    world: { kind: 'plane', path, laps: 3, colliders: c, gates, movers, winds, bounds: { x: X, y: H, z: Z } } };
}

/** The backdrop is a dome drawn all the way round: these turn a direction in degrees (0 towards +x, + towards +z; up from the horizon) into 0..1 of the picture. room_garden.py uses the same two bends. */
const AZ: [number, number][] = [[-180, 0], [-130, .06], [130, .94], [180, 1]], EL: [number, number][] = [[-26, 0], [0, .3], [45, .86], [90, 1]], RAD = Math.PI / 180;
const bend = (v: number, p: [number, number][]) => { let i = 1; while (i < p.length - 1 && v > p[i][0]) i++; const [a, x] = p[i - 1], [b, y] = p[i]; return x + (y - x) * (v - a) / (b - a); };
type RGB = [number, number, number];
const lin = (h: string) => [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2) as RGB, mix = (a: RGB, b: RGB, k: number) => a.map((v, i) => v + (b[i] - v) * k) as RGB;
/** The garden outside, thrown out of focus as a lens would: painted leaf by leaf in true light, then every point spread into a small disc, so bright gaps and lit leaves swell into soft round spots. */
export function backdrop(w: number, h: number): Uint8ClampedArray<ArrayBuffer> {
  const px = new Float32Array(w * h * 3), r = random(29), gx = .88 * w / 260, gy = .56 * h / 45, sun = [1, .8, .35].map(v => v / Math.hypot(1, .8, .35));
  const haze = lin('#d3d6c6'), warm: RGB = [1.25, 1.02, .66];
  /** One hard-edged dab; sizes in degrees. */
  const dab = (a: number, e: number, ra: number, re: number, c: RGB) => {
    const x = bend(a, AZ) * w, y = (1 - bend(e, EL)) * h, rx = Math.max(.7, ra * gx), ry = Math.max(.7, re * gy);
    for (let j = Math.max(0, Math.ceil(y - ry)); j <= Math.min(h - 1, y + ry); j++) { const q = Math.sqrt(1 - ((j - y) / ry) ** 2) * rx; for (let i = Math.ceil(x - q); i <= x + q; i++) { const k = (j * w + (i + w) % w) * 3; px[k] = c[0]; px[k + 1] = c[1]; px[k + 2] = c[2]; } }
  };
  /** Light on a leaf at (u, v) of a rounded mass seen in direction a, e: sun on the near side, or shining through from behind. */
  const lit = (c: RGB, a: number, e: number, u: number, v: number, far: number): RGB => {
    const ca = Math.cos(a * RAD), sa = Math.sin(a * RAD), ce = Math.cos(e * RAD), n = Math.sqrt(Math.max(0, 1 - u * u - v * v)), d = Math.max(0, (-sa * u - ca * ce * n) * sun[0] + (v - Math.sin(e * RAD) * n) * sun[1] + (ca * u - sa * ce * n) * sun[2]);
    const back = Math.max(0, ca * sun[0] + sa * sun[2]) ** 2, k = .42 + .26 * v + 2.3 * d + back * (.3 + 1.1 * Math.max(0, v + .3)); return mix(c.map((q, i) => q * k * (1 + (warm[i] - 1) * Math.min(1, d + back * .8))) as RGB, haze, far);
  };
  // Sky: milky at the horizon, soft blue above, a wide glow round the sun, thin cloud
  const sa = Math.atan2(sun[2], sun[0]) / RAD, se = Math.asin(sun[1]) / RAD, low = lin('#e6e4d6'), high = lin('#b4c9da');
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const v = 1 - j / h, e = v < .3 ? v / .3 * 26 - 26 : v < .86 ? (v - .3) / .56 * 45 : 45 + (v - .86) / .14 * 45, u = i / w, a = u < .06 ? -180 + u / .06 * 50 : u > .94 ? 130 + (u - .94) / .06 * 50 : -130 + (u - .06) / .88 * 260;
    const g = Math.exp(-(((a - sa) / 34) ** 2 + ((e - se) / 26) ** 2)), t = a * RAD, cloud = Math.max(0, Math.sin(t * 5 + 1.3 + Math.sin(e * .11 + t * 2) * 1.6) * Math.sin(e * .16 + Math.sin(t * 3) * 1.9 + .6)) ** 1.5 * .55, c = mix(mix(low, high, Math.min(1, Math.max(0, e) / 48) ** .8), [.86, .85, .82], cloud), k = (j * w + i) * 3;
    px[k] = c[0] + g * .75; px[k + 1] = c[1] + g * .62; px[k + 2] = c[2] + g * .36;
  }
  /** A leafy mass: lumps drawn from the top down, each with a sunlit crest that the next one's shade sits under. */
  const crown = (a: number, e: number, ra: number, re: number, base: string, far: number, n: number, size = 1) => {
    const c = lin(base), m = Math.max(5, Math.round(n / 34)), lumps = Array.from({ length: m }, (_, i) => { const t = i * 2.4 + r(), q = Math.sqrt((i + .3) / m) * .8; return [Math.cos(t) * q, Math.sin(t) * q, (.2 + r() * .2) * (1.25 - q * .4)]; }).sort((p, q) => q[1] - p[1]);
    for (const [x, y, q] of lumps) {
      const tone = .75 + r() * .5; dab(a + x * ra, e + (y - q * .3) * re, q * ra * .92, q * re * .74, lit(c.map(v => v * .8 * tone) as RGB, a, e, x * .6, y * .3 - .25, far * .6));
      for (let i = 0; i < n / m; i++) { const t = r() * 6.283, d = Math.sqrt(r()) * 1.2, u = Math.cos(t) * d, v = Math.sin(t) * d, k = tone * (.62 + r() * .76); dab(a + (x + u * q) * ra, e + (y + v * q) * re, (.3 + r() * .5) * size, (.25 + r() * .4) * size, lit(c.map((z, o) => z * k * (o ? 1 : .85 + r() * .4)) as RGB, a, e, Math.max(-.95, Math.min(.95, x * .35 + u * .6)), Math.max(-.7, Math.min(.7, y * .25 + v * .8)), far)); }
    }
  };
  const trunk = (a: number, e0: number, e1: number, q: number, c: string, far: number) => { const n = 60; for (let i = 0; i < n; i++) { const t = i / n, e = e0 + (e1 - e0) * t; for (let k = -2; k <= 2; k++) dab(a + Math.sin(t * 3 + a) * .5 + k * q * .4 * (1 - .4 * t), e, q * .3, .5, lit(lin(c), a, e, k * .42, 0, far)); } };
  // Far trees melting into the light, then the garden's own, crowns running into each other
  for (let i = 0; i < 40; i++) crown(-178 + i * 9 + r() * 5, 5 + r() * 8, 8 + r() * 6, 6 + r() * 5, ['#6f7d5c', '#7b8560', '#66765c'][i % 3], .42 - r() * .14, 260);
  for (const [a, e, ra, re, c, t] of [[-158, 20, 19, 15, '#5f6d42', 0], [-126, 14, 15, 13, '#7a7f4e', 0], [-108, 27, 22, 17, '#58683f', 0], [-82, 13, 13, 12, '#7d8450', 1], [-66, 25, 17, 18, '#546440', 0], [-33, 16, 17, 13, '#66713f', 0], [-15, 11, 9, 10, '#7f8656', 1], [38, 13, 11, 11, '#747c48', 1], [58, 26, 20, 18, '#5a683c', 0], [80, 14, 14, 12, '#76804c', 1], [101, 22, 18, 17, '#5f6c40', 0], [124, 28, 17, 17, '#53633c', 0], [150, 17, 16, 13, '#606e44', 0]] as [number, number, number, number, string, number][]) {
    trunk(a, -4, e - re * .2, ra * .07, t ? '#b9ac94' : '#6d5f4c', .1); crown(a, e, ra, re, c, .03 + r() * .07, ra * re * 5);
  }
  // A cream summer house half hidden by its climbing rose
  { const a = -45, far = .08; for (let i = -14; i <= 14; i++) for (let j = 0; j < 16; j++) dab(a + i * .5, -5 + j * .72, .4, .5, lit(lin('#cfc3a4'), a, 0, .45 - (i > 4 ? .8 : 0), 0, far)); for (let j = 0; j < 14; j++) { const q = (1 - j / 14) * 9.4; for (let k = -q; k <= q; k += .5) dab(a + k, 6.2 + j * .45, .4, .4, lit(lin('#94705a'), a, 6, k / 12, .5, far)); } dab(a - 2, -.4, 1.7, 4, lin('#4e5a50')); dab(a + 4.2, 1, 1.1, 1.9, lin('#59655c')); crown(a + 7, 3, 3.6, 5.5, '#61703f', .05, 150, .8); }
  // Old hedge, rough on top, with shrubs swelling out of it
  for (let i = 0; i < 9000; i++) { const a = r() * 360 - 180, top = 4 + Math.sin(a * .21) * .9 + Math.sin(a * .53) * .5, t = i / 9000 * .75 + r() * .25, e = top - t * (top + 10), v = 1 - t * 1.7; if (Math.abs(a + 46) < 9 && e > -6) continue; dab(a, e, .45 + r() * .5, .4 + r() * .4, lit(lin(['#5a673d', '#647044', '#4f5d3a'][i % 3]).map(q => q * (.7 + r() * .5)) as RGB, a, 0, (r() - .5) * .9, v * .75, .06)); }
  for (let i = 0; i < 26; i++) crown(-172 + i * 13.6 + r() * 5, -3.5 + r() * 2.5, 3.5 + r() * 3, 3 + r() * 2.6, ['#69764a', '#5b6a44', '#7f8457', '#6c7450'][i % 4], .04, 110, .8);
  // Lawn in sun and the long shadows of the trees
  for (let i = 0; i < 15000; i++) { const t = (i / 15000) ** .8, e = -8.5 - t * 18, a = r() * 360 - 180, sh = Math.sin(a * .083 + 1 + e * .12) + .7 * Math.sin(a * .19 - e * .21) + .5 * Math.sin(a * .41 + e * .5), k = .55 + .75 / (1 + Math.exp(-sh * 3.2)); dab(a, e, 1 + t * 2.4, .28 + t * .5, mix(lin('#75804c'), lin('#8f8f5c'), r() * .7).map((q, o) => q * k * (.82 + r() * .36) * (k > .9 ? [1.12, 1.03, .85][o] : 1)) as RGB); }
  // Border: stems, then drifts of old-fashioned flowers, each drift one colour
  for (let i = 0; i < 2600; i++) { const a = r() * 360 - 180, t = r(); dab(a, -10.5 + t * 6.5 * (.7 + .3 * Math.sin(a * .3)), .22, .9, lit(lin(['#6b7a4a', '#7f8a5a', '#5c6c46'][i % 3]), a, 0, 0, t - .4, .02)); }
  for (let i = 0; i < 74; i++) { const a0 = -178 + i * 4.85, c = lin(['#c9929a', '#e2dccb', '#9d93b8', '#cfae68', '#b9707a', '#dfd8c4', '#8f8fb4'][Math.floor(r() * 7)]), y = -9 + r() * 4.6, tall = r() < .4; for (let k = 0; k < 14; k++) dab(a0 + (r() - .5) * 6, y + (r() - .5) * (tall ? 4.6 : 2.2), .3 + r() * .3, .3 + r() * .3, lit(c, a0, 0, (r() - .5) * .8, r() * .4 - .1, .02).map(q => q * .7) as RGB); }
  // Points of sun on wet leaves and through the crowns, most of them towards the sun
  for (let i = 0; i < 230; i++) { const a = sa + (r() + r() + r() - 1.5) * 130, e = -8 + r() * 40, k = (Math.max(0, Math.round((1 - bend(e, EL)) * h)) * w + (Math.round(bend(((a + 540) % 360) - 180, AZ) * w) + w) % w) * 3; if (px[k] < .3) dab(((a + 540) % 360) - 180, e, .24, .24, [1.5, 1.36, .85]); }
  // The lens: a round disc of blur, from running sums along each row
  const R = Math.round(h * .0165), out = new Uint8ClampedArray(w * h * 4), sum = new Float64Array((w + 2 * R + 2) * h * 3), W = w + 2 * R + 2; let area = 0; const half = Array.from({ length: 2 * R + 1 }, (_, i) => { const q = Math.floor(Math.sqrt((R + .5) ** 2 - (i - R) ** 2)); area += 2 * q + 1; return q; });
  for (let j = 0; j < h; j++) for (let i = 1; i < W; i++) for (let o = 0; o < 3; o++) sum[(j * W + i) * 3 + o] = sum[(j * W + i - 1) * 3 + o] + px[(j * w + (i - 1 - R + w) % w) * 3 + o];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = (j * w + i) * 4, grit = (r() - .5) * 1.6; for (let o = 0; o < 3; o++) { let t = 0; for (let q = -R; q <= R; q++) { const y = Math.max(0, Math.min(h - 1, j + q)) * W, n = half[q + R]; t += sum[(y + i + R + n + 1) * 3 + o] - sum[(y + i + R - n) * 3 + o]; } t *= DIM / area; out[k + o] = 255 * (t < .6 ? t : 1 - .4 * Math.exp((.6 - t) / .4)) ** (1 / 2.2) + grit; } out[k + 3] = 255; }
  return out;
}
/** The game shows the backdrop brighter than the room, so it is painted darker than it should look. */
const DIM = .7;

export const ART: Record<string, Art> = {
  sky_garden: [1024, 340, (c, w, h) => c.putImageData(new ImageData(backdrop(w, h), w, h), 0, 0)],
  // Three seed packets in a row on the potting bench
  gardenseeds: [768, 504, (c, w, h) => {
    fill(c, '#7a5a40'); const p: [string, string, string][] = [['#f2c14a', '#c9443a', 'POPPY'], ['#6fb0c4', '#f4f0e0', 'DAISY'], ['#e58a5a', '#6a4aa0', 'PANSY']];
    p.forEach(([bg, col, name], i) => {
      const x = 12 + i * 252; fill(c, '#f6efdc', x, 14, 240, h - 28); fill(c, bg, x + 12, 96, 216, 330); c.save(); c.beginPath(); c.rect(x + 12, 96, 216, 330); c.clip(); rays(c, x + 120, 250, 14, 'rgba(255,255,255,.28)', 300);
      c.lineWidth = 12; c.strokeStyle = '#3f7a3a'; c.beginPath(); c.moveTo(x + 120, 426); c.quadraticCurveTo(x + 104, 340, x + 120, 250); c.stroke(); oval(c, x + 84, 372, 40, 15, '#4f8f42', .5); oval(c, x + 156, 350, 40, 15, '#4f8f42', -.5);
      const n = i === 1 ? 14 : 5; for (let k = 0; k < n; k++) { const a = k / n * 6.283 - 1.57; oval(c, x + 120 + Math.cos(a) * 44, 236 + Math.sin(a) * 44, 44, i === 1 ? 11 : 34, k % 2 && i !== 1 ? '#8d2f2a' : col, a); } oval(c, x + 120, 236, 24, 24, '#f2c14a'); c.restore();
      serif(c, name, x + 120, 58, 46, '#2f4a34'); serif(c, 'seeds', x + 120, 458, 32, '#7a5a40', 'italic 400');
    }); grain(c, .16); age(c, .2);
  }],
  // Hand-painted board over the French doors
  gardenfinal: [1024, 256, (c, w, h) => {
    fill(c, '#2f6a48'); dots(c, 0, 150, w, 106, 22, 1, 8, 'rgba(255,255,255,.14)'); fill(c, '#f4e6c0', 14, 14, w - 28, 8); fill(c, '#f4e6c0', 14, h - 22, w - 28, 8);
    burst(c, 112, 128, 92, 12, C.yellow); burst(c, w - 112, 128, 92, 12, C.yellow); for (const x of [112, w - 112]) { for (let k = 0; k < 5; k++) { const a = k / 5 * 6.283 - 1.57; oval(c, x + Math.cos(a) * 24, 128 + Math.sin(a) * 24, 24, 17, '#d8367e', a); } oval(c, x, 128, 14, 14, '#fff3c4'); }
    lettering(c, 'HOUSE FINAL', w / 2, 132, 104, '#fff3d6'); poly(c, [330, 214, 694, 214, 680, 222, 344, 222], C.yellow); grain(c, .14); age(c, .2);
  }],
};
