import { Color, Mesh, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { HOUSE } from '../src/climate/house';
import type { Layout } from '../src/layout';
import { gatePos } from '../src/racers';
import { layout as attic } from '../src/races/attic';
import { layout as bedroom } from '../src/races/bedroom';
import { layout as dining } from '../src/races/dining';
import { layout as garage } from '../src/races/garage';
import { layout as kitchen } from '../src/races/kitchen';
import { layout as living } from '../src/races/living';
import { layout as sewing } from '../src/races/sewing';
import { layout as stairs } from '../src/races/stairs';
import { layout as tower } from '../src/races/tower';

const ROOMS = { dining, living, bedroom, garage, kitchen, sewing, attic, stairs, tower }, setting = (layout: Layout, lite = false) => ({ layout, level: 1, exposure: 1, sun: new Vector3(1, .3, .2), sunColor: new Color(), lite });
const made = (l: Layout, name: string) => (HOUSE[l.id](setting(l))!.add ?? []).find(m => m.name === name) as Mesh | undefined;
const numbers = (m: Mesh, k = 'position') => Array.from(m.geometry.attributes[k].array);

it('has something for every room of both houses', () => expect(Object.keys(HOUSE).sort()).toEqual(Object.keys(ROOMS).sort()));

describe.each(Object.entries(ROOMS))('air of the %s', (id, layout) => {
  const l = layout();
  it('is left out on the weakest devices, and draws little on the others', () => {
    expect(HOUSE[id](setting(l, true))).toBeUndefined(); const c = HOUSE[id](setting(l))!; expect((c.add ?? []).length + (c.shade?.haze ? 1 : 0)).toBeGreaterThan(0); expect((c.add ?? []).length).toBeLessThan(3);
    for (const m of c.add ?? []) expect((m as Mesh).geometry.index!.count / 3, m.name).toBeLessThan(800);
  });
  it('is the same every time', () => { const all = () => (HOUSE[id](setting(l))!.add ?? []).map(m => numbers(m as Mesh)); expect(all()).toEqual(all()); });
  it('stands still for people who asked for less motion', () => {
    const c = HOUSE[id](setting(l))!, u = (c.shade?.uniforms ?? ((c.add![0] as Mesh).material as unknown as { uniforms: Record<string, { value: number }> }).uniforms).uClock as { value: number }, from = u.value;
    c.tick!(1, false, true); c.tick!(5, false, true); expect(u.value).toBe(from); c.tick!(5.05, true, true); expect(u.value).toBeGreaterThan(from); c.tick!(500, true, true); expect(u.value - from, 'no leap after a pause').toBeLessThan(.2);
  });
  it('keeps steam off the course', () => {
    const m = made(l, 'steaming'); if (!m) return; const at = numbers(m), how = numbers(m, 'how'), p = l.world.path;
    for (let i = 0; i < at.length / 3; i += 4) { const [x, y, z] = at.slice(i * 3), wide = how[i * 4], tall = how[i * 4 + 1]; for (const q of p.pos) if (q.y > y - 8 && q.y < y + tall) expect(Math.hypot(q.x - x, q.z - z), `steam at ${x}, ${z}`).toBeGreaterThan(wide + 3); }
  });
  it('keeps cobwebs out of the hoops and off the course', () => {
    const m = made(l, 'cobwebs'); if (!m) return; const at = numbers(m), q = new Vector3(), v = (k: number) => new Vector3(...at.slice(k * 3, k * 3 + 3));
    for (let i = 0; i < at.length / 3; i += 3) { const [a, b, c] = [v(i), v(i + 1), v(i + 2)]; for (let s = 0; s <= 6; s++) for (let t = 0; t <= 6 - s; t++) { const w = a.clone().addScaledVector(b.clone().sub(a), s / 6).addScaledVector(c.clone().sub(a), t / 6), name = `web at ${a.toArray()}`;
      expect(Math.min(...l.world.path.pos.map(x => x.distanceTo(w))), `${name}, course`).toBeGreaterThan(6); for (const g of l.world.gates) for (let e = 0; e < 8; e += 1) expect(gatePos(g, e, q).distanceTo(w), `${name}, hoop`).toBeGreaterThan(g.r); } }
  });
});
