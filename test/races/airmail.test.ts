import { describe, expect, it } from 'vitest';
import { FLUE, KITCHEN, layout } from '../../src/races/airmail';
import { newFrame } from '../../src/path';
import { courseTests } from '../course';

const l = layout();
courseTests('airmail', l);

describe('airmail there and back', () => {
  const { path, gates, winds } = l.world, L = path.length, at = (s: number) => { const p = path.frame(((s % L) + L) % L, newFrame()).pos; return [p.x, p.y, p.z]; }, inside = (p: number[], w: { min: number[]; max: number[] }) => p.every((v, i) => v >= w.min[i] && v <= w.max[i]);
  it('never comes back within 50 units of itself', () => {
    let near = Infinity; for (let a = 0; a < L; a += 12) for (let b = a + 160; b < L && L - (b - a) > 160; b += 12) near = Math.min(near, Math.hypot(...at(a).map((v, i) => v - at(b)[i]))); expect(near).toBeGreaterThan(50);
  });
  it('always has the next hoop soon in view', () => {
    const s = gates.filter(g => !('gold' in g && g.gold)).map(g => g.s).sort((a, b) => a - b); s.forEach((v, i) => { const gap = i ? v - s[i - 1] : v + L - s[s.length - 1]; expect(gap, `before hoop ${i}`).toBeGreaterThan(90); expect(gap, `before hoop ${i}`).toBeLessThan(175); });
  });
  it('climbs only where air rises', () => {
    const up = winds!.filter(w => w.push[1] > 0); for (let s = 0; s < L; s += 10) { const p = at(s), slope = (at(s + 5)[1] - at(s - 5)[1]) / 10; if (slope > .2) expect(up.some(w => inside(p, w)), `at ${p.map(Math.round)}`).toBe(true); }
  });
  it('shows smoke and seeds where the wind carries', () => {
    for (const a of l.airs!) { const top = a.kind === 'smoke' ? a.at[1] + 20 : a.at[1]; expect(winds!.some(w => inside([a.at[0], top, a.at[2]], w)), a.kind + a.at).toBe(true); } expect(FLUE.y).toBeGreaterThan(KITCHEN.h);
  });
});
