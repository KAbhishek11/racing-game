import type { Make } from './index';
import { freezer } from './van_freezer';
import { cab, counter } from './van_warm';

/** The ice-cream van: rime and a wisp of cold on the sunny counter, the deep freezer, and dust in the sun and a damp windscreen in the cab. */
export const VAN: Record<string, Make> = { counter, freezer, cab };
