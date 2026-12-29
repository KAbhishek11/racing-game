/** The sleeping cat never lies in anyone's way: every place in src/cat/race.ts and src/cat/home.ts against the course of its race. And whoever races gets to see her. */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { airway } from '../src/airway';
import { drive, fly } from '../src/bot';
import { chase, chaseState } from '../src/camera';
import { HOME } from '../src/cat/home';
import { RACE } from '../src/cat/race';
import type { Nap } from '../src/cat/types';
import { makeField } from '../src/field';
import type { Layout } from '../src/layout';
import { V } from '../src/path';
import { World, gatePos } from '../src/racers';
import { RACES } from '../src/races';
import { flies, vehiclesFor } from '../src/specs';
import { gapTo, scatter, sweep } from '../src/stars';

const files = import.meta.glob<{ layout: () => Layout }>('../src/races/*.ts', { eager: true }), rooms: Record<string, Layout> = {};
const room = (id: string) => rooms[id] ??= files[`../src/races/${id}.ts`].layout();
/** The world of a race, or of both its legs, that a place has to keep clear of. A shot of the home screen named <id>_air shows the second leg. */
const worlds = (id: string): World[] => { const l = room(id.replace('_air', '')) as Layout & { next?: World }; return l.next ? [l.world, l.next] : [l.world]; };

/** Half her width, height and depth for a size of 1, fur and tail tip included; a little more than the model. */
const HALF = { x: .53, y: .46, z: .47 }, TIMES = [0, .13, .25, .38, .5, .63, .75, .88];
/** Points all over her, curled up: a dome on her cushion. */
function body(n: Nap) {
  const e = new THREE.Euler((n.lean?.[0] ?? 0) * Math.PI / 180, n.ry * Math.PI / 180, (n.lean?.[1] ?? 0) * Math.PI / 180, 'YXZ'), out = [V(0, HALF.y / 2)];
  for (let i = 0; i <= 5; i++) for (let j = 0, m = i === 5 ? 1 : 20; j < m; j++) { const up = i / 5 * Math.PI / 2, a = j / m * Math.PI * 2; out.push(V(Math.cos(a) * Math.cos(up) * HALF.x, Math.sin(up) * HALF.y, Math.sin(a) * Math.cos(up) * HALF.z)); }
  return out.map(p => p.multiplyScalar(n.size).applyEuler(e).add(V(...n.at)));
}
const boxGap = (q: THREE.Vector3, x: number[], y: number[], z: number[]) => Math.hypot(Math.max(0, x[0] - q.x, q.x - x[1]), Math.max(0, y[0] - q.y, q.y - y[1]), Math.max(0, z[0] - q.z, q.z - z[1]));

/** Smallest distances from her to everything that is raced on or through, or moves. For planes `way` is to the line through the hoops as it bends with them, for cars to the road and the air a car needs above it. */
export function clearances(n: Nap, w: World) {
  const b = body(n), p = w.path, q = V(), near = (f: (q: THREE.Vector3) => number) => Math.min(...b.map(f)), air = flies(w.kind);
  let way = Infinity; for (let i = 0; i < p.n; i += 2) {
    if (p.pos[i].distanceTo(b[0]) > way + n.size + 20) continue;
    if (air) for (const t of TIMES) { airway(p, w.gates, i * p.ds, t * 5, q); way = Math.min(way, near(o => o.distanceTo(q))); }
    else for (let d = -1; d <= 1; d += .25) for (const h of [0, 3, 6]) { q.copy(p.pos[i]).addScaledVector(p.right[i], d * p.hw[i]).addScaledVector(p.up[i], h); way = Math.min(way, near(o => o.distanceTo(q))); }
  }
  let hoop = Infinity; for (const g of w.gates) for (const t of TIMES) { gatePos(g, t * (g.sway?.time ?? 1), q); const c = q.clone(); hoop = Math.min(hoop, near(o => o.distanceTo(c) - g.r)); }
  const stars = Math.min(...[1, 2, 3].flatMap(s => scatter(w, 12, s).map(o => near(c => c.distanceTo(o.pos)))));
  const mover = Math.min(Infinity, ...sweep(w).map(c => near(o => gapTo(o, c)))), wind = Math.min(Infinity, ...w.winds.map(o => near(c => boxGap(c, [o.min[0], o.max[0]], [o.min[1], o.max[1]], [o.min[2], o.max[2]]))));
  /** Free ground a car may roll onto: from a little under the top to above a car standing on it. */
  const ground = Math.min(Infinity, ...(p.def.grounds ?? []).map(g => near(o => boxGap(o, [g.x0, g.x1], [g.y - 2, g.y + 14], [g.z0, g.z1]))));
  return { way, hoop, stars, mover, wind, ground };
}

