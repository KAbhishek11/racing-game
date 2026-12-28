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
  it('opens three rooms at once, then the final when the two that lead to it are won', async () => {
    const g = await game(); g.finish('dining', 4); expect(g.open()).toEqual(['dining']);
    g.finish('dining', 3); expect(g.open()).toEqual(['dining', 'living', 'bedroom', 'garage']); expect(g.freshRaces(0)).toEqual([1, 2, 3]); g.sawRace(1); expect(g.freshRaces(0)).toEqual([2, 3]);
    g.finish('bedroom', 1); expect(g.open()).not.toContain('kitchen'); g.finish('living', 2); expect(g.open()).toContain('kitchen');
  });
  it('opens the next house for any cup in the final', async () => {
    const g = await game({ dining: 3, living: 3, bedroom: 3 }); expect(g.houseNeeds(1)).toEqual([{ kind: 'race', race: g.at('kitchen') }]); g.finish('kitchen', 4); expect(g.houseOpen(1)).toBe(false);
    g.finish('kitchen', 3); expect(g.houseCups(0)).toEqual({ list: [1, 1, 1, 0, 1], cups: 4, gold: 0, of: 5 }); expect(g.houseState(0)).toBe('open'); expect(g.houseOpen(1)).toBe(true); expect(g.open()).toContain('sewing'); expect(g.houseOpen(2)).toBe(false);
    expect(g.freshHouse(1)).toBe(true); g.sawHouse(1); expect(g.freshHouse(1)).toBe(false);
    g.finish('garage', 3); expect(g.houseState(0)).toBe('done');
  });
  it('has five rooms in the first two houses, four in the last, and one kind of race each for bikes and helicopters', async () => {
    const g = await game(); expect(g.RACES).toHaveLength(14); expect([0, 1, 2].map(h => g.racesIn(h).length)).toEqual([5, 5, 4]); expect([0, 1, 2].map(h => g.RACES[g.finalOf(h)].id)).toEqual(['kitchen', 'garden', 'final']);
    expect(g.RACES.filter(r => r.kind === 'bike').map(r => r.id)).toEqual(['garage']); expect(g.RACES.filter(r => r.kind === 'copter').map(r => r.id)).toEqual(['tower']);
  });
  it('gives a finished save from before the bikes and helicopters two new rooms and takes nothing away', async () => {
    const before = ['dining', 'living', 'bedroom', 'kitchen', 'sewing', 'attic', 'stairs', 'garden', 'pool', 'balcony', 'games', 'final'], g = await game(Object.fromEntries(before.map(id => [id, 1])));
    expect(g.open()).toHaveLength(14); expect([0, 1, 2].map(g.houseState)).toEqual(['open', 'open', 'gold']); expect(g.freshRaces(0)).toEqual([g.at('garage')]); expect(g.freshRaces(1)).toEqual([g.at('tower')]); expect(g.freshHouse(1)).toBe(false);
    expect(g.houseCups(0)).toMatchObject({ cups: 4, gold: 4, of: 5 }); expect(g.nextRace()).toBe(g.at('garage')); g.finish('garage', 1); g.finish('tower', 1); expect([0, 1, 2].map(g.houseState)).toEqual(['gold', 'gold', 'gold']);
  });
  it('lets the whole game be won without the extra rooms, and offers them until they have been tried', async () => {
    const g = await game({ dining: 1, living: 1, bedroom: 1 }); expect(g.nextRace()).toBe(g.at('garage')); g.finish('garage', 5); expect(g.nextRace()).toBe(g.at('kitchen')); g.finish('kitchen', 1); expect(g.nextRace()).toBe(g.at('sewing'));
    for (const id of ['sewing', 'attic', 'stairs', 'garden', 'pool', 'balcony', 'games', 'final']) { expect(g.raceOpen(g.at(id)), id).toBe(true); g.finish(id, 2); } expect(g.place(g.RACES[g.at('tower')])).toBe(0); expect(g.nextRace()).toBe(g.at('tower'));
  });
  it('opens no house after the last one', async () => {
    const g = await game(); for (const r of g.RACES) g.finish(r.id, 1); expect(g.houseOpen(2)).toBe(true); expect(g.houseOpen(3)).toBe(false); expect(g.houseState(2)).toBe('gold');
  });
  it('never takes a room away from an older save', async () => {
    const g = await game({ sewing: 5 }); expect(g.houseOpen(1)).toBe(true); expect(g.open()).toContain('sewing');
    const old = await game({ best0: '80' }); expect(old.open()).toEqual(['dining', 'living', 'bedroom', 'garage']); expect(old.cup(0)).toBe(1);
  });
  it('keeps the best finish, and always has a race to offer', async () => {
    const g = await game({ dining: 1 }); g.finish('dining', 4); expect(g.cup(0)).toBe(3);
    const all = await game(Object.fromEntries(g.RACES.map(r => [r.id, r.id === 'pool' ? 2 : 1]))); expect(all.nextRace()).toBe(all.at('pool')); expect(all.houseState(0)).toBe('gold'); expect(all.houseState(2)).toBe('done');
  });
  it('can always be finished: every room and house opens by coming first', async () => {
    const g = await game(); for (let n = 0; n < 14; n++) { const i = g.nextRace(); expect(g.won(i)).toBe(false); g.finish(g.RACES[i].id, 1); } expect(g.open()).toHaveLength(14); expect([0, 1, 2].map(g.houseState)).toEqual(['gold', 'gold', 'gold']);
  });
});
