import type { Place } from './types';

/** Inside the ice cream van, one wall taken away: the counter, the freezer, the cab. The numbers go with the picture, from tools/blender/dollhouse_van.py. */
export const van: Place = { id: 'van',
  wide: { w: 2560, h: 1440, spots: [
    { area: [[21.75, 53.98], [64.35, 45.65], [66.96, 57.56], [22.75, 68.67]], label: [45.78, 66.52] },
    { area: [[25.09, 22.57], [46.61, 18.44], [47.5, 25.17], [49.93, 41.14], [26.96, 46.27]], label: [38.37, 45.63] },
    { area: [[59.21, 15.85], [68.86, 14.01], [74.06, 24.54], [81.88, 50.44], [80.7, 52.04], [67.5, 56.1]], label: [74.3, 55.64] }] },
  tall: { w: 1080, h: 1920, spots: [
    { area: [[67.19, 33.69], [83.14, 34.24], [82.4, 74.71], [62.71, 73.85]], label: [72.57, 73.67] },
    { area: [[23.31, 42.91], [46.63, 44.06], [41.53, 66.48], [15.18, 65.38]], label: [28.19, 65.35] },
    { area: [[33.62, 15.56], [80.57, 17], [82.6, 33.45], [27.69, 31.57]], label: [55.07, 32.33] }] } };
