import { describe, expect, it } from 'vitest';
import { drive } from '../../src/bot';
import { type Car, PlayerCar, arc, limits } from '../../src/car';
import { makeField, makeRival } from '../../src/field';
import { noControls } from '../../src/racers';
import { TUBS, layout } from '../../src/races/counter';
import { starters, tuning, vehiclesFor } from '../../src/specs';
import { courseTests } from '../course';

courseTests('counter', layout());

/** The leap over the aisle, as test/jumps.test.ts has it for the houses: real flight, and nobody ends beside the road whatever speed they come at. */
describe('the leap over the aisle', () => {
  const w = layout().world, p = w.path, { jumps } = limits(w), tops = vehiclesFor('car').map(tuning), slow = Math.min(...tops.map(t => t.top)), fast = Math.max(...tops.map(t => t.top * t.boostTop)) + 4;
  it('is the only one, and asks no more speed than the slowest one has', () => { expect(jumps.length).toBe(1); expect(jumps[0].need).toBeLessThan(slow); expect(arc(p, jumps[0].a, jumps[0].b, jumps[0].need)).toBeGreaterThan(.5); });
  it('ends on straight road at any speed', () => {
    const j = jumps[0], bad: string[] = [];
    for (const who of ['me', 'rival']) for (const v of [0, 20, slow, fast - 4, fast]) {
      const spec = starters('car')[0], c = (who === 'me' ? makeField(spec, [], w).player : makeRival(spec, w, .95, 0)) as Car; c.progress = p.wrap((j.a - 26) * p.ds) + p.length; c.v = v; let t = 5, over = false, ev = ''; c.onEvent = e => { ev += e + ' '; };
      for (let k = 0; k < 360; k++) { t += 1 / 60; if (v && !c.flying && !over) c.v = Math.max(c.v, v); c.update(1 / 60, t, c instanceof PlayerCar ? { ...drive(c), brake: !v && k % 2 === 0, boost: v === fast } : noControls(), c.progress); if (c.flying) over ||= p.gap[p.index(c.progress)] === 1; else if (over) break; }
      const past = p.delta(j.b * p.ds, p.wrap(c.progress)); if (process.env.SAY) console.log(who, v.toFixed(0), 'down', past.toFixed(1), 'past the edge, impact', c.impact.toFixed(1), ev); if (!over || past < -.5 || /respawn/.test(ev)) bad.push(`${who} ${v}: ${past.toFixed(1)} ${ev}`);
      for (let o = 1; o <= 8; o++) if (v < fast && Math.abs(p.k[p.index(c.progress + o)]) > .045) { bad.push(`${who} ${v}: comes down in a bend, ${past.toFixed(1)} past the edge`); break; }
    }
    expect(bad).toEqual([]);
  });
});
declare const process: { env: Record<string, string | undefined> };

/** Both edges of the road, over a lap: tubs stand near enough to be raced round, and never in the way. */
it('goes close round every tub', () => { const p = layout().world.path; for (const [x, z, r] of TUBS) { const gap = Math.min(...p.pos.map((q, i) => Math.hypot(q.x - x, q.z - z) - r - p.hw[i])); if (process.env.SAY) console.log('tub', x, z, gap.toFixed(1)); expect(gap).toBeGreaterThan(.4); expect(gap).toBeLessThan(6); } });
