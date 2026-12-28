import { calm } from '../dom';
import type { Bit, Live, Move, Step } from './live';

/** Where every piece lies on public/map/live_grandma_bits.webp and where it belongs in the picture, as printed by tools/blender/live_grandma.py. ground_ is what stands behind the pieces, front_ what stands before one. */
const P = {
  ground_tower: { src: [2, 2, 157, 312], at: [16.875, 38.75, 6.133, 21.667] },
  ground_dial: { src: [448, 442, 67, 42], at: [17.891, 28.681, 2.617, 2.917] },
  ground_cock: { src: [280, 442, 93, 48], at: [18.984, 7.708, 3.633, 3.333] },
  ground_horse: { src: [216, 319, 105, 108], at: [48.867, 41.319, 4.102, 7.5] },
  ground_cage: { src: [621, 319, 50, 76], at: [43.32, 30.556, 1.953, 5.278] },
  ground_bulb: { src: [515, 2, 48, 179], at: [47.617, 28.194, 1.875, 12.431] },
  ground_bulb_left: { src: [378, 442, 49, 44], at: [34.727, 37.5, 1.914, 3.056] },
  ground_shade: { src: [326, 319, 74, 105], at: [55.742, 49.722, 2.891, 7.292] },
  ground_tick: { src: [170, 442, 25, 58], at: [62.148, 58.264, 0.977, 4.028] },
  ground_lantern: { src: [468, 2, 42, 181], at: [39.336, 50.764, 1.641, 12.569] },
  ground_garden: { src: [199, 2, 264, 205], at: [73.281, 57.708, 10.312, 14.236] },
  gear_c: { src: [47, 442, 56, 63], at: [17.07, 39.792, 2.188, 4.375], pivot: [48.929, 49.206] },
  gear_a: { src: [2, 319, 102, 118], at: [18.828, 37.847, 3.984, 8.194], pivot: [49.804, 49.831] },
  front_gear_a: { src: [109, 319, 102, 117], at: [19.023, 37.431, 3.984, 8.125] },
  pendulum: { src: [164, 2, 30, 209], at: [20.156, 45.556, 1.172, 14.514], pivot: [48, 0.957] },
  hour: { src: [269, 513, 31, 23], at: [18.086, 29.583, 1.211, 1.597], pivot: [78.71, 76.522] },
  minute: { src: [2, 513, 41, 31], at: [18.711, 29.028, 1.602, 2.153], pivot: [20.488, 82.581] },
  cock: { src: [520, 442, 84, 38], at: [19.141, 8.056, 3.281, 2.639], pivot: [44.405, 78.947] },
  front_cock: { src: [353, 513, 6, 16], at: [20.469, 9.375, 0.234, 1.111] },
  horse: { src: [405, 319, 96, 98], at: [49.062, 41.667, 3.75, 6.806], pivot: [46.875, 12.245] },
  cage: { src: [2, 442, 40, 66], at: [43.516, 30.903, 1.562, 4.583], pivot: [49.25, 1.515] },
  front_cage: { src: [364, 513, 56, 13], at: [43.203, 35, 2.188, 0.903] },
  bulb: { src: [605, 2, 38, 169], at: [47.812, 28.542, 1.484, 11.736], pivot: [50, 1.183] },
  front_bulb: { src: [479, 567, 25, 10], at: [48.242, 35, 0.977, 0.694] },
  bulb_left: { src: [635, 442, 39, 34], at: [34.922, 37.847, 1.523, 2.361], pivot: [48.718, 2.941] },
  front_bulb_left: { src: [75, 513, 25, 25], at: [34.648, 37.778, 0.977, 1.736] },
  shade: { src: [506, 319, 64, 95], at: [55.937, 50.069, 2.5, 6.597], pivot: [49.063, 1.053] },
  front_shade: { src: [451, 549, 30, 12], at: [56.602, 49.653, 1.172, 0.833] },
  tick: { src: [260, 442, 15, 49], at: [62.344, 58.542, 0.586, 3.403], pivot: [44, -2.041] },
  front_tick: { src: [105, 513, 37, 24], at: [61.914, 60.625, 1.445, 1.667] },
  lantern: { src: [568, 2, 32, 171], at: [39.531, 51.111, 1.25, 11.875], pivot: [50, 0] },
  front_lantern: { src: [432, 442, 11, 43], at: [39.961, 50.764, 0.43, 2.986] },
  water: { src: [200, 442, 55, 52], at: [74.062, 67.986, 2.148, 3.611], pivot: [49.091, 5.769] },
  front_water: { src: [108, 442, 57, 62], at: [74.18, 67.639, 2.227, 4.306] },
  basket_a: { src: [676, 319, 39, 75], at: [73.477, 58.333, 1.523, 5.208], pivot: [50, 1.333] },
  front_basket_a: { src: [609, 442, 21, 37], at: [73.828, 57.917, 0.82, 2.569] },
  basket_b: { src: [575, 319, 41, 78], at: [76.406, 58.056, 1.602, 5.417], pivot: [45.122, 2.564] },
  front_basket_b: { src: [48, 513, 22, 30], at: [76.758, 57.708, 0.859, 2.083] },
  front_fan00: { src: [147, 513, 117, 24], at: [77.93, 59.097, 4.57, 1.667] },
  swing: { src: [648, 2, 39, 157], at: [74.375, 59.028, 1.523, 10.903], pivot: [48.718, 1.274] },
  front_swing: { src: [305, 513, 43, 21], at: [74.297, 58.681, 1.68, 1.458] },
  moth_a: { src: [509, 567, 14, 8], at: [82.852, 67.153, 0.547, 0.556], pivot: [46.429, 43.75] },
  moth_b: { src: [528, 567, 14, 7], at: [73.945, 67.5, 0.547, 0.486], pivot: [46.429, 42.857] },
} satisfies Record<string, Bit>;
/** The ceiling fan of the greenhouse, 6 degrees further from one to the next: after twelve of them the next blade stands where the first one stood. */
const FAN: Bit[] = [
  { src: [425, 513, 104, 13], at: [77.93, 59.514, 4.062, 0.903], pivot: [50, 46.154] },
  { src: [534, 513, 105, 13], at: [77.852, 59.514, 4.102, 0.903], pivot: [51.429, 46.154] },
  { src: [2, 549, 106, 13], at: [77.773, 59.514, 4.141, 0.903], pivot: [52.83, 46.154] },
  { src: [113, 549, 105, 13], at: [77.734, 59.514, 4.102, 0.903], pivot: [54.286, 46.154] },
  { src: [223, 549, 106, 13], at: [77.695, 59.514, 4.141, 0.903], pivot: [54.717, 46.154] },
  { src: [486, 549, 110, 12], at: [77.695, 59.514, 4.297, 0.833], pivot: [52.727, 50] },
  { src: [334, 549, 112, 13], at: [77.695, 59.514, 4.375, 0.903], pivot: [51.786, 46.154] },
  { src: [601, 549, 113, 12], at: [77.773, 59.583, 4.414, 0.833], pivot: [49.558, 41.667] },
  { src: [2, 567, 114, 12], at: [77.812, 59.583, 4.453, 0.833], pivot: [48.246, 41.667] },
  { src: [121, 567, 114, 12], at: [77.891, 59.583, 4.453, 0.833], pivot: [46.491, 41.667] },
  { src: [240, 567, 113, 12], at: [77.969, 59.583, 4.414, 0.833], pivot: [45.133, 41.667] },
  { src: [358, 567, 116, 12], at: [77.891, 59.583, 4.531, 0.833], pivot: [45.69, 41.667] },
];

