/**
 * Power-ups: one slot, one button, four toys. The player picks them up on the course or takes one along from the garage for stars; rivals never use them.
 * This file is the rules only and knows nothing of the page or the picture. What a power does to a vehicle is in car.ts and plane.ts, through three things on every Racer: `rush`, `ram` and `struck()`.
 */
import type { Racer } from './racers';
import type { Kind } from './specs';

export type PowerId = 'turbo' | 'glue' | 'ram' | 'gale';
export interface Power { id: PowerId; name: string; /** What it does, in a few words. */ does: string; /** Stars to take one along from the garage. */ price: number; color: string }
export const POWERS: Record<PowerId, Power> = {
  turbo: { id: 'turbo', name: 'Turbo', does: 'A burst of extra speed', price: 4, color: '#ffb21f' },
  glue: { id: 'glue', name: 'Glue Shot', does: 'Slows down the one ahead', price: 5, color: '#4fd66b' },
  ram: { id: 'ram', name: 'Ram', does: 'Touch a rival to knock it off course', price: 6, color: '#ff4d3d' },
  gale: { id: 'gale', name: 'Gale', does: 'Blows everyone near you off course', price: 6, color: '#58c8ff' },
};
/** What suits which vehicle. Cars, bikes and toy planes are sturdy enough to ram; paper would crumple and rotors should not touch, so those two get the wind. */
export const SUITS: Record<Kind, PowerId[]> = { car: ['turbo', 'glue', 'ram'], bike: ['turbo', 'glue', 'ram'], plane: ['turbo', 'glue', 'ram'], copter: ['turbo', 'glue', 'gale'], paper: ['turbo', 'glue', 'gale'] };
/** The same slot after changing vehicles between two legs. */
export const suited = (id: PowerId, k: Kind): PowerId => SUITS[k].includes(id) ? id : id === 'ram' ? 'gale' : id === 'gale' ? 'ram' : id;

/** Seconds of extra speed; seconds a ram stays armed, or until it has hit; how far glue reaches ahead and behind, and how fast it flies on top of the player's own speed; how far a gale reaches. */
export const TURBO = 2.4, RAM = 7, GLUE = { ahead: 140, behind: 45, speed: 95 }, GALE = 30;

/** Something that happened, for the sound and the picture. `on` is the rival it happened to. */
export interface Blow { what: 'use' | 'hit' | 'none'; id: PowerId; on?: Racer }
/** Glue in the air: from the player to `to`, 0 to 1 of the way. */
export interface Shot { to: Racer; at: number; time: number }

/** The player's slot and whatever it has let loose. */
export class Pocket {
  /** What is in the slot now. */ slot?: PowerId; shot?: Shot;
  constructor(public me: Racer, public pack: Racer[], slot?: PowerId) { this.slot = slot && suited(slot, me.world.kind); }
  /** Puts one in the slot. False if there is one already: it then stays on the course. */
  take(id: PowerId) { if (this.slot) return false; this.slot = id; return true; }
  /** Whom glue would go for: the nearest ahead, or, for whoever leads, the nearest behind. */
  aim(): Racer | undefined {
    let best: Racer | undefined, near = Infinity; for (const r of this.pack) {
      if (r === this.me || r.finish || r.woe) continue; const d = r.reached - this.me.reached, far = d >= 0 ? d : 1000 - d; if (d > GLUE.ahead || d < -GLUE.behind || far >= near) continue; near = far; best = r;
    } return best;
  }
  /** Those a gale would reach. */
  near() { return this.pack.filter(r => r !== this.me && !r.finish && !r.woe && r.pos.distanceTo(this.me.pos) < GALE); }
  /** The button. Glue and a gale with nobody in reach are not wasted: they stay in the slot ('none'). */
  use(): Blow[] {
    const id = this.slot, me = this.me; if (!id || me.finish) return [];
    if (id === 'turbo') me.rush = TURBO; else if (id === 'ram') me.ram = RAM;
    else if (id === 'glue') { const to = this.aim(); if (!to || this.shot) return [{ what: 'none', id }]; this.shot = { to, at: 0, time: Math.max(.18, me.pos.distanceTo(to.pos) / GLUE.speed) }; }
    else { const l = this.near(); if (!l.length) return [{ what: 'none', id }]; this.slot = undefined; return [{ what: 'use', id }, ...l.filter(r => r.struck('knock', me)).map((on): Blow => ({ what: 'hit', id, on }))]; }
    this.slot = undefined; return [{ what: 'use', id }];
  }
  /** Moves a shot along; says when it lands. */
  tick(dt: number): Blow[] {
    const s = this.shot; if (!s || (s.at += dt / s.time) < 1) return []; this.shot = undefined; return s.to.struck('glue', this.me) ? [{ what: 'hit', id: 'glue', on: s.to }] : [];
  }
}
