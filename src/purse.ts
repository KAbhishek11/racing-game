/**
 * Stars: what the player collects and spends. They come from the track and from finishing in the top 3, and they unlock vehicles, and paint, parts and stickers for them (custom/catalog.ts).
 * They have nothing to do with doors: rooms and houses open for cups (progress.ts), so spending can never shut anything.
 */
import { POWERS, type PowerId } from './power';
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
/** Takes stars out, if there are enough, and says whether it did. */
export const spend = (n: number) => { const had = purse(); if (!(whole(n) === n) || had < n) return false; store.set('purse', String(had - n)); return true; };

const mine = () => { const l = read<unknown>('own', []); return new Set(Array.isArray(l) ? l : []); };
export const owns = (s: Spec) => !s.price || everything || mine().has(s.id);
export const canBuy = (s: Spec) => !owns(s) && purse() >= s.price;
/** Unlocks a vehicle if there are enough stars, and says whether it did. */
export function buy(s: Spec) {
  if (!canBuy(s) || !spend(s.price)) return false; store.set('own', JSON.stringify([...mine().add(s.id)])); return true;
}
/** The cheapest vehicle still locked: something to save up for. With a kind, only of that kind. */
export const nextGoal = (k?: Kind): Spec | undefined => SPECS.filter(s => (!k || s.kind === k) && !owns(s)).sort((a, b) => a.price - b.price)[0];

/** The vehicle last driven, kept between visits. */
const wheel = (): Record<string, unknown> => { const d = read<unknown>('driven', {}); return d && typeof d === 'object' && !Array.isArray(d) ? d as Record<string, unknown> : {}; };
export const driven = (k: Kind) => { const id = wheel()[k], s = SPECS.find(x => x.kind === k && x.id === id); return s && owns(s) ? s : undefined; };
export const drove = (s: Spec) => store.set('driven', JSON.stringify({ ...wheel(), [s.kind]: s.id }));

/** Power-ups that are paid for and not used yet, by the page that bought them: what, and when. */
const OWED = 'packed', LONG = 6e5; type Owed = Record<string, [PowerId, number]>;
const owed = (): Owed => { const o = read<unknown>(OWED, {}); return Object.fromEntries(Object.entries(o && typeof o === 'object' && !Array.isArray(o) ? o : {}).filter(([, e]) => Array.isArray(e) && Object.hasOwn(POWERS, e[0]) && whole(e[1]) !== undefined)) as Owed; };
/** Takes one off the list, and says whether it was still on it: only then are its stars still owed. */
const strike = (page: string) => { const { [page]: e, ...rest } = owed(); if (e) store.set(OWED, JSON.stringify(rest)); return e?.[0]; };
/** As much of the browser's locks as is used here. A page holds one with its own name for as long as it is open, so another can tell whether it still is. */
export type Locks = { request(name: string, o: { ifAvailable?: boolean }, f: (lock: unknown) => unknown): Promise<unknown> };
/**
 * The power-up taken along from the garage. It is only put aside at first: the stars leave the purse when the race starts, and once only, however often that race is started again before it is used.
 * Whoever gives a race up with it still unused gets the stars back; if the page was closed in the middle of it, on the next visit (settle).
 */
export class Packed {
  /** What is packed. */ id?: PowerId; private paid = false; private page = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  constructor(private locks: Locks | undefined = typeof navigator === 'undefined' ? undefined : navigator.locks as Locks | undefined) { this.ask(this.page, {}, () => new Promise(() => {})); }
  private async ask(page: string, o: { ifAvailable?: boolean }, f: (lock: unknown) => unknown) { try { await this.locks?.request(`packed ${page}`, o, f); } catch { /* not allowed here */ } }
  /** Packs it, unpacks it if it was the one, or says that there are too few stars. */
  toggle(id: PowerId): 'in' | 'out' | 'short' { if (this.id === id) { this.leave(); return 'out'; } if (purse() < POWERS[id].price) return 'short'; this.leave(); this.id = id; return 'in'; }
  /** Stars may have gone to something else in the meantime. */
  check() { if (this.id && !this.paid && purse() < POWERS[this.id].price) this.id = undefined; }
  /** The race starts: pays, if that has not been done, and returns what goes into the slot. */
  start(): PowerId | undefined { if (this.id && !this.paid) { if (spend(POWERS[this.id].price)) { this.paid = true; store.set(OWED, JSON.stringify({ ...owed(), [this.page]: [this.id, Date.now()] })); } else this.id = undefined; } return this.id; }
  /** It has been used, or the race is over: the next one starts without. Should another page have given the stars back, thinking this one closed, they are paid again. */
  used() { if (this.id && this.paid && !strike(this.page)) spend(Math.min(purse(), POWERS[this.id].price)); this.id = undefined; this.paid = false; }
  /** Out of the race, or back from the garage, without having used it. */
  leave() { if (this.id && this.paid && strike(this.page)) earn(POWERS[this.id].price); this.id = undefined; this.paid = false; }
  /** Gives back what pages closed in the middle of a race had paid. One that is still open keeps its own. Where the browser cannot tell, only what was bought long ago. */
  async settle() {
    const back = (page: string) => { const id = strike(page); if (id) earn(POWERS[id].price); };
    await Promise.all(Object.entries(owed()).map(([page, [, at]]) => page === this.page ? undefined : this.locks ? this.ask(page, { ifAvailable: true }, lock => { if (lock) back(page); }) : Date.now() - at > LONG ? back(page) : undefined));
  }
}

// The gift for earlier results is settled before the first race of this visit, or that race would be paid twice.
purse();
