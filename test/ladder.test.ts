/** The ladder of the houses: moderate, difficult, hard, and the van and the sky no easier than the last. `BALANCE=1 npx vitest run test/ladder` prints every race with many more runs and holds each against the house before; `N=48` sets how many.
 * The same two people race everywhere, a good one and an average one (people.ts), in what they are likely to own by then. */
import { describe, expect, it } from 'vitest';
import { makeField } from '../src/field';
import { HOUSES, RACES, SKY, VAN, rivalry } from '../src/races';
import { type Kind, flies, starters, vehiclesFor } from '../src/specs';
import { type Cast, type Result, garage, wholeRace } from './ladder';

declare const process: { env: Record<string, string | undefined> };
const BIG = !!process.env.BALANCE, N = Number(process.env.N) || (BIG ? 96 : 6), info = (id: string) => RACES.find(r => r.id === id)!;
const won = (x: Result) => x.place === 1, cup = (x: Result) => x.place < 4, share = (a: Result[], f: (x: Result) => boolean) => a.filter(f).length / a.length * 100;
const races = async (id: string, who: 'practised' | 'ordinary', n: number, cast: Cast, lost = 0) => { const r = info(id), l = (await r.load()).layout(); return Array.from({ length: n }, (_, i) => wholeRace(r, l, i + 1, who, cast, s => rivalry(r, s, lost))); };
const own = (id: string): Cast => k => garage(k, info(id).house), best = (k: Kind) => [vehiclesFor(k).at(-1)!];
interface Row { id: string; good: Result[]; plain: Result[]; /** Wins of both and podiums of the average one, in percent, added up: 300 would be a walkover. */ ease: number }
/** Races on the road take a third of the time to work out, so there are more of them. */
const row = async (id: string): Promise<Row> => { const n = BIG || flies(info(id).kind) ? N : N * 4, good = await races(id, 'practised', n, own(id)), plain = await races(id, 'ordinary', n, own(id)); return { id, good, plain, ease: share(good, won) + share(plain, won) + share(plain, cup) }; };
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;

describe('how strong the rivals are', () => {
  it('climbs with every house, and never falls again after the third', () => {
    const at = HOUSES.map((_, h) => { const r = RACES.find(x => x.house === h)!; return { skill: rivalry(r).skill - (r.harder ?? 0), keen: rivalry(r).keen }; });
    for (const h of [1, 2]) { expect(at[h].skill).toBeGreaterThan(at[h - 1].skill); expect(at[h].keen).toBeGreaterThan(at[h - 1].keen); }
    for (const h of [VAN, SKY]) { expect(at[h].skill).toBeGreaterThanOrEqual(at[2].skill); expect(at[h].keen).toBeGreaterThanOrEqual(at[2].keen); }
  });
  it('gives way a little after each race lost in a row, up to four, in both legs and in every house', () => {
    for (const r of RACES) for (const second of r.then ? [false, true] : [false]) { const k = [0, 1, 2, 3, 4, 5, 40].map(n => rivalry(r, second, n)); for (let i = 1; i < 5; i++) expect(k[i - 1].skill - k[i].skill, r.id).toBeCloseTo(.0075, 5); expect(k[6]).toEqual(k[4]); expect(k[5]).toEqual(k[4]); expect(k.every(x => x.keen === k[0].keen)).toBe(true); }
    expect(rivalry(info('final'), true).skill).not.toBe(rivalry(info('final')).skill);
  });
  it('gives everyone a place of their own on a second leg, however far ahead they were', async () => {
    const w = (await info('final').load()).layout().next!, list = vehiclesFor(w.kind);
    for (const behind of [[45, 0, 0, 0], [0, 0, 0, 0], [45, 0, 0, 8], [0, 90, 90, 90], [20, 60, 0, 30]]) { const { racers } = makeField(list[0], list.slice(1, 4), w, behind, 30), at = racers.map(r => r.progress).sort((a, b) => a - b); for (let i = 1; i < 4; i++) expect(at[i] - at[i - 1], behind.join()).toBeGreaterThan(4); }
  });
});

describe('the ladder', () => {
  it('is harder in every house for the same people, and nowhere out of reach', async () => {
    const all: Row[] = []; for (const r of RACES) all.push(await row(r.id));
    const line = (x: Row) => `${info(x.id).house + 1} ${x.id.padEnd(11)}good: wins ${share(x.good, won).toFixed(0).padStart(3)}% podium ${share(x.good, cup).toFixed(0).padStart(3)}%   average: wins ${share(x.plain, won).toFixed(0).padStart(3)}% podium ${share(x.plain, cup).toFixed(0).padStart(3)}%   ease ${x.ease.toFixed(0)}`;
    console.log(all.map(line).join('\n')); const of = (h: number) => all.filter(x => info(x.id).house === h), ease = HOUSES.map((_, h) => mean(of(h).map(x => x.ease)));
    expect(ease[0] - ease[1], 'from the first house to the second').toBeGreaterThan(25); expect(ease[1] - ease[2], 'from the second to the third').toBeGreaterThan(25); 
    const top = HOUSES.map((_, h) => mean(of(h).map(x => share(x.good, won)))); // in the sky both drive flat out most of the way and are as quick as each other, so there only the good one says how hard it is
    expect(ease[VAN], 'the van').toBeLessThan(ease[2] + (BIG ? 5 : 20)); expect(top[SKY], 'the sky').toBeLessThan(top[2] + (BIG ? 5 : 20));
    for (const x of all) { expect(Math.min(...x.good.map(r => r.gap)), `${x.id}: a good player can win, or miss it by a blink`).toBeLessThan(BIG ? 0 : .5); expect(share(x.good, cup), `${x.id}: a good player is mostly on the podium`).toBeGreaterThan(70); }
    if (BIG) { // enough races to tell one from the next
      for (const h of [0, 1]) expect(Math.min(...of(h).map(x => x.ease)), `the hardest of house ${h + 1} against the easiest of the next`).toBeGreaterThan(Math.max(...of(h + 1).map(x => x.ease)));
      for (const h of [0, 1, 2]) expect(of(h).at(-1)!.ease, `the last of house ${h + 1} is its hardest`).toBe(Math.min(...of(h).map(x => x.ease))); expect(all[0].ease, 'the first is the gentlest of all').toBe(Math.max(...all.map(x => x.ease)));
    }
  }, 3600000);
  it.runIf(BIG)('can be won everywhere by a good player in the best vehicle, and a good one in a first vehicle still gets onto the podium', async () => {
    const out: string[] = []; for (const r of RACES) { const top = await races(r.id, 'practised', N / 2, best), free = await races(r.id, 'practised', N / 2, starters), help = await races(r.id, 'ordinary', N / 2, own(r.id), 4); out.push(`${r.house + 1} ${r.id.padEnd(11)}good, dearest vehicle: wins ${share(top, won).toFixed(0).padStart(3)}%   good, first vehicle: wins ${share(free, won).toFixed(0).padStart(3)}% podium ${share(free, cup).toFixed(0).padStart(3)}%   average after four lost races: wins ${share(help, won).toFixed(0).padStart(3)}% podium ${share(help, cup).toFixed(0).padStart(3)}%`); expect(share(top, won), r.id).toBeGreaterThan(20); if (r.house < VAN) expect(share(free, cup), r.id).toBeGreaterThan(20); }
    console.log(out.join('\n'));
  }, 3600000);
});