/** How the driver sees her in the second lap on a screen of 1280 by 720: seconds in the picture with nothing solid before her (what the room's colliders know of), seconds of these outside its middle ninth, and her greatest length there in pixels. */
function seen(n: Nap, w: World, second: boolean, hz = 10) {
  const p = makeField(vehiclesFor(w.kind)[0], [], w, second ? [0] : undefined, 30).player, cam = new THREE.PerspectiveCamera(60, 16 / 9, .3, 2400), state = chaseState(), dt = 1 / 60, len = w.path.length, q = V(), v = V(), out = { all: 0, beside: 0, px: 0 };
  const pts = [V(-.3, .25, 0), V(0, .35, 0), V(.3, .25, 0)].map(o => o.multiplyScalar(n.size).applyAxisAngle(V(0, 1, 0), n.ry * Math.PI / 180).add(V(...n.at))), walls = w.colliders.filter(c => pts.every(o => gapTo(o, c) > 0));
  const hidden = (o: THREE.Vector3) => { const d = o.distanceTo(cam.position); for (let s = 2; s < d - 2; s += 2) if (walls.some(c => gapTo(q.lerpVectors(cam.position, o, s / d), c) === 0)) return true; return false; };
  state.fwd.set(0, 0, -1).applyQuaternion(p.quat); for (let i = 1, t = 0; i < 60 * 150 && p.progress < Math.min(w.laps, 2) * len; i++) {
    t += dt; p.update(dt, t, (flies(w.kind) ? fly : drive as any)(p as any)); chase(cam, state, p, w, { dt, now: t, intro: 0, shake: 0, time: t }); if (w.laps > 1 && p.progress < len || i % (60 / hz)) continue;
    cam.updateMatrixWorld(); v.copy(pts[1]).project(cam); const px = n.size * 360 / Math.tan(cam.fov * Math.PI / 360) / pts[1].distanceTo(cam.position); if (v.z > 1 || Math.abs(v.x) > .95 || Math.abs(v.y) > .95 || px < 35 || pts.filter(hidden).length > 1) continue;
    out.all += 1 / hz; if (Math.max(Math.abs(v.x), Math.abs(v.y)) > 1 / 3) { out.beside += 1 / hz; out.px = Math.max(out.px, px); }
  } return out;
}

const IDS = RACES.map(r => r.id), upright = Object.fromEntries(Object.entries(HOME).filter(([, n]) => n.tall).map(([k, n]) => [k, { ...n, ...n.tall } as Nap]));
/** Whether something solid is already where the middle of her body is, so that nothing can fly there. */
const solid = (n: Nap, w: World) => w.colliders.some(c => gapTo(V(n.at[0], n.at[1] + .1 * n.size, n.at[2]), c) === 0);
/** A curled cat is about 42 cm long. A room for planes has 12 to 24 units for her, a table or counter for cars twice that: they are built larger. */
const sane = (id: string, n: Nap) => { expect([...n.at, n.ry, n.size, n.light ?? 1, n.sun ?? 1, ...n.lean ?? []].every(Number.isFinite)).toBe(true); const car = worlds(id).every(w => !flies(w.kind)); expect(n.size).toBeGreaterThanOrEqual(car ? 24 : 12); expect(n.size).toBeLessThanOrEqual(car ? 40 : 24); };

describe('where she sleeps during a race', () => {
  it('has a place in every race', () => expect(Object.keys(RACE).sort()).toEqual([...IDS].sort()));
  it.each(Object.entries(RACE))('%s: out of the way of everybody', (id, n) => {
    sane(id, n);
    for (const w of worlds(id)) {
      const c = clearances(n, w), held = solid(n, w);
      if (flies(w.kind)) { expect(c.way).toBeGreaterThan(held ? 10 : 14); expect(c.hoop).toBeGreaterThan(held ? 6 : 14); expect(c.wind).toBeGreaterThan(10); } else { expect(c.way).toBeGreaterThan(12); expect(c.ground).toBeGreaterThan(6); }
      expect(c.stars).toBeGreaterThan(10); expect(c.mover).toBeGreaterThan(20);
    }
  });
});
/** Something to notice from the corner of the eye. On the race's own leg, and in a final on the second one too. */
describe('whoever races sees her', () => it.each(Object.entries(RACE))('%s: every lap, beside the middle of the picture', (id, n) => worlds(id).forEach((w, i) => { const s = seen(n, w, i > 0); expect(s.all).toBeGreaterThan(1.2); expect(s.beside).toBeGreaterThan(.8); expect(s.px).toBeGreaterThan(70); })));
/** Nobody races on the home screen, but the room is alive there: what moves in it does, and she should not look as if she slept on the road. */
describe('where she sleeps on the home screen', () => {
  it('knows its races', () => { for (const k of Object.keys(HOME)) expect(IDS).toContain(k.replace('_air', '')); });
  it.each([...Object.entries(HOME), ...Object.entries(upright).map(([k, n]) => [k + ' upright', n] as [string, Nap])])('%s: beside the course', (key, n) => {
    const id = key.replace(' upright', ''); sane(id, n);
    for (const w of worlds(id)) { const c = clearances(n, w); expect(c.way).toBeGreaterThan(3); expect(c.hoop).toBeGreaterThan(6); expect(c.mover).toBeGreaterThan(1); }
  });
});
