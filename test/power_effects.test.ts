/** What power-ups do to vehicles: rivals are hit at many places of every course, and all of them get over it. `PRINT=1` shows a table: how often each thing happens, and what it costs. */
import type * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { NONE, besideOf } from '../src/beside';
import { AiCar, PlayerCar } from '../src/car';
import { drive, fly } from '../src/bot';
import { type Player, bumpRacers, makeField, makePlayer, makeRival } from '../src/field';
import { V } from '../src/path';
import { RACES } from '../src/races';
import { type Controls, type Racer, type World, noControls } from '../src/racers';
import { flies, vehiclesFor } from '../src/specs';

declare const process: { env: Record<string, string | undefined> };
vi.setConfig({ testTimeout: 240000 });
const DT = 1 / 60, ONLY = process.env.RACE?.split(','), print = (l: string[]) => { if (process.env.PRINT) console.log(l.join('\n')); };
const LEGS: { id: string; w: World }[] = []; for (const r of RACES) { if (ONLY && !ONLY.includes(r.id)) continue; const l = (await r.load()).layout(); LEGS.push({ id: r.id, w: l.world }); if (l.next) LEGS.push({ id: r.id + '+', w: l.next }); }
const mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length), pc = (n: number, of: number) => (n / of * 100).toFixed(0).padStart(3) + '%';

/** One rival alone, and a player that goes past it at a steady pace and touches nothing. */
function alone(w: World, k: number, s: number, v = 36) {
  const spec = vehiclesFor(w.kind)[k % 4], o = makeRival(spec, w, .95, [-3, 3, 0][k % 3]), me = makePlayer(vehiclesFor(w.kind)[(k + 1) % 4], w); o.pack = me.pack = [me, o]; o.progress = s; let time = 5 + k * 1.37;
  const step = () => { time += DT; me.ghost = 9; me.progress = Math.max(me.progress, me.progress + 37 * DT); o.update(DT, time, { ...noControls(), steer: .1 }, o.progress); if (!Number.isFinite(o.pos.x + o.pos.y + o.pos.z + o.v + o.quat.x + o.quat.w + o.progress + o.lateral)) throw new Error(`NaN at ${o.progress}`); };
  o.v = v; me.progress = s - 4; for (let i = 0; i < 45; i++) step(); return { o, me, step, get time() { return time; } };
}
/** How long it takes from here to `far` further on, hit or not. */
const until = (a: ReturnType<typeof alone>, to: number, each: () => void = () => {}) => { const t = a.time; while (a.o.progress < to && a.time - t < 60) { a.step(); each(); } return a.time - t; };