const SWING = 'cubic-bezier(.37, 0, .63, 1)';
/** There and back, as anything that hangs. */
const sway = (turn: number, s: number, late = 0): Move => ({ s, back: true, late, steps: [{ at: 0, turn: -turn, ease: SWING }, { at: 1, turn }] });
/** Something light in the draught: two swings of its own over each other, so that no two rounds are the same. */
const hang = (turn: number, s: number, late = 0) => [sway(turn * .4, s * 2.7, late * 1.7), sway(turn * .7, s, late)];
const round = (turn: number, s: number): Move => ({ s, steps: [{ at: 0, ease: 'linear' }, { at: 1, turn }] });
/** The wheels of the tower stand at a slant, narrower than they are high: made round, turned, and made narrow again. */
const wide = (sx: number): Move => ({ s: 60, steps: [{ at: 0, sx }, { at: 1, sx }] }), wheel = (turn: number, s: number) => [wide(.855), round(turn, s), wide(1 / .855)];
/** A clock hand that goes on by a sixtieth every second and shivers as it stops. */
const ticking: Move = { s: 60, steps: Array.from({ length: 60 }, (_, i): Step[] => [{ at: i / 60, turn: i * 6, ease: 'cubic-bezier(.3, 1.9, .5, 1)' }, { at: (i + .3) / 60, turn: (i + 1) * 6, ease: 'linear' }]).flat().concat({ at: 1, turn: 360 }) };
/** One picture of a row that is shown in turn. */
const turn = (i: number, of: number, s: number): Move => ({ s, steps: [...(i ? [{ at: 0, op: 0, ease: 'steps(1)' }] : []), { at: i / of, op: 1, ease: 'steps(1)' }, { at: (i + 1) / of, op: 0, ease: 'steps(1)' }, ...(i < of - 1 ? [{ at: 1, op: 0 }] : [])] });
const flutter = (s: number): Move => ({ s, back: true, steps: [{ at: 0, sy: 1 }, { at: 1, sy: .35 }] });

