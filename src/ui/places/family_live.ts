import { calm } from '../dom';
import type { Bit, Glow, Live, Move, Step } from './live';

/** Where every piece lies on public/map/live_family_bits.webp, where it belongs in the picture and what it hangs from. ground is what stands behind the pieces, wall what stands before Saturn. Written by tools/blender/live_family.py. */
const P = {
  ground1: { src: [620, 2, 43, 140], at: [41.25, 25.069, 1.68, 9.722] },
  ground2: { src: [574, 2, 42, 146], at: [47.188, 25.069, 1.641, 10.139] },
  ground3: { src: [2, 217, 198, 140], at: [49.219, 25.069, 7.734, 9.722] },
  ground4: { src: [424, 2, 36, 156], at: [60.859, 25.069, 1.406, 10.833] },
  ground5: { src: [164, 2, 54, 187], at: [26.094, 25.208, 2.109, 12.986] },
  ground6: { src: [290, 2, 54, 177], at: [44.375, 25.208, 2.109, 12.292] },
  ground7: { src: [530, 217, 114, 92], at: [36.914, 31.667, 4.453, 6.389] },
  ground8: { src: [408, 217, 87, 103], at: [29.805, 49.236, 3.398, 7.153] },
  ground9: { src: [464, 2, 63, 154], at: [48.477, 49.236, 2.461, 10.694] },
  ground10: { src: [222, 2, 64, 179], at: [52.891, 49.236, 2.5, 12.431] },
  ground11: { src: [239, 361, 55, 50], at: [68.984, 56.944, 2.148, 3.472] },
  ground12: { src: [156, 361, 65, 56], at: [76.602, 56.944, 2.539, 3.889] },
  ground13: { src: [410, 361, 30, 31], at: [28.047, 60.069, 1.172, 2.153] },
  ground14: { src: [2, 2, 87, 211], at: [1.992, 61.806, 3.398, 14.653] },
  ground15: { src: [326, 361, 69, 41], at: [57.344, 69.792, 2.695, 2.847] },
  biplane: { src: [348, 2, 34, 167], at: [26.484, 25.903, 1.328, 11.597], pivot: [46.65, 0] },
  balloon: { src: [386, 2, 34, 157], at: [44.766, 25.903, 1.328, 10.903], pivot: [50.06, 0] },
  star1: { src: [344, 217, 23, 120], at: [41.641, 25.764, 0.898, 8.333], pivot: [50.8, 0] },
  star2: { src: [318, 217, 22, 126], at: [47.578, 25.764, 0.859, 8.75], pivot: [47.17, 0] },
  star3: { src: [393, 217, 11, 116], at: [49.609, 25.764, 0.43, 8.056], pivot: [49.58, 0] },
  star4: { src: [371, 217, 18, 120], at: [55.859, 25.764, 0.703, 8.333], pivot: [51.74, 0] },
  star5: { src: [204, 217, 16, 136], at: [61.25, 25.764, 0.625, 9.444], pivot: [58.49, 0] },
  dining_lamp: { src: [2, 361, 67, 83], at: [30.195, 49.931, 2.617, 5.764], pivot: [50, 0] },
  kitchen_lamp1: { src: [224, 217, 43, 134], at: [48.867, 49.931, 1.68, 9.306], pivot: [49.44, 0] },
  kitchen_lamp2: { src: [271, 217, 43, 134], at: [53.32, 49.931, 1.68, 9.306], pivot: [50.22, 0] },
  garage_lamp1: { src: [444, 361, 35, 30], at: [69.375, 57.639, 1.367, 2.083], pivot: [50.78, 0] },
  garage_lamp2: { src: [483, 361, 36, 30], at: [76.992, 57.639, 1.406, 2.083], pivot: [50.31, 0] },
  cord: { src: [399, 361, 7, 36], at: [78.477, 57.639, 0.273, 2.5], pivot: [50.08, 0] },
  blade_f: { src: [590, 361, 18, 8], at: [53.008, 31.389, 0.703, 0.556] },
  blade_b: { src: [612, 361, 17, 7], at: [52.891, 31.25, 0.664, 0.486] },
  jupiter_arm: { src: [64, 448, 33, 6], at: [37.695, 32.361, 1.289, 0.417], pivot: [66.87, 50.34] },
  jupiter: { src: [298, 361, 24, 41], at: [37.305, 32.361, 0.938, 2.847], pivot: [50.27, 5.48] },
  saturn_arm: { src: [101, 448, 59, 6], at: [38.125, 32.361, 2.305, 0.417], pivot: [18.76, 50.34] },
  saturn: { src: [124, 361, 28, 60], at: [39.844, 32.431, 1.094, 4.167], pivot: [49.92, 4.01] },
  mars_arm: { src: [164, 448, 24, 5], at: [37.656, 32.431, 0.938, 0.347], pivot: [96.11, 40.41] },
  mars: { src: [103, 361, 17, 70], at: [37.383, 32.5, 0.664, 4.861], pivot: [48.71, 3.5] },
  blade_r: { src: [633, 361, 56, 7], at: [53.75, 31.319, 2.188, 0.486] },
  blade_l: { src: [2, 448, 58, 7], at: [50.625, 31.319, 2.266, 0.486] },
  ladle: { src: [225, 361, 10, 55], at: [53.281, 57.153, 0.391, 3.819], pivot: [51.32, 0] },
  chick: { src: [576, 361, 10, 11], at: [28.438, 60.764, 0.391, 0.764], pivot: [40, 90.91] },
  swing: { src: [93, 2, 67, 191], at: [2.383, 62.5, 2.617, 13.264], pivot: [52.06, -2.38] },
  vacuum: { src: [523, 361, 49, 23], at: [57.734, 70.417, 1.914, 1.597] },
  sun: { src: [531, 2, 39, 147], at: [37.969, 25.833, 1.523, 10.208] },
  hub: { src: [499, 217, 27, 100], at: [52.773, 25.694, 1.055, 6.944] },
  wall: { src: [73, 361, 26, 78], at: [40.273, 31.806, 1.016, 5.417] },
} satisfies Record<string, Bit>;
type Name = keyof typeof P;

