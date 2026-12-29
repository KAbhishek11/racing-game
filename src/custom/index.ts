/** Everything a look needs, loaded before it is worn. */
import type { Spec } from '../specs';
import { type Item, type Look, type Slot, fits, get, has, item, lookOf, slotsOf, wear } from './catalog';
import { loadPart } from './parts';
import { loadSkin, skinHere } from './skin';
import { loadSticker } from './stickers';

export * from './catalog';
const done = new Set<string>();
/** Whether all that this look needs has been loaded before, so that nobody has to wait for it. */
export const ready = (id: string, look: Look) => (!(look.body || look.trim) || skinHere(id)) && Object.values(look).every(x => { const i = item(x); return !i || i.sort === 'paint' || done.has(i.id); });
/** Loads all that this vehicle needs to wear this look. Never fails: what will not load is simply not worn. */
export async function fetchLook(id: string, look: Look) {
  const jobs: Promise<void>[] = []; if (look.body || look.trim) jobs.push(loadSkin(id));
  for (const s of Object.values(look)) { const i = item(s); if (i?.sort === 'part') jobs.push(loadPart(i.id)); else if (i?.sort === 'sticker') jobs.push(loadSticker(i.id)); }
  await Promise.all(jobs); for (const s of Object.values(look)) if (s) done.add(s);
}

/** What happens in the workshop, without its page: what is on the vehicle now, some of it perhaps only tried on, and what of that is kept. */
export class Bench {
  look: Look;
  constructor(public spec: Spec, public slot: Slot = 'body') { this.look = lookOf(spec); if (!slotsOf(spec.kind).includes(slot)) this.slot = 'body'; }
  /** The locked thing being tried on in the present place. */
  get tried(): Item | undefined { const i = item(this.look[this.slot]); return i && !has(i) ? i : undefined; }
  /** Puts a thing in the present place, or takes off what is there. Says what happened, or nothing if that is how it was already. */
  put(id?: string): 'on' | 'off' | undefined {
    const i = item(id); if (id === this.look[this.slot] || id && !(i && fits(i, this.spec, this.slot))) return;
    this.look = { ...this.look }; if (id) this.look[this.slot] = id; else delete this.look[this.slot]; this.keep(); return id ? 'on' : 'off';
  }
  /** Unlocks what is being tried on, if there are enough stars, and keeps it on. */
  get(): 'bought' | 'short' | undefined { const i = this.tried; if (!i) return; if (!get(i)) return 'short'; this.keep(); return 'bought'; }
  /** Where a locked thing is tried on, what was there before stays saved: that comes back on the way out. */
  private keep() { const had = lookOf(this.spec), l: Look = {}; for (const s of slotsOf(this.spec.kind)) { const i = item(this.look[s]), id = !i || has(i) ? i?.id : had[s]; if (id) l[s] = id; } wear(this.spec, l); }
}
