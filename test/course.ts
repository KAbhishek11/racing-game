/** Checks every race has to pass. A race's own test file is just: courseTests('<id>', layout()). */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import type { Layout } from '../src/layout';
import { PlayerPlane } from '../src/plane';
import { gatePos, moverPose, noControls, RaceEvent, Racer, World } from '../src/racers';
import { SPECS, flies } from '../src/specs';
import { drive, fly } from '../src/bot';
import { makeField, makeRival } from '../src/field';
import { PlayerCar } from '../src/car';
import { headings } from '../src/copter';

export const DT = 1 / 60;
export function run(r: Racer, limit = 260) {
  const ev: Partial<Record<RaceEvent, number>> = {}; r.onEvent = e => { ev[e] = (ev[e] ?? 0) + 1; }; let t = 0;
  while (!r.finish && t < limit) { t += DT; r.update(DT, t, r instanceof PlayerPlane ? fly(r) : r instanceof PlayerCar ? drive(r) : noControls(), r.progress); if (!Number.isFinite(r.pos.x + r.v)) throw new Error('NaN at ' + t); }
  return { t: +t.toFixed(1), laps: r.lapTimes.map(x => +x.toFixed(1)), ev };
}
const at = (p: THREE.Vector3) => p.toArray().map(Math.round).join();
/** Gap between a point and a solid; negative inside. */
function gapTo(q: THREE.Vector3, c: World['colliders'][number]) {
  if (c.t === 'box') return new THREE.Vector3().copy(q).clamp(c.min, c.max).distanceTo(q);
  return Math.max(Math.hypot(q.x - c.x, q.z - c.z) - c.r, c.y0 - q.y, q.y - c.y1);
}

