import { Layout, OUTSIDE, cyl, gate, hoops } from '../layout';
import { Path, PathDef } from '../path';
import type { Mover } from '../racers';
export { GARAGE_ART as ART } from './garage_art'; // the calendar, the labels and the tool board in the garage
import { CHIMNEYS, SEA, SKY, SUNS, TOWN } from './_town';

/** One lap: out of the garage, along the street, up past Grandma's tower and over her ridge, down and down to the stilts of the Beach House, low over the water, once round the lighthouse, home behind the houses, past the family's chimney, and round and down into the garage from the garden. */
export const ROOFTOPS: PathDef = {
  halfWidth: 5,
  points: [
    [-625, 38, -52], [-625, 38.5, 5], [-622, 40, 68], [-602, 46, 132], [-554, 56, 192], [-486, 64, 233], [-404, 74, 243], [-330, 98, 238], [-272, 124, 218], [-230, 155, 182], [-199, 191, 128], [-164, 235, 64],
    [-131, 278, 0], [-98, 315, -56], [-52, 337, -80], [5, 343, -76], [70, 330, -62], [140, 296, -36], [215, 248, -8], [300, 196, 14], [390, 146, 26], [480, 96, 30], [570, 52, 32], [660, 29, 34],
    [790, 27, 34], [920, 25, 36], [1005, 21, 44], [1080, 19, 54], [1155, 19, 68], [1230, 22, 76], [1300, 29, 60], [1355, 40, 10], [1387, 54, -62], [1406, 70, -144], [1410, 86, -226], [1390, 101, -300],
    [1335, 114, -341], [1262, 123, -336], [1186, 129, -300], [1108, 133, -256], [1028, 136, -218], [940, 138, -198], [850, 136, -194], [760, 128, -196], [694, 112, -196], [634, 96, -178], [584, 80, -136], [538, 65, -86],
    [478, 51, -36], [405, 41, 14], [325, 35, 50], [265, 33, 66], [205, 33, 71], [130, 38, 76], [40, 46, 77], [-50, 52, 76], [-130, 58, 64], [-205, 62, 34], [-275, 62, -14], [-340, 60, -70],
    [-405, 56, -128], [-468, 51, -184], [-528, 45, -224], [-584, 38, -226], [-616, 34, -190], [-625, 33, -144], [-625, 36, -98],
  ],
};
/** The hoops: x, y, z, radius, and how it sways. */
const HOOPS: Parameters<typeof hoops>[1] = [
  /* street */ [-615, 42, 104, 8.5], [-536, 59, 206, 8.5], [-410, 74, 244, 8.5], [-298, 112, 228, 8.5], /* tower and ridge */ [-206, 182, 142, 8.5], [-150, 253, 38, 8.2], [-93, 318, -62, 8.2], [5, 343, -76, 8.2],
  /* down */ [122, 306, -44, 8.5], [246, 229, 4, 8.5], [370, 160, 23, 8.5], [494, 90, 31, 8.5], [628, 38, 33, 8], /* under the deck, over the sand */ [762, 27, 34, 8], [892, 25, 35, 8], [1018, 21, 49, 8.5],
  /* sea, round the lighthouse */ [1152, 20.5, 67, 8.5], [1285, 28, 65, 8.5], [1374, 48.5, -29, 8.5], [1407, 73, -158, 8.5], [1396, 99, -286, 8.5], [1284, 121, -339, 8.5], [1159, 131, -284, 8.5], [1040, 136, -222, 8.5], /* behind the Beach House and round the oak */ [907, 137, -195, 8.5], [770, 130, -196, 8.5], [650, 101, -185, 8.5], [555, 71, -104, 8.5], [445, 46, -12, 8.2],
  /* through the roses, along Grandma's front */ [322, 34, 54, 8], [205, 33, 71, 7.5], [78, 43, 77, 8], [-54, 52, 76, 8], [-184, 61, 42, 8.5], [-292, 62, -29, 8.5], [-394, 57, -118, 8.5], [-490, 49, -200, 8.5], [-594, 37, -220, 8.5], /* in by the back door */ [-625, 35.5, -106, 8],
];
/** Child's kites, let up from the gardens, and the way they wander. */
export const KITES = [{ from: [318, 176, -30], to: [352, 150, 84], foot: [330, 0, 150], time: 17 }, { from: [-352, 118, 296], to: [-318, 134, 352], foot: [-395, 0, 420], time: 15 }] as const;

/** A play tent on the lawn between the houses: canvas over four poles. */
export const TENT = { x: 418, z: 78, r: 26, h: 62 };

export function layout(): Layout {
  const path = new Path(ROOFTOPS), g = (x: number, y: number, z: number, off: [number, number], face?: [number, number]) => gate(path, x, y, z, 5, { gold: off, face }), c = CHIMNEYS[1];
  const gates = [...hoops(path, HOOPS), g(62, 332, -63, [-20, 12]), g(836, 26, 34, [19, -7]), g(1062, 19, 48, [17, -5]), g(-120, 57, 66, [16, 14])].sort((a, b) => a.s - b.s);
  return { id: 'rooftops', sun: SUNS.afternoon, windows: [OUTSIDE], open: { haze: '#f2cda6', clear: 500, far: 4200 },
    airs: CHIMNEYS.map(q => ({ kind: 'smoke' as const, at: [q.x, q.y, q.z] as [number, number, number], size: [40, 120] as [number, number], drift: [-4, 12, -5] as [number, number, number], color: '#f3e4d6', much: .6 })), world: {
    kind: 'plane', path, laps: 1, colliders: [...TOWN, ...[0, 1, 2, 3].map(i => cyl(TENT.x, TENT.z, TENT.r * (1.05 - i * .27), TENT.h * i / 4, TENT.h * (i + 1) / 4))], gates, bounds: SKY,
    movers: [
      ...KITES.map((k, i): Mover => ({ id: `kite${i + 1}`, r: 9, h: 26, tip: [0, -13, 0], phase: i * .4, move: { k: 'slide', by: 'air', a: [...k.from], b: [...k.to], wide: 7, time: k.time } })),
      { id: 'gull', r: 12, h: 8, tip: [0, -4, 0], move: { k: 'circle', at: [1075, 66, -45], r: 52, time: 14, fly: true } },
      { id: 'gull', r: 12, h: 8, tip: [0, -4, 0], phase: .3, move: { k: 'circle', at: [960, 190, -150], r: 70, time: -16, fly: true } },
      { id: 'gull', r: 12, h: 8, tip: [0, -4, 0], phase: .7, move: { k: 'circle', at: [1330, 130, 60], r: 90, time: 19, fly: true } },
      { id: 'sailer', r: 18, h: 150, move: { k: 'slide', by: 'motor', a: [1286, SEA, 10], b: [1268, SEA, -130], time: 46, face: true, rest: .2 } },
    ],
    winds: [{ min: [c.x - 22, c.y, c.z - 22], max: [c.x + 22, c.y + 80, c.z + 22], push: [0, 10, 0] }],
  } };
}
