/** Whole races as they are in the game, both legs of one that has two, for the tests of how hard each is. */
import { bumpRacers, makeField, rivalsFor } from '../src/field';
import { clamp } from '../src/path';
import { type RaceInfo, type Rivalry, VAN, rivalry } from '../src/races';
import type { Layout } from '../src/layout';
import type { Controls, World } from '../src/racers';
import { type Kind, type Spec, flies, starters, vehiclesFor } from '../src/specs';
import { type Level, dice, driver, flier } from './people';
import type { Player } from '../src/field';

/** What people are likely to own by the time they get to a house: a race pays some 14 stars, so after 6 races they have the vehicle for 20 stars of the kinds they use, after 12 the one for 35 or 45, and after the houses the one for 50 or 75. */
export const garage = (kind: Kind, house: number): Spec[] => house ? [vehiclesFor(kind)[3 + Math.min(house, VAN)]] : starters(kind);
/** Who drives: somebody in one of these vehicles. */
export type Cast = (kind: Kind) => Spec[];
export interface Result { place: number; /** Seconds behind the winner, or ahead of the second. */ gap: number; t: number; /** Behind the last of the podium, below 0 on it. */ third: number }
const DT = 1 / 60;
/** One race, start to finish. `how` in place of what the race says, for each leg. */
export function wholeRace(r: RaceInfo, l: Layout, seed: number, who: Level, cast: Cast, how: (second: boolean) => Rivalry | number = s => rivalry(r, s)): Result {
  let behind: number[] | undefined, v = 24, t = 0;
  for (const [w, second] of [[l.world, false], [l.next, true]] as [World | undefined, boolean][]) if (w) {
    const own = cast(w.kind), mine = own[seed % own.length], { player: me, racers: rs } = makeField(mine, rivalsFor(mine, dice(seed * 131 + +second)), w, behind, v, how(second)), hands = (flies(w.kind) ? flier : driver)(seed + 1, who) as (r: Player, t: number) => Controls, from = t; if (second) for (const r of rs) r.start = from;
    while (!me.finish && t - from < 300) { t += DT; const c = hands(me, t - from); for (const r of rs) r.update(DT, t, c, me.progress); bumpRacers(rs, () => {}); }
    if (l.next && !second) { const b = rs.map(x => clamp(me.progress - x.progress, -45, 90)), low = Math.min(...b); behind = b.map(x => x - low); v = me.v; continue; } // as in main.ts
    // Whoever is not there yet: about as long as it takes them at the speed they have now.
    const end = w.path.length * w.laps, at = rs.map(r => r.finish || t + (end - r.progress) / Math.max(15, r.v)), others = at.slice(1).sort((a, b) => a - b), mine2 = me.finish || 1e3; return { place: 1 + others.filter(x => x < mine2).length, gap: mine2 - others[0], third: mine2 - others[2], t: mine2 };
  }
  throw new Error(r.id);
}
