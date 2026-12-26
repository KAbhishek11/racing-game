/** How hard each race is for an ordinary player. `BALANCE=1 npx vitest run test/balance` prints the table. */
import { describe, expect, it } from 'vitest';
import { bumpRacers, makeField, rivalsFor } from '../src/field';
import { RACES } from '../src/races';
import type { Player } from '../src/field';
import type { Controls, World } from '../src/racers';
import { noControls } from '../src/racers';
import { type Kind, type Spec, flies, vehiclesFor } from '../src/specs';
import { dice, driver, pilot } from './people';

declare const process: { env: Record<string, string | undefined> };
const DT = 1 / 60, SEEDS = Number(process.env.SEEDS) || 2;
type Hands = (r: Player, t: number) => Controls;
const person = (w: World, seed: number, slop: number): Hands => (flies(w.kind) ? pilot : driver)(seed, slop) as Hands;
/** One race against three of the others, as in the game; second legs start all square. */
function race(w: World, mine: Spec, seed: number, d: Hands, harder: number, second: boolean) {
  const { player: me, racers: rs } = makeField(mine, rivalsFor(mine, dice(seed * 131)), w, second ? [0, 5, 10, 15] : undefined, 30, harder); let t = 0, hits = 0, miss = 0;
  me.onEvent = e => { if (e === 'hit') hits++; if (e === 'miss') miss++; };
  while (!me.finish && t < 260) { t += DT; const c = d(me, t); for (const r of rs) r.update(DT, t, c, me.progress); bumpRacers(rs, () => {}); }
  const gap = Math.max(...rs.slice(1).map(r => r.progress)) - me.progress; return { place: 1 + rs.slice(1).filter(r => r.progress > me.progress).length, t, hits, miss, gap };
}
/** Each kind has a file of its own, so that they run side by side. */
export const balance = (kind: Kind) => describe('balance', () => {
  it(`lets an ordinary player win some and lose some with a ${kind}, and a clumsy one finish`, async () => {
    const out = ['race'.padEnd(12) + 'average: places'.padEnd(30) + 'mean  lead gap  hits  time | clumsy: places'], means: [string, number, number][] = [];
    for (const r of RACES) { const l = (await r.load()).layout(); for (const [w, second] of [[l.world, false], [l.next, true]] as const) if (w?.kind === kind) {
      const list = vehiclesFor(w.kind), n = list.length, go = (slop: number) => Array.from({ length: n * SEEDS }, (_, i) => race(w, list[i % n], i + 1, person(w, i + 1, slop), (second ? r.harderThen : undefined) ?? r.harder ?? 0, second)), a = go(.5), b = go(1), avg = (x: number[]) => x.reduce((p, q) => p + q, 0) / x.length;
      means.push([r.id + (second ? '+' : ''), avg(a.map(x => x.place)), avg(b.map(x => x.place))]);
      out.push((r.id + (second ? '+' : '')).padEnd(12) + a.map(x => x.place).join('').padEnd(30) + `${means.at(-1)![1].toFixed(2)}  ${avg(a.map(x => x.gap)).toFixed(0).padStart(6)}  ${avg(a.map(x => x.hits)).toFixed(1).padStart(5)}  ${avg(a.map(x => x.t)).toFixed(0).padStart(4)} | ${b.map(x => x.place).join('')} ${means.at(-1)![2].toFixed(2)} hits ${avg(b.map(x => x.hits)).toFixed(1)} missed ${avg(b.map(x => x.miss)).toFixed(1)}`);
      if (flies(w.kind) && !process.env.BALANCE) for (let i = 0; i < n; i++) expect(race(w, list[i], i + 1, () => noControls(), (second ? r.harderThen : undefined) ?? r.harder ?? 0, second).place, `${r.id} with no hands`).toBeGreaterThan(1);
    } }
    console.log(out.join('\n')); if (process.env.BALANCE) return;
    for (const [id, a, b] of means) { expect(a, id).toBeLessThan(2.6); expect(b, id).toBeGreaterThan(1.5); }
  }, 240000);
});
