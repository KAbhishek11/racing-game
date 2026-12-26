import type { Rig } from '../vehicles';
export const RIGS: Record<string, Rig> = {
  kingfisher: { flame: [.47, .2, 1.5, 1.05], tip: [2.45, .17, 1.45] },
  hotpepper: { flame: [.82, .1, 1.46, 1.55], tip: [2.36, -.25, 1.15] },
  moonliner: { flame: [.25, .06, 1.8, 1.1], more: [[0, .43, 1.8, 1.1]], tip: [2.05, .13, 1.4] },
};
