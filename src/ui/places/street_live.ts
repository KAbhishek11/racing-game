import type { Bit, Glow, Live, Move, Step } from './live';

type Box = [number, number, number, number];
/** Where each piece lies on the sheet, and where in the picture. Written by tools/blender/live_street.py. */
const CUT = { g_big: [[0, 0, 188, 467], [84.961, 15.417, 7.344, 32.431]], g_far: [[324, 0, 147, 197], [49.961, 13.958, 5.742, 13.681]], g_moored: [[151, 473, 121, 160], [77.227, 19.861, 4.727, 11.111]], g_swings: [[711, 473, 148, 133], [9.609, 57.569, 5.781, 9.236]], g_cock: [[608, 653, 80, 54], [44.18, 12.639, 3.125, 3.75]], g_flag: [[527, 653, 75, 59], [82.07, 30.139, 2.93, 4.097]], big0: [[856, 0, 130, 175], [85.977, 16.667, 5.078, 12.153]], big_glass0: [[0, 653, 133, 114], [85.977, 27.917, 5.195, 7.917]], big1: [[766, 0, 84, 178], [86.641, 16.667, 3.281, 12.361]], big2: [[568, 0, 53, 180], [87.344, 16.667, 2.07, 12.5]], big_glass2: [[1021, 473, 53, 115], [87.383, 28.264, 2.07, 7.986]], big3: [[477, 0, 85, 181], [86.797, 16.667, 3.32, 12.569]], big4: [[627, 0, 133, 179], [85.664, 16.667, 5.195, 12.431]], big5: [[0, 473, 145, 174], [85.273, 16.667, 5.664, 12.083]], big_glass5: [[865, 473, 150, 116], [85.234, 27.847, 5.859, 8.056]], far0: [[594, 473, 111, 156], [50.664, 15.208, 4.336, 10.833]], far_glass0: [[233, 653, 117, 81], [50.586, 25.139, 4.57, 5.625]], far1: [[278, 473, 72, 160], [51.602, 15.208, 2.812, 11.111]], far2: [[356, 473, 45, 160], [52.07, 15.208, 1.758, 11.111]], far_glass2: [[356, 653, 46, 81], [52.148, 25.417, 1.797, 5.625]], far3: [[407, 473, 67, 160], [51.562, 15.208, 2.617, 11.111]], far4: [[480, 473, 108, 157], [50.938, 15.208, 4.219, 10.903]], far_glass4: [[408, 653, 113, 81], [50.859, 25.208, 4.414, 5.625]], moored0: [[194, 0, 124, 221], [77.031, 21.111, 4.844, 15.347]], swing0: [[184, 653, 43, 94], [10.156, 59.028, 1.68, 6.528]], swing1: [[139, 653, 39, 108], [13.32, 58.333, 1.523, 7.5]], cock: [[747, 653, 52, 26], [44.727, 13.611, 2.031, 1.806]], flag: [[694, 653, 47, 31], [82.617, 31.111, 1.836, 2.153]], gull0: [[805, 653, 70, 23], [78.789, 3.056, 2.734, 1.597]], gull1: [[881, 653, 43, 23], [79.609, 3.056, 1.68, 1.597]] } satisfies Record<string, [src: Box, at: Box]>;
/** The open water and sky round the two boats that go behind something. Written by the same script. */
const OPEN = { far: [[48.46, 13.23], [48.46, 21.49], [48.5, 21.56], [48.69, 21.42], [48.77, 20.87], [48.73, 20.52], [48.81, 20.38], [48.81, 19.76], [48.61, 19.62], [48.57, 19.34], [48.69, 19.2], [49.2, 19.2], [49.32, 19.06], [49.36, 17.6], [50.02, 17.6], [50.14, 17.74], [50.14, 19.13], [50.76, 19.27], [50.88, 19.41], [50.88, 19.62], [50.64, 19.83], [50.68, 22.26], [50.84, 22.47], [51, 23.45], [51.13, 24.22], [51.25, 23.78], [51.38, 23.44], [51.5, 23.56], [51.63, 23.44], [51.75, 24.11], [51.88, 23.56], [52, 23.67], [52.13, 23.11], [52.25, 23.11], [52.38, 23.67], [52.5, 23.11], [52.63, 23.11], [52.75, 23.33], [52.88, 23.11], [53, 23.11], [53.13, 23], [53.25, 22.78], [53.38, 23.11], [53.5, 23.11], [53.63, 23.11], [53.75, 23.11], [53.88, 23.11], [54, 23], [54.13, 23.11], [54.25, 23.11], [54.38, 22.89], [54.5, 21.89], [54.63, 21.44], [54.75, 21.44], [54.88, 21.67], [55, 21.67], [55.13, 21.33], [55.25, 21.44], [55.38, 21.44], [55.5, 21.89], [55.63, 22.11], [55.75, 22.22], [55.88, 22.33], [56, 22.78], [56.13, 22.22], [56.25, 22.44], [56.38, 22.33], [56.5, 23.11], [56.63, 23.22], [56.75, 22.78], [56.88, 22.89], [57, 22.89], [57.13, 22.89], [57.25, 23.11], [57.38, 22.89], [57.5, 22.89], [57.63, 22.89], [57.75, 23.56], [57.88, 23.89], [58, 23.78], [58.13, 23.11], [58.25, 23.11], [58.38, 23.11], [58.5, 23.11], [58.63, 23.44], [58.75, 27.22], [58.88, 27.22], [59, 27.67], [59.13, 28.56], [59.25, 28.22], [59.38, 28.11], [59.5, 28.22], [59.63, 28.33], [59.75, 28.33], [59.88, 28.11], [60, 28.11], [60.13, 27.89], [60.25, 27.78], [60.38, 27.33], [60.5, 27.22], [60.63, 27.78], [60.75, 27.44], [60.88, 27.78], [61, 27.67], [61.13, 27.67], [61.25, 27.67], [61.38, 28], [61.5, 27.67], [61.63, 27.78], [61.75, 28.22], [61.88, 28], [62, 27.67], [62.13, 28], [62.25, 34], [62.38, 34], [62.5, 34], [62.63, 34], [62.75, 34], [62.88, 34], [63, 34], [63.13, 34], [63.25, 34], [63.38, 34], [63.5, 34], [63.63, 34], [63.75, 34], [63.88, 34], [64, 34], [64.13, 34], [64.25, 34], [64.38, 34], [64.5, 34], [64.63, 34], [64.75, 34], [64.88, 34], [65, 34], [65.13, 34], [65.25, 34], [65.38, 34], [65.5, 34], [65.63, 34], [65.68, 33.99], [65.68, 29.41], [64.86, 28.99], [64.71, 28.16], [69.51, 22.95], [69.51, 13.23]], moored: [[76.58, 17.4], [76.58, 22.53], [83.03, 29.34], [83.18, 29.97], [83.11, 30.52], [84.36, 30.52], [84.36, 17.4]] } satisfies Record<string, [number, number][]>;
/** Where the mast stands in each heading of the two boats, in hundredths of the width. Written by the same script. */
const MAST = { big: [88.75, 88.574, 88.379, 88.184, 87.988, 87.949], far: [52.637, 52.754, 52.93, 53.105, 53.242] };

