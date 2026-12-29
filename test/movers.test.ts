/** Everything that moves by itself in a room obeys one gravity: swings fit their length, balls turn as far as they roll and turn round for a reason, toys walk steadily, crumbs come to rest. */
import { describe, expect, it } from 'vitest';
import { Matrix4, Quaternion, Vector3 } from 'three';
import { Debris } from '../src/fx';
import { V } from '../src/path';
import { GRAVITY } from '../src/physics';
import { RACES } from '../src/races';
import { type Mover, moverPose, rolled, swingTime } from '../src/racers';

const DT = 1 / 120, all: [string, Mover][] = []; for (const r of RACES) { const l = (await r.load()).layout(); for (const m of [...l.world.movers, ...l.next?.movers ?? []]) all.push([`${r.id} ${m.id}`, m]); }
/** How far below the nail the weight of each one hangs, from its model: a sheet or a curtain counts as two thirds of its length. */
const HANGS: Record<string, number> = { 'airmail sheet_a': 28, 'airmail sheet_b': 28, 'airmail sheet_c': 28, 'airmail sheet_d': 28, 'attic cage': 36, 'balcony towel_a': 20, 'balcony towel_b': 20, 'balcony towel_c': 20, 'balcony towel_d': 20, 'balcony chime': 13.5, 'bedroom biplane': 59.5, 'bedroom sheer': 47, 'cab charm': 71, 'cab nodder': 2.4, 'garden basketA': 27, 'garden basketB': 29, 'garden seat': 68, 'kitchen ladle': 33, 'lighthouse hook': 62, 'lighthouse buoy': 14, 'living balloon': 47, 'sewing pendulum': 30, 'stairs lantern': 80, 'stairs pendulum': 40, 'tower pendulum': 79 };
const of = (by: string) => all.filter(([, m]) => m.move.k === 'slide' && m.move.by === by), at = (m: Mover, t: number) => { const pos = V(), quat = new Quaternion(), tip = V(); moverPose(m, t, pos, quat, tip); return { pos, quat, tip }; };
const time = (m: Mover) => m.move.k === 'still' ? 1 : Math.abs(m.move.time);

