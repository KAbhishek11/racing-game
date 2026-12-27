/** Planes are drawn a little aside from solid things their wings would enter. Only what a player would see is asked here: out of it, never far, never a jump. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { berth } from '../src/berth';
import { box, cyl } from '../src/layout';
import { V } from '../src/path';
import { type Collider, type Mover, type World, moverPose } from '../src/racers';

const HALF = V(1.8, .5, 1.5), MOST = 2, /** Planes are steered as a ball this big, so their middle never comes closer to anything. */ BALL = 1.05;
const world = (colliders: Collider[], movers: Mover[] = []) => ({ kind: 'plane', colliders, movers, bounds: { x: 100, y: 60, z: 100 } }) as unknown as World;
const turned = (x = 0, y = 0, z = 0) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));
const away = (w: World, p: THREE.Vector3, q = turned(), t = 0) => berth(w, p, q, HALF, t, V()).clone();
/** Points all over the box round a plane, and which of them are inside something. */
const POINTS = [-1, -.5, 0, .5, 1].flatMap(x => [-1, 0, 1].flatMap(y => [-1, -.5, 0, .5, 1].map(z => V(x, y, z).multiply(HALF))));
const inside = (c: Collider, p: THREE.Vector3, e = .03) => c.t === 'box' ? p.x > c.min.x + e && p.x < c.max.x - e && p.y > c.min.y + e && p.y < c.max.y - e && p.z > c.min.z + e && p.z < c.max.z - e : Math.hypot(p.x - c.x, p.z - c.z) < c.r - e && p.y > c.y0 + e && p.y < c.y1 - e;
const wings = (p: THREE.Vector3, q: THREE.Quaternion, c: Collider) => POINTS.filter(o => inside(c, o.clone().applyQuaternion(q).add(p))).length;
const POSES: [string, THREE.Quaternion][] = [['level', turned()], ['banked', turned(0, .4, 1.1)], ['on its side, nose down', turned(-.5, 2, 1.5)], ['turned', turned(.2, 1.2, -.4)]];
/** The largest step of the picture beside the plane's own, for each step along a way. */
function jolt(w: World, way: (u: number) => THREE.Vector3, q: (u: number) => THREE.Quaternion = () => turned(), t: (u: number) => number = () => 0, n = 2000) { let most = 0, at = 0, last = away(w, way(0), q(0), t(0)); for (let i = 1; i <= n; i++) { const now = away(w, way(i / n), q(i / n), t(i / n)), d = now.distanceTo(last); if (d > most) { most = d; at = i / n; } last = now; } return { most, at }; }

describe.each(POSES)('a plane beside something solid, %s', (_, q) => {
  const block = box(0, 10, 0, 12, 8, 10), post = cyl(0, 0, 3, 5, 30);
  it('has its wings out of a box, from every side', () => { for (const [p, n] of [[V(6, 14, 0), V(1)], [V(-6, 14, 1), V(-1)], [V(1, 18, 0), V(0, 1)], [V(0, 10, 2), V(0, -1)], [V(0, 14, 5), V(0, 0, 1)], [V(2, 14, -5), V(0, 0, -1)]]) for (const d of [BALL, 1.4, 2]) { const at = p.clone().addScaledVector(n, d), by = away(world([block]), at, q); expect(by.dot(n), 'never towards it').toBeGreaterThan(-1e-6); expect(wings(at.add(by), q, block), `${n.toArray()} at ${d}`).toBe(0); } });
  it('has its wings out of a pole, all round and on top', () => { for (let a = 0; a < 6.2; a += .4) for (const d of [BALL, 1.5]) { const at = V(Math.cos(a) * (3 + d), 15, Math.sin(a) * (3 + d)), by = away(world([post]), at, q); expect(wings(at.add(by), q, post), `${a} at ${d}`).toBe(0); } const top = V(.8, 30 + BALL, .3); expect(wings(top.clone().add(away(world([post]), top, q)), q, post)).toBe(0); });
  it('has its wings out of something that moves, where that is just then', () => {
    const m: Mover = { id: 'basket', r: 2, h: 4, tip: [0, -12, 0], move: { k: 'swing', at: [0, 30, 0], angle: .5, time: 5, axis: 'z' } }, tip = V(); let pushed = 0;
    for (let t = 0; t < 5; t += .25) { moverPose(m, t, V(), new THREE.Quaternion(), tip); const at = V(tip.x + 2 + BALL, tip.y + 2, tip.z), by = away(world([], [m]), at, q, t); if (by.length() > .05) pushed++; expect(wings(at.add(by), q, cyl(tip.x, tip.z, 2, tip.y, tip.y + 4)), `${t}`).toBe(0); }
    expect(pushed).toBeGreaterThan(10); const late = V(2 + BALL, 20, 0); expect(away(world([], [{ ...m, r: 0 }]), late, q).length()).toBe(0); // only for show
  });
  it('has its wings out of the floor and the walls of the room', () => { for (const p of [V(0, BALL, 0), V(100 - BALL, 20, 0), V(-100 + BALL, 20, 5), V(0, 20, 100 - BALL)]) { const by = away(world([]), p, q); p.add(by); for (const o of POINTS) { const c = o.clone().applyQuaternion(q).add(p); expect(c.y).toBeGreaterThan(-.03); expect(Math.abs(c.x)).toBeLessThan(100.03); expect(Math.abs(c.z)).toBeLessThan(100.03); } } });
});

