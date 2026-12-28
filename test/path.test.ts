import { expect, it } from 'vitest';
import { Path, PathDef } from '../src/path';

// A figure of eight whose second half passes 20 above the first.
const EIGHT: PathDef = { halfWidth: 5, points: [[0, 0, 0], [50, 0, 50], [100, 5, 0], [50, 12, -50], [0, 20, 0], [-50, 12, 50], [-100, 5, 0], [-50, 0, -50]] };

it('tells the upper road from the lower one by its height', () => {
  const p = new Path({ ...EIGHT, pads: [[0, 0, 0, 20], [0, 0, 0, 0]], surfaces: [{ id: 'bridge', kind: 'wood', from: [8, -8, 20], to: [-8, 8, 20], y: 20 }] });
  const [up, down] = p.pads.map(q => p.pos[p.index(q.s)].y); expect(up).toBeGreaterThan(18); expect(down).toBeLessThan(2);
  expect(p.surfaceAt(p.pads[0].s)).toBe('wood'); expect(p.surfaceAt(p.pads[1].s)).toBe('track');
});

const COURSES = { dining: () => import('../src/races/dining'), garage: () => import('../src/races/garage'), kitchen: () => import('../src/races/kitchen'), pool: () => import('../src/races/pool'), final: () => import('../src/races/final'), sewing: () => import('../src/races/sewing') };
it.each(Object.entries(COURSES))('points the road the way it really goes, leaning or not: %s', async (_, load) => {
  const { path: p } = (await load()).layout().world; let worst = 0;
  for (let i = 0; i < p.n; i++) { const a = p.pos[(i - 1 + p.n) % p.n], b = p.pos[(i + 1) % p.n], t = p.tan[i], u = p.up[i], r = p.right[i]; worst = Math.max(worst, b.clone().sub(a).normalize().distanceTo(t)); expect(Math.abs(t.dot(u)) + Math.abs(t.dot(r)) + Math.abs(u.dot(r)), 'square to each other at ' + i).toBeLessThan(1e-6); }
  expect(worst).toBeLessThan(1e-6);
});
