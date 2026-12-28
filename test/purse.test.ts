import { beforeEach, describe, expect, it, vi } from 'vitest';

/** A fresh visit over a made-up save. `disk` says how the browser's memory behaves. */
async function visit(save: Record<string, string> = {}, disk: 'works' | 'full' | 'forbidden' = 'works', keep = new Map(Object.entries(save))) {
  vi.resetModules(); vi.unstubAllGlobals();
  if (disk === 'forbidden') Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('SecurityError'); } });
  else vi.stubGlobal('localStorage', { getItem: (k: string) => keep.get(k) ?? null, setItem: (k: string, v: string) => { if (disk === 'full') throw new Error('QuotaExceededError'); keep.set(k, v); } });
  const p = await import('../src/purse'), g = await import('../src/progress'), { RACES } = await import('../src/races'), { SPECS, spec } = await import('../src/specs');
  return { ...p, ...g, RACES, SPECS, spec, keep, again: () => visit({}, disk, keep), finish: (id: string, at: number) => { const r = RACES.find(x => x.id === id)!; g.record(r, 60, at); return p.earn(p.prize(at)); } };
}
beforeEach(() => { delete (globalThis as { localStorage?: unknown }).localStorage; });

describe('the purse', () => {
  it('is empty on a first visit, with the starters there and everything else shut', async () => {
    const g = await visit(); expect(g.purse()).toBe(0); expect(g.SPECS.filter(g.owns)).toEqual(g.SPECS.filter(s => !s.price)); expect(g.nextGoal('car')!.id).toBe('mudpup'); expect(g.nextGoal()!.price).toBe(Math.min(...g.SPECS.filter(s => s.price).map(s => s.price)));
  });
  it('pays an older save for the rooms already won, once', async () => {
    const g = await visit({ 'place:dining': '1', 'place:living': '2', 'place:bedroom': '3', 'place:kitchen': '4' }); expect(g.purse()).toBe(19); expect(g.purse()).toBe(19);
    expect(g.finish('kitchen', 1)).toBe(29); const later = await g.again(); expect(later.purse()).toBe(29); expect(later.finish('dining', 1)).toBe(39);
  });
  it('does not pay the first race of an older save twice, even if nobody looked in the purse before', async () => { const g = await visit({ 'place:dining': '2' }); expect(g.finish('living', 1)).toBe(16); });
  it('pays the oldest saves too', async () => { const g = await visit({ best0: '80' }); expect(g.purse()).toBe(3); });
  it('survives nonsense in the save', async () => {
    for (const bad of ['', 'abc', 'null', '{}', '"12"', '1e999', '[3]']) { const g = await visit({ purse: bad, own: bad, driven: bad }); expect(g.purse(), bad).toBe(0); expect(g.earn(5), bad).toBe(5); expect(g.owns(g.spec('mudpup'))).toBe(false); expect(g.driven('car')).toBeUndefined(); g.drove(g.spec('gumbrick')); expect(g.driven('car')!.id, bad).toBe('gumbrick'); }
    const g = await visit({ purse: '-7' }); expect(g.purse()).toBe(0); for (const n of [NaN, -5, Infinity]) expect(g.earn(n)).toBe(0); expect((await visit({ purse: '12.8' })).purse()).toBe(12);
  });
  it('sells for the price, once, and never on credit', async () => {
    const g = await visit({ purse: '34' }), pup = g.spec('mudpup'), tin = g.spec('tinrocket'); expect(g.canBuy(pup)).toBe(true); expect(g.buy(pup)).toBe(true); expect(g.purse()).toBe(34 - pup.price); expect(g.owns(pup)).toBe(true); expect(g.nextGoal('car')).toBe(tin);
    expect(g.buy(pup)).toBe(false); expect(g.canBuy(tin)).toBe(false); expect(g.buy(tin)).toBe(false); expect(g.owns(tin)).toBe(false); expect(g.purse()).toBe(34 - pup.price); expect(g.buy(g.spec('gumbrick'))).toBe(false);
    const later = await g.again(); expect(later.owns(later.spec('mudpup'))).toBe(true); expect(later.purse()).toBe(34 - pup.price);
  });
  it('can unlock everything, down to the last star', async () => {
    const all = (await visit()).SPECS.reduce((n, s) => n + s.price, 0), g = await visit({ purse: String(all) }); for (let s = g.nextGoal(); s; s = g.nextGoal()) expect(g.buy(s)).toBe(true); expect(g.purse()).toBe(0); expect(g.SPECS.every(g.owns)).toBe(true);
  });
  it('remembers the vehicle last driven of each kind, unless it is locked', async () => {
    const g = await visit(); expect(g.driven('plane')).toBeUndefined(); g.drove(g.spec('longnose')); g.drove(g.spec('looper')); expect([g.driven('car'), g.driven('plane')!.id, g.driven('paper')!.id]).toEqual([undefined, 'longnose', 'looper']); expect((await g.again()).driven('plane')!.id).toBe('longnose');
    g.drove(g.spec('puddle')); expect(g.driven('plane')).toBeUndefined();
  });
  it('never shuts a door by spending', async () => {
    const g = await visit(Object.fromEntries(['dining', 'living', 'bedroom', 'garage', 'kitchen'].map(id => [`place:${id}`, '1']))), open = () => g.RACES.map((_, i) => g.raceOpen(i)), was = open(); expect(g.houseOpen(1)).toBe(true); expect(g.houseState(0)).toBe('gold');
    while (g.nextGoal() && g.buy(g.nextGoal()!)); expect(g.purse()).toBeLessThan(20); expect(open()).toEqual(was); expect(g.houseOpen(1)).toBe(true); expect(g.houseState(0)).toBe('gold');
  });
  it.each(['full', 'forbidden'] as const)('keeps everything for the visit when the browser’s memory is %s', async disk => {
    const g = await visit({}, disk); expect(g.purse()).toBe(0); g.finish('dining', 1); g.finish('living', 1); expect(g.purse()).toBe(20); expect(g.buy(g.spec('mudpup'))).toBe(true); expect(g.owns(g.spec('mudpup'))).toBe(true); expect(g.purse()).toBe(0); g.drove(g.spec('mudpup')); expect(g.driven('car')!.id).toBe('mudpup'); expect(g.place(g.RACES[0])).toBe(1);
  });
  it('gives something for the top 3 only, and more for a better place', async () => { const { prize } = await visit(); expect([1, 2, 3, 4, 5, 0].map(prize)).toEqual([10, 6, 3, 0, 0, 0]); });
});