describe('what is shown of a plane', () => {
  const crowd = world([box(0, 0, 0, 10, 20, 10), box(12, 0, 0, 6, 30, 6), cyl(6, 9, 2, 0, 40), box(0, 20, 0, 30, 2, 30)], [{ id: 'ball', r: 1.5, h: 3, move: { k: 'circle', at: [5, 8, 5], r: 9, time: 4 } }]);
  it('is never further away than its limit, whatever is round it', () => { let k = 1; const dice = () => (k = k * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 4000; i++) { const by = away(crowd, V(dice() * 40 - 20, dice() * 30, dice() * 40 - 20), turned(dice() * 2 - 1, dice() * 6, dice() * 3 - 1.5), dice() * 4); expect(by.toArray().every(Number.isFinite)).toBe(true); expect(by.length()).toBeLessThan(MOST + 1e-6); } });
  it('is where it flies in free air', () => { for (const p of [V(50, 30, 0), V(-40, 40, 60), V(18, 45, 0)]) for (const [, q] of POSES) expect(away(crowd, p, q).length()).toBe(0); });
  it('leaves by the way it is nearest to when its middle has got inside a box', () => { const c = box(0, 10, 0, 12, 8, 10); for (const [p, n] of [[V(5.8, 14, 0), V(1)], [V(-5.9, 14, 1), V(-1)], [V(0, 17.8, 0), V(0, 1)], [V(0, 14, 4.8), V(0, 0, 1)]]) { const by = away(world([c]), p); expect(by.toArray().every(Number.isFinite)).toBe(true); expect(by.length()).toBeLessThan(MOST + 1e-6); expect(by.dot(n), `${p.toArray()}`).toBeGreaterThan(.3); } const mid = away(world([c]), V(0, 14, 0)); expect(mid.toArray().every(Number.isFinite)).toBe(true); });
  it('moves without a jump along a path', () => { // 60 units in 2000 steps are .03 each, a thirtieth of what it flies in a frame
    const c = box(0, 10, 0, 12, 8, 10), post = cyl(0, 0, 3, 5, 30), near = 6 + BALL;
    for (const [name, w, way, q] of [['along a wall', world([c]), (u: number) => V(near, 14, u * 60 - 30), undefined], ['over a box', world([c]), (u: number) => V(0, 18 + BALL, u * 60 - 30), undefined], ['past a corner', world([c]), (u: number) => V(near + .4, 18 + .6, u * 60 - 30), undefined], ['round a pole', world([post]), (u: number) => V(Math.cos(u * 6) * (3 + BALL), 15, Math.sin(u * 6) * (3 + BALL)), undefined], ['over a pole', world([post]), (u: number) => V(u * 60 - 30, 30 + BALL, .4), undefined], ['rolling beside a wall', world([c]), () => V(near, 14, 0), (u: number) => turned(0, u * 3, u * 6)], ['between two', world([box(-6, 0, 0, 6, 40, 20), box(6, 0, 0, 6, 40, 20)]), (u: number) => V(Math.sin(u * 9) * 1.4, 20, u * 60 - 30), undefined]] as [string, World, (u: number) => THREE.Vector3, ((u: number) => THREE.Quaternion) | undefined][]) { const { most, at } = jolt(w, way, q); expect(most, `${name} at ${at}`).toBeLessThan(.2); }
    const m: Mover = { id: 'ball', r: 1.5, h: 4, move: { k: 'slide', a: [-20, 12, 0], b: [20, 12, 0], time: 6 } }, { most, at } = jolt(world([], [m]), () => V(0, 14, 1.5 + BALL), undefined, u => u * 6); expect(most, `something passing at ${at}`).toBeLessThan(.2);
  });
});