const SWING = 'cubic-bezier(.37, 0, .63, 1)';
/** There and back, as anything that hangs. */
const sway = (turn: number, s: number, late = 0): Move => ({ s, back: true, late, steps: [{ at: 0, turn: -turn, ease: SWING }, { at: 1, turn }] });
/** In the draught: two swings of its own over each other, so that no two rounds are the same. */
const hang = (turn: number, s: number, late = 0) => [sway(turn * .4, s * 2.7, late * 1.7), sway(turn * .7, s, late)];
/** Turns to and fro on its thread. */
const twist = (thin: number, s: number, late = 0): Move => ({ s, back: true, late, steps: [{ at: 0, sx: 1, ease: SWING }, { at: 1, sx: thin }] });
const between = (s: number, a: Omit<Step, 'at'>, b: Omit<Step, 'at'>, late = 0): Move => ({ s, back: true, late, steps: [{ at: 0, ...a, ease: SWING }, { at: 1, ...b }] });

/** The mobile turns a little to and fro on its rod: what is behind goes one way, what is in front the other. The arms grow longer and shorter with it. */
const MOBILE = 8.3, mobile = (a: Omit<Step, 'at'>, b: Omit<Step, 'at'>) => between(MOBILE, a, b, 3);
const px = (x: number) => x / 25.6;

/** The fan. We look at it almost from its own height, so a blade only grows shorter, comes past in front of its middle and goes back behind it. Each is there twice, before and behind the middle. */
const FAN = 7.6, HUB = 1364 / 25.6;
function blade(i: number, before: boolean): Bit {
  const { src, at } = P.blade_r, reach = at[0] + at[2] / 2 - HUB, end = .26, steps: Step[] = [];
  for (let k = 0; k <= 24; k++) {
    const a = k * Math.PI / 12, c = Math.cos(a), s = Math.sin(a), long = Math.abs(c) + end * Math.abs(s), now = (side: number, op: number) => steps.push({ at: k / 24, x: (c - 1) * reach, y: .08 * s, turn: -10 * s, sx: side * long, op, ease: 'linear' });
    const seen = (k > 0 && k <= 12) === before || k === 0 && !before ? 1 : 0;
    if (k === 6 || k === 18) { now(k === 6 ? 1 : -1, seen); now(k === 6 ? -1 : 1, seen); } else if (k === 0 || k === 24) now(1, k === 0 ? +before : +!before); else if (k === 12) { now(-1, +before); now(-1, +!before); } else now(k > 6 && k < 18 ? -1 : 1, seen);
  }
  return { src, at, moves: [{ s: FAN, late: i * FAN / 4, steps }] };
}

