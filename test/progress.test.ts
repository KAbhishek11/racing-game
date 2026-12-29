import { beforeEach, describe, expect, it, vi } from 'vitest';

/** A fresh copy of the rules over a made-up save, with the van and the sky given to players or still being built (`bonus`), and with an address behind the page's own. */
async function game(save: Record<string, number | string> = {}, bonus = true, query = '') {
  vi.resetModules(); vi.doMock('../src/races', async real => ({ ...await real<typeof import('../src/races')>(), BONUS: bonus })); if (query) vi.stubGlobal('location', { search: query }); const m = new Map(Object.entries(save).map(([k, v]) => [/^(place|best|seen)/.test(k) ? k : `place:${k}`, String(v)]));
  vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } });
  const p = await import('../src/progress'), { RACES } = await import('../src/races'), at = (id: string) => RACES.findIndex(r => r.id === id);
  return { ...p, RACES, at, open: () => RACES.filter((_, i) => p.raceOpen(i)).map(r => r.id), finish: (id: string, place: number) => p.record(RACES[at(id)], 60, place) };
}
beforeEach(() => vi.unstubAllGlobals());
const HOME = ['dining', 'living', 'bedroom', 'garage', 'kitchen', 'sewing', 'attic', 'stairs', 'tower', 'garden', 'pool', 'balcony', 'games', 'final'], AIR = ['rooftops', 'airmail', 'lighthouse'], ICE = ['counter', 'freezer', 'cab'];
const all = (ids: string[], at = 1) => Object.fromEntries(ids.map(id => [id, at]));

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
  it('has five rooms in the first two houses, four in the last, three races each in the van and in the sky, and a race for bikes and helicopters in both', async () => {
    const g = await game(); expect(g.RACES).toHaveLength(20); expect(g.RACES.filter(r => r.house < 3).map(r => r.id)).toEqual(HOME); expect([0, 1, 2].map(h => g.racesIn(h).length)).toEqual([5, 5, 4]); expect([0, 1, 2].map(h => g.RACES[g.finalOf(h)].id)).toEqual(['kitchen', 'garden', 'final']);
    expect(g.RACES.filter(r => r.kind === 'bike').map(r => r.id)).toEqual(['garage', 'freezer']); expect(g.RACES.filter(r => r.kind === 'copter').map(r => r.id)).toEqual(['tower', 'lighthouse']);
    expect([3, 4].map(h => g.racesIn(h).map(i => g.RACES[i].id))).toEqual([ICE, AIR]); expect(g.racesIn(3).every(i => ['car', 'bike'].includes(g.RACES[i].kind))).toBe(true); expect(g.racesIn(4).some(i => ['car', 'bike'].includes(g.RACES[i].kind))).toBe(false);
  });
  it('gives a finished save from before the bikes and helicopters two new rooms and takes nothing away', async () => {
    const before = ['dining', 'living', 'bedroom', 'kitchen', 'sewing', 'attic', 'stairs', 'garden', 'pool', 'balcony', 'games', 'final'], g = await game(Object.fromEntries(before.map(id => [id, 1])));
    expect(g.open()).toEqual([...HOME, ...AIR]); expect([0, 1, 2].map(g.houseState)).toEqual(['open', 'open', 'gold']); expect(g.freshRaces(0)).toEqual([g.at('garage')]); expect(g.freshRaces(1)).toEqual([g.at('tower')]); expect(g.freshHouse(1)).toBe(false);
    expect(g.houseCups(0)).toMatchObject({ cups: 4, gold: 4, of: 5 }); expect(g.nextRace()).toBe(g.at('garage')); g.finish('garage', 1); g.finish('tower', 1); expect([0, 1, 2].map(g.houseState)).toEqual(['gold', 'gold', 'gold']);
  });
  it('lets the whole game be won without the extra rooms, and offers them until they have been tried', async () => {
    const g = await game({ dining: 1, living: 1, bedroom: 1 }); expect(g.nextRace()).toBe(g.at('garage')); g.finish('garage', 5); expect(g.nextRace()).toBe(g.at('kitchen')); g.finish('kitchen', 1); expect(g.nextRace()).toBe(g.at('sewing'));
    for (const id of ['sewing', 'attic', 'stairs', 'garden', 'pool', 'balcony', 'games', 'final']) { expect(g.raceOpen(g.at(id)), id).toBe(true); g.finish(id, 2); } expect(g.place(g.RACES[g.at('tower')])).toBe(0); expect(g.nextRace()).toBe(g.at('tower'));
  });
  it('never takes a room away from an older save', async () => {
    const g = await game({ sewing: 5 }); expect(g.houseOpen(1)).toBe(true); expect(g.open()).toContain('sewing');
    const old = await game({ best0: '80' }); expect(old.open()).toEqual(['dining', 'living', 'bedroom', 'garage']); expect(old.cup(0)).toBe(1);
  });
  it('keeps the best finish, and always has a race to offer', async () => {
    const g = await game({ dining: 1 }); g.finish('dining', 4); expect(g.cup(0)).toBe(3);
    const most = await game({ ...all([...HOME, ...ICE, ...AIR]), pool: 2 }); expect(most.nextRace()).toBe(most.at('pool')); expect(most.houseState(0)).toBe('gold'); expect(most.houseState(2)).toBe('done');
  });
  it('can always be finished: every room and house opens by coming first', async () => {
    const g = await game(); for (let n = 0; n < 20; n++) { g.freshHouses().forEach(g.sawHouse); const i = g.nextRace(); expect(g.won(i), g.RACES[i].id).toBe(false); g.finish(g.RACES[i].id, 1); } expect(g.open()).toHaveLength(20); expect([0, 1, 2, 3, 4].map(g.houseState)).toEqual(Array(5).fill('gold')); expect(g.freshHouses()).toEqual([]);
  });
});

