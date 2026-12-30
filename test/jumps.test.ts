/** Every jump is a real flight: only gravity acts between the lip and the landing, and whoever takes it at any speed the course allows comes down on the road. */
import { describe, expect, it } from 'vitest';
import { drive } from '../src/bot';
import { type Car, PlayerCar, arc, limits } from '../src/car';
import { makeRival } from '../src/field';
import type { World } from '../src/racers';
import { noControls } from '../src/racers';
import { GRAVITY } from '../src/physics';
import { tuning, vehiclesFor } from '../src/specs';
import { makeField } from '../src/field';

declare const process: { env: Record<string, string | undefined> };
const DT = 1 / 60, ids = ['dining', 'garage', 'kitchen', 'pool', 'final', 'sewing', 'cab', 'counter', 'freezer'] as const, deg = 180 / Math.PI;
const load: Record<(typeof ids)[number], () => Promise<{ layout(): { world: World } }>> = { dining: () => import('../src/races/dining'), freezer: () => import('../src/races/freezer'), garage: () => import('../src/races/garage'), kitchen: () => import('../src/races/kitchen'), pool: () => import('../src/races/pool'), final: () => import('../src/races/final'), sewing: () => import('../src/races/sewing'), cab: () => import('../src/races/cab'), counter: () => import('../src/races/counter') };
/** ONLY=garage looks at one race; the table says how each jump is flown. */
const only = process.env.ONLY;
for (const id of ids) if (!only || only === id) describe(id, async () => {
  const w = (await load[id]()).layout().world, p = w.path, { jumps } = limits(w), specs = vehiclesFor(w.kind);
  const tops = specs.map(tuning), slow = Math.min(...tops.map(t => t.top)), fast = Math.max(...tops.map(t => t.top * t.boostTop)) + 4;
  it('says how each jump is flown', () => { for (const j of jumps) { const t = p.tan[(j.a - 1 + p.n) % p.n], A = p.pos[j.a], B = p.pos[j.b], d = Math.hypot(A.x - B.x, A.z - B.z);
    console.log(`${id}: lip ${A.toArray().map(v => v.toFixed(1))} up ${(Math.asin(t.y) * deg).toFixed(1)}° | far edge ${B.toArray().map(v => v.toFixed(1))} slope ${(Math.asin(p.tan[j.b].y) * deg).toFixed(1)}° | across ${d.toFixed(1)}, down ${(A.y - B.y).toFixed(1)} | needs ${j.need.toFixed(1)}, slowest top ${slow.toFixed(1)}, fastest ${fast.toFixed(1)}`); } });
  it('asks no more speed than the slowest one has', () => { for (const j of jumps) { expect(j.need).toBeLessThan(slow); expect(arc(p, j.a, j.b, j.need)).toBeGreaterThan(.5); } });
  it('is flown under gravity alone, at any speed, and always ends on the road', () => {
    const bad: string[] = [];
    for (const j of jumps) for (const who of ['me', 'rival']) for (const v of [0, 20, slow, fast - 4, fast]) {
      const spec = specs[0], c = (who === 'me' ? makeField(spec, [], w).player : makeRival(spec, w, .95, 0)) as Car, x = c as unknown as { vy: number; y: number }; c.progress = p.wrap((j.a - 26) * p.ds) + p.length; c.v = v; let t = 5, ev = '', high = 0, len = 0, was: number[] | undefined, over = false, bumps = 0; c.onEvent = e => { ev += e + ' '; if (e === 'bump') bumps++; };
      for (let k = 0; k < 60 * 6; k++) { t += DT; if (v && !c.flying && !over) c.v = Math.max(c.v, v); const f = c.flying, hit = bumps; c.update(DT, t, c instanceof PlayerCar ? { ...drive(c), gas: true, brake: false, boost: v === fast } : noControls(), c.progress);
        if (c.flying) { over ||= p.gap[p.index(c.progress)] === 1; len += DT; high = Math.max(high, c.alt); if (f && was) { const g = (was[1] - x.vy) / DT; if (Math.abs(g - GRAVITY) > .01) bad.push(`${id} ${who} ${v}: gravity ${g}`); if (bumps === hit && Math.abs(c.v - was[0]) > 1e-6) bad.push(`${id} ${who} ${v}: speed changes in the air`); } was = [c.v, x.vy]; } else { was = undefined; if (over) break; } }
      const past = p.delta(j.b * p.ds, p.wrap(c.progress)); console.log(`${id} ${who.padEnd(5)} from ${v.toFixed(0).padStart(2)}: ${len.toFixed(2)} s in the air, down ${past.toFixed(1)} past the edge, impact ${c.impact.toFixed(1)}, then ${c.v.toFixed(1)} ${ev}`);
      if (!over || past < -.5 || /respawn/.test(ev)) bad.push(`${id} ${who} ${v}: ${over ? 'down at ' + past.toFixed(1) : 'never flew'} ${ev}`);
      // It comes down on open, nearly straight road, with some left to get its grip back.
      for (let o = 1; o <= 8; o++) { const i = p.index(c.progress + o); if (p.gap[i] || p.loop[i]) bad.push(`${id} ${who} ${v}: comes down in the next jump or loop`); else if (v < fast && Math.abs(p.k[i]) > .045) { bad.push(`${id} ${who} ${v}: comes down at ${past.toFixed(1)} in a bend, ${p.k[i].toFixed(3)}`); break; } } }
    expect(bad).toEqual([]);
  });
});
