/** How hard and how annoying flying is, for people who only know what the screen shows (`flier` in people.ts). `EASE=1 vitest run test/ease` prints everything; `EASE=living,attic` only those races; SEEDS=8 flies more. */
import { describe, expect, it } from 'vitest';
import { PLANE_GRID, type PlayerPlane } from '../src/plane';
import { makePlayer } from '../src/field';
import { RACES } from '../src/races';
import { type World, gatePos } from '../src/racers';
import { V } from '../src/path';
import { type Kind, type Spec, flies, starters } from '../src/specs';
import { type Level, feel, flier } from './people';

declare const process: { env: Record<string, string | undefined> };
const DT = 1 / 60, SHOW = process.env.EASE, SEEDS = Number(process.env.SEEDS) || (SHOW ? 5 : 2), avg = (x: number[]) => x.reduce((p, q) => p + q, 0) / x.length;

/** One stay at a wall or a piece of furniture; touches less than half a second apart are the same one. A bump is what the game itself makes felt, with a jolt of the view, a sound and a loss of speed (`hit`, from 30 degrees up), or else a tenth of the speed gone. All other touches are grazes. */
interface Stay { from: number; to: number; hits: number; v: number; low: number }
const bump = (s: Stay) => s.hits > 0 || s.low < s.v * .9;
/** Alone on the course, from the back of the grid to the flag. */
function flight(w: World, mine: Spec, seed: number, level: Level) {
  const p = makePlayer(mine, w) as PlayerPlane, fly = flier(seed, level), n = w.gates.length, miss = new Array<number>(n).fill(0), past = new Array<number>(n).fill(0); p.place(-5 - 3 * PLANE_GRID.slot, PLANE_GRID.side); p.v = PLANE_GRID.v0;
  const o = V(), was = V(), off = { late: 0, over: 0, height: 0, away: 0 }, bend = w.gates.map((g, i) => { let j = (i + n - 1) % n; while (w.gates[j].gold) j = (j + n - 1) % n; const a = w.gates[j].pos; return Math.sign((g.pos.x - a.x) * w.gates[j].dir.z - (g.pos.z - a.z) * w.gates[j].dir.x) || 1; });
  let cross: { k: number; x: number; y: number; r: number } | undefined;
  let t = 0, knocks = 0, resets = 0, run = 0, most = 0, keys = 0, full = 0, swings = 0, side = 0, x = 0, y = 0, slow = 0, got = false, stay: Stay | undefined; const stays: Stay[] = [], inside = p as unknown as { touch: number }; p.onEvent = e => { if (e === 'hit') knocks++; if (e === 'respawn') resets++; };
  while (!p.finish && t < 300) {
    t += DT; const c = fly(p, t), k0 = p.nextGate, m0 = p.missed, r0 = resets, h0 = knocks, v0 = p.v, g = w.gates[k0 % n]; was.copy(p.pos).sub(gatePos(g, t - DT, o)); p.update(DT, t, c);
    if (inside.touch > .149 || knocks > h0) { if (!stay || t - stay.to > .5) stays.push(stay = { from: t, to: t, hits: 0, v: v0, low: v0 }); stay.to = t; stay.hits += knocks - h0; stay.low = Math.min(stay.low, p.v); }
    const at = p.pos.clone().sub(gatePos(g, t, o)); if (was.dot(g.dir) <= 0 && at.dot(g.dir) > 0 && at.length() < 45) cross = { k: k0, x: (at.z * g.dir.x - at.x * g.dir.z) * -bend[k0 % n], y: at.y, r: g.r };
    if (p.nextGate !== k0) { got = p.lastGate === k0 && resets === r0 && p.missed <= m0 && p.missed === 0; for (let k = k0; k < p.nextGate; k++) if (!w.gates[k % n].gold) { past[k % n]++; if (got) run = 0; else { miss[k % n]++; most = Math.max(most, ++run); if (cross?.k !== k) off.away++; else if (Math.abs(cross.y) > Math.abs(cross.x)) off.height++; else if (cross.x > 0) off.over++; else off.late++; } } }
    const a = Math.abs(c.steer) < .15 ? 0 : Math.sign(c.steer), b = Math.abs(c.pitch) < .15 ? 0 : Math.sign(c.pitch); keys += +(a !== x) + +(b !== y); if (a && a === -side) swings++; if (a) side = a; x = a; y = b;
    if (Math.abs(c.steer) > .95 || Math.abs(c.pitch) > .95) full++; slow += p.v;
  }
  return { t, knocks, bumps: stays.filter(bump).length, grazes: stays.filter(s => !bump(s)).length, again: stays.filter(s => s.hits > 1).length, resets, most, keys: keys / t, swings: swings / t, full: full / t * DT, v: slow / t * DT, miss, past, off };
}
function tally(w: World, level: Level) {
  const list = starters(w.kind), all = Array.from({ length: list.length * SEEDS }, (_, i) => flight(w, list[i % list.length], i + 1, level)), sum = (k: 'miss' | 'past') => w.gates.map((_, i) => all.reduce((s, f) => s + f[k][i], 0)), miss = sum('miss'), past = sum('past'), hoops = w.gates.map((g, i) => ({ i, g, share: miss[i] / Math.max(1, past[i]) })).filter(h => !h.g.gold), total = (x: number[]) => x.reduce((p, q) => p + q, 0);
  const mean = (k: 't' | 'knocks' | 'bumps' | 'grazes' | 'again' | 'resets' | 'most' | 'keys' | 'swings' | 'full' | 'v') => avg(all.map(f => f[k]));
  const why = (k: 'late' | 'over' | 'height' | 'away') => all.reduce((s, f) => s + f.off[k], 0) / Math.max(1, total(miss));
  return { why: `went by outside the bend ${pc(why('late'))}, inside ${pc(why('over'))}, too high or low ${pc(why('height'))}, never got there ${pc(why('away'))}`, missed: total(miss) / total(past), hoops, worst: hoops.reduce((a, b) => b.share > a.share ? b : a), knocks: mean('knocks'), bumps: mean('bumps'), grazes: mean('grazes'), again: mean('again'), resets: mean('resets'), most: mean('most'), keys: mean('keys'), swings: mean('swings'), full: mean('full'), t: mean('t'), v: mean('v') };
}
/** What we would like, and what must not get worse. Most courses do not reach the goal yet: their lines double back between furniture, and only a new line would give people more room. Final and balcony keep to the goal for bumps. */
const GOAL = { ordinary: { missed: .06, bumps: 2, most: 1, resets: .15 }, beginner: { missed: .18, bumps: 6, most: 2, resets: .15 } }, HELD = { ordinary: { missed: .07, bumps: 5.5, most: 1.5, resets: .65 }, beginner: { missed: .3, bumps: 21, most: 3, resets: 2.2 } }, CLEAR = ['final', 'balcony'];
const LEVELS: Level[] = ['practised', 'ordinary', 'beginner', 'phone'], pc = (x: number) => (x * 100).toFixed(0).padStart(3) + '%';
const legs = async (kind: Kind) => { const out: [string, World][] = []; for (const r of RACES) if (flies(r.kind) || r.then && flies(r.then)) { if (SHOW && SHOW !== '1' && !SHOW.split(',').includes(r.id)) continue; const l = (await r.load()).layout(); for (const w of [l.world, l.next]) if (w?.kind === kind) out.push([r.id, w]); } return out; };

