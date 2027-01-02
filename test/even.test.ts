import { describe, expect, it } from 'vitest';
import { drive, fly } from '../src/bot';
import { makeFriends } from '../src/field';
import { PlayerPlane } from '../src/plane';
import { RACES } from '../src/races';
import type { World } from '../src/racers';
import { vehiclesFor } from '../src/specs';

const DT = 1 / 60, worldOf = async (id: string) => (await RACES.find(r => r.id === id)!.load()).layout().world;
/** Seconds round a race for each vehicle of its kind, as it is with friends, driven by the same hand. */
function times(w: World) {
  return vehiclesFor(w.kind).map(s => { const { player: p } = makeFriends([s], [0], w); let t = 0; while (!p.finish && t < 400) p.update(DT, t += DT, p instanceof PlayerPlane ? fly(p) : drive(p)); return p.finish; });
}
describe('with friends no vehicle is better than another', () => {
  for (const id of ['dining', 'kitchen', 'garage', 'freezer', 'living', 'bedroom', 'tower']) it(id, async () => {
    const w = await worldOf(id), all = vehiclesFor(w.kind).map(s => makeFriends([s], [0], w).player), l = times(w); for (const p of all) expect(p.tune).toEqual(all[0].tune); expect(all.map(p => p.spec.id)).toEqual(vehiclesFor(w.kind).map(s => s.id));
    expect(Math.min(...l)).toBeGreaterThan(20); expect(Math.max(...l) / Math.min(...l)).toBeLessThan(1.001);
  });
});
