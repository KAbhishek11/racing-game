import { describe, expect, it } from 'vitest';
import { hoops } from '../src/layout';
import { Path } from '../src/path';
import { layout as balcony } from '../src/races/balcony';
import { layout as bedroom } from '../src/races/bedroom';
import { layout as stairs } from '../src/races/stairs';

const DEG = 180 / Math.PI, ring = (p: Path, ...s: number[]) => s.map(k => { const q = p.pos[Math.round(k * p.n)]; return [q.x, q.y, q.z, 8] as [number, number, number, number]; });
/** A closed ring, and a long thin lap whose two sides pass 40 apart. */
const path = new Path({ halfWidth: 5, points: Array.from({ length: 12 }, (_, i) => { const a = i / 12 * Math.PI * 2; return [Math.cos(a) * 100, 30 + Math.sin(a) * 8, Math.sin(a) * 60]; }) });
const thin = new Path({ halfWidth: 5, points: [[-150, 30, 0], [0, 30, 0], [150, 30, 0], [170, 30, 20], [150, 30, 40], [0, 30, 40], [-150, 30, 40], [-170, 30, 20]] });

describe('a lap of hoops', () => {
  it('puts each one exactly where it is told, in order, with its size and sway', () => {
    const sway = { by: [0, 3, 0] as [number, number, number], time: 8 }, l = ring(path, .1, .3, .5, .7, .9), g = hoops(path, l.map((h, i) => i === 2 ? [...h, sway] : h));
    g.forEach((o, i) => { expect(o.pos.toArray()).toEqual(l[i].slice(0, 3)); expect(o.r).toBe(8); expect(o.gold).toBe(false); if (i) expect(o.s).toBeGreaterThan(g[i - 1].s); }); expect(g[2].sway).toBe(sway); expect(g[1].sway).toBeUndefined();
  });
  it('turns each halfway between its neighbours, round the start line too, but at most 50 degrees from the way in', () => {
    const turns = (...s: number[]) => { const g = hoops(path, ring(path, ...s), 180), n = g.length; return g.map((o, i) => { const a = o.pos.clone().sub(g[(i + n - 1) % n].pos), b = g[(i + 1) % n].pos.clone().sub(o.pos); expect(o.dir.length()).toBeCloseTo(1, 9); return [o.dir.angleTo(a) * DEG, o.dir.angleTo(b) * DEG, a.angleTo(b) * DEG]; }); };
    for (const [a, b] of turns(.05, .15, .25, .35, .45, .55, .65, .75, .85, .95)) expect(a).toBeCloseTo(b, 6);
    const few = turns(.1, .3, .5, .7, .9), sharp = few.filter(t => t[2] > 100); expect(sharp.length).toBeGreaterThan(0); expect(sharp.length).toBeLessThan(5);
    for (const [a, b, all] of few) { expect(a).toBeCloseTo(Math.min(50, all / 2), 6); expect(a + b).toBeCloseTo(all, 6); }
  });
  it('never turns one far from the way the course runs, however crooked the others lie', () => {
    const bent = ring(path, .1, .16, .5); bent[1][0] -= 8; const off = (most: number) => hoops(path, bent, most).map(o => o.dir.angleTo(path.tan[Math.round(o.s / path.ds)]) * DEG), free = off(180); expect(Math.max(...free)).toBeGreaterThan(25); for (const most of [25, 5]) off(most).forEach((a, i) => expect(a).toBeCloseTo(Math.min(most, free[i]), 6));
    for (const o of hoops(path, ring(path, .25, .75))) expect(o.dir.angleTo(path.tan[Math.round(o.s / path.ds)])).toBeLessThan(1e-9); // straight there and back
  });
  it('keeps to the right side where the course passes itself, and says so if a hoop is out of order', () => {
    const g = hoops(thin, [[0, 34, 6, 8], [150, 30, 0, 8], [0, 34, 34, 8]]); expect(g[2].s).toBeGreaterThan(thin.length / 2); expect(() => hoops(thin, [[0, 30, 40, 8], [100, 30, 0, 8]])).toThrow(/hoop 1/);
  });
});

describe('the paper plane courses', () => {
  it.each([['bedroom', bedroom], ['stairs', stairs], ['balcony', balcony]] as const)('%s: big hoops in racing order, near the course and facing along it, with time between them', (_, layout) => {
    const { path: p, gates } = layout().world, g = gates.filter(o => !o.gold); expect(g.length).toBeGreaterThan(7); expect(g.length).toBeLessThan(12);
    g.forEach((o, i) => {
      const at = Math.round(o.s / p.ds), what = `hoop ${i}`, next = g[(i + 1) % g.length]; if (i) expect(o.s, what).toBeGreaterThan(g[i - 1].s); expect(o.r, what).toBeGreaterThanOrEqual(8); expect(p.wrap(next.s - o.s), what).toBeGreaterThan(95);
      expect(o.pos.distanceTo(p.pos[at]), what).toBeLessThan(9); if (o.sway) expect(o.pos.distanceTo(p.pos[at]), what).toBeLessThan(6); expect(o.dir.angleTo(p.tan[at]) * DEG, what).toBeLessThan(25.01);
    });
  });
});
