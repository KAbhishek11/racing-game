/** Stars on every course. `STARS=1 npx vitest run test/stars.test.ts --disable-console-intercept` prints how many people catch. */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { airway } from '../src/airway';
import { drive, fly } from '../src/bot';
import { PlayerCar } from '../src/car';
import { makeField } from '../src/field';
import { PlayerPlane } from '../src/plane';
import { World, moverPose, noControls } from '../src/racers';
import { RACES } from '../src/races';
import { SPECS, flies } from '../src/specs';
import { QUIET, Stars, gapTo, scatter } from '../src/stars';
import { driver, pilot } from './people';

declare const process: { env: Record<string, string | undefined> };
const DT = 1 / 60, COUNT = 15, SEEDS = [1, 22, 333, 4444, 55555, 987654321];
const legs: { id: string; w: World; count: number }[] = [];
for (const r of RACES) { const l = (await r.load()).layout(); legs.push({ id: r.id, w: l.world, count: l.next ? 8 : COUNT }); if (l.next) legs.push({ id: r.id + '+', w: l.next, count: 7 }); }

describe.each(legs)('stars in $id', ({ w, count }) => {
  const p = w.path, L = p.length, air = flies(w.kind), all = SEEDS.map(s => scatter(w, count, s));
  it('puts out the right number, spread over the laps, the same for the same seed', () => {
    all.forEach((l, n) => {
      expect(l).toHaveLength(count); expect(l.map(s => s.pos.toArray())).toEqual(scatter(w, count, SEEDS[n]).map(s => s.pos.toArray()));
      for (let k = 0; k < w.laps; k++) { const here = l.filter(s => Math.floor(s.at / L) === k).length; expect(here).toBeGreaterThanOrEqual(Math.floor(count / w.laps)); expect(here).toBeLessThanOrEqual(Math.ceil(count / w.laps)); }
      for (const s of l) { expect(s.at).toBeGreaterThan(QUIET.start); expect(s.at).toBeLessThan(w.laps * L - QUIET.end); }
      for (let i = 1; i < l.length; i++) expect(l[i].at - l[i - 1].at).toBeGreaterThan(7);
    });
    expect(all[0].map(s => s.at)).not.toEqual(all[1].map(s => s.at)); expect(all.some(l => l.some((s, i) => i && s.at - l[i - 1].at < 12)), 'some in a row').toBe(true);
  });
  it('keeps them within reach and clear of everything', () => {
    const q = new THREE.Vector3(), tip = new THREE.Vector3(), quat = new THREE.Quaternion();
    for (const l of all) for (const s of l) {
      const i = p.index(s.at), away = s.foot.clone().sub(air ? airway(p, w.gates, s.at, 0, q) : p.pos[i]), d = away.dot(p.right[i]);
      if (air) { expect(away.length()).toBeLessThan(2.7); expect(Math.abs(s.pos.x)).toBeLessThan(w.bounds.x - 2.9); expect(Math.abs(s.pos.z)).toBeLessThan(w.bounds.z - 2.9); for (const g of w.gates) expect(g.pos.distanceTo(s.pos)).toBeGreaterThan(5); }
      else {
        expect(Math.abs(d)).toBeLessThan(p.hw[i] - 1.7); expect(p.gap[i] + p.loop[i]).toBe(0);
        for (const c of p.patches) if (Math.abs(p.delta(c.s, p.wrap(s.at))) < c.len / 2) expect(Math.abs(d - c.d), c.kind).toBeGreaterThan(c.w + 1.5);
      }
      for (const c of w.colliders) expect(gapTo(s.pos, c)).toBeGreaterThan(1.6);
    }
    for (const m of w.movers) if (m.r) for (let t = 0; t < 120; t += .13) { moverPose(m, t, q, quat, tip); for (const l of all) for (const s of l) if (gapTo(s.pos, { t: 'cyl', x: tip.x, z: tip.z, r: m.r, y0: tip.y, y1: tip.y + m.h }) < 1.5) throw new Error(`${m.id} runs over a star at ${s.pos.toArray().map(Math.round)}`); }
  });
  it('is caught when driven through, at any speed and frame rate, and only then', () => {
    const mine = SPECS.find(s => s.kind === w.kind)!;
    for (const [v, dt] of [[30, 1 / 120], [70, 1 / 20]]) {
      const { player: me } = makeField(mine, [], w), st = new Stars(w, count, 7); let got = 0, last = 0;
      st.list.forEach(s => { for (const off of [-10, 0]) for (let x = off - 3; x < off + 6; x += v * dt) { if (s.at + x < last) continue; last = s.at + x; me.progress = last; me.pos.copy(s.foot).addScaledVector(s.tan, x); if (off) me.pos.addScaledVector(s.right, 60); got += st.tick(dt, me, 0, 0); } });
      expect(got).toBe(count); st.dispose();
      const far = new Stars(w, count, 7); for (const s of far.list) { me.progress = s.at; me.pos.copy(s.foot).addScaledVector(s.right, 6); expect(far.tick(dt, me, 0, 0)).toBe(0); }
    }
  });
  if (air) it('is caught all the same by a plane whose shown distance still trails after a cut', () => {
    const { player: me } = makeField(SPECS.find(s => s.kind === w.kind)!, [], w), st = new Stars(w, count, 7); let got = 0;
    for (const s of st.list) { (me as PlayerPlane).place(s.at, 0); me.pos.copy(s.foot); me.progress = s.at - 60; got += st.tick(DT, me, 0, 0); } expect(got).toBe(count); st.dispose();
  });
});

/** Whole races by one person who pays no attention to the stars. */
function race(w: World, count: number, seed: number, slop: number) {
  const list = SPECS.filter(s => s.kind === w.kind), { player: me } = makeField(list[seed % list.length], [], w), hand = (flies(w.kind) ? pilot : driver)(seed, Math.max(.01, slop)) as (r: PlayerCar | PlayerPlane, t: number) => ReturnType<typeof noControls>, st = new Stars(w, count, seed * 71); let t = 0, got = 0;
  while (!me.finish && t < 260) { t += DT; me.update(DT, t, slop ? hand(me, t) : me instanceof PlayerPlane ? fly(me) : drive(me as PlayerCar)); got += st.tick(DT, me, t, t); }
  st.dispose(); return got;
}
describe('catching without trying', () => {
  it('gives an average player about a third to a half of them', () => {
    const out = ['race'.padEnd(12) + 'average'.padEnd(26) + 'clumsy'.padEnd(26) + 'autopilot'], N = 6, sums = [0, 0];
    for (const { id, w, count } of legs) {
      const got = [.5, 1, 0].map(slop => Array.from({ length: slop ? N : 2 }, (_, i) => race(w, count, i + 1, slop))), avg = got.map(x => x.reduce((a, b) => a + b, 0) / x.length * COUNT / count);
      out.push(`${id} ${w.kind}`.padEnd(12) + got.map((x, i) => `${x.join(' ')}  = ${avg[i].toFixed(1)}`.padEnd(26)).join('')); sums[0] += avg[0] / legs.length; sums[1] += avg[1] / legs.length;
      if (!process.env.STARS) { expect(avg[0], id).toBeGreaterThan(3.5); expect(avg[0], id).toBeLessThan(11); expect(avg[1], id).toBeGreaterThan(2.5); }
    }
    out.push(`mean        ${sums.map(x => x.toFixed(1)).join('  ')} of ${COUNT}`); if (process.env.STARS) console.log(out.join('\n')); else { expect(sums[0]).toBeGreaterThan(5); expect(sums[0]).toBeLessThan(8.5); }
  }, 60000);
});