const bits = (still: boolean): Bit[] => [
  ...[P.ground_tower, P.ground_dial, P.ground_cock, P.ground_horse, P.ground_cage, P.ground_bulb, P.ground_bulb_left, P.ground_shade, P.ground_tick, P.ground_lantern, P.ground_garden].map(b => ({ ...b, under: true })),
  // the tower: 16 teeth drive 32, so the small wheel goes twice as fast and the other way round
  { ...P.gear_c, moves: wheel(-360, 26) }, { ...P.gear_a, moves: wheel(360, 52) }, P.front_gear_a, { ...P.pendulum, moves: [sway(3.6, 1.5)] },
  { ...P.hour, moves: [round(360, 720)] }, { ...P.minute, moves: [ticking] },
  { ...P.cock, moves: [{ s: 23, steps: [{ at: 0, sx: .97 }, { at: .1, sx: .8 }, { at: .17, sx: .9 }, { at: .33, sx: .62 }, { at: .42, sx: .72 }, { at: .6, sx: .98 }, { at: .7, sx: .86 }, { at: .84, sx: .94 }, { at: 1, sx: .97 }] }] }, P.front_cock,
  // the attic: the horse rolls on its rockers, so it goes to the side as it leans
  { ...P.horse, moves: [{ s: 1.35, back: true, steps: [{ at: 0, turn: -2.4, x: -.136, ease: SWING }, { at: 1, turn: 2.4, x: .136 }] }] },
  { ...P.cage, moves: hang(1.5, 1.7, .6) }, P.front_cage, { ...P.bulb, moves: hang(1.1, 2.3, 1.4) }, P.front_bulb, { ...P.bulb_left, moves: hang(2.6, 1.3, .3) }, P.front_bulb_left,
  // the sewing room and the hall
  { ...P.shade, moves: hang(.8, 1.9, .9) }, P.front_shade, { ...P.tick, moves: [sway(7, 1, .4)] }, P.front_tick, { ...P.lantern, moves: hang(1.1, 2.1, 1.1) }, P.front_lantern,
  // the greenhouse
  { ...P.water, moves: [{ s: .45, back: true, steps: [{ at: 0, op: 1 }, { at: 1, sy: 1.03, op: .78 }] }] }, P.front_water,
  { ...P.basket_a, moves: hang(2.4, 1.6, .5) }, P.front_basket_a, { ...P.basket_b, moves: hang(2.2, 1.8, 2.1) }, P.front_basket_b,
  ...(still ? FAN.slice(0, 1) : FAN.map((b, i) => ({ ...b, moves: [turn(i, 12, 1.1)] }))), P.front_fan00,
  { ...P.swing, moves: hang(1.9, 1.9, 1.2) }, P.front_swing,
  { ...P.moth_a, moves: [{ s: 13, steps: [{ at: 0 }, { at: .16, x: -.9, y: -1.1 }, { at: .3, x: -.5, y: -2 }, { at: .45, x: -1.7, y: -1.5 }, { at: .62, x: -2, y: -.2 }, { at: .8, x: -.8, y: .5 }, { at: 1 }] }, flutter(.17)] },
  { ...P.moth_b, moves: [{ s: 17, late: 5, steps: [{ at: 0 }, { at: .2, x: .4, y: -1.3 }, { at: .38, x: 1.3, y: -1.8 }, { at: .55, x: 2.1, y: -.7 }, { at: .72, x: 1.2, y: .3 }, { at: .86, x: .3, y: -.4 }, { at: 1 }] }, flutter(.2)] },
];

/** What moves in the picture of public/map/grandma.webp. */
export const grandmaLive: Live = {
  wind: .6, sheet: true, get bits() { return bits(calm()); }, smoke: [[54.9, 5.7, 1.6]],
  glows: [
    // the lantern in the street, the hall, the attic, the sewing table
    { x: 93.98, y: 52.99, r: 1.7, color: '#ffb35a8c', kind: 'candle', s: 2.9 },
    { x: 40.16, y: 61.3, r: 1.3, color: '#ffb0544d', kind: 'candle', s: 3.7, late: 1 },
    { x: 35.98, y: 54.03, r: 1.5, color: '#ffc27a40', kind: 'bulb', s: 6.1 }, { x: 40.78, y: 54.03, r: 1.5, color: '#ffc27a40', kind: 'bulb', s: 7.3, late: 2 },
    { x: 35.39, y: 64.03, r: 1.4, color: '#ffc27a40', kind: 'bulb', s: 5.7, late: 4 }, { x: 39.53, y: 64.03, r: 1.4, color: '#ffc27a40', kind: 'bulb', s: 6.7, late: 1 },
    { x: 45.82, y: 44.17, r: 1.2, color: '#ff9c4166', kind: 'candle', s: 3.3, late: 2 }, { x: 61.33, y: 62.5, r: 1.8, color: '#ffc88040', kind: 'bulb', s: 8.3, late: 3 },
    // the string of lights in the greenhouse
    ...[[68.98, 59.1], [69.8, 59.5], [70.59, 59.4], [71.25, 59.2], [72.03, 58.9], [80.55, 58.9], [81.41, 59.4], [83.24, 59.3], [84.02, 58.9]].map(([x, y], i) => ({ x, y, r: .6, color: '#ffd9988c', kind: 'bulb' as const, s: 3.4 + i * 1.7 % 2.6, late: i * 2.3 % 5 })),
  ],
};
