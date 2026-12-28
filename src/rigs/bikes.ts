import type { Rig } from '../vehicles';

/** Exhausts of the bikes, see Rig. The ends of the pipes, as tools/blender/vehicles/bikes.py prints them. */
export const RIGS: Record<string, Rig> = {
  mudhopper: { flame: [.19, 1, 1.23, .42] },
  doubleshot: { flame: [.28, .47, 1.28, .42] },
  milkround: { flame: [.23, .38, 1.31, .32] },
  pinkbolt: { flame: [.275, .51, .71, .5] },
  parcelpost: { flame: [.25, .43, 1.2, .34] },
  longweekend: { flame: [.28, .45, 1.45, .36] },
  redseventy: { flame: [.29, .55, 1.32, .5] },
  starroller: { flame: [0, 1.01, 1.5, .8] },
};