const bits = (still: boolean): Bit[] => [
  ...(Object.keys(P) as Name[]).filter(n => n.startsWith('ground')).map(n => ({ ...P[n], under: true })),
  // the garden: it swings away from us and back, which from here is a slant and a change in length
  { ...P.swing, moves: [between(5.9, { skew: -1 }, { skew: 1 }, 2), between(1.55, { skew: -2.9, sy: 1.018 }, { skew: 2.7, sy: .984 })] },
  // the bedroom, from the back to the front
  { ...P.biplane, moves: [sway(1.6, 1.9, .4), twist(.78, 4.7)] },
  { ...P.jupiter_arm, moves: [mobile({ sx: 1.545 }, { sx: .38 })] }, { ...P.jupiter, moves: [mobile({ x: px(-10.9) }, { x: px(12.4) }), sway(1.6, 1.3, .5)] },
  { ...P.saturn_arm, moves: [mobile({ sx: .99 }, { sx: .94 })] }, { ...P.saturn, moves: [mobile({ x: px(-.5) }, { x: px(-2.8) }), sway(2.2, 1.2, .9)] }, P.wall, P.sun,
  { ...P.mars_arm, moves: [mobile({ sx: .54 }, { sx: 1.4 })] }, { ...P.mars, moves: [mobile({ x: px(10) }, { x: px(-8.7) }), sway(1.4, 1.5, .2)] },
  // the living room
  { ...P.star3, moves: [...hang(2.6, 1.7, 1.1), twist(.7, 5.3, 2)] }, { ...P.star2, moves: [...hang(2.4, 1.8, .3), twist(.62, 6.1, 4)] }, { ...P.star4, moves: [...hang(2.7, 1.6, 2.2), twist(.68, 4.9, 1)] }, { ...P.star5, moves: [...hang(2.3, 1.9, 1.6), twist(.6, 5.7, 3)] },
  ...(still ? [P.blade_b, P.hub, P.blade_r, P.blade_l, P.blade_f] : [...[0, 1, 2, 3].map(i => blade(i, false)), P.hub, ...[0, 1, 2, 3].map(i => blade(i, true))]),
  { ...P.balloon, moves: hang(2.1, 2.3, .7) }, { ...P.star1, moves: [...hang(2.8, 1.5, .8), twist(.66, 5.1)] },
  // the dining room
  { ...P.dining_lamp, moves: hang(1.7, 2.1, .6) },
  { ...P.chick, moves: [{ s: 6.7, steps: [{ at: 0, ease: 'ease-in' }, { at: .035, turn: 38 }, { at: .07, ease: 'ease-in' }, { at: .1, turn: 38 }, { at: .135 }, { at: .52 }, { at: .545, y: -.16 }, { at: .57 }, { at: .595, y: -.12 }, { at: .62 }, { at: .8, ease: 'ease-in' }, { at: .835, turn: 34 }, { at: .87 }, { at: 1 }] }] },
  // the kitchen
  { ...P.ladle, moves: hang(3.2, .8, .3) }, { ...P.kitchen_lamp1, moves: hang(1.5, 2.2, 1.3) }, { ...P.kitchen_lamp2, moves: hang(1.4, 2.4, .2) },
  { ...P.vacuum, moves: [{ s: 21, steps: [{ at: 0 }, { at: .07 }, { at: .31, x: px(-33) }, { at: .4, x: px(-33) }, { at: .5, x: px(-19) }, { at: .55, x: px(-19) }, { at: .76, x: px(10) }, { at: .86, x: px(10) }, { at: .95 }, { at: 1 }] }] },
  // the garage
  { ...P.garage_lamp1, moves: hang(2.6, 1.5, .9) }, { ...P.garage_lamp2, moves: hang(2.4, 1.6, 2.4) }, { ...P.cord, moves: hang(7, 1.05, .4) },
];

const glow = (x: number, y: number, r: number, color: string, kind: Glow['kind'], s: number, late = 0): Glow => ({ x: x / 25.6, y: y / 14.4, r: r / 25.6, color, kind, s, late });

/** What moves in the picture of public/map/family.webp. */
export const familyLive: Live = {
  wind: .65, sheet: true, get bits() { return bits(calm()); },
  // the chimney; steam over the red pot and the kettle
  // the left chimney pot, and the red pot on the stove
  smoke: [[52.45, 2.1, 0.8], [52.77, 59.2, 0.32]],
  glows: [
    // the porch, the lantern at the garage, the lamps in the living room and the dining room, the night light
    glow(361, 782, 30, '#ffc98066', 'candle', 4.1), glow(2183, 877, 26, '#ffb35a80', 'candle', 3.1, 1), glow(1144, 470, 44, '#ffbe7038', 'bulb', 7.1), glow(1017, 838, 24, '#ffbe7040', 'bulb', 6.3, 2), glow(625, 618, 24, '#d8f0ff4d', 'bulb', 5.9, 3),
    // the fairy lights over the bed
    glow(788, 430, 50, '#ffe2ac33', 'bulb', 8.3, 1), ...[[836, 427], [848, 429], [860, 433], [872, 433], [884, 427], [896, 427], [908, 433], [920, 433], [932, 427], [944, 427], [956, 433], [968, 433], [980, 427]].map(([x, y], i) => glow(x, y, 8, '#fff0c8b3', 'bulb', 2.6 + i * 7 % 5 * .55, i * 1.7)),
  ],
};
