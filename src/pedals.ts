/** The controls under the right thumb in a car or on a bike. */
export type Pad = 'gas' | 'brake' | 'boost' | 'drift';
export const PADS: Pad[] = ['gas', 'brake', 'boost', 'drift'];
/** Where one is on the screen. Boost and drift are round, the pedals are not. */
export interface Place { x: number; y: number; w: number; h: number; round?: boolean }
/** How far a finger may wander off what it holds, and how long after the gas was let go a thumb that lands on boost or drift still counts as having come from it. */
const STRAY = 34, HOP = 600;
const within = (p: Place, x: number, y: number, more = 0) => p.round ? Math.hypot(x - p.x - p.w / 2, y - p.y - p.h / 2) <= p.w / 2 + more : x >= p.x - more && x <= p.x + p.w + more && y >= p.y - more && y <= p.y + p.h + more;

/**
 * One thumb has to do all of it, so a finger that is down slides from one to the next. Coming from the gas it takes the gas along to boost and drift, and hopping over there with a quick lift does the same; only the brake ends it.
 * Knows nothing of the page: input.ts tells it what the fingers do.
 */
export class Pedals {
  private fingers = new Map<number, { on?: Pad; gas: boolean }>(); private left = -1e9;
  has(p: Pad) { for (const f of this.fingers.values()) if (f.on === p || p === 'gas' && f.gas && f.on !== 'brake') return true; return false; }
  /** `on` is undefined for the power-up, which is not held but may take the gas along. */
  down(id: number, on: Pad | undefined, now: number) { this.fingers.set(id, { on, gas: on === 'gas' || on !== 'brake' && !this.has('gas') && now - this.left < HOP }); }
  move(id: number, x: number, y: number, places: Record<Pad, Place>) {
    const f = this.fingers.get(id); if (!f) return; const to = PADS.find(p => within(places[p], x, y));
    if (to) { f.on = to; if (to === 'gas') f.gas = true; } else if (f.on && f.on !== 'gas' && !within(places[f.on], x, y, STRAY)) f.on = undefined; // the gas itself stays down wherever the thumb goes
  }
  up(id: number, now: number) { const f = this.fingers.get(id); if (!f) return; this.fingers.delete(id); if (f.gas && f.on !== 'brake') this.left = now; }
  clear() { this.fingers.clear(); this.left = -1e9; }
}
