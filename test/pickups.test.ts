/** Power-ups lying on every course and both legs. `PRINT=1` shows where they are. */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { airway } from '../src/airway';
import { makeField } from '../src/field';
import { APART, CLEAR, EVERY, HOOP, LOOK, PAIR, Pickups, SEEN, SIZE, TOUCH, lay } from '../src/pickups';
import { Sight } from '../src/pickups_sight';
import { type PowerId, SUITS } from '../src/power';
import { type World, moverPose } from '../src/racers';
import { RACES } from '../src/races';
import { SPECS, flies } from '../src/specs';
import { gapTo, scatter } from '../src/stars';

declare const process: { env: Record<string, string | undefined> };
const DT = 1 / 60, SEEDS = [1, 22, 333, 4444, 987654321], legs: { id: string; w: World; count: number }[] = [];
for (const r of RACES) { const l = (await r.load()).layout(); legs.push({ id: r.id, w: l.world, count: l.next ? 8 : 15 }); if (l.next) legs.push({ id: r.id + '+', w: l.next, count: 7 }); }

describe.each(legs)('power-ups in $id', ({ id, w, count }) => {
  const p = w.path, L = p.length, air = flies(w.kind), size = air ? SIZE.air : SIZE.car, stars = SEEDS.map(s => scatter(w, count, s)), all = SEEDS.map((s, i) => lay(w, s, stars[i])), rows = all.map(l => l.filter((s, i) => s.row !== l[i - 1]?.row)), due = Math.round((w.laps * L - CLEAR.end - CLEAR.start) / EVERY);
  if (process.env.PRINT) console.log(id, w.laps, 'x', Math.round(L), all.map(l => `${l.length}: ${l.map(s => Math.round(s.at) + s.id[0]).join(' ')}`).join('\n   '));
  it('come in a steady beat of about 250 units on the road and 300 in the air, the first one soon, the same for the same seed', () => {
    rows.forEach((l, n) => {
      expect(all[n].map(s => [s.at, s.id])).toEqual(lay(w, SEEDS[n], stars[n]).map(s => [s.at, s.id])); expect(l.length).toBeGreaterThanOrEqual(air ? Math.floor(due * .6) : due - 2); expect(l.length).toBeLessThanOrEqual(due + 2); expect(l[0].at).toBeLessThanOrEqual(air ? 430 : CLEAR.first + 2);
      for (const s of all[n]) { expect(s.at).toBeGreaterThanOrEqual(CLEAR.start); expect(s.at).toBeLessThanOrEqual(w.laps * L - CLEAR.end); }
      for (let i = 1; i < l.length; i++) { expect(l[i].at - l[i - 1].at).toBeGreaterThanOrEqual(APART.next); expect(l[i].at - l[i - 1].at).toBeLessThan(air ? 760 : 520); }
    });
    expect(all[0].map(s => s.at)).not.toEqual(all[1].map(s => s.at));
  });
  it('are seen from the driving camera all the way from 60 units before', () => { const sight = Sight.of(w); for (const l of all) for (const s of l) for (let d = 10; d <= SEEN; d += 2.5) expect(sight.clear(s.at - d, s.pos), `${s.id} at ${Math.round(s.at)} from ${d} before`).toBe(true); });
  it.skipIf(air)('lie in twos either side of the middle or alone in a lane, level with the road and all at one height', () => {
    let two = 0, n = 0; for (const l of all) for (let i = 0; i < l.length; i++) {
      const s = l[i], o = l[i + 1], k = p.index(s.at), up = s.pos.clone().sub(s.foot), d = s.foot.clone().sub(p.pos[k]).dot(p.right[k]), first = s.row !== l[i - 1]?.row; if (first) n++; expect(up.length()).toBeCloseTo(l[0].pos.distanceTo(l[0].foot), 4); expect(up.normalize().dot(p.up[k])).toBeGreaterThan(.995); expect(Math.abs(d)).toBeLessThan(TOUCH.car);
      if (!s.aside) { if (Math.abs(d) > .2) expect(Math.abs(d) / p.hw[k]).toBeCloseTo(.45, 1); } else expect(Math.abs(d - s.aside)).toBeLessThan(.2); if (o?.row !== s.row) continue; two++; expect(o.id).not.toBe(s.id); expect(o.at).toBe(s.at); expect([s.aside, o.aside]).toEqual([-PAIR, PAIR]); expect(PAIR * 2).toBeGreaterThan(size * 2.18);
    }
    expect(two / n).toBeGreaterThan(.3);
  });
  it.runIf(air)('hang one by one right on the lit way, square across it, well between two hoops and clear of the rims in the picture', () => {
    const q = new THREE.Vector3(), eye = new THREE.Vector3(), on = new THREE.Vector3(), [back, high] = w.kind === 'copter' ? [9.8, 3.7] : [9.4, 3.5], y = new THREE.Vector3(0, 1, 0);
    for (const l of all) for (const s of l) {
      expect(s.aside).toBe(0); expect(s.pos.distanceTo(airway(p, w.gates, s.at, 0, q))).toBeLessThan(.01); airway(p, w.gates, s.at + 1.5, 0, on).sub(airway(p, w.gates, s.at - 1.5, 0, q)).normalize(); expect(s.tan.dot(on)).toBeGreaterThan(.995); expect(Math.abs(s.up.dot(s.tan))).toBeLessThan(1e-6); expect(s.up.y).toBeGreaterThan(.6);
      for (const g of w.gates) expect(Math.abs(p.delta(g.s, p.wrap(s.at)))).toBeGreaterThanOrEqual(g.sway ? HOOP.sway : HOOP.off);
      for (const d of LOOK) { // both hoops ahead, drawn the way the lens sees them
        airway(p, w.gates, s.at - d, 0, eye); airway(p, w.gates, s.at - d + 24, 0, on).sub(eye).normalize(); eye.addScaledVector(on, -back).y += high; const cam = new THREE.PerspectiveCamera(60, 16 / 9, .1, 2000); cam.position.copy(eye); cam.lookAt(s.pos); cam.updateMatrixWorld(); const wide = size * 1.09 / s.pos.distanceTo(eye) / Math.tan(Math.PI / 6);
        for (const g of w.gates.filter(g => !g.gold).sort((a, b) => p.wrap(a.s - s.at + d) - p.wrap(b.s - s.at + d)).slice(0, 2)) { const u = new THREE.Vector3().crossVectors(g.dir, y).normalize(), v = new THREE.Vector3().crossVectors(u, g.dir); for (let i = 0; i < 48; i++) { const a = i / 24 * Math.PI; q.copy(g.pos).addScaledVector(u, Math.cos(a) * g.r).addScaledVector(v, Math.sin(a) * g.r).applyMatrix4(cam.matrixWorldInverse); if (q.z > -1) continue; q.applyMatrix4(cam.projectionMatrix); expect(Math.hypot(q.x * 16 / 9, q.y), `at ${Math.round(s.at)} from ${d}`).toBeGreaterThan(wide); } }
      }
    }
  });
  it('are of the kinds that suit, all three in turn', () => {
    for (const l of all) { for (const s of l) expect(SUITS[w.kind]).toContain(s.id); for (let i = 1; i < l.length; i++) expect(l[i].id).not.toBe(l[i - 1].id); if (l.length > 2) expect(new Set(l.slice(0, 3).map(s => s.id)).size).toBe(3); }
  });
  it('are within easy reach, clear of everything and never on top of a star', () => {
    const q = new THREE.Vector3(), tip = new THREE.Vector3(), quat = new THREE.Quaternion();
    all.forEach((l, n) => { for (const s of l) {
      const i = p.index(s.at), away = s.foot.clone().sub(air ? airway(p, w.gates, s.at, 0, q) : p.pos[i]), d = Math.abs(away.dot(p.right[i]));
      if (!air) { expect(d).toBeLessThan(p.hw[i] - 1.7); expect(p.gap[i] + p.loop[i]).toBe(0); for (const c of p.patches) if (Math.abs(p.delta(c.s, p.wrap(s.at))) < c.len / 2) expect(Math.abs(away.dot(p.right[i]) - c.d)).toBeGreaterThan(c.w + 1.5); }
      for (const c of w.colliders) expect(gapTo(s.pos, c)).toBeGreaterThan(size + .1); for (const x of stars[n]) if (Math.abs(x.at - s.at) < 200) expect(x.pos.distanceTo(s.pos)).toBeGreaterThan(6);
    } });
    for (const m of w.movers) if (m.r) for (let t = 0; t < 120; t += .13) { moverPose(m, t, q, quat, tip); for (const l of all) for (const s of l) if (gapTo(s.pos, { t: 'cyl', x: tip.x, z: tip.z, r: m.r, y0: tip.y, y1: tip.y + m.h }) < size) throw new Error(`${m.id} runs over one at ${Math.round(s.at)}`); }
  });
  it('are caught when driven through, one of each place, and stay where they are while the slot is full', () => {
    const { player: me } = makeField(SPECS.find(s => s.kind === w.kind)!, [], w), run = (dt: number, v: number, holds: boolean, tier: number, middle = false) => {
      const st = new Pickups(w, 7, [], tier), got: PowerId[] = [], first = st.list.filter((s, i) => s.row !== st.list[i - 1]?.row); let full = 0, last = 0; first.forEach(s => { for (let x = -13; x < 8; x += v * dt) { if (s.at + x < last) continue; last = s.at + x; me.progress = last; me.pos.copy(s.foot).addScaledVector(s.tan, x).addScaledVector(s.right, middle ? -s.aside : 0); const g = st.tick(dt, me, 0, holds, k => { if (holds) return false; got.push(k); return true; }); if (g === 'full') full++; } }); st.dispose(); return { got, full, first: first.map(s => s.id) };
    };
    for (const [v, dt] of [[30, 1 / 120], [70, 1 / 20]]) { const a = run(dt, v, false, 2); expect(a.got).toEqual(a.first); expect(a.full).toBe(0); expect(run(dt, v, false, 2, true).got.length).toBe(a.first.length); const b = run(dt, v, true, 0); expect(b.got).toEqual([]); expect(b.full).toBe(b.first.length); }
    const st = new Pickups(w, 7); for (const s of st.list) { me.progress = s.at; me.pos.copy(s.foot).addScaledVector(s.right, (s.aside < 0 ? -1 : 1) * 6); expect(st.tick(DT, me, 0, false, () => true)).toBeUndefined(); } st.dispose();
  });
});