describe('things that move by themselves', () => {
  it('swing in the time that fits their length', () => {
    const l = all.filter(([, m]) => m.move.k === 'swing'); for (const [id, m] of l) { expect(HANGS[id], `${id}: say here how far down its weight hangs`).toBeDefined(); if (m.move.k === 'swing') expect(m.move.time / swingTime(HANGS[id], m.move.angle), id).toBeGreaterThan(.95), expect(m.move.time / swingTime(HANGS[id], m.move.angle), id).toBeLessThan(1.05); }
  });
  it('come round to where they were, and never leap or turn with a jerk', () => {
    for (const [id, m] of all) {
      const T = time(m), a = at(m, 3.21), b = at(m, 3.21 + T); expect(a.pos.distanceTo(b.pos), id).toBeLessThan(1e-3); expect(a.quat.angleTo(b.quat), id).toBeLessThan(2e-3); let was = at(m, 0), fast = 0, spin = 0;
      for (let t = DT; t < T; t += DT) { const now = at(m, t); fast = Math.max(fast, now.pos.distanceTo(was.pos) / DT); spin = Math.max(spin, now.quat.angleTo(was.quat) / DT); was = now; } expect(fast, id).toBeLessThan(32); expect(spin, id).toBeLessThan(10);
    }
  });
  it('balls turn exactly as far as they roll, at one speed on the level, and turn round only on a slope or a cushion', () => {
    expect(of('roll').length).toBeGreaterThan(0); for (const [id, m] of of('roll')) if (m.move.k === 'slide') {
      const v = m.move, R = v.ball!, l = V(...v.b).distanceTo(V(...v.a)), mid = (t: number) => { const { pos, quat } = at(m, t); return V(0, R).applyQuaternion(quat).add(pos); }, turned = new Quaternion(), axis = V(); let was = mid(0), q = at(m, 0).quat; const level: number[] = [];
      for (let t = DT; t < v.time; t += DT) {
        const p = mid(t), n = at(m, t).quat, far = p.distanceTo(was), s = rolled(l, v.time, v.slope!, (t - DT / 2) + (m.phase ?? 0) * v.time).s, flat = s > .8 && s < l - .8; axis.copy(p).sub(was);
        turned.copy(n).multiply(q.clone().invert()); if (flat) { level.push(far / DT); expect(2 * Math.acos(Math.min(1, Math.abs(turned.w))) * R / far, `${id} at ${t.toFixed(2)}`).toBeCloseTo(1, 1); const way = V(turned.x, turned.y, turned.z).normalize().multiplyScalar(Math.sign(turned.w)).cross(V(0, 1)); expect(way.dot(axis.normalize()), 'rolls forwards, not back').toBeGreaterThan(.99); expect(p.y - R - v.a[1], 'on the cloth').toBeLessThan(.05); }
        was = p; q = n;
      }
      expect(Math.max(...level) / Math.min(...level), `${id}: one speed`).toBeLessThan(1.001);
      const top = Math.max(...Array.from({ length: 2000 }, (_, i) => mid(i / 2000 * v.time).y)) - R - v.a[1]; if (v.slope!.some(Boolean)) expect(top, `${id}: up the slope as high as its speed carries a rolling ball`).toBeCloseTo(.7 * level[0] ** 2 / GRAVITY, 1); expect(level[0]).toBeGreaterThan(3); expect(level[0]).toBeLessThan(12);
    }
  });
  it('driven toys go at one steady speed, face where they go and turn round standing still', () => {
    for (const [id, m] of of('motor')) if (m.move.k === 'slide') { const T = m.move.time, v: number[] = []; for (let t = 0; t < T; t += DT * 4) { const a = at(m, t), b = at(m, t + DT * 4), go = b.pos.clone().sub(a.pos).setY(0), s = go.length() / DT / 4; v.push(s); if (m.move.face && s > .5) expect(V(0, 0, -1).applyQuaternion(a.quat).setY(0).normalize().dot(go.normalize()), id).toBeGreaterThan(.99); } const top = Math.max(...v), steady = v.filter(s => s > top * .97).length / v.filter(s => s > .01).length; expect(steady, id).toBeGreaterThan(.8); expect(v.filter(s => s < .01).length, `${id} stands`).toBeGreaterThan(5); }
  });
  it('whatever goes round a circle looks where it is going, and leans in when a rotor carries it', () => {
    for (const [id, m] of all) if (m.move.k === 'circle') { const a = at(m, 1), go = at(m, 1.01).pos.sub(a.pos).normalize(), nose = V(0, 0, -1).applyQuaternion(a.quat); expect(nose.dot(go), id).toBeGreaterThan(.99); if (m.move.fly) { const up = V(0, 1).applyQuaternion(a.quat), v = Math.PI * 2 * m.move.r / m.move.time; expect(up.dot(V(...m.move.at).sub(a.pos).normalize()) / up.y, id).toBeCloseTo(v * v / m.move.r / GRAVITY, 3); } }
  });
});

describe('crumbs', () => {
  const mat = new Matrix4(), p = V(), q = new Quaternion(), s = V(), read = (d: Debris) => Array.from({ length: 10 }, (_, i) => { d.mesh.getMatrixAt(i + 1, mat); mat.decompose(p, q, s); return { p: p.clone(), s: s.x }; });
  it('fall by the one gravity, bounce lower each time, and come to rest on what they were kicked up from', () => {
    const d = new Debris(48), y = 6.6; d.kick(V(3, y + .4, 2), V(0, 2, 0), 10); const path: Vector3[][] = []; for (let i = 0; i < 126; i++) { d.tick(1 / 60); path.push(read(d).map(o => o.p)); }
    for (let k = 0; k < 10; k++) {
      const h = path.map(o => o[k].y - y), fall = (h[4] - 2 * h[3] + h[2]) * 3600; expect(fall, 'pull').toBeCloseTo(-GRAVITY, 0); expect(Math.min(...h), 'never through the road').toBeGreaterThan(0);
      const tops = h.filter((x, i) => i > 0 && i < h.length - 1 && x > h[i - 1] && x >= h[i + 1] && x > .12); for (let i = 1; i < tops.length; i++) expect(tops[i]).toBeLessThan(tops[i - 1]);
      expect(h.at(-1), 'lies on it').toBeLessThan(.07); expect(path.at(-1)![k].distanceTo(path.at(-10)![k]), 'still').toBeLessThan(.05);
    }
  });
});