const bit = (n: keyof typeof CUT, moves?: Move[], more?: Partial<Bit>): Bit => ({ src: CUT[n][0], at: CUT[n][1], moves, ...more });
/** A point of the picture, in its pixels, as hundredths of a piece. */
const on = (n: keyof typeof CUT, x: number, y: number): [number, number] => { const [l, t, w, h] = CUT[n][1]; return [(x / 25.6 - l) / w * 100, (y / 14.4 - t) / h * 100]; };
/** There and back round the place it has in the picture, where it begins. */
const sway = (s: number, a: Omit<Step, 'at'>, b: Omit<Step, 'at'>, late = 0): Move => ({ s, late, steps: [{ at: 0 }, { at: .27, ...a }, { at: .74, ...b }, { at: 1 }] });
const mix = (keys: [number, number][], t: number) => { const i = Math.max(1, keys.findIndex(k => k[0] >= t)), [a, b] = [keys[i - 1], keys[i]], f = Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0]))); return a[1] + (b[1] - a[1]) * f * f * (3 - 2 * f); };

/**
 * A sailing boat. It has been drawn in several headings (radians: 0 to the right, half a circle to the left, in between away from us), and goes about by turning from one into the next: each is squeezed to the width the boat has at that moment, and the next one fades in over it.
 * `seen`: the headings, `shown`: which of them have a reflection, `away`: the heading in which we look straight at the stern. `course`: seconds and how far from its place in hundredths of the width; `helm`: seconds and heading. The last moment is the first again.
 */