export function carCourse(w: World) {
  const p = w.path;
  it('has a sensible length and drivable bends', () => { expect(p.length).toBeGreaterThan(500); expect(1 / p.maxK).toBeGreaterThan(8); });
  it('is never too steep', () => { const bad: string[] = []; p.tan.forEach((t, i) => { if (!p.loop[i] && !p.gap[i] && Math.abs(t.y) > .36) bad.push(at(p.pos[i])); }); expect(bad.slice(0, 8)).toEqual([]); });
  it('keeps the road off itself, or well above', () => {
    const bad: string[] = [];
    for (let i = 0; i < p.n; i++) for (let j = i + 24; j < p.n; j++) if (p.n - j + i > 24 && Math.abs(p.pos[i].y - p.pos[j].y) < (p.loop[i] || p.loop[j] ? 3 : 6) && Math.hypot(p.pos[i].x - p.pos[j].x, p.pos[i].z - p.pos[j].z) < p.hw[i] + p.hw[j] + 1) bad.push(`${at(p.pos[i])} / ${at(p.pos[j])}`);
    expect([...new Set(bad)].slice(0, 6)).toEqual([]);
  });
  it('stays over something solid unless it is a bridge, and clear of the edge', () => {
    const bad: string[] = []; for (let i = 0; i < p.n; i++) if (!p.wall[i]) for (const s of [-1, 1]) { const q = p.pos[i].clone().addScaledVector(p.right[i], s * (p.hw[i] + 1)); if (!p.def.grounds!.some(g => q.x > g.x0 && q.x < g.x1 && q.z > g.z0 && q.z < g.z1)) bad.push(at(q)); }
    expect(bad.slice(0, 6)).toEqual([]);
  });
  it('has nothing solid standing on the road', () => {
    const bad: string[] = [];
    for (const c of w.colliders) if (c.t === 'cyl' && !c.support) for (let i = 0; i < p.n; i++) { const y = p.pos[i].y; if (y - .5 >= c.y1 - .1 || y + 5 < c.y0) continue; if (Math.hypot(p.pos[i].x - c.x, p.pos[i].z - c.z) < c.r + p.hw[i] + .4) { bad.push(`prop ${Math.round(c.x)},${Math.round(c.z)} r${c.r.toFixed(1)} on road at ${at(p.pos[i])}`); break; } }
    expect(bad).toEqual([]);
  });
  it('keeps spills and spring pads on the road and off loops and gaps', () => {
    for (const q of [...p.patches, ...p.hops]) { const i = p.index(q.s); expect(p.loop[i] + p.gap[i], at(p.pos[i])).toBe(0); expect(Math.abs(q.d) + q.w, at(p.pos[i])).toBeLessThan(p.hw[i] + .6); }
  });
}
export function airCourse(w: World) {
  const p = w.path;
  it('has clear air the whole way round', () => {
    const bad: string[] = []; for (let i = 0; i < p.n; i++) for (const c of w.colliders) { const g = gapTo(p.pos[i], c); if (g < 4) { bad.push(`${at(p.pos[i])} gap ${g.toFixed(1)} to ${c.t === 'box' ? at(c.min) + '..' + at(c.max) : `cyl ${Math.round(c.x)},${Math.round(c.z)}`}`); break; } }
    expect(bad.filter((_, i) => i % 3 === 0).slice(0, 10)).toEqual([]);
  });
  it('stays inside the room and turns no tighter than a plane can', () => { for (const q of p.pos) { if (w.bounds.round) expect(Math.hypot(q.x, q.z)).toBeLessThan(w.bounds.x - 4); expect(Math.abs(q.x)).toBeLessThan(w.bounds.x - 3); expect(Math.abs(q.z)).toBeLessThan(w.bounds.z - 3); expect(q.y).toBeGreaterThan(4); expect(q.y).toBeLessThan(w.bounds.y - 3); } if (w.kind !== 'copter') expect(1 / p.maxK).toBeGreaterThan(13.5); });
  if (w.kind === 'copter') it('asks no more of a helicopter than it can do: how tight it turns, bends up and down, and how steep it gets', () => {
    const turns = headings(w), slope = p.tan.map(t => Math.asin(t.y)), n = p.n; let tight = 0, bow = 0; for (let i = 0; i < n; i++) { tight = Math.max(tight, Math.abs(turns[i])); bow = Math.max(bow, Math.abs(slope[(i + 3) % n] - slope[(i + n - 3) % n]) / (6 * p.ds)); }
    expect(1 / tight, 'heading comes round no faster than this radius').toBeGreaterThan(12); expect(1 / bow, 'radius of bends up and down').toBeGreaterThan(13); expect(Math.max(...slope) * 57.3, 'climb').toBeLessThan(46); expect(Math.min(...slope) * 57.3, 'drop').toBeGreaterThan(-62);
  });
  it('has hoops in order, clear of furniture wherever they sway', () => {
    const q = new THREE.Vector3(), bad: string[] = []; expect(w.gates.filter(g => !g.gold).length).toBeGreaterThan(6); w.gates.forEach((g, i) => { if (i) expect(g.s).toBeGreaterThanOrEqual(w.gates[i - 1].s); for (let t = 0; t < 8; t += .5) for (const c of w.colliders) if (gapTo(gatePos(g, t, q), c) < 2.2) { bad.push(`hoop ${at(q)}`); return; } });
    expect(bad).toEqual([]);
  });
}
function legTests(w: World) {
  flies(w.kind) ? airCourse(w) : carCourse(w);
  it('leaves room to pass whatever moves', () => {
    const q = new THREE.Vector3(), tip = new THREE.Vector3(), r = new THREE.Quaternion(), p = w.path;
    for (const m of w.movers) if (m.r) for (let t = 0; t < 40; t += .25) { moverPose(m, t, q, r, tip); expect(Number.isFinite(tip.x + tip.y + tip.z)).toBe(true); const n = p.nearest(tip); if (!flies(w.kind) && n.dist < p.hw[n.i]) expect(m.r * 2 + 4.4, `${m.id} blocks the road at ${at(tip)}`).toBeLessThan(p.hw[n.i] * 2); }
  });
  it('can be finished by every vehicle, and by the rivals', () => {
    const specs = SPECS.filter(s => s.kind === w.kind);
    for (const s of specs) {
      const { player } = makeField(s, [], w), a = run(player), b = run(makeRival(s, w, .95, 0));
      console.log(s.name.padEnd(15), 'bot', a.t, a.laps.join('/'), JSON.stringify(a.ev), '| rival', b.t);
      expect(player.finish, s.name).toBeGreaterThan(0); expect(b.t).toBeLessThan(255);
    }
  }, 60000);
}
export function courseTests(id: string, l: Layout) {
  describe(`${id}: first leg`, () => { it('is filed under its own name', () => expect(l.id).toBe(id)); legTests(l.world); });
  if (l.next) describe(`${id}: second leg`, () => legTests(l.next!));
}
