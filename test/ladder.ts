/** Whole races as they are in the game, both legs of one that has two, for the tests of how hard each is. */
import { bumpRacers, makeField, rivalsFor } from '../src/field';
import { clamp } from '../src/path';
import { type RaceInfo, type Rivalry, VAN, rivalry } from '../src/races';
import type { Layout } from '../src/layout';
import type { Controls, Racer, World } from '../src/racers';
import { type Pickup, TOUCH, lay } from '../src/pickups';
import { Pocket } from '../src/power';
import { passed, scatter } from '../src/stars';
import { type Kind, type Spec, flies, starters, vehiclesFor } from '../src/specs';
import { type Level, dice, driver, flier } from './people';
import type { Player } from '../src/field';

/** What people are likely to own by the time they get to a house: a race pays some 14 stars, so after 6 races they have the vehicle for 20 stars of the kinds they use, after 12 the one for 35 or 45, and after the houses the one for 50 or 75. */
export const garage = (kind: Kind, house: number): Spec[] => house ? [vehiclesFor(kind)[3 + Math.min(house, VAN)]] : starters(kind);
/** Who drives: somebody in one of these vehicles. */
export type Cast = (kind: Kind) => Spec[];
export interface Result { place: number; /** Seconds behind the winner, or ahead of the second. */ gap: number; t: number; /** Behind the last of the podium, below 0 on it. */ third: number; /** Power-ups used. */ used: number }
const DT = 1 / 60;
const beds = new Map<World, Pickup[][]>();
/** Where the power-ups lie: a few different races of each course, worked out once. */
const bed = (w: World, seed: number, stars: number) => { const k = seed % 4, m = beds.get(w) ?? []; beds.set(w, m); return m[k] ??= lay(w, k + 11, scatter(w, stars, k + 11)); };
/** Somebody who takes every power-up they drive through and uses it as soon as it does anything. `old` is the pocket of the leg before. */
function grabber(w: World, me: Player, rs: Racer[], seed: number, stars: number, old?: Pocket) {
  const list = bed(w, seed, stars), pocket = new Pocket(me, rs), reach = flies(w.kind) ? TOUCH.air : TOUCH.car, had = new Set<number>(), was = me.pos.clone(); let first = 0, used = 0; if (old) pocket.carry(old);
  return { pocket, used: () => used, tick() {
    pocket.tick(DT); if (was.distanceToSquared(me.pos) > 144) was.copy(me.pos); const on = Math.max(me.progress, me.reached); while (first < list.length && list[first].at < on - 16) first++;
    for (let i = first; i < list.length && list[i].at < on + 14; i++) if (!had.has(list[i].row) && passed(was, me.pos, list[i], reach) && pocket.take(list[i].id)) had.add(list[i].row);
    was.copy(me.pos); if (pocket.use().some(b => b.what === 'use')) used++;
  } };
}
/** One race, start to finish. `how` in place of what the race says, for each leg; with `toys` the player uses every power-up on the way. */
export function wholeRace(r: RaceInfo, l: Layout, seed: number, who: Level, cast: Cast, how: (second: boolean) => Rivalry | number = s => rivalry(r, s), toys = false): Result {
  let behind: number[] | undefined, v = 24, t = 0, old: Pocket | undefined, used = 0;
  for (const [w, second] of [[l.world, false], [l.next, true]] as [World | undefined, boolean][]) if (w) {
    const own = cast(w.kind), mine = own[seed % own.length], { player: me, racers: rs } = makeField(mine, rivalsFor(mine, dice(seed * 131 + +second)), w, behind, v, how(second)), hands = (flies(w.kind) ? flier : driver)(seed + 1, who) as (r: Player, t: number) => Controls, from = t; if (second) for (const r of rs) r.start = from; const g = toys ? grabber(w, me, rs, seed, second ? 7 : l.next ? 8 : 15, old) : undefined;
    while (!me.finish && t - from < 300) { t += DT; const c = hands(me, t - from); for (const r of rs) r.update(DT, t, c, me.progress); bumpRacers(rs, () => {}); g?.tick(); }
    used += g?.used() ?? 0; old = g?.pocket;
    if (l.next && !second) { const b = rs.map(x => clamp(me.progress - x.progress, -45, 90)), low = Math.min(...b); behind = b.map(x => x - low); v = me.v; continue; } // as in main.ts
    // Whoever is not there yet: about as long as it takes them at the speed they have now.
    const end = w.path.length * w.laps, at = rs.map(r => r.finish || t + (end - r.progress) / Math.max(15, r.v)), others = at.slice(1).sort((a, b) => a - b), mine2 = me.finish || 1e3; return { place: 1 + others.filter(x => x < mine2).length, gap: mine2 - others[0], third: mine2 - others[2], t: mine2, used };
  }
  throw new Error(r.id);
}
