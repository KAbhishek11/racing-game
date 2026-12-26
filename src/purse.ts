/**
 * Stars: what the player collects and spends. They come from the track and from finishing in the top 3, and they unlock vehicles.
 * They have nothing to do with doors: rooms and houses open for cups (progress.ts), so spending can never shut anything.
 */
import { place } from './progress';
import { RACES } from './races';
import { type Kind, SPECS, type Spec } from './specs';
import { everything, read, store } from './store';

/** Stars lying about in one race, over all its laps and legs. */
export const TRACK_STARS = 15;
const PRIZE = [0, 10, 6, 3];
/** Stars for finishing in this place. */
export const prize = (at: number) => PRIZE[at] ?? 0;

const whole = (n: unknown) => typeof n === 'number' && Number.isFinite(n) ? Math.max(0, Math.floor(n)) : undefined;
/** Stars to spend. Somebody who played before there was a purse starts with the prize for every room already won. */
export function purse() {
  const had = whole(read<unknown>('purse', undefined)); if (had !== undefined) return had;
  const n = RACES.reduce((sum, r) => sum + prize(place(r)), 0); store.set('purse', String(n)); return n;
}
export const earn = (n: number) => { store.set('purse', String(purse() + (whole(n) ?? 0))); return purse(); };

const mine = () => { const l = read<unknown>('own', []); return new Set(Array.isArray(l) ? l : []); };
export const owns = (s: Spec) => !s.price || everything || mine().has(s.id);
export const canBuy = (s: Spec) => !owns(s) && purse() >= s.price;
/** Unlocks a vehicle if there are enough stars, and says whether it did. */
export function buy(s: Spec) {
  if (!canBuy(s)) return false; store.set('own', JSON.stringify([...mine().add(s.id)])); store.set('purse', String(purse() - s.price)); return true;
}
/** The cheapest vehicle still locked: something to save up for. With a kind, only of that kind. */
export const nextGoal = (k?: Kind): Spec | undefined => SPECS.filter(s => (!k || s.kind === k) && !owns(s)).sort((a, b) => a.price - b.price)[0];

/** The vehicle last driven, kept between visits. */
const wheel = (): Record<string, unknown> => { const d = read<unknown>('driven', {}); return d && typeof d === 'object' && !Array.isArray(d) ? d as Record<string, unknown> : {}; };
export const driven = (k: Kind) => { const id = wheel()[k], s = SPECS.find(x => x.kind === k && x.id === id); return s && owns(s) ? s : undefined; };
export const drove = (s: Spec) => store.set('driven', JSON.stringify({ ...wheel(), [s.kind]: s.id }));

// The gift for earlier results is settled before the first race of this visit, or that race would be paid twice.
purse();
