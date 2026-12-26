import type { Rig } from '../vehicles';
/** Paper planes have no exhaust, only the thin air trails at the rear corners of the wings. */
export const RIGS: Record<string, Rig> = {
  newsflyer: { tip: [1.69, .09, 1.56] }, giftwrap: { tip: [1.73, .67, .63] }, tuneglider: { tip: [1.82, .52, .01] },
  blueprint: { tip: [.9, .44, 1.98] }, swallow: { tip: [1.89, .17, 1.47] }, goldfoil: { tip: [1.33, .64, 2] },
};
