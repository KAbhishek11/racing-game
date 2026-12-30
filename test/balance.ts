/** How hard each race is. `BALANCE=1 npx vitest run test/balance` prints the tables; `HARDER=-.05` tries that instead of what the races say, `ONLY=-1` only the dearest vehicle.
 * The players are `driver` and `flier`, who know only what the screen shows: they drive what people are likely to own by the time they get to the race (ladder.ts).
 * On the road there is also a table of how often, and where on the lap, they run off it: `WHERE=1` adds the places, `RACE=dining,pool` picks races, `WHO=beginner` players. */
import { describe, expect, it } from 'vitest';
import { bumpRacers, makeField, rivalsFor } from '../src/field';
import { AiPlane } from '../src/plane';
import { RACES, type Rivalry, rivalry } from '../src/races';
import type { Player } from '../src/field';
import type { Controls, World } from '../src/racers';
import { noControls } from '../src/racers';
import { type Kind, type Spec, flies, starters, vehiclesFor } from '../src/specs';
import { garage } from './ladder';
import { type Level, dice, driver, flier } from './people';
import { PlayerCar } from '../src/car';

declare const process: { env: Record<string, string | undefined> };
const DT = 1 / 60, ONLY = Number(process.env.ONLY) || 0;
type Hands = (r: Player, t: number) => Controls;
/** One race against three of the others, as in the game; second legs start all square. */
function race(w: World, mine: Spec, seed: number, d: Hands, how: Rivalry, second: boolean) {
  const { player: me, racers: rs } = makeField(mine, rivalsFor(mine, dice(seed * 131)), w, second ? [0, 5, 10, 15] : undefined, 30, how); let t = 0, hits = 0, miss = 0, fast = 0;
  const offs: number[] = []; let backs = 0, away = false, calm = 0, lost = 0;
  me.onEvent = e => { if (e === 'hit') hits++; if (e === 'miss') miss++; if (e === 'respawn') { backs++; if (!away && me instanceof PlayerCar) offs.push(w.path.wrap(me.progress)); away = true; calm = 1; } };
  /** Off the road counts once, however it goes on, until it has been back on for a second. */
  const watch = (c: PlayerCar) => { const out = c.offRoad || c.lost > 0; if (out) { if (!away) offs.push(w.path.wrap(c.progress)); away = true; calm = 1; lost += DT; } else if (away && (calm -= DT) <= 0) away = false; };
  while (!me.finish && t < 260) { if (me instanceof PlayerCar) watch(me); t += DT; const c = d(me, t); for (const r of rs) r.update(DT, t, c, me.progress); bumpRacers(rs, () => {}); for (const r of rs) if (r instanceof AiPlane) fast = Math.max(fast, r.v / (r.tune.top * r.tune.boostTop)); }
  const gap = Math.max(...rs.slice(1).map(r => r.progress)) - me.progress; return { place: 1 + rs.slice(1).filter(r => r.progress > me.progress).length, t, hits, miss, gap, fast, offs, backs, /** Share of the race spent off the road. */ lost: lost / t, done: me.finish > 0, laps: me.lapTimes, rival: Math.min(...rs.slice(1).flatMap(r => r.lapTimes)), /** Seconds behind the winner; 0 for the winner. */ behind: Math.max(0, me.finish - Math.min(...rs.map(r => r.finish || Infinity))) };
}
const avg = (x: number[]) => x.reduce((p, q) => p + q, 0) / Math.max(1, x.length), LEGS = async (kind: Kind) => { const out: { id: string; house: number; w: World; second: boolean; how: Rivalry }[] = []; for (const r of RACES) { const l = (await r.load()).layout(); for (const [w, second] of [[l.world, false], [l.next, true]] as const) if (w?.kind === kind) { const how = rivalry(r, second); out.push({ id: r.id + (second ? '+' : ''), house: r.house, w, second, how: { ...how, skill: Number(process.env.HARDER) || how.skill } }); } } return out; };
/** Each kind has a file of its own, so that they run side by side. */
export const balance = (kind: Kind) => describe('balance', () => { if (flies(kind)) flying(kind); else driving(kind); });
/** What each player should find: mean place, from and to, and share on the podium, at least, in the first, the second and the third house; the van and the sky count as the third. A second leg by itself has no winner. How the houses follow each other is in ladder.test.ts, with many more races; here there is room for luck in so few. */
const FIND: Record<'practised' | 'ordinary', { place: [number, number]; podium: number }[]> = {
  practised: [{ place: [1, 1.9], podium: .95 }, { place: [1, 2.2], podium: .9 }, { place: [1.1, 2.7], podium: .75 }],
  ordinary: [{ place: [1.4, 3.2], podium: .6 }, { place: [2, 3.6], podium: .4 }, { place: [1.7, 4], podium: 0 }],
};
/** Times off the road per lap, from and to: beginners once in a lap or so, average people now and then, good ones hardly ever. */
const OFF: Partial<Record<Level, [number, number]>> = { practised: [0, .3], ordinary: [0, .5], beginner: [.05, 1.5] };
function driving(kind: Kind) {
  it(`is a contest with a ${kind} for everyone who drives it by hand`, async () => {
    const out: string[] = [], bad: string[] = [], N = 4 * (Number(process.env.SEEDS) || 3);
    for (const { id, house, w, second, how } of await LEGS(kind)) {
      if (process.env.RACE && !process.env.RACE.split(',').includes(id)) continue; const list = ONLY ? [vehiclesFor(kind).at(ONLY)!] : garage(kind, house), L = w.path.length;
      for (const level of ['practised', 'ordinary', 'beginner'] as const) {
        if (process.env.WHO && !process.env.WHO.split(',').includes(level)) continue;
        const a = Array.from({ length: N }, (_, i) => race(w, list[i % list.length], i + 1, driver(i + 1, level) as Hands, how, second)), aim = level === 'beginner' || second ? undefined : FIND[level][Math.min(2, house)], may = OFF[level]!, place = avg(a.map(x => x.place)), podium = a.filter(x => x.place < 4).length / N, laps = N * w.laps, offs = a.flatMap(x => x.offs), off = offs.length / laps;
        out.push(`${id.padEnd(8)}${level.padEnd(10)} ${a.map(x => x.place).join('').padEnd(N + 1)} mean ${place.toFixed(2)}  podium ${(podium * 100).toFixed(0).padStart(3)}%  off ${off.toFixed(2)} a lap (${(avg(a.map(x => x.lost)) * 100).toFixed(0).padStart(2)}% of the time)  put back ${(a.reduce((p, x) => p + x.backs, 0) / laps).toFixed(2)}  hits ${avg(a.map(x => x.hits)).toFixed(1)}  lap ${avg(a.flatMap(x => x.laps)).toFixed(1)}  best rival's ${avg(a.map(x => x.rival)).toFixed(1)}  behind ${avg(a.map(x => x.behind)).toFixed(1)} s${a.every(x => x.done) ? '' : `  NOT FINISHED ${a.filter(x => !x.done).length}`}`);
        if (process.env.WHERE) { const at = new Map<number, number>(); for (const s of offs) { const k = Math.floor(s / 25) * 25; at.set(k, (at.get(k) ?? 0) + 1); } out.push('         ' + [...at].sort((a, b) => b[1] - a[1]).slice(0, 7).map(([s, n]) => { const q = w.path.pos[w.path.index(s + 12)]; return `${s}-${s + 25} (${Math.round(q.x)},${Math.round(q.z)}): ${(n / laps * 100).toFixed(0)}%`; }).join('  ') + `  of ${L.toFixed(0)}`); }
        if (a.some(x => !x.done)) bad.push(`${id} ${level}: ${a.filter(x => !x.done).length} never got to the finish`);
        if (aim && (place < aim.place[0] || place > aim.place[1])) bad.push(`${id} ${level}: mean place ${place.toFixed(2)}, wanted ${aim.place.join(' to ')}`); if (aim && podium < aim.podium) bad.push(`${id} ${level}: on the podium in ${podium.toFixed(2)} of the races, wanted ${aim.podium}`); if (off < may[0] || off > may[1]) bad.push(`${id} ${level}: off the road ${off.toFixed(2)} times a lap, wanted ${may.join(' to ')}`);
      }
    }
    console.log(out.join('\n')); if (!process.env.BALANCE) expect(bad).toEqual([]);
  }, 400000);
  it(`leaves a ${kind} that nobody drives on the grid, and one with only the gas down far behind`, async () => {
    for (const { id, w, second, how } of await LEGS(kind)) for (const s of [starters(kind)[0], vehiclesFor(kind).at(-1)!]) for (const gas of [false, true]) { const r = race(w, s, 3, () => ({ ...noControls(), gas }), how, second); expect(r.place, `${id}, ${s.id}`).toBe(4); if (!gas) expect(r.done, `${id}, ${s.id}`).toBe(false); }
  }, 240000);
}
/** Most seconds behind the winner in the air, on average, in the first, the second and the third house. Only in the first do the rivals wait for a beginner. */
const BEHIND: Partial<Record<Level, [number, number, number]>> = { practised: [2, 2, 2], ordinary: [4, 5, 5], beginner: [12, 40, 40] };
function flying(kind: Kind) {
  it(`is a contest with a ${kind} for everyone, whoever flies it`, async () => {
    const out: string[] = [], bad: string[] = [], N = 4 * (Number(process.env.SEEDS) || 3);
    for (const { id, house, w, second, how } of await LEGS(kind)) {
      const list = ONLY ? [vehiclesFor(kind).at(ONLY)!] : garage(kind, house); let fast = 0;
      for (const level of ['practised', 'ordinary', 'beginner'] as const) {
        const a = Array.from({ length: N }, (_, i) => race(w, list[i % list.length], i + 1, flier(i + 1, level) as Hands, how, second)), aim = level === 'beginner' || second ? undefined : FIND[level][Math.min(2, house)], most = BEHIND[level]![Math.min(2, house)], place = avg(a.map(x => x.place)), podium = a.filter(x => x.place < 4).length / N, behind = avg(a.map(x => x.behind)); fast = Math.max(fast, ...a.map(x => x.fast));
        out.push(`${id.padEnd(9)}${level.padEnd(10)} ${a.map(x => x.place).join('').padEnd(26)} mean ${place.toFixed(2)}  podium ${(podium * 100).toFixed(0).padStart(3)}%  behind ${behind.toFixed(1).padStart(4)} s  time ${avg(a.map(x => x.t)).toFixed(0)}`);
        if (aim && (place < aim.place[0] || place > aim.place[1])) bad.push(`${id} ${level}: mean place ${place.toFixed(2)}, wanted ${aim.place.join(' to ')}`); if (aim && podium < aim.podium) bad.push(`${id} ${level}: on the podium in ${podium.toFixed(2)} of the races, wanted ${aim.podium}`); if (behind > most) bad.push(`${id} ${level}: ${behind.toFixed(1)} s behind the winner, at most ${most}`);
      }
      if (fast > 1.02) bad.push(`${id}: a rival at ${fast.toFixed(2)} of its own boost speed`);
    }
    console.log(out.join('\n')); if (!process.env.BALANCE) expect(bad).toEqual([]);
  }, 400000);
  it(`leaves a ${kind} that nobody flies in last place`, async () => {
    for (const { id, w, second, how } of await LEGS(kind)) vehiclesFor(kind).forEach((s, i) => expect(race(w, s, i + 1, () => noControls(), how, second).place, `${id}, ${s.id}`).toBe(4));
  }, 240000);
}
