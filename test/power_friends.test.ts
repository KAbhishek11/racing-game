/** What a friend's power-up does to the player: the bot is hit at places all round every course, and its time from there is held against that of a twin whom nobody hits. `PRINT=1` shows a table, `N=40` looks at that many places, `RACE=dining,pool` at some races only. */
import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { drive, fly } from '../src/bot';
import { chase, chaseState } from '../src/camera';
import { PlayerCar } from '../src/car';
import { makePlayer } from '../src/field';
import { V } from '../src/path';
import { GLUE, Pocket } from '../src/power';
import { RACES } from '../src/races';
import { type Controls, type RaceEvent, type World, noControls } from '../src/racers';
import { vehiclesFor } from '../src/specs';

declare const process: { env: Record<string, string | undefined> };
vi.setConfig({ testTimeout: 240000 });
const DT = 1 / 60, ONLY = process.env.RACE?.split(','), N = +(process.env.N ?? 5), FAR = 420;
const LEGS: { id: string; w: World }[] = []; for (const r of RACES) { if (ONLY && !ONLY.includes(r.id)) continue; const l = (await r.load()).layout(); LEGS.push({ id: r.id, w: l.world }); if (l.next) LEGS.push({ id: r.id + '+', w: l.next }); }

/** The player at s, under way for a while, and a friend beside them who did it. */
function going(w: World, k: number, s: number, warm = 3) {
  const list = vehiclesFor(w.kind), me = makePlayer(list[k % list.length], w), by = makePlayer(list[(k + 1) % list.length], w), log: RaceEvent[] = []; let time = 5 + k * 1.37; me.pack = [me, by]; me.now = time; me.onEvent = e => log.push(e);
  if (me instanceof PlayerCar) { me.progress = me.safe = s; me.respawn(); } else me.respawn(s);
  const step = (c?: Controls) => { time += DT; me.update(DT, time, c ?? { ...(me instanceof PlayerCar ? drive(me) : fly(me)), boost: false }); if (![me.pos.x, me.pos.y, me.pos.z, me.v, me.quat.x, me.quat.w, me.view.x, me.view.w, me.progress, me.lateral].every(Number.isFinite)) throw new Error(`NaN at ${me.progress}`); };
  for (let t = 0; t < warm; t += DT) step(); log.length = 0; by.pos.copy(me.pos); by.lateral = me.lateral; return { me, by, log, step, get time() { return time; } };
}
const until = (a: ReturnType<typeof going>, to: number, each: () => void = () => {}) => { const t = a.time; while (a.me.reached < to && a.time - t < 60) { a.step(); each(); } return a.time - t; };
const mid = (l: number[]) => [...l].sort((a, b) => a - b)[l.length >> 1];
const all: Record<string, { cost: number; at: string }[]> = {};

describe.each(LEGS)('hit by a friend: $id', ({ id, w }) => {
  const p = w.path;
  it.each(['knock', 'glue'] as const)('%s: costs a little and is soon over', kind => {
    const cost: number[] = [], bad: string[] = [], over: number[] = []; let worst = 0, where = 0, back = 0;
    for (let k = 0; k < N; k++) {
      const s = 30 + (k + .5) / N * p.length, a = going(w, k, s), b = going(w, k, s), me = a.me, to = me.reached + FAR, at = Math.round(p.wrap(me.progress)); if (me.ghost || to > p.length * w.laps || me instanceof PlayerCar && me.lost) continue;
      expect(me.struck(kind, a.by, k & 1 ? 1 : -1), `${id} ${at}`).toBe(true); expect(me.struck('glue', a.by)).toBe(false); let t = 0, taken = 0; const was = V().copy(me.pos);
      const mine = until(a, to, () => { if (me.woe) { t += DT; if (kind === 'knock' && me.view.angleTo(me.quat) > .02) taken += DT; } const j = me.pos.distanceTo(was); if (j > 2.2 && !a.log.includes('respawn')) bad.push(`${at}: leapt ${j.toFixed(1)}`); was.copy(me.pos); }), theirs = until(b, to), lost = a.log.filter(e => e === 'respawn').length - b.log.filter(e => e === 'respawn').length;
      cost.push(mine - theirs); over.push(t); back += Math.max(0, lost); if (mine - theirs > worst) { worst = mine - theirs; where = at; } if (me.woe) bad.push(`${at}: never over it`); if (taken > 1.4) bad.push(`${at}: no control for ${taken.toFixed(1)} s`); if (mine - theirs > 6) bad.push(`${at}: cost ${(mine - theirs).toFixed(1)} s, put back ${lost} times`);
      (all[`${w.kind} ${kind}`] ??= []).push({ cost: mine - theirs, at: `${id} ${at}` });
    }
    if (process.env.PRINT) console.log(`${id.padEnd(11)}${kind.padEnd(6)} n ${cost.length} median ${mid(cost).toFixed(2)} least ${Math.min(...cost).toFixed(2)} worst ${worst.toFixed(2)} at ${where}; woe up to ${Math.max(...over).toFixed(1)} s, put back ${back}`, ...[...new Set(bad)].slice(0, 8));
    expect(bad).toEqual([]); expect(mid(cost)).toBeGreaterThan(kind === 'knock' ? 1.3 : .7); expect(mid(cost)).toBeLessThan(kind === 'knock' ? 4 : 2);
  });
});

