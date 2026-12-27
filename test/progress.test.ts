import { beforeEach, describe, expect, it, vi } from 'vitest';

/** A fresh copy of the rules over a made-up save. */
async function game(save: Record<string, number | string> = {}) {
  vi.resetModules(); const m = new Map(Object.entries(save).map(([k, v]) => [/^(place|best|seen)/.test(k) ? k : `place:${k}`, String(v)]));
  vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } });
  const p = await import('../src/progress'), { RACES } = await import('../src/races'), at = (id: string) => RACES.findIndex(r => r.id === id);
  return { ...p, RACES, at, open: () => RACES.filter((_, i) => p.raceOpen(i)).map(r => r.id), finish: (id: string, place: number) => p.record(RACES[at(id)], 60, place) };
}
beforeEach(() => vi.unstubAllGlobals());

describe('opening rooms and houses', () => {
  it('starts with one room and says what opens the others', async () => {
    const g = await game(); expect(g.open()).toEqual(['dining']); expect(g.nextRace()).toBe(0); expect(g.played()).toBe(false);
    expect(g.raceNeeds(g.at('kitchen'))).toEqual([{ kind: 'race', race: g.at('living') }, { kind: 'race', race: g.at('bedroom') }]);
  });
  it('opens two rooms at once, then the final when both are won', async () => {
    const g = await game(); g.finish('dining', 4); expect(g.open()).toEqual(['dining']);
    g.finish('dining', 3); expect(g.open()).toEqual(['dining', 'living', 'bedroom']); expect(g.freshRaces(0)).toEqual([1, 2]); g.sawRace(1); expect(g.freshRaces(0)).toEqual([2]);
    g.finish('bedroom', 1); expect(g.open()).not.toContain('kitchen'); g.finish('living', 2); expect(g.open()).toContain('kitchen');
  });
  it('opens the next house for any cup in the final', async () => {
    const g = await game({ dining: 3, living: 3, bedroom: 3 }); expect(g.houseNeeds(1)).toEqual([{ kind: 'race', race: g.at('kitchen') }]); g.finish('kitchen', 4); expect(g.houseOpen(1)).toBe(false);
    g.finish('kitchen', 3); expect(g.houseCups(0)).toEqual({ list: [1, 1, 1, 1], cups: 4, gold: 0, of: 4 }); expect(g.houseState(0)).toBe('done'); expect(g.houseOpen(1)).toBe(true); expect(g.open()).toContain('sewing'); expect(g.houseOpen(2)).toBe(false);
    expect(g.freshHouse(1)).toBe(true); g.sawHouse(1); expect(g.freshHouse(1)).toBe(false);
  });
  it('opens no house after the last one', async () => {
    const g = await game(); for (const r of g.RACES) g.finish(r.id, 1); expect(g.houseOpen(2)).toBe(true); expect(g.houseOpen(3)).toBe(false); expect(g.houseState(2)).toBe('gold');
  });
  it('never takes a room away from an older save', async () => {
    const g = await game({ sewing: 5 }); expect(g.houseOpen(1)).toBe(true); expect(g.open()).toContain('sewing');
    const old = await game({ best0: '80' }); expect(old.open()).toEqual(['dining', 'living', 'bedroom']); expect(old.cup(0)).toBe(1);
  });
  it('keeps the best finish, and always has a race to offer', async () => {
    const g = await game({ dining: 1 }); g.finish('dining', 4); expect(g.cup(0)).toBe(3);
    const all = await game(Object.fromEntries(g.RACES.map(r => [r.id, r.id === 'pool' ? 2 : 1]))); expect(all.nextRace()).toBe(all.at('pool')); expect(all.houseState(0)).toBe('gold'); expect(all.houseState(2)).toBe('done');
  });
  it('can always be finished: every room and house opens by coming first', async () => {
    const g = await game(); for (let n = 0; n < 12; n++) { const i = g.nextRace(); expect(g.won(i)).toBe(false); g.finish(g.RACES[i].id, 1); } expect(g.open()).toHaveLength(12); expect([0, 1, 2].map(g.houseState)).toEqual(['gold', 'gold', 'gold']);
  });
});