function boat(name: 'big' | 'far', seen: number[], shown: number[], away: number, water: number, s: number, course: [number, number][], helm: [number, number][], roll: number, inside?: [number, number][]): Bit[] {
  const wide = (h: number) => Math.abs(Math.sin(h - away)) * 5 + Math.abs(Math.cos(h - away)) * 1.7, times = new Set([0, 1]);
  helm.forEach(([b], i) => { if (i && helm[i - 1][1] !== helm[i][1]) for (let k = 0, a = helm[i - 1][0]; k <= 24; k++) times.add((a + (b - a) * k / 24) / s); });
  // From the right to the left, so that the later piece is always the one on top.
  const order = seen.map((h, i) => ({ h, i })).sort((a, b) => a.h - b.h), mast = MAST[name], keys = order.map(o => [o.h, mast[o.i]]);
  const stands = (h: number) => { const i = Math.min(keys.length - 1, Math.max(1, keys.findIndex(k => k[0] >= h))), [a, b] = [keys[i - 1], keys[i]]; return a[1] + (b[1] - a[1]) * (h - a[0]) / (b[0] - a[0]); };
  const all = [...times].sort((a, b) => a - b), sail: Move = { s, steps: Array.from({ length: 49 }, (_, i) => ({ at: i / 48, x: mix(course, i / 48 * s), ease: 'linear' })) };
  const turn = (of: typeof order, k: number): Move => ({ s, steps: all.map(at => {
    const h = mix(helm, at * s), to = (a: number, b: number) => Math.min(1, Math.max(0, ((h - (a + b) / 2) / (b - a)) * 4 + .5)); // 0: still the one before, 1: the one after
    const up = k ? to(of[k - 1].h, of[k].h) : 1, gone = k < of.length - 1 && to(of[k].h, of[k + 1].h) >= 1;
    return { at, x: stands(h) - mast[of[k].i], sx: Math.min(2, Math.max(.35, wide(h) / wide(of[k].h))), op: gone ? 0 : up, ease: 'linear' };
  }) });
  const pieces = (what: string, of: typeof order, sways: Move): Bit[] => of.map(({ i }, k) => { const n = `${name}${what}${i}` as keyof typeof CUT; return bit(n, [sail, turn(of, k), sways], { pivot: on(n, mast[i] * 25.6, water), inside }); });
  return [...pieces('_glass', order.filter(o => shown.includes(o.i)), sway(3.1, { skew: 2.2, sy: 1.05 }, { skew: -2.2, sy: .96 })), ...pieces('', order, sway(roll, { turn: 1.3, y: -.05 }, { turn: -1.1, y: .05 }))];
}

/** A swing. It goes away from us and back, which here is seen as a slant and a change in length. The wind gives it a push now and then, in between it runs down. `k`: how far it hangs back in the picture, in radians. */
function swing(name: 'swing0' | 'swing1', k: number, s: number, rounds: number, low: number): Bit {
  const long = CUT[name][1][3] * 14.4, steps: Step[] = [];
  for (let i = 0; i <= rounds * 2; i++) {
    const f = i / rounds / 2, a = (i % 2 ? -1 : 1) * k * (low + (1 - low) * (.5 + .5 * Math.cos(f * Math.PI * 2)) ** 1.5), go = Math.sin(a) - Math.sin(k), y = -25 * go - 100 * (Math.cos(k) - Math.cos(a)), sy = 1 + y / long;
    steps.push({ at: f, sy, skew: Math.atan(-57 * go / (long * sy)) * 180 / Math.PI, ease: 'cubic-bezier(.37, 0, .63, 1)' });
  }
  return bit(name, [{ s: s * rounds, steps }], { pivot: [50, 0] });
}
const lamp = (x: number, y: number, r: number, s: number, late = 0): Glow => ({ x: x / 25.6, y: y / 14.4, r, color: '#ffc874a0', kind: 'bulb', s, late });
/** A gull far out, gliding in one long curve; most of the time it is somewhere else. */
const gull = (n: 'gull0' | 'gull1', s: number, late: number, size: number, way: [x: number, y: number, bank: number][]): Bit => ({ src: CUT[n][0], at: [104, 0, CUT[n][1][2], CUT[n][1][3]], moves: [
  { s, late, steps: [...way.map(([x, y], i) => ({ at: i / (way.length - 1) * .6, x: x - 104, y, size, ease: 'linear' })), { at: 1, x: way[way.length - 1][0] - 104, y: way[way.length - 1][1], size }] },
  { s: 7.3, steps: [{ at: 0, turn: way[0][2] }, { at: .5, turn: way[0][2] - 7, sy: .8 }, { at: 1, turn: way[0][2] }] }] });