describe('the van and the sky', () => {
  it('opens the sky together with the last house, all three races of it at once', async () => {
    const g = await game({ ...all(['dining', 'living', 'bedroom', 'kitchen', 'sewing', 'attic', 'stairs']), 'seen': '["house1"]' }), was = g.openHouses(); expect(was).toEqual([0, 1]); g.finish('garden', 4); expect(g.openHouses()).toEqual([0, 1]);
    g.finish('garden', 3); expect(g.openHouses()).toEqual([0, 1, 2, 4]); expect(g.freshHouses()).toEqual([2, 4]); expect(g.open()).toEqual(expect.arrayContaining(AIR)); expect(g.houseCups(4)).toEqual({ list: [0, 0, 0], cups: 0, gold: 0, of: 3 });
    g.sawHouse(2); expect(g.freshHouses()).toEqual([4]); g.sawHouse(4); expect(g.freshHouses()).toEqual([]); expect(g.nextRace()).toBe(g.at('garage')); g.finish('garage', 9); g.finish('tower', 9); expect(g.nextRace()).toBe(g.at('pool'));
  });
  it.each(HOME)('opens the van with the last of the 14 cups, also when that is won in %s', async last => {
    const g = await game({ ...all(HOME.filter(id => id !== last), 3), 'seen': '["house1","house2","house4"]' }), first = g.houseOpen(3); expect(first).toBe(false); g.finish(last, 5); expect(g.houseOpen(3)).toBe(false); expect(g.freshHouses()).not.toContain(3); expect(g.secret()).toBe(false);
    g.finish(last, 3); expect(g.houseOpen(3)).toBe(true); expect(g.freshHouses()).toEqual([3]); expect(g.secret()).toBe(true); expect(g.raceOpen(g.at('counter'))).toBe(true); expect(g.raceOpen(g.at('freezer'))).toBe(false);
  });
  it('asks for no cup in the sky to open the van, and none in the van to open the sky', async () => {
    const g = await game(all(HOME, 2)); expect(g.houseOpen(3)).toBe(true); expect(g.houseOpen(4)).toBe(true); const h = await game(all([...HOME.slice(1), ...AIR])); expect(h.houseOpen(3)).toBe(false);
  });
  it('gives a finished save from before them the surprise, once', async () => {
    const g = await game({ ...all(HOME), 'seen': '["house1","house2"]' }); expect(g.freshHouses()).toEqual([3, 4]); g.freshHouses().forEach(g.sawHouse); expect(g.freshHouses()).toEqual([]); expect(g.houseOpen(3)).toBe(true); expect(g.nextRace()).toBe(g.at('counter'));
  });
  it('goes from counter to freezer to the last scoop', async () => {
    const g = await game({ ...all(HOME), 'seen': '["house3","house4"]' }); for (const [i, id] of ICE.entries()) { expect(ICE.filter(x => g.raceOpen(g.at(x)))).toEqual(ICE.slice(0, i + 1)); expect(g.nextRace()).toBe(g.at(id)); g.finish(id, 3); } expect(g.houseState(3)).toBe('done'); expect(g.nextHouse(3)).toBeUndefined();
  });
  it('never offers the van before the player has watched it open', async () => {
    const g = await game(all(HOME)); expect(g.offered(g.at('counter'))).toBe(false); expect(AIR).toContain(g.RACES[g.nextRace()].id); for (const id of AIR) g.finish(id, 1); expect(HOME.concat(AIR)).toContain(g.RACES[g.nextRace()].id);
    g.sawHouse(3); expect(g.offered(g.at('counter'))).toBe(true); expect(g.nextRace()).toBe(g.at('counter'));
  });
  it('says nothing of the van or the sky while they are shut, whatever has been won on the way', async () => {
    const g = await game(), quiet = () => { const i = g.nextRace(); expect(g.RACES[i].house).toBeLessThan(3); expect(g.openHouses().every(h => h < 3)).toBe(true); expect(g.freshHouses().every(h => h < 3)).toBe(true); for (const h of [0, 1, 2]) expect(g.nextHouse(h) ?? 0).toBeLessThan(3); expect(g.open().every(id => HOME.includes(id))).toBe(true); };
    quiet(); for (const id of HOME.slice(0, 9)) { g.finish(id, 1); quiet(); }
  });
  it('is not spoiled by having looked round with everything open', async () => {
    const early = await game({ counter: 1, rooftops: 2 }); expect(early.openHouses()).toEqual([0]); expect(early.open()).toEqual(['dining']);
    const g = await game({ ...all(HOME), counter: 1, rooftops: 2 }); expect(g.freshHouses()).toEqual([3, 4]);
  });
  it('stays away while it is being built, except with ?all, or with ?bonus in a made-up save', async () => {
    const done = await game(all(HOME), false); expect(done.openHouses()).toEqual([0, 1, 2]); expect(done.freshHouses()).toEqual([]); expect(done.open()).toEqual(HOME); expect(HOME).toContain(done.RACES[done.nextRace()].id);
    const real = await game(all(HOME), false, '?bonus'); expect(real.openHouses()).toEqual([0, 1, 2]);
    const made = await game({}, false, `?bonus&save=${HOME.map(id => `${id}:1`)}`); expect(made.freshHouses()).toEqual([3, 4]); const free = await game({}, false, '?all'); expect(free.openHouses()).toEqual([0, 1, 2, 3, 4]); expect(free.freshHouses()).toEqual([]);
  });
});