describe.each(LEGS.filter(l => !l.id.endsWith('+')))('in between: $id', ({ id, w }) => {
  const p = w.path, car = (me: unknown): me is PlayerCar => me instanceof PlayerCar;
  it('comes out of a knock from anything: standing, backwards, in the air, beside the road, on the gas with no hand on the wheel', () => {
    for (let k = 0; k < Math.max(4, N / 2); k++) for (const how of ['stands', 'backwards', 'high', 'beside', 'idle']) {
      const s = 40 + (k + .3) / Math.max(4, N / 2) * p.length, a = going(w, k, s), { me } = a; if (!car(me) && how !== 'idle') continue;
      if (car(me)) { if (how === 'stands') me.v = 0; else if (how === 'backwards') { if (p.loop[p.index(me.progress)]) continue; me.h = Math.PI; me.v = 12; } else if (how === 'high') { if (me.flying || p.loop[p.index(me.progress)]) continue; me['leave'](me.v, 0, 11); } else if (how === 'beside') for (let t = 0; t < 2 && !me.away.on; t += DT) a.step({ ...noControls(), gas: true, steer: k & 1 ? 1 : -1 }); }
      if (car(me) && me.lost || me.ghost || me.reached + FAR > p.length * w.laps) continue; expect(me.struck('knock', a.by, k & 1 ? 1 : -1)).toBe(true); for (let t = 0; t < 8 && me.woe; t += DT) a.step(how === 'idle' ? { ...noControls(), gas: true } : undefined); expect(me.woe, `${id} ${how} at ${Math.round(s)}`).toBeUndefined();
      const from = me.reached, to = from + 150, t = until(a, to); expect(t, `${id} ${how} at ${Math.round(s)}: on its way again`).toBeLessThan(15);
    }
  });
  it('is hit by nothing else for a while, and being put back ends it', () => {
    const a = going(w, 0, 60), { me } = a; me.rush = 2; me.ram = 5; expect(me.struck('knock', a.by)).toBe(true); expect([me.rush, me.ram]).toEqual([0, 5]); me.respawn(); expect(me.woe).toBeUndefined(); expect(me.view.angleTo(me.quat)).toBeLessThan(1e-3); expect(me.struck('glue', a.by)).toBe(false); for (let t = 0; t < 3.1; t += DT) a.step();
    if (!me.ghost) expect(me.struck('glue', a.by)).toBe(true); const b = going(w, 0, 60); b.me.finish = 1; expect(b.me.struck('glue', b.by)).toBe(false);
  });
  it('the view neither spins nor leaps', () => {
    for (let k = 0; k < 4; k++) for (const hit of [false, true]) {
      const a = going(w, k, 50 + k / 4 * p.length), { me } = a, cam = chaseState(), eye = new THREE.PerspectiveCamera(60, 1.6), was = V(), dir = V(), old = V(); if (me.ghost) continue; cam.fwd.set(0, 0, -1).applyQuaternion(me.quat); cam.cut = true; let most = 0, leap = 0, done = false;
      for (let t = -1; t < 2.5; t += DT) { if (t >= 0 && !done) { done = true; if (hit) me.struck('knock', a.by, 1); } a.step(); chase(eye, cam, me, w, { dt: DT, now: a.time, intro: 0, shake: 0 }); eye.getWorldDirection(dir); if (t > 0) { most = Math.max(most, dir.angleTo(old) / DT); leap = Math.max(leap, eye.position.distanceTo(was)); } old.copy(dir); was.copy(eye.position); }
      if (process.env.PRINT) console.log(`${id.padEnd(11)}view   ${hit ? 'hit  ' : 'plain'} turns ${most.toFixed(1)} rad/s, moves ${leap.toFixed(2)}`); if (hit) { expect(most, `${id} ${k}`).toBeLessThan(5); expect(leap, `${id} ${k}`).toBeLessThan(1.8); }
    }
  });
});

describe('the pocket among friends', () => {
  const { w } = LEGS[0], of = (at: number, more: object = {}) => { const r = makePlayer(vehiclesFor(w.kind)[0], w); r.progress = at; return Object.assign(r, more); };
  it('goes for the nearest friend ahead on the same leg who is still there, and says so', () => {
    const me = of(100), gone = of(110, { gone: true }), next = of(120, { leg: 1 }), ahead = of(130), behind = of(95), k = new Pocket(me, [me, gone, next, ahead, behind], 'glue'), told: unknown[] = []; k.onFling = to => told.push(to);
    expect(k.aim()).toBe(ahead); expect(k.use()[0].what).toBe('use'); expect(told).toEqual([ahead]); expect([ahead.spur, behind.spur]).toEqual([0, 0]); let hit; for (let i = 0; i < 300 && !hit; i++) hit = k.tick(DT)[0]; expect(hit).toMatchObject({ what: 'hit', id: 'glue', on: ahead }); expect(ahead.woe?.kind).toBe('glue');
    k.leg = 1; expect(k.aim()).toBe(next); k.leg = 0; ahead.progress = 100 + GLUE.ahead + 5; expect(k.aim()).toBe(behind);
  });
  it('glue for one who leaves on the way goes to the next, or back into the slot', () => {
    const me = of(100), a = of(120), b = of(90), k = new Pocket(me, [me, a, b], 'glue'), told: unknown[] = []; k.onFling = to => told.push(to); k.use(); Object.assign(a, { gone: true }); for (let i = 0; i < 300 && !b.woe; i++) k.tick(DT); expect(told).toEqual([a, b]); expect(b.woe?.kind).toBe('glue');
    const c = new Pocket(me, [me, a], 'glue'); Object.assign(a, { gone: false }); c.use(); Object.assign(a, { gone: true }); for (let i = 0; i < 300 && c.shot; i++) c.tick(DT); expect(c.slot).toBe('glue'); expect([a.spur, b.spur].every(Number.isFinite)).toBe(true);
  });
});
