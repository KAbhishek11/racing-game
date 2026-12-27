import { describe, expect, it } from 'vitest';
import { gate } from '../src/layout';
import { Path } from '../src/path';

/** A closed ring that rises and falls a little. */
const path = new Path({ halfWidth: 5, points: Array.from({ length: 12 }, (_, i) => { const a = i / 12 * Math.PI * 2; return [Math.cos(a) * 100, 30 + Math.sin(a) * 8, Math.sin(a) * 60]; }) });
const at = [0, 38, 60] as const, plain = gate(path, ...at, 8), i = Math.round(plain.s / path.ds), DEG = 180 / Math.PI;

describe('placing a hoop', () => {
  it('puts it on the course, facing along it, unless told otherwise', () => { expect(plain.pos.distanceTo(path.pos[i])).toBe(0); expect(plain.dir.distanceTo(path.tan[i])).toBe(0); expect(plain).toEqual(gate(path, ...at, 8, { off: [0, 0] })); expect(plain.gold).toBe(false); });
  it('moves it to the right and up, and leaves its place along the course alone', () => {
    const g = gate(path, ...at, 8, { off: [5, 3] }), d = g.pos.clone().sub(plain.pos); expect(d.dot(path.right[i])).toBeCloseTo(5, 5); expect(d.y - path.right[i].y * 5).toBeCloseTo(3, 5); expect(g.s).toBe(plain.s); expect(g.gold).toBe(false);
    const gold = gate(path, ...at, 8, { gold: [5, 3] }); expect(gold.pos.distanceTo(g.pos)).toBe(0); expect(gold.gold).toBe(true);
  });
  it('turns it towards the right and upwards, by degrees', () => {
    const r = gate(path, ...at, 8, { face: [20, 0] }), u = gate(path, ...at, 8, { face: [0, 10] }), both = gate(path, ...at, 8, { face: [-15, 6] });
    expect(r.dir.dot(path.right[i])).toBeGreaterThan(.3); expect(u.dir.angleTo(plain.dir) * DEG).toBeCloseTo(10, 4); expect(u.dir.y).toBeGreaterThan(plain.dir.y); expect(both.dir.dot(path.right[i])).toBeLessThan(-.2);
    for (const g of [r, u, both]) { expect(g.dir.length()).toBeCloseTo(1, 9); expect(g.pos.distanceTo(plain.pos)).toBe(0); }
  });
});
