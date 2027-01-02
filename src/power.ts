/**
 * Power-ups: one slot, one button, four toys. The player picks them up on the course or takes one along from the garage for stars; rivals never use them, but friends in a race together do.
 * This file is the rules only and knows nothing of the page or the picture. What a power does to a vehicle is in car.ts and plane.ts, through three things on every Racer: `rush`, `ram` and `struck()`.
 */
import type { AiCar } from './car';
import type { AiPlane } from './plane';
import type { Racer } from './racers';
import type { Kind } from './specs';

export type PowerId = 'turbo' | 'glue' | 'ram' | 'gale';
export interface Power { id: PowerId; name: string; /** What it does, in a few words. */ does: string; /** Stars to take one along from the garage. */ price: number; color: string }
export const POWERS: Record<PowerId, Power> = {
  turbo: { id: 'turbo', name: 'Turbo', does: 'A burst of extra speed', price: 4, color: '#ffb21f' },
  glue: { id: 'glue', name: 'Glue Shot', does: 'Slows the one ahead', price: 5, color: '#a64dff' },
  ram: { id: 'ram', name: 'Ram', does: 'Bump a rival off course', price: 6, color: '#ff4d3d' },
  gale: { id: 'gale', name: 'Gale', does: 'Blows rivals off course', price: 6, color: '#58c8ff' },
};
/** What suits which vehicle. Cars, bikes and toy planes are sturdy enough to ram; paper would crumple and rotors should not touch, so those two get the wind. */
export const SUITS: Record<Kind, PowerId[]> = { car: ['turbo', 'glue', 'ram'], bike: ['turbo', 'glue', 'ram'], plane: ['turbo', 'glue', 'ram'], copter: ['turbo', 'glue', 'gale'], paper: ['turbo', 'glue', 'gale'] };
/** The same slot after changing vehicles between two legs. */
export const suited = (id: PowerId, k: Kind): PowerId => SUITS[k].includes(id) ? id : id === 'ram' ? 'gale' : id === 'gale' ? 'ram' : id;

/** Seconds of extra speed; seconds a ram stays armed, or until it has hit; how far glue reaches ahead and behind, and how fast it flies on top of the player's own speed; how far a gale reaches. */
export const TURBO = 2.4, RAM = 7, GLUE = { ahead: 140, behind: 45, speed: 95 }, GALE = 30;
/** Every power-up used makes the rivals this much quicker for the rest of the race, as a share of their speed: those behind the player only (Racer.spurred), so that they come closer but nobody loses a place by using one. In the first house it is a third of that, later the whole (keen in races.ts). So whoever leaves them alone meets the rivals as they are, and whoever uses them all still has a race. */
export const SPUR: Record<Kind, number> = { car: .02, bike: .02, plane: .01, copter: .018, paper: .017 };

/** Something that happened, for the sound and the picture. `on` is the rival it happened to. */
export interface Blow { what: 'use' | 'hit' | 'none'; id: PowerId; on?: Racer }
/** Glue in the air: from the player, or from the rival it could not stick to, to `to`, 0 to 1 of the way. */
export interface Shot { to: Racer; at: number; time: number; from?: Racer }

/** The player's slot and whatever it has let loose. */
export class Pocket {
  /** What is in the slot now. */ slot?: PowerId; shot?: Shot; /** Handed back while there was something else in the slot: they follow as soon as it is empty. */ private back: PowerId[] = [];
  /** Which leg of the race this is: friends may be on another one. */ leg = 0; /** Glue has just left, on its way to `to`. */ onFling?: (to: Racer) => void;
  constructor(public me: Racer, public pack: Racer[], slot?: PowerId) { this.slot = slot && suited(slot, me.world.kind); }
  /** Puts one in the slot. False if there is one already: it then stays on the course. */
  take(id: PowerId) { if (this.slot) return false; this.slot = id; return true; }
  /** Hands one back that came to nothing. */
  private give(id: PowerId) { if (this.slot) this.back.push(id); else this.slot = id; }
  /** From one leg to the next: what is in the slot, and the rest of a turbo or a ram that is still running. Glue in the air has lost its rival, so it is handed back; so is a ram that the new vehicle cannot use. */
  carry(old: Pocket) {
    const { me } = this, k = me.world.kind; this.slot = old.slot && suited(old.slot, k); this.back = old.back.map(id => suited(id, k)); me.rush = old.me.rush; if (old.shot) this.give('glue');
    if (old.me.ram > 0) { if (SUITS[k].includes('ram')) me.ram = old.me.ram; else this.give('gale'); }
  }
  /** Somebody else who is still in it, and on the same leg. Friends can leave, or be on the other one. */
  private there(r: Racer) { const o = r as Racer & { gone?: boolean; leg?: number }; return r !== this.me && !r.finish && !o.gone && (o.leg ?? this.leg) === this.leg; }
  /** Whom glue would go for: the nearest ahead, or, for whoever leads, the nearest behind. */
  aim(): Racer | undefined {
    let best: Racer | undefined, near = Infinity; for (const r of this.pack) {
      if (!this.there(r) || r.woe) continue; const d = r.reached - this.me.reached, far = d >= 0 ? d : 1000 - d; if (d > GLUE.ahead || d < -GLUE.behind || far >= near) continue; near = far; best = r;
    } return best;
  }
  /** Those a gale would reach. */
  near() { return this.pack.filter(r => this.there(r) && !r.woe && r.pos.distanceTo(this.me.pos) < GALE); }
  /** Something was used: the others try harder. -1: it was handed back. */
  private spur(way = 1) { for (const r of this.pack) { const { keen } = r as Partial<AiCar | AiPlane>; if (r !== this.me && keen !== undefined) r.spur = Math.max(0, r.spur + way * SPUR[this.me.world.kind] * (1 + 2 * keen) / 3); } } // friends try as hard as they can already
  private spent() { this.slot = this.back.shift(); this.spur(); }
  /** The button. Glue and a gale with nobody in reach are not wasted: they stay in the slot ('none'). */
  use(): Blow[] {
    const id = this.slot, me = this.me; if (!id || me.finish) return [];
    if (id === 'turbo') me.rush = TURBO; else if (id === 'ram') me.ram = RAM;
    else if (id === 'glue') { const to = this.aim(); if (!to || this.shot) return [{ what: 'none', id }]; this.fling(to); }
    else { const l = this.near(); if (!l.length) return [{ what: 'none', id }]; this.spent(); return [{ what: 'use', id }, ...l.filter(r => r.struck('knock', me)).map((on): Blow => ({ what: 'hit', id, on }))]; }
    this.spent(); return [{ what: 'use', id }];
  }
  private fling(to: Racer, from?: Racer) { this.shot = { to, from, at: 0, time: Math.max(.18, (from ?? this.me).pos.distanceTo(to.pos) / GLUE.speed) }; this.onFling?.(to); }
  /** Moves a shot along; says when it lands. On one who is knocked already, or has finished, it does not stick: it goes on to the next in reach, or back into the slot. */
  tick(dt: number): Blow[] {
    const s = this.shot; if (!s || (s.at += dt / s.time) < 1) return []; this.shot = undefined; if (this.there(s.to) && s.to.struck('glue', this.me)) return [{ what: 'hit', id: 'glue', on: s.to }];
    const to = this.aim(); if (to) this.fling(to, s.to); else { this.give('glue'); this.spur(-1); } return [];
  }
}