describe.each(LEGS.filter(l => !flies(l.w.kind)))('on the road: $id', ({ id, w }) => {
  const p = w.path, map = besideOf(p), N = 48;
  it('throws a rival off, and it comes back', () => {
    const cost: number[] = [], away: number[] = [], how: Record<string, number> = {}, bad: string[] = [];
    for (let k = 0; k < N; k++) {
      const s = 10 + k / N * p.length, a = alone(w, k, s), b = alone(w, k, s), to = a.o.progress + 420, r = a.o as AiCar; a.me.lateral = r.lateral + (k % 5 === 4 ? 0 : k & 1 ? 2 : -2);
      if (r.finish) continue; expect(r.struck('knock', a.me)).toBe(true); expect(r.struck('glue', a.me)).toBe(false); const was = V().copy(r.pos), at = Math.round(p.wrap(r.progress)); let off = 0, out = 0, over = 0, still = 0, kind = '';
      was.copy(r.pos); const t = until(a, to, () => {
        const th = r['thrown']!; if (th['plan'] && th.on) kind = th['plan'].how; if (r.woe) over += DT; const gone = Math.abs(r.lateral) > p.hw[p.index(r.progress)] + .4; if (gone) off += DT; out = Math.max(out, Math.abs(r.lateral) - p.hw[p.index(r.progress)]);
        const jump = r.pos.distanceTo(was); if (jump > 1.5 && !(kind === 'drop' && p.delta(p.wrap(a.me.progress), p.wrap(r.progress)) < -10)) bad.push(`${at}: leapt ${jump.toFixed(1)} while ${kind} ${th['at']}`); was.copy(r.pos);
        still = r.v < 2 && r.woe?.kind !== 'knock' ? still + DT : 0; if (still > 2) bad.push(`${at}: stuck`);
        if (r.offRoad && !r.flying && gone) { const m = map.m!, i = Math.floor((r.pos.z - m.z0) / .5) * m.w + Math.floor((r.pos.x - m.x0) / .5); let near = 9; for (const f of m.floors) if (f[i] !== NONE) near = Math.min(near, Math.abs(f[i] / 10 - r.pos.y)); if (near > .6 && Math.abs(r.lateral) > p.hw[p.index(r.progress)] + 1.9) bad.push(`${at}: stands ${near.toFixed(1)} off the ground`); }
      }); const base = until(b, to); how[kind] = (how[kind] ?? 0) + 1; cost.push(t - base); away.push(off); if (kind !== 'spin' && out < 1) bad.push(`${at}: only ${out.toFixed(1)} past the edge`); if (over > 7) bad.push(`${at}: over it after ${over.toFixed(1)} s`); if (r.woe) bad.push(`${at}: never over it`);
    }
    print([`${id.padEnd(9)} knock: ${Object.entries(how).map(([k, n]) => `${k} ${pc(n, cost.length)}`).join(' ')}  costs ${mean(cost).toFixed(2)} s (${Math.min(...cost).toFixed(1)} to ${Math.max(...cost).toFixed(1)}), off the road ${mean(away).toFixed(2)} s`, ...bad.slice(0, 12)]);
    expect([...new Set(bad)]).toEqual([]);
  });
  it('holds one in glue at half speed, and lets it go', () => {
    const cost: number[] = [], low: number[] = []; for (let k = 0; k < 24; k++) { const s = 12 + k / 24 * p.length, a = alone(w, k, s), b = alone(w, k, s), to = a.o.progress + 420, v = a.o.v; expect(a.o.struck('glue', a.me)).toBe(true); expect(a.o.struck('knock', a.me)).toBe(false); let t = 0, least = 99; cost.push(until(a, to, () => { if (a.o.woe) t += DT; least = Math.min(least, a.o.v / v); expect(Math.abs(a.o.lateral)).toBeLessThan(p.hw[p.index(a.o.progress)]); }) - until(b, to)); low.push(least); expect(t).toBeGreaterThan(2.3); expect(t).toBeLessThan(2.7); }
    print([`${id.padEnd(9)} glue: costs ${mean(cost).toFixed(2)} s (${Math.min(...cost).toFixed(1)} to ${Math.max(...cost).toFixed(1)}), slowest ${mean(low).toFixed(2)} of its speed`]); expect(mean(cost)).toBeGreaterThan(.9); expect(mean(cost)).toBeLessThan(2.2);
  });
});
/** Room between a place and everything solid, walls and floor too. */
const room = (w: World, q: THREE.Vector3) => { const b = w.bounds; let d = Math.min(b.round ? b.x - Math.hypot(q.x, q.z) : Math.min(b.x - Math.abs(q.x), b.z - Math.abs(q.z)), q.y, b.y - q.y); for (const c of w.colliders) d = Math.min(d, c.t === 'box' ? V().copy(q).clamp(c.min, c.max).distanceTo(q) : Math.max(Math.hypot(q.x - c.x, q.z - c.z) - c.r, c.y0 - q.y, q.y - c.y1)); return d; };
describe.each(LEGS.filter(l => flies(l.w.kind)))('in the air: $id', ({ id, w }) => {
  const p = w.path, N = 36;
  it.each(['knock', 'glue'] as const)('%s: it loses time, stays clear of the walls, and flies on', kind => {
    const cost: number[] = [], far: number[] = [], down: number[] = [], near: number[] = [], bad: string[] = [];
    for (let k = 0; k < N; k++) {
      const s = 10 + k / N * p.length, a = alone(w, k, s), b = alone(w, k, s), to = a.o.progress + 420, r = a.o; if (r.finish) continue; a.me.pos.copy(r.pos).addScaledVector(p.right[p.index(r.progress)], k & 1 ? 2 : -2); expect(r.struck(kind, a.me)).toBe(true); const at = Math.round(p.wrap(r.progress)), was = V().copy(r.pos), q = V(); let t = 0, out = 0, low = 0, least = 9;
      const c = until(a, to, () => { const j = r.pos.distanceTo(was); if (j > 1.6) bad.push(`${at}: leapt ${j.toFixed(1)}`); was.copy(r.pos); if (r.woe) { t += DT; const i = p.index(r.progress); q.copy(r.pos).sub(p.pos[i]); out = Math.max(out, Math.hypot(q.x, q.y, q.z)); low = Math.min(low, q.y); least = Math.min(least, room(w, r.pos)); } });
      cost.push(c - until(b, to)); far.push(out); down.push(low); near.push(least); if (least < 1.05) bad.push(`${at}: ${least.toFixed(1)} from something solid`); if (t > 4.6) bad.push(`${at}: over it after ${t.toFixed(1)} s`);
    }
    print([`${id.padEnd(9)} ${kind}: costs ${mean(cost).toFixed(2)} s (${Math.min(...cost).toFixed(1)} to ${Math.max(...cost).toFixed(1)}), thrown ${mean(far).toFixed(1)} away (least ${Math.min(...far).toFixed(1)}), ${(-mean(down)).toFixed(1)} down, nearest to a wall ${Math.min(...near).toFixed(1)}`, ...bad.slice(0, 8)]);
    expect(bad).toEqual([]); expect(mean(cost)).toBeGreaterThan(kind === 'knock' ? 2.2 : .9); expect(mean(cost)).toBeLessThan(kind === 'knock' ? 3.8 : 2.2);
  });
});

