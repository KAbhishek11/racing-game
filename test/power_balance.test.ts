/** Power-ups must not decide the race: whoever uses every one of them on the way is never worse off than without, and still has a race, because the rivals behind answer (SPUR in power.ts). `BALANCE=1 npx vitest run test/power_balance` prints every race with many more runs, `N=48` sets how many. */
import { describe, expect, it } from 'vitest';
import { RACES, rivalry } from '../src/races';
import type { Kind } from '../src/specs';
import { type Result, garage, wholeRace } from './ladder';
import type { Level } from './people';

declare const process: { env: Record<string, string | undefined> };
const BIG = !!process.env.BALANCE, mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length, place = (a: Result[]) => mean(a.map(x => x.place)), cup = (a: Result[]) => a.filter(x => x.place < 4).length / a.length;
/** The same races twice, without and with. */
async function both(id: string, who: Level, n: number) { const r = RACES.find(x => x.id === id)!, l = (await r.load()).layout(), run = (toys: boolean) => Array.from({ length: n }, (_, i) => wholeRace(r, l, i + 1, who, k => garage(k, r.house), s => rivalry(r, s), toys)); return { id, kind: r.kind, without: run(false), using: run(true) }; }
type Both = Awaited<ReturnType<typeof both>>;
const line = (who: string, x: Both) => `${x.id.padEnd(11)}${who.padEnd(10)} place ${place(x.without).toFixed(2)} > ${place(x.using).toFixed(2)}   podium ${(cup(x.without) * 100).toFixed(0).padStart(3)}% > ${(cup(x.using) * 100).toFixed(0).padStart(3)}%   behind ${mean(x.without.map(r => r.gap)).toFixed(1).padStart(5)} > ${mean(x.using.map(r => r.gap)).toFixed(1).padStart(5)} s   used ${mean(x.using.map(r => r.used)).toFixed(1)}`;

describe('power-ups and the rivals', () => {
  it.each(['car', 'bike', 'plane', 'copter', 'paper'] as Kind[])('an average player with a %s who uses them all is neither handed the race nor punished', async kind => {
    const l = RACES.filter(r => r.kind === kind), n = Number(process.env.N) || (BIG ? 48 : Math.ceil(24 / l.length)), all: Both[] = []; for (const r of l) all.push(await both(r.id, 'ordinary', n));
    console.log(all.map(x => line('ordinary', x)).join('\n')); expect(mean(all.map(x => mean(x.using.map(r => r.used))))).toBeGreaterThan(1.5);
    const by = mean(all.map(x => place(x.using) - place(x.without))); expect(by, 'places lost').toBeLessThan(BIG ? .1 : .4); expect(by, 'places won').toBeGreaterThan(BIG ? -1 : -1.2); if (BIG) for (const x of all) expect(place(x.using) - place(x.without), x.id).toBeLessThan(.25);
  }, 1200000);
  it('a beginner in the first house is no worse off for using them', async () => {
    const l = RACES.filter(r => r.house === 0), n = Number(process.env.N) || (BIG ? 48 : 8), all: Both[] = []; for (const r of l) all.push(await both(r.id, 'beginner', n));
    console.log(all.map(x => line('beginner', x)).join('\n')); expect(mean(all.map(x => place(x.using) - place(x.without)))).toBeLessThan(BIG ? .15 : .4);
  }, 1200000);
  it.runIf(BIG)('a good player still has to work for it, and nobody is worse off in any race', async () => {
    for (const who of ['practised', 'beginner'] as const) { const all: Both[] = []; for (const r of RACES) all.push(await both(r.id, who, Number(process.env.N) || 48)); console.log(all.map(x => line(who, x)).join('\n')); for (const x of all) expect(place(x.using) - place(x.without), `${who} ${x.id}`).toBeLessThan(.25); const by = mean(all.map(x => place(x.using) - place(x.without))); expect(by, who).toBeLessThan(.05); if (who === 'practised') expect(by, who).toBeGreaterThan(-.5); }
  }, 3600000);
});
