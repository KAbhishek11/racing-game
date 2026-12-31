import { street } from './street';
import type { Place, Pt, Spot } from './types';

type Box = [left: number, top: number, width: number, height: number];
/** The wheels of the van, public/map/street_van_wheel*.webp: pictures for a fifth of a turn, after which a wheel with five spokes looks the same again, and its radius in metres. */
export const STEPS = 8, RADIUS = .365;
/** The shut van as it can drive about, public/map/street_van_shut.webp. In hundredths of the picture. Written down from tools/blender/van_drive.py. `body`: its left and right edge; `stand`: the middle of it, on the axles; `road`: where it is seen further along the road, metre by metre, and how big; `wheels`: the front one and the rear one. */
export const VAN_DRIVE: Record<'wide' | 'tall', { body: Pt; stand: Pt; road: [x: number, y: number, size: number][]; wheels: Box[] }> = {
  wide: { body: [74.29, 86.26], stand: [80.2, 64.1], road: [[0, 0, 1], [2.26, 0.18, 1], [4.53, 0.35, 1.01], [6.82, 0.53, 1.01], [9.13, 0.71, 1.01], [11.45, 0.89, 1.02], [13.79, 1.07, 1.02], [16.15, 1.25, 1.03], [18.52, 1.44, 1.03]],
    wheels: [[82.89, 62.47, 1.97, 3.36], [75.64, 61.91, 1.92, 3.32]] },
  tall: { body: [63.59, 97.5], stand: [82.9, 87], road: [[0, 0, 1], [5.66, -0.68, 0.99], [11.23, -1.35, 0.98], [16.71, -2.01, 0.98], [22.09, -2.66, 0.97], [27.4, -3.3, 0.96], [32.61, -3.93, 0.95], [37.75, -4.55, 0.94], [42.8, -5.16, 0.94]],
    wheels: [[89.82, 84.35, 4.78, 3.06], [71.31, 86.6, 5.04, 3.15]] } };

/** Where the crown of the little tree lies that stands before the van, public/map/street_van_front.webp. */
export const TREE: Box = [76, 60, 20, 9];

/** The street while the van is not in its place: the outlines of the houses it stands before are whole. */
const but = (spots: Spot[], i: number, s: Partial<Spot>) => spots.map((q, k) => k === i ? { ...q, ...s } : q);
export const empty: Place = { ...street,
  wide: { ...street.wide, spots: but(street.wide.spots, 2, {
    area: [[69.4, 16.7], [76.6, 16], [77.6, 16.4], [79.2, 19.2], [85, 25.3], [85.9, 27.1], [86.1, 29], [85.6, 34.9], [85.9, 41.9], [86.6, 45.3], [86.6, 50.3], [88.4, 53.5], [88.8, 55.3], [88.6, 58.6], [88, 60.6], [87, 62.2], [82.4, 63.6], [78.5, 63.9], [76.4, 62.8], [74.4, 64.3], [70.2, 65], [67.6, 63.7], [66.1, 60.7], [63.7, 58.9], [62.3, 53.9], [62.1, 47.4], [60.8, 41.4], [61.1, 39.2], [62.7, 37.4], [62.7, 32.8], [61.8, 29.6], [62.3, 24.9]],
    edge: [[76.5, 21.5], [76.6, 22.4], [77, 23.1], [83.1, 29.4], [83.1, 30.4], [82.7, 31.5], [82.7, 38.1], [83, 38.9], [82.7, 40.7], [82.7, 44.6], [83, 45.3], [83.7, 45.6], [83.6, 52.6], [84.1, 53.8], [83.3, 57.1], [82.7, 57.4], [82.2, 58.3], [80.6, 58.2], [79.2, 58.8], [78.1, 56.9], [77.8, 56.8], [75.2, 57.1], [74.7, 57.6], [74.6, 58.5], [74.2, 59], [73, 57.6], [72.2, 58.6], [72.1, 59.4], [70.8, 60], [68.9, 58.9], [68.9, 58.2], [68.5, 57.4], [63.4, 52.1], [63.4, 42.6], [63.6, 42.5], [65, 43.9], [65.4, 43.8], [65.7, 43.1], [65.7, 29.9], [65.4, 29.2], [64.8, 28.9], [64.7, 28.2], [70.8, 21.5], [75.3, 22.4], [75.6, 22.2], [76.1, 21.1]] }) },
  tall: { ...street.tall, spots: but(street.tall.spots, 0, {
    area: [[41.9, 43.6], [42.6, 45.5], [45.6, 47], [46.5, 52.4], [49, 55.9], [52.1, 57.2], [58.9, 58.4], [66.7, 62.6], [66.8, 64.9], [64.7, 66.5], [64.9, 70.5], [68.3, 72.7], [68.5, 75.1], [66.2, 76.5], [54.9, 78.2], [50.1, 78.2], [48.1, 79.4], [39.7, 80.3], [34.7, 79.8], [30.4, 80.5], [29.3, 81.4], [26.8, 82.2], [20.8, 83], [18.1, 82.9], [16.4, 82.3], [13.9, 79.8], [12.8, 76.5], [7.4, 71.2], [6.7, 68.8], [6.8, 58.5], [4.6, 57.2], [4.3, 54.4], [8.2, 49.6], [11.4, 48], [11.8, 46.2], [13.9, 45.1], [18.8, 44.1], [22.6, 44.1], [25.4, 44.9], [26.9, 46.5], [28.1, 46.5], [28.3, 44.1], [29.4, 43.2], [32.8, 42], [38.3, 41.8]] }) } };