/** What moves in the picture of public/map/street.webp. */
export const streetLive: Live = { sheet: true, wind: .6, horizon: 13.5, ripple: 1,
  bits: [
    ...(['g_big', 'g_far', 'g_moored', 'g_swings', 'g_cock', 'g_flag'] as const).map(n => bit(n, undefined, { under: true })),
    ...boat('far', [2.6, 2.06, 1.57, 1.08, .54], [0, 2, 4], 1.54, 362, 92, [[0, 0], [5, -.5], [13, -.3], [46, 9.4], [52, 9.7], [58, 9.4], [92, 0]], [[0, 2.6], [2, 2.6], [16, .54], [44, .54], [58, 2.6], [92, 2.6]], 5.7, OPEN.far),
    bit('moored0', [sway(6.4, { turn: 1.1 }, { turn: -1.3 })], { pivot: on('moored0', 2042, 430), inside: OPEN.moored }),
    ...boat('big', [.2, .7, 1.2, 1.7, 2.25, 2.94], [0, 2, 5], 1.2, 410, 108, [[0, 0], [42, 15], [46, 15], [88, -.4], [108, 0]], [[0, .2], [43, .2], [45, 2.94], [87, 2.94], [105, .2], [108, .2]], 6.6),
    swing('swing0', .38, 2.46, 12, .3), swing('swing1', -.12, 2.31, 14, .45),
    bit('cock', [{ s: 23, steps: [{ at: 0 }, { at: .12, sx: 1.17 }, { at: .22, sx: 1.08 }, { at: .33, sx: 1.2 }, { at: .55, sx: .8 }, { at: .63, sx: .9 }, { at: .76, sx: .74 }, { at: 1 }] }], { pivot: on('cock', 1168, 215) }),
    bit('flag', [sway(2.9, { turn: 4, sx: .95 }, { turn: -3, sx: .98 }), sway(1.7, { skew: 5, sy: .95 }, { skew: -5 })], { pivot: [0, 40] }),
    gull('gull1', 58, 0, .8, [[103, 19, 4], [88, 13.5, 0], [74, 11, 0], [62, 8, 0], [51, -5, 0]]),
    gull('gull1', 58, -1.6, .62, [[103, 16.5, 2], [89, 12.5, 0], [76, 9.5, 0], [64, 6, 0], [54, -5, 0]]),
    gull('gull0', 83, 44, .7, [[62, -4, -4], [70, 8, 0], [80, 13, 0], [92, 14, 0], [103, 9, 0]]),
  ],
  glows: [
    { x: 68.32, y: 8.2, r: 2, color: '#fff0c4cc', kind: 'blink', s: 9 },                            // the lighthouse
    lamp(151, 960, 2.6, 7.3), lamp(1590, 764, 2, 8.9), lamp(539, 717, 1.5, 6.1), lamp(1703, 470, 2.6, 11), lamp(2038, 627, 1.1, 8.3),
    // the strings of bulbs on the two porches of the beach house
    ...([[1847, 453], [1886, 458], [1945, 462], [2002, 460], [2040, 457], [2077, 450], [1798, 602], [1856, 597], [1911, 591], [1966, 594], [2007, 587], [2062, 590], [2101, 583]] as const).map(([x, y], i) => lamp(x, y, .55, 3.7 + i * 1.7 % 2.9, i * 1.3)),
  ],
  smoke: [[26.0, 26.6, 0.8], [49.4, 17.6, 0.7]] };
