/** How hard each race is. `BALANCE=1 npx vitest run test/balance` prints the tables; `HARDER=-.05` tries that instead of what the races say, `ONLY=-1` only the dearest vehicle.
 * Cars are judged with the made-up driver, average and clumsy. Flying races are judged with `flier`, who knows only what the screen shows: practised people should mostly win, ordinary ones be on the podium and win some, beginners come third now and then and never lose sight of the race. */
import { describe, expect, it } from 'vitest';
import { bumpRacers, makeField, rivalsFor } from '../src/field';
import { AiPlane } from '../src/plane';
import { RACES } from '../src/races';
import type { Player } from '../src/field';
import type { Controls, World } from '../src/racers';
import { noControls } from '../src/racers';
import { type Kind, type Spec, flies, starters, vehiclesFor } from '../src/specs';
import { type Level, dice, driver, flier } from './people';

declare const process: { env: Record<string, string | undefined> };
const DT = 1 / 60, SEEDS = Number(process.env.SEEDS) || 2, ONLY = Number(process.env.ONLY) || 0;
type Hands = (r: Player, t: number) => Controls;
/** One race against three of the others, as in the game; second legs start all square. */
function race(w: World, mine: Spec, seed: number, d: Hands, harder: number, second: boolean) {
  const { player: me, racers: rs } = makeField(mine, rivalsFor(mine, dice(seed * 131)), w, second ? [0, 5, 10, 15] : undefined, 30, harder); let t = 0, hits = 0, miss = 0, fast = 0;
  me.onEvent = e => { if (e === 'hit') hits++; if (e === 'miss') miss++; };
  while (!me.finish && t < 260) { t += DT; const c = d(me, t); for (const r of rs) r.update(DT, t, c, me.progress); bumpRacers(rs, () => {}); for (const r of rs) if (r instanceof AiPlane) fast = Math.max(fast, r.v / (r.tune.top * r.tune.boostTop)); }
  const gap = Math.max(...rs.slice(1).map(r => r.progress)) - me.progress; return { place: 1 + rs.slice(1).filter(r => r.progress > me.progress).length, t, hits, miss, gap, fast, /** Seconds behind the winner; 0 for the winner. */ behind: Math.max(0, me.finish - Math.min(...rs.map(r => r.finish || Infinity))) };
}
const avg = (x: number[]) => x.reduce((p, q) => p + q, 0) / x.length, LEGS = async (kind: Kind) => { const out: { id: string; w: World; second: boolean; harder: number }[] = []; for (const r of RACES) { const l = (await r.load()).layout(); for (const [w, second] of [[l.world, false], [l.next, true]] as const) if (w?.kind === kind) out.push({ id: r.id + (second ? '+' : ''), w, second, harder: Number(process.env.HARDER) || ((second ? r.harderThen : undefined) ?? r.harder ?? 0) }); } return out; };
/** Each kind has a file of its own, so that they run side by side. */
export const balance = (kind: Kind) => describe('balance', () => { if (flies(kind)) flying(kind); else driving(kind); });
function driving(kind: Kind) {
  it(`lets an ordinary player win some and lose some with a ${kind}, and a clumsy one finish`, async () => {
    const out = ['race'.padEnd(12) + 'average: places'.padEnd(30) + 'mean  lead gap  hits  time | clumsy: places'], means: [string, number, number][] = [];
    for (const { id, w, second, harder } of await LEGS(kind)) {
      const list = ONLY ? [vehiclesFor(kind).at(ONLY)!] : starters(kind), n = list.length, go = (slop: number) => Array.from({ length: n * SEEDS }, (_, i) => race(w, list[i % n], i + 1, driver(i + 1, slop) as Hands, harder, second)), a = go(.5), b = go(1);
      means.push([id, avg(a.map(x => x.place)), avg(b.map(x => x.place))]);
      out.push(id.padEnd(12) + a.map(x => x.place).join('').padEnd(30) + `${means.at(-1)![1].toFixed(2)}  ${avg(a.map(x => x.gap)).toFixed(0).padStart(6)}  ${avg(a.map(x => x.hits)).toFixed(1).padStart(5)}  ${avg(a.map(x => x.t)).toFixed(0).padStart(4)} | ${b.map(x => x.place).join('')} ${means.at(-1)![2].toFixed(2)} hits ${avg(b.map(x => x.hits)).toFixed(1)} missed ${avg(b.map(x => x.miss)).toFixed(1)}`);
    }
    console.log(out.join('\n')); if (process.env.BALANCE) return;
    for (const [id, a, b] of means) { expect(a, id).toBeLessThan(2.6); expect(b, id).toBeGreaterThan(1.5); }
  }, 240000);
}
/** Mean place, from and to; at least this share on the podium; most seconds behind the winner, on average. The aims are 1.2-1.8, 1.7-2.6 and 3-3.6; the rest is room for luck in so few races. */
const AIM: Partial<Record<Level, { place: [number, number]; podium: number; behind: number }>> = { practised: { place: [1, 2.1], podium: .9, behind: 2 }, ordinary: { place: [1.3, 2.9], podium: .75, behind: 4 }, beginner: { place: [2.7, 3.95], podium: .05, behind: 12 } };
function flying(kind: Kind) {
  it(`is a contest with a ${kind} for everyone, whoever flies it`, async () => {
    const out: string[] = [], bad: string[] = [], N = 4 * (Number(process.env.SEEDS) || 3);
    for (const { id, w, second, harder } of await LEGS(kind)) {
      const list = ONLY ? [vehiclesFor(kind).at(ONLY)!] : starters(kind); let fast = 0;
      for (const level of ['practised', 'ordinary', 'beginner'] as const) {
        const a = Array.from({ length: N }, (_, i) => race(w, list[i % list.length], i + 1, flier(i + 1, level) as Hands, harder, second)), aim = AIM[level]!, place = avg(a.map(x => x.place)), podium = a.filter(x => x.place < 4).length / N, behind = avg(a.map(x => x.behind)); fast = Math.max(fast, ...a.map(x => x.fast));
        out.push(`${id.padEnd(9)}${level.padEnd(10)} ${a.map(x => x.place).join('').padEnd(26)} mean ${place.toFixed(2)}  podium ${(podium * 100).toFixed(0).padStart(3)}%  behind ${behind.toFixed(1).padStart(4)} s  time ${avg(a.map(x => x.t)).toFixed(0)}`);
        if (place < aim.place[0] || place > aim.place[1]) bad.push(`${id} ${level}: mean place ${place.toFixed(2)}, wanted ${aim.place.join(' to ')}`); if (podium < aim.podium) bad.push(`${id} ${level}: on the podium in ${podium.toFixed(2)} of the races, wanted ${aim.podium}`); if (behind > aim.behind) bad.push(`${id} ${level}: ${behind.toFixed(1)} s behind the winner, at most ${aim.behind}`);
      }
      if (fast > 1.02) bad.push(`${id}: a rival at ${fast.toFixed(2)} of its own boost speed`);
    }
    console.log(out.join('\n')); if (!process.env.BALANCE) expect(bad).toEqual([]);
  }, 400000);
  it(`leaves a ${kind} that nobody flies in last place`, async () => {
    for (const { id, w, second, harder } of await LEGS(kind)) vehiclesFor(kind).forEach((s, i) => expect(race(w, s, i + 1, () => noControls(), harder, second).place, `${id}, ${s.id}`).toBe(4));
  }, 240000);
}
