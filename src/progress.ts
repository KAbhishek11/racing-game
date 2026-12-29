/**
 * What the player has done, and what that opens.
 *
 * In a house: a top-3 finish wins that room's cup. A room opens when every room that leads to it (`after`) has been won.
 * Cups: 3 gold for first, 2 silver for second, 1 bronze for third. Only the best finish counts, so replaying can only add.
 * Between houses: win the final of a house, and the next one opens. With the last house the races over the rooftops open too. The ice cream van opens when every room of all three houses has been won; nothing says so before, it is a surprise, and until the player has watched it open in the street no other screen may offer its races. (Stars are something else: they are spent on vehicles, see purse.ts.)
 * A room that leads nowhere is an extra: a house can be left without it, and the next one opens all the same.
 * Anything already raced stays open, whatever the rules say, so no old save ever loses a room. Not so the van and the sky: they can only have been raced early with ?all, and that must not spoil the surprise. They stay open once their opening has been watched.
 */
import { BONUS, HOUSES, RACES, RaceInfo, SKY, VAN } from './races';
import { everything, read, store } from './store';

/** ?bonus brings the van and the sky into a made-up save (?save=) as well, for a look at them while BONUS is off. A real save never notices. */
const q = new URLSearchParams(typeof location === 'undefined' ? '' : location.search), bonus = BONUS || q.has('bonus') && q.has('save');
const bestKey = (r: RaceInfo) => `best:${r.id}:${r.rev ?? 1}`, placeKey = (r: RaceInfo) => `place:${r.id}`;
export const best = (r: RaceInfo): number | undefined => read<number | undefined>(bestKey(r), undefined);
/** Best finishing place, 0 if never finished. The first two races were once open to all, so a time on them counts. */
export const place = (r: RaceInfo): number => read(placeKey(r), 0) || (r.id === 'dining' && (store.get('best0') || store.get('best0-lap2')) || r.id === 'living' && store.get('best1') ? 3 : 0);
/** Saves a result and says whether it is a record. */
export function record(r: RaceInfo, time: number, at: number) {
  const old = best(r), was = place(r); if (!was || at < was) store.set(placeKey(r), String(at));
  if (old && old <= time) return false; store.set(bestKey(r), String(time)); return true;
}

/** 0 none, 1 bronze, 2 silver, 3 gold. */
export type Cup = 0 | 1 | 2 | 3;
export const cupFor = (at: number) => (at > 0 && at < 4 ? 4 - at : 0) as Cup;
export const cup = (i: number) => cupFor(place(RACES[i]));
export const won = (i: number) => cup(i) > 0;
export const racesIn = (h: number) => RACES.flatMap((r, i) => r.house === h ? [i] : []);
/** The cup of every room in a house, how many are won, how many of them are gold, and how many rooms there are. */
export const houseCups = (h: number) => { const l = racesIn(h).map(cup); return { list: l, cups: l.filter(c => c).length, gold: l.filter(c => c === 3).length, of: l.length }; };
/** The last race of a house; its cup opens the next one. */
export const finalOf = (h: number) => racesIn(h).at(-1)!;
/** Rooms that lead to this one. */
export const leadsTo = (i: number) => (RACES[i].after ?? []).map(id => RACES.findIndex(r => r.id === id));

/** Something still to be done before a door opens. */
export type Need = { kind: 'race'; /** Finish this race in the top 3. */ race: number };
const ROOMS = RACES.flatMap((r, i) => r.house < VAN ? [i] : []), needs = (l: number[]): Need[] => l.map(race => ({ kind: 'race', race }));
export function houseNeeds(h: number): Need[] {
  if (everything || h === 0) return [];
  if (h < VAN) { const f = finalOf(h - 1); return won(f) || racesIn(h).some(i => place(RACES[i])) ? [] : needs([f]); }
  if (bonus && (seen().has(`house${h}`) || (h === SKY ? houseOpen(VAN - 1) : ROOMS.every(won)))) return [];
  return needs(h === SKY ? [finalOf(VAN - 2)] : ROOMS.filter(i => !bonus || !won(i)));
}
export function raceNeeds(i: number): Need[] {
  const { house } = RACES[i]; if (everything || house < VAN && place(RACES[i])) return [];
  const shut = houseNeeds(house); return shut.length ? shut : place(RACES[i]) ? [] : needs(leadsTo(i).filter(j => !won(j)));
}
/** The house that the final of this one opens. The last house, the van and the sky have none. */
export const nextHouse = (h: number) => h < VAN - 1 ? h + 1 : undefined;
export const houseOpen = (h: number) => racesIn(h).length > 0 && !houseNeeds(h).length;
/** Every place one can go into. */
export const openHouses = () => HOUSES.map((_, h) => h).filter(houseOpen);
export const raceOpen = (i: number) => !raceNeeds(i).length;
/** shut, open, done (every room won) or gold (every cup gold). */
export const houseState = (h: number) => !houseOpen(h) ? 'shut' : racesIn(h).every(i => cup(i) === 3) ? 'gold' : racesIn(h).every(won) ? 'done' : 'open';

/** Nothing opens with its cup. */
const extra = (i: number) => finalOf(RACES[i].house) !== i && !RACES.some(r => r.after?.includes(RACES[i].id));
/** The one to win next among these, if any is open and not won. An extra room is offered until it has been tried; after that it waits behind the way forward, so nobody is sent back to it for ever. */
export const toWin = (l: number[]) => { const left = l.filter(i => raceOpen(i) && !won(i)); return left.find(i => !extra(i) || !place(RACES[i])) ?? left[0] as number | undefined; };
/** The van has opened and the player does not know it yet. */
export const secret = () => freshHouse(VAN);
/** Open, and no secret. */
export const offered = (i: number) => raceOpen(i) && !(RACES[i].house === VAN && secret());
/** The race to offer next: one still to be won, or else the one with the best cup still to win. */
export function nextRace(): number {
  const free = RACES.map((_, i) => i).filter(offered);
  return toWin(free) ?? free.reduce((a, b) => cup(b) < cup(a) ? b : a, free[0]);
}
export const played = () => RACES.some(r => place(r));

// Doors that have opened but whose opening the player has not watched yet.
const seen = () => new Set(read<string[]>('seen', []));
const see = (k: string) => store.set('seen', JSON.stringify([...seen().add(k)]));
/** Rooms of a house whose unveiling is still to be shown on the map. */
export const freshRaces = (h: number) => everything ? [] : racesIn(h).filter(i => raceOpen(i) && !place(RACES[i]) && !seen().has(RACES[i].id));
export const sawRace = (i: number) => see(RACES[i].id);
export const freshHouse = (h: number) => !everything && h > 0 && houseOpen(h) && (h >= VAN || !racesIn(h).some(i => place(RACES[i]))) && !seen().has(`house${h}`);
/** Places whose opening is still to be shown in the street. */
export const freshHouses = () => HOUSES.map((_, h) => h).filter(freshHouse);
export const sawHouse = (h: number) => see(`house${h}`);