/** The bot at the wheel, without the tank. */
const hands = (me: Player): Controls => ({ ...(me instanceof PlayerCar ? drive(me) : fly(me)), boost: false });
const sound = (r: Racer) => Number.isFinite(r.pos.x + r.pos.y + r.pos.z + r.v + r.progress + r.lateral + r.quat.x + r.quat.y + r.quat.z + r.quat.w);
describe.each(LEGS)('whole races: $id', ({ id, w }) => {
  it('everyone who is hit again and again still gets to the finish', () => {
    const list = vehiclesFor(w.kind), { player: me, racers } = makeField(list[0], [1, 2, 3].map(i => list[i % list.length]), w), rivals = racers.slice(1); let t = 0, next = 6, n = 0, rams = 0, hits = 0; me.onEvent = e => { if (e === 'ram') rams++; };
    while (racers.some(r => !r.finish) && t < 420) {
      t += DT; if (t > next) { next = t + 2.7; const r = rivals[n % 3]; if (r.struck(n % 4 === 3 ? 'glue' : 'knock', me)) hits++; if (n % 3 === 0) me.ram = 6; n++; }
      const c = hands(me); for (const r of racers) r.update(DT, t, c, me.progress); const v = me.v, had = rams; bumpRacers(racers, () => {}); if (rams > had && racers.length < 3) expect(me.v).toBe(v); for (const r of racers) if (!sound(r)) throw new Error(`NaN after ${t.toFixed(1)} s`);
    }
    print([`${id.padEnd(9)} race: ${hits} strikes and ${rams} rams, all home after ${t.toFixed(0)} s, the player after ${me.finish.toFixed(0)}`]); expect(racers.map(r => r.finish > 0)).toEqual(racers.map(() => true)); expect(hits).toBeGreaterThan(5);
  });
  it('a ram knocks a rival away at a touch, once, and costs the player nothing', () => {
    for (let k = 0; k < 10; k++) {
      const list = vehiclesFor(w.kind), me = makePlayer(list[k % list.length], w), o = makeRival(list[(k + 1) % list.length], w, .9, 0), s = 15 + k / 10 * w.path.length, side = k & 1 ? 1 : -1; let rams = 0; me.onEvent = e => { if (e === 'ram') rams++; };
      if (me instanceof PlayerCar) { o.progress = me.progress = s; o.v = me.v = 34; o.update(DT, 1, noControls(), s); me.progress = o.progress; me.lateral = o.lateral + side * 2; me.pos.copy(o.pos); (me as unknown as AiCar).alt = (o as AiCar).alt; } else { o.progress = s; o.v = me.v = 30; o.update(DT, 1, noControls(), s); me.place(o.progress, o.lateral + side * 2); me.pos.copy(o.pos).addScaledVector(w.path.right[w.path.index(s)], side * 2); }
      me.v = 34; bumpRacers([me, o], () => {}); expect(rams).toBe(0); expect(o.woe).toBeUndefined(); me.v = 34; me.ram = 5; const lat = me.lateral, at = V().copy(me.pos); o.ghost = 0; bumpRacers([me, o], () => {});
      expect([rams, me.ram, me.v, me.lateral, me.pos.distanceTo(at)], `at ${s.toFixed(0)}, ${JSON.stringify([o.lateral, o.progress, o.v, (o as AiCar).alt])}`).toEqual([1, 0, 34, lat, 0]); expect(o.woe?.kind).toBe('knock'); me.ram = 5; bumpRacers([me, o], () => {}); expect([rams, me.ram]).toEqual([1, 5]); expect(me.struck('knock', o)).toBe(false);
    }
  });
  it('a turbo pushes the player along, and leaves the tank alone', () => {
    const go = (rush: number) => { const { player: me, racers } = makeField(vehiclesFor(w.kind)[0], [], w); let t = 0; while (t < 5) { t += DT; racers[0].update(DT, t, hands(me), me.progress); } const s = me.progress; me.boost = .5; me.rush = rush; let top = 0; while (t < 8.2) { t += DT; me.update(DT, t, hands(me)); top = Math.max(top, me.v); } return { far: me.progress - s, top, tank: me.boost }; };
    const a = go(0), b = go(3); print([`${id.padEnd(9)} turbo: ${a.far.toFixed(0)} units become ${b.far.toFixed(0)}, ${(b.top / a.top * 100 - 100).toFixed(0)} % faster at most`]); expect(b.far).toBeGreaterThan(a.far * 1.03); expect(b.tank).toBeGreaterThanOrEqual(.5);
  });
});
describe.each(LEGS.filter(l => !flies(l.w.kind)))('others: $id', ({ id, w }) => {
  it('nobody is held up by one that lies beside the road', () => {
    const late: number[] = []; for (let k = 0; k < 24; k++) {
      const list = vehiclesFor(w.kind), run = (hit: boolean) => { const o = makeRival(list[1], w, .95, 0), q = makeRival(list[2 % list.length], w, .95, 0), me = makePlayer(list[0], w), all = [o, q]; o.progress = 40 + k / 24 * w.path.length; q.progress = o.progress - 16; o.v = q.v = 34; let t = k; const to = q.progress + 260; for (let i = 0; i < 30; i++) { t += DT; for (const r of all) r.update(DT, t, noControls(), o.progress); bumpRacers(all, () => {}); } if (hit) { me.lateral = o.lateral - 2; o.struck('knock', me); } const t0 = t; while (q.progress < to && t - t0 < 40) { t += DT; for (const r of all) r.update(DT, t, noControls(), Math.max(o.progress, q.progress)); bumpRacers(all, () => {}); } return t - t0; };
      late.push(run(true) - run(false));
    }
    print([`${id.padEnd(9)} behind one that is thrown off: ${mean(late).toFixed(2)} s later on average, ${Math.max(...late).toFixed(1)} at most`]); expect(mean(late)).toBeLessThan(.4); expect(Math.max(...late)).toBeLessThan(2.5);
  });
});
describe('a ram after the flag', () => {
  it.each(['dining', 'living'])('does nothing: %s', async id => {
    for (const home of [false, true]) { const w = (await RACES.find(r => r.id === id)!.load()).layout().world, l = vehiclesFor(w.kind), { player: me, racers } = makeField(l[0], [l[1]], w), o = racers[1]; for (const r of racers) r.update(DT, DT, noControls(), 0); me.pos.copy(o.pos); me.progress = o.progress; me.lateral = o.lateral; o.ghost = me.ghost = 0; me.ram = 5; if (home) me.finish = 60; bumpRacers(racers, () => {}); expect(!!o.woe).toBe(!home); expect(me.ram).toBe(home ? 5 : 0); }
  });
});
