import { describe, expect, it } from 'vitest';
import { InstancedMesh, Mesh } from 'three';
import { airway } from '../src/airway';
import { Rings } from '../src/fx';
import { V } from '../src/path';
import { RACES } from '../src/races';
import { World, gatePos } from '../src/racers';
import { flies } from '../src/specs';

const worlds: [string, World][] = [];
for (const r of RACES) { const l = (await r.load()).layout(); if (flies(l.world.kind)) worlds.push([r.id, l.world]); if (l.next && flies(l.next.kind)) worlds.push([r.id + '+', l.next]); }

describe.each(worlds)('the road in the air: %s', (_, w) => {
  const p = w.path, a = V(), b = V(), c = V(), times = [0, 1.3, 3.1, 4.7];
  it('runs through the middle of every hoop, wherever it has swayed to', () => {
    for (const t of times) for (const g of w.gates) if (!g.gold) expect(airway(p, w.gates, g.s, t, a).distanceTo(gatePos(g, t, b))).toBeLessThan(.02);
  });
  it('has no jumps, and no bend a plane cannot fly', () => {
    let gap = 0, tight = 1e9, where = 0;
    for (const t of times) for (let s = 0; s < p.length; s += 1) {
      airway(p, w.gates, s, t, b); gap = Math.max(gap, a.copy(b).distanceTo(airway(p, w.gates, s + .25, t, c)));
      airway(p, w.gates, s - 4, t, a); airway(p, w.gates, s + 4, t, c); const u = b.clone().sub(a), v = c.clone().sub(b), turn = u.angleTo(v), r = (u.length() + v.length()) / 2 / Math.max(turn, 1e-6); if (r < tight) { tight = r; where = s; }
    }
    expect(gap).toBeLessThan(.6); expect(tight, `at ${where}`).toBeGreaterThan(10);
  });
  it('closes over the lap', () => { for (const t of times) expect(airway(p, w.gates, p.length - .01, t, a).distanceTo(airway(p, w.gates, .01, t, b))).toBeLessThan(.1); });
  it('is drawn along the same line, just below it, from the plane onwards, in four calls, and one more for a moment after a hoop', () => {
    const rings = new Rings(w.gates, p), [hoops, film, , lane] = rings.group.children as Mesh[]; expect(hoops).toBeInstanceOf(InstancedMesh); expect(rings.group.children).toHaveLength(5); expect(rings.group.children[2].visible).toBe(false); expect(film.visible).toBeDefined();
    for (const s of [-8, 40, p.length - 30, p.length * 2 + 200]) for (const t of times) {
      rings.tick(1 / 60, t, 0, s, t); const at = lane.geometry.getAttribute('position'), rows = at.count / 2, from = Math.floor((s - 2) / 2) * 2; expect(rows * 2).toBeGreaterThan(125);
      for (let i = 0; i < rows; i++) { a.fromBufferAttribute(at, i * 2).add(b.fromBufferAttribute(at, i * 2 + 1)).multiplyScalar(.5); airway(p, w.gates, from + i * 2, t, c); expect(Math.hypot(a.x - c.x, a.z - c.z)).toBeLessThan(.01); expect(c.y - a.y).toBeCloseTo(2.1, 2); }
    }
  });
});