describe('flying is easy enough', () => {
  for (const kind of ['plane', 'copter', 'paper'] as const) it(`for people with a ${kind}`, async () => {
    const out: string[] = [], bad: string[] = [];
    if (SHOW) for (const s of starters(kind)) { const f = feel(s), g = (x: number[], k: number) => x.slice(1).map(v => (v * k).toFixed(k > 1 ? 0 : 1).padStart(5)).join(''); out.push(`${s.id.padEnd(10)} held .1 .2 .35 .6 1 s: turns${g(f.turn, 180 / Math.PI)} deg  climbs${g(f.up, 1)}  drops${g(f.down, 1)}`); }
    for (const [id, w] of await legs(kind)) for (const l of SHOW ? LEVELS : ['ordinary', 'beginner'] as Level[]) {
      const r = tally(w, l), hoop = (h: typeof r.worst) => `#${h.i}(${h.g.pos.toArray().map(Math.round)})`;
      out.push(`${id.padEnd(8)}${l.padEnd(10)} missed ${pc(r.missed)} most in a row ${r.most.toFixed(1)}  bumps ${r.bumps.toFixed(1).padStart(4)}  grazes ${r.grazes.toFixed(1).padStart(4)}  resets ${r.resets.toFixed(1)}  keys/s ${r.keys.toFixed(1)}  left-right/s ${r.swings.toFixed(2)}  full stick ${pc(r.full)}  time ${r.t.toFixed(0).padStart(3)}  speed ${r.v.toFixed(0)}  worst ${hoop(r.worst)} ${pc(r.worst.share)}`);
      if (SHOW) out.push('          ' + r.hoops.map(h => `${h.i}:${(h.share * 100).toFixed(0)}`).join(' ') + '   ' + r.why);
      const say = (what: keyof typeof HELD.ordinary, x: number) => { const most = (l === 'ordinary' && what === 'bumps' && CLEAR.includes(id) ? GOAL : HELD)[l as 'ordinary'][what]; if (x > most) bad.push(`${id} ${l}: ${what} ${x.toFixed(2)}, at most ${most}; worst ${hoop(r.worst)} ${pc(r.worst.share)}`); };
      if (l === 'ordinary' || l === 'beginner') { say('missed', r.missed); say('bumps', r.bumps); say('most', r.most); say('resets', r.resets); }
    }
    console.log(out.join('\n')); if (!SHOW) expect(bad).toEqual([]);
  }, 600000);
});
