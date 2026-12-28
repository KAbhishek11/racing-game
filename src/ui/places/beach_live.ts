import type { Live, Move } from './live';

// Written by tools/blender/live_beach.py, which also cuts the pieces: change it there.

/** The sailing boat out at sea goes slowly to and fro, bow first: there are two of it, one for each way, and only while it turns are both seen. Its reflection goes the same way. */
const home: Move = { s: 228, late: 66, steps: [{ at: 0, x: 4, sx: .4 }, { at: .013, x: 3.95 }, { at: .47, x: -2.3 }, { at: .483, x: -2.35, sx: .4 }, { at: .49, x: -2.35, sx: .4, op: 0, ease: 'steps(1)' }, { at: .99, x: 4, sx: .4, op: 0 }, { at: .997, x: 4, sx: .4 }, { at: 1, x: 4, sx: .4 }] };
const out: Move = { s: 228, late: 66, steps: [{ at: 0, x: 4, sx: -.4 }, { at: .004, x: 4, sx: -.4, op: 0, ease: 'steps(1)' }, { at: .476, x: -2.35, sx: -.4, op: 0 }, { at: .483, x: -2.35, sx: -.4 }, { at: .496, x: -2.3, sx: -1 }, { at: .985, x: 3.95, sx: -1 }, { at: 1, x: 4, sx: -.4 }] };

