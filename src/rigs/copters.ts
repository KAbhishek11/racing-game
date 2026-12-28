import type { Rig } from '../vehicles';

const ink = '#1a1a1f', cream = '#efe7d2';
/** Exhausts of the helicopters and the colours of their blades, see Rig. The blades as in tools/blender/vehicles/copters.py. */
export const RIGS: Record<string, Rig> = {
  bumble: { flame: [.25, .78, .86, .34], blades: [[[.62, ink], [.74, '#ffbe00'], [.86, ink], [1, '#ffbe00']], [[.55, ink], [.8, '#ffbe00'], [1, ink]]] },
  redladder: { flame: [.24, .95, .78, .46], blades: [[[.7, cream], [.8, '#e2280f'], [.9, cream], [1, '#e2280f']], [[.7, cream], [.86, '#e2280f'], [1, cream]]] },
  minnow: { flame: [.15, .75, .57, .32], blades: [[[.66, '#0f62cc'], [.82, '#eef2ee'], [1, '#0f62cc']], [[.75, '#eef2ee'], [1, '#f58a5a']]] },
  dragonfly: { flame: [.18, .74, .5, .32], blades: [[[.78, '#0d4a2a'], [.9, '#b9e64a'], [1, '#0d4a2a']], [[.7, '#0d4a2a'], [1, '#b9e64a']]] },
  doublewhisk: { flame: [.31, .82, 1.63, .42], blades: [[[.36, '#9a6232'], [.86, '#f26a10'], [1, cream]], [[1, cream]]] },
  gumdrop: { flame: [0, .84, 1.0, .42], blades: [[[.3, '#f7f1ee'], [.42, '#f01a7c'], [.54, '#f7f1ee'], [.66, '#f01a7c'], [.78, '#f7f1ee'], [1, '#f01a7c']], [[1, '#ff8fc0']]] },
  nightshift: { flame: [.36, .47, 1.02, .55], blades: [[[.8, '#7d4dff'], [.9, '#2a1c5c'], [1, '#f4d978']], [[.8, '#2a1c5c'], [1, '#f4d978']]] },
  clockwork: { flame: [.36, .6, .96, .32], blades: [[[.12, '#8a5a22'], [.72, cream], [.84, '#b8341f'], [1, cream]], [[.72, cream], [1, '#b8341f']]] },
};