/** What moves in the picture of public/map/beach.webp. */
export const beachLive: Live = {
  wind: 1, horizon: 41.4, ripple: 1, sheet: true,
  bits: [
    // Behind the sailing boat
    { src: [190, 0, 161, 301], at: [18.945, 36.319, 6.289, 20.903], under: true },
    // Behind the rowing boat
    { src: [271, 338, 328, 160], at: [.469, 76.597, 12.812, 11.111], under: true },
    // Behind: games room
    { src: [603, 338, 192, 151], at: [62.383, 26.944, 7.5, 10.486], under: true },
    // Behind: party room, left
    { src: [0, 338, 267, 196], at: [33.164, 54.792, 10.43, 13.611], under: true },
    // Behind: party room, right
    { src: [488, 0, 268, 201], at: [43.125, 54.792, 10.469, 13.958], under: true },
    // Behind: pool room
    { src: [316, 538, 263, 125], at: [57.578, 54.861, 10.273, 8.681], under: true },
    // Behind: gull
    { src: [399, 899, 39, 51], at: [25.312, 40.833, 1.523, 3.542], under: true },
    // Behind: whirligig
    { src: [950, 803, 49, 59], at: [38.477, 42.083, 1.914, 4.097], under: true },
    // Reflection of the sailing boat
    { src: [799, 338, 139, 128], at: [19.336, 47.778, 5.43, 8.889], pivot: [45.324, -3.125], moves: [home, { s: 5.3, back: true, steps: [{ at: 0, sx: .97, skew: -1.5 }, { at: 1, sx: 1.03, skew: 1.5 }] }] },
    // The sailing boat
    { src: [760, 0, 131, 167], at: [19.766, 36.944, 5.117, 11.597], pivot: [39.695, 91.018], moves: [home, { s: 4.7, back: true, late: 1, steps: [{ at: 0, turn: -1, y: -.03 }, { at: 1, turn: 1.1, y: .05 }] }] },
    // Reflection of the sailing boat, the other way
    { src: [799, 338, 139, 128], at: [19.336, 47.778, 5.43, 8.889], pivot: [45.324, -3.125], moves: [out, { s: 5.3, back: true, steps: [{ at: 0, sx: .97, skew: -1.5 }, { at: 1, sx: 1.03, skew: 1.5 }] }] },
    // The sailing boat, the other way
    { src: [760, 0, 131, 167], at: [19.766, 36.944, 5.117, 11.597], pivot: [39.695, 91.018], moves: [out, { s: 4.7, back: true, late: 1, steps: [{ at: 0, turn: -1, y: -.03 }, { at: 1, turn: 1.1, y: .05 }] }] },
    // Post, railing and grill in front of it
    { src: [0, 0, 186, 334], at: [21.016, 35.972, 7.266, 23.194] },
    // A small wave runs up the sand, 1
    { src: [784, 803, 162, 79], at: [0, 86.736, 6.328, 5.486], moves: [{ s: 7.4, steps: [{ at: 0, op: 0 }, { at: .1, op: 0, ease: 'ease-out' }, { at: .3, op: 1 }, { at: .74, op: 1 }, { at: .96, op: 0 }, { at: 1, op: 0 }] }] },
    { src: [878, 538, 143, 114], at: [12.969, 68.333, 5.586, 7.917], moves: [{ s: 8.7, late: 3.1, steps: [{ at: 0, op: 0 }, { at: .1, op: 0, ease: 'ease-out' }, { at: .3, op: 1 }, { at: .74, op: 1 }, { at: .96, op: 0 }, { at: 1, op: 0 }] }] },
    // A small wave runs up the sand, 2
    { src: [583, 803, 162, 80], at: [0, 86.667, 6.328, 5.556], moves: [{ s: 7.4, steps: [{ at: 0, op: 0 }, { at: .18, op: 0, ease: 'ease-out' }, { at: .38, op: 1 }, { at: .6, op: 1 }, { at: .84, op: 0 }, { at: 1, op: 0 }] }] },
    { src: [731, 538, 143, 115], at: [12.969, 68.333, 5.586, 7.986], moves: [{ s: 8.7, late: 3.1, steps: [{ at: 0, op: 0 }, { at: .18, op: 0, ease: 'ease-out' }, { at: .38, op: 1 }, { at: .6, op: 1 }, { at: .84, op: 0 }, { at: 1, op: 0 }] }] },
    // A small wave runs up the sand, 3
    { src: [417, 803, 162, 81], at: [0, 86.667, 6.328, 5.625], moves: [{ s: 7.4, steps: [{ at: 0, op: 0 }, { at: .28, op: 0, ease: 'ease-out' }, { at: .46, op: 1 }, { at: .52, op: 1 }, { at: .7, op: 0 }, { at: 1, op: 0 }] }] },
    { src: [583, 538, 144, 116], at: [12.969, 68.333, 5.625, 8.056], moves: [{ s: 8.7, late: 3.1, steps: [{ at: 0, op: 0 }, { at: .28, op: 0, ease: 'ease-out' }, { at: .46, op: 1 }, { at: .52, op: 1 }, { at: .7, op: 0 }, { at: 1, op: 0 }] }] },
    // The rowing boat
    { src: [0, 538, 312, 146], at: [.781, 77.153, 12.188, 10.139], pivot: [89.744, 26.712], moves: [{ s: 3.7, back: true, steps: [{ at: 0, turn: -.55, y: -.05 }, { at: 1, turn: .75, y: .07 }] }, { s: 5.9, back: true, late: 2, steps: [{ at: 0, turn: -.3 }, { at: 1, turn: .3 }] }] },
    // Surfboards in front of it
    { src: [355, 0, 129, 204], at: [6.133, 75.556, 5.039, 14.167] },
    // PLAY, out
    { src: [0, 803, 326, 92], at: [55.977, 27.431, 12.734, 6.389] },
    // PLAY, shining
    { src: [252, 688, 333, 95], at: [55.82, 27.292, 13.008, 6.597], moves: [{ s: 17.3, late: 9, steps: [{ at: 0 }, { at: .62, ease: 'steps(1)' }, { at: .624, op: .45, ease: 'steps(1)' }, { at: .628, ease: 'steps(1)' }, { at: .634, op: .3, ease: 'steps(1)' }, { at: .641, op: .8 }, { at: .665 }, { at: 1 }] }] },
    // star, out
    { src: [751, 688, 155, 92], at: [65.156, 27.431, 6.055, 6.389] },
    // star, shining
    { src: [589, 688, 158, 95], at: [65.117, 27.292, 6.172, 6.597], moves: [{ s: 4.4, back: true, steps: [{ at: 0 }, { at: .3 }, { at: 1, op: .72 }] }] },
    // Star Hop: the ship: what is behind
    { src: [1003, 803, 21, 23], at: [59.648, 38.75, .82, 1.597] },
    // Star Hop: the ship
    { src: [72, 962, 17, 19], at: [59.727, 38.889, .664, 1.319], moves: [{ s: 5.2, back: true, steps: [{ at: 0, x: -.42 }, { at: .35, x: .1 }, { at: .55, x: -.1 }, { at: 1, x: .5 }] }] },
    // Bubble Sub: the submarine: what is behind
    { src: [969, 899, 43, 31], at: [63.203, 37.569, 1.68, 2.153] },
    // Bubble Sub: the submarine
    { src: [0, 962, 35, 25], at: [63.359, 37.778, 1.367, 1.736], moves: [{ s: 7.6, back: true, steps: [{ at: 0, x: -.18, y: .14 }, { at: .5, x: .05, y: -.16 }, { at: 1, x: .22, y: .1 }] }] },
    // Dust Road: the car: what is behind
    { src: [39, 962, 29, 23], at: [67.852, 38.75, 1.133, 1.597] },
    // Dust Road: the car
    { src: [93, 962, 23, 19], at: [67.969, 38.889, .898, 1.319], moves: [{ s: 3.9, back: true, steps: [{ at: 0, x: -.22 }, { at: .4, x: .12 }, { at: .6, x: .02 }, { at: 1, x: .24 }] }] },
    // Lamp over the arcade
    { src: [895, 0, 54, 127], at: [62.656, 27.431, 2.109, 8.819], pivot: [49.074, -3.937], moves: [{ s: 3.9, back: true, steps: [{ at: 0, turn: -.9 }, { at: 1, turn: .9 }] }] },
    { src: [953, 0, 55, 127], at: [67.461, 27.431, 2.148, 8.819], pivot: [49.091, -3.937], moves: [{ s: 4.3, back: true, late: 2.2, steps: [{ at: 0, turn: -1 }, { at: 1, turn: 1 }] }] },
    // Balloon in the arcade
    { src: [942, 338, 37, 95], at: [63.516, 30.347, 1.445, 6.597], pivot: [51.351, 95.789], moves: [{ s: 5.1, back: true, steps: [{ at: 0, turn: -1.9, y: .05 }, { at: 1, turn: 2.28, y: -.1 }] }, { s: 8.313, back: true, steps: [{ at: 0, turn: -.95 }, { at: 1, turn: .95 }] }] },
    // The disco ball turns, 1
    { src: [0, 899, 53, 59], at: [72.188, 30, 2.07, 4.097], moves: [{ s: 5.6, steps: [{ at: 0, op: 0 }, { at: .125 }, { at: .25, ease: 'steps(1)' }, { at: .251, op: 0 }, { at: 1, op: 0 }] }] },
    // The disco ball turns, 2
    { src: [57, 899, 53, 59], at: [72.188, 30, 2.07, 4.097], moves: [{ s: 5.6, steps: [{ at: 0, op: 0 }, { at: .125, op: 0, ease: 'linear' }, { at: .25 }, { at: .375, ease: 'steps(1)' }, { at: .376, op: 0 }, { at: 1, op: 0 }] }] },
    // The disco ball turns, 3
    { src: [114, 899, 53, 59], at: [72.188, 30, 2.07, 4.097], moves: [{ s: 5.6, steps: [{ at: 0, op: 0 }, { at: .25, op: 0, ease: 'linear' }, { at: .375 }, { at: .5, ease: 'steps(1)' }, { at: .501, op: 0 }, { at: 1, op: 0 }] }] },
    // The disco ball turns, 4
    { src: [171, 899, 53, 59], at: [72.188, 30, 2.07, 4.097], moves: [{ s: 5.6, steps: [{ at: 0, op: 0 }, { at: .375, op: 0, ease: 'linear' }, { at: .5 }, { at: .625, ease: 'steps(1)' }, { at: .626, op: 0 }, { at: 1, op: 0 }] }] },
    // The disco ball turns, 5
    { src: [228, 899, 53, 59], at: [72.188, 30, 2.07, 4.097], moves: [{ s: 5.6, steps: [{ at: 0, op: 0 }, { at: .5, op: 0, ease: 'linear' }, { at: .625 }, { at: .75, ease: 'steps(1)' }, { at: .751, op: 0 }, { at: 1, op: 0 }] }] },
    // The disco ball turns, 6
    { src: [285, 899, 53, 59], at: [72.188, 30, 2.07, 4.097], moves: [{ s: 5.6, steps: [{ at: 0, op: 0 }, { at: .625, op: 0, ease: 'linear' }, { at: .75 }, { at: .875, ease: 'steps(1)' }, { at: .876, op: 0 }, { at: 1, op: 0 }] }] },
    // The disco ball turns, 7
    { src: [342, 899, 53, 59], at: [72.188, 30, 2.07, 4.097], moves: [{ s: 5.6, steps: [{ at: 0, op: 0 }, { at: .75, op: 0, ease: 'linear' }, { at: .875 }, { at: .999, ease: 'linear' }, { at: 1, op: 0 }] }] },
    // Lamp over the table
    { src: [910, 688, 49, 87], at: [36.953, 55.347, 1.914, 6.042], pivot: [48.98, -5.747], moves: [{ s: 4.1, back: true, steps: [{ at: 0, turn: -1 }, { at: 1, turn: 1 }] }] },
    { src: [963, 688, 49, 87], at: [41.055, 55.347, 1.914, 6.042], pivot: [50, -5.747], moves: [{ s: 4.6, back: true, late: 1.9, steps: [{ at: 0, turn: -.9 }, { at: 1, turn: .9 }] }] },
    { src: [330, 803, 48, 87], at: [45.195, 55.347, 1.875, 6.042], pivot: [48.958, -5.747], moves: [{ s: 4.3, back: true, late: 3.4, steps: [{ at: 0, turn: -1.1 }, { at: 1, turn: 1.1 }] }] },
    // Paper streamer
    { src: [120, 962, 131, 18], at: [46.367, 55.278, 5.117, 1.25], pivot: [63.359, 22.222], moves: [{ s: 5.9, back: true, late: 1, steps: [{ at: 0, sy: .97, skew: -2 }, { at: .55, sy: 1.05, skew: 1 }, { at: 1, sy: 1, skew: 2.6 }] }] },
    { src: [255, 962, 124, 18], at: [37.773, 55.278, 4.844, 1.25], pivot: [14.516, 22.222], moves: [{ s: 6.7, back: true, late: 3, steps: [{ at: 0, sy: .97, skew: -2 }, { at: .55, sy: 1.05, skew: 1 }, { at: 1, sy: 1, skew: 2.6 }] }] },
    { src: [480, 899, 195, 39], at: [45.664, 55.278, 7.617, 2.708], pivot: [51.795, 10.256], moves: [{ s: 5.2, back: true, steps: [{ at: 0, sy: .97, skew: -2 }, { at: .55, sy: 1.05, skew: 1 }, { at: 1, sy: 1, skew: 2.6 }] }] },
    { src: [679, 899, 257, 38], at: [33.477, 55.347, 10.039, 2.639], pivot: [49.805, 7.895], moves: [{ s: 6.1, back: true, late: 2.2, steps: [{ at: 0, sy: .97, skew: -2 }, { at: .55, sy: 1.05, skew: 1 }, { at: 1, sy: 1, skew: 2.6 }] }] },
    // Balloon
    { src: [749, 803, 31, 80], at: [38.945, 57.431, 1.211, 5.556], pivot: [48.387, 96.25], moves: [{ s: 5.7, back: true, steps: [{ at: 0, turn: -2, y: .05 }, { at: 1, turn: 2.4, y: -.1 }] }, { s: 9.291, back: true, steps: [{ at: 0, turn: -1 }, { at: 1, turn: 1 }] }] },
    { src: [382, 803, 31, 83], at: [35.273, 62.153, 1.211, 5.764], pivot: [48.387, 95.181], moves: [{ s: 4.9, back: true, late: 2, steps: [{ at: 0, turn: -2.2, y: .05 }, { at: 1, turn: 2.64, y: -.1 }] }, { s: 7.987, back: true, late: 4, steps: [{ at: 0, turn: -1.1 }, { at: 1, turn: 1.1 }] }] },
    { src: [983, 338, 31, 86], at: [51.094, 62.292, 1.211, 5.972], pivot: [48.387, 95.349], moves: [{ s: 5.4, back: true, late: 4, steps: [{ at: 0, turn: -2, y: .05 }, { at: 1, turn: 2.4, y: -.1 }] }, { s: 8.802, back: true, late: 8, steps: [{ at: 0, turn: -1 }, { at: 1, turn: 1 }] }] },
    // Lamps over the pool table
    { src: [0, 688, 248, 111], at: [57.852, 55.347, 9.688, 7.708], pivot: [52.016, -.901], moves: [{ s: 4.9, back: true, steps: [{ at: 0, skew: -.75 }, { at: 1, skew: .75 }] }] },
    // The gull looks round and shifts its feet
    { src: [940, 899, 25, 36], at: [25.586, 41.389, .977, 2.5], pivot: [52, 91.667], moves: [{ s: 13.7, late: 4, steps: [{ at: 0 }, { at: .2 }, { at: .23, turn: -7, sx: .94 }, { at: .41, turn: -7, sx: .94 }, { at: .435, turn: 3, sx: 1.03 }, { at: .55, turn: 3, sx: 1.03 }, { at: .58 }, { at: .8 }, { at: .812, sy: .93, sx: 1.04 }, { at: .83 }, { at: 1 }] }] },
    // The whirligig in the lavender
    { src: [442, 899, 34, 46], at: [38.75, 42.569, 1.328, 3.194], pivot: [50, 26.087], moves: [{ s: 2.9, steps: [{ at: 0 }, { at: .5, sx: -1 }, { at: 1 }] }] },
  ],
  glows: [
    { x: 32.4, y: 65.6, r: .95, color: '#d98a3c', kind: 'candle', s: 2.3 },
    { x: 54.6, y: 59.6, r: 1, color: '#d9924a', kind: 'candle', s: 3.1, late: 1 },
    { x: 21.3, y: 60.6, r: 1.2, color: '#d98f48', kind: 'candle', s: 2.7, late: .6 },
    { x: 77.5, y: 60.6, r: 1.2, color: '#d98f48', kind: 'candle', s: 3.3, late: 1.7 },
    { x: 60.1, y: 38.3, r: 1, color: '#4a56a8', kind: 'bulb', s: 3.7 },
    { x: 64.4, y: 38.4, r: 1.1, color: '#2f7fae', kind: 'bulb', s: 4.6, late: 1.2 },
    { x: 68.5, y: 38.2, r: 1.1, color: '#a04a86', kind: 'bulb', s: 3.2, late: 2.1 },
  ],
};
