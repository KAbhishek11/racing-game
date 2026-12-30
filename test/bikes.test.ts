/** Bikes: they lean, lift their front wheel, jump and slip through gaps, and still are as easy to keep on the road as a car. Ridden on the practice lap and on the garage course. */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { AiBike, PlayerBike } from '../src/bike';
import { drive } from '../src/bot';
import { chase, chaseState } from '../src/camera';
import { CAR_GRID, PlayerCar, bumpCars, clash } from '../src/car';
import { makeField, makePlayer, makeRival, rivalsFor } from '../src/field';
import { Ground } from '../src/ground';
import { Path, V, newFrame } from '../src/path';
import { type Controls, type RaceEvent, type Racer, type World, noControls } from '../src/racers';
import { layout } from '../src/races/garage';
import { PATCHES, SPECS, type Spec, vehiclesFor } from '../src/specs';
import { Model, need } from '../src/vehicles';
import { dice, driver } from './people';
import { mark, practice } from './practice';

vi.mock('three/examples/jsm/loaders/GLTFLoader.js', () => ({ GLTFLoader: class { async loadAsync() { return { scene: toy() }; } } }));
vi.setConfig({ testTimeout: 120000 });
const DT = 1 / 60, DEG = Math.PI / 180, lap: World = { ...practice(false), kind: 'bike' }, full: World = { ...practice(), kind: 'bike' }, garage = layout().world, bikes = vehiclesFor('bike'), hop = bikes[0];
/** The gas is down unless it says otherwise. */
const hold = (c: Partial<Controls>): Controls => ({ ...noControls(), gas: true, ...c }), GAS = hold({});
type Hands = (c: PlayerCar, t: number) => Controls;
/** One bike alone, with `see` told about every step. */
function ride(s: Spec, w: World, d: Hands, see: (b: PlayerBike, t: number) => void = () => {}, dt = DT, until = 200) {
  const b = makePlayer(s, w) as PlayerBike, ev: Partial<Record<RaceEvent, number>> = {}; let t = 0, run = 0, longest = 0; b.onEvent = e => { ev[e] = (ev[e] ?? 0) + 1; };
  while (!b.finish && t < until) { t += dt; b.update(dt, t, d(b, t)); if (!Number.isFinite(b.pos.x + b.v + b.lean)) throw new Error('NaN at ' + t); run = b.offRoad ? run + dt : 0; longest = Math.max(longest, run); see(b, t); } return { b, t, ev, longest };
}
/** A bike under way at a place on the road. */
function at(w: World, s: number, v: number, d = 0, spec = hop) { const b = makePlayer(spec, w) as PlayerBike; b.progress = b.safe = s; b.lateral = d; b.v = v; b.update(1e-5, 0, noControls()); b.v = v; return b; }
const straight = mark(lap, 0, 60);

describe('leaning', () => {
  it.each(bikes.map(s => [s.id, s] as const))('goes deep into the bends, the right way, quickly and without a jerk: %s', (_, s) => {
    let most = 0, slow = 0, wrong = 0, bend = 0, was = 0, rate = 0, jerk = 0, speed = 0;
    ride(s, garage, drive, b => { const p = garage.path, k = p.k[p.index(b.progress)], r = (b.lean - was) / DT; was = b.lean; rate = Math.max(rate, Math.abs(r)); jerk = Math.max(jerk, Math.abs(r - speed)); speed = r; most = Math.max(most, Math.abs(b.lean)); if (Math.abs(b.v) < 4) slow = Math.max(slow, Math.abs(b.lean)); if (Math.abs(k) > .04 && b.v > 28 && !b.airborne && p.up[p.index(b.progress)].y > .985) { bend++; if (b.lean * k < 0) wrong++; } });
    expect(most / DEG).toBeGreaterThan(36); expect(most / DEG).toBeLessThan(54); expect(slow / DEG).toBeLessThan(5); expect(bend).toBeGreaterThan(60); expect(wrong / bend).toBeLessThan(.12); expect(rate / DEG).toBeLessThan(330); expect(jerk / DEG, 'change of that in one picture').toBeLessThan(75);
  });
  it('goes further over in a drift', () => { const over = (drift: boolean) => { const b = at(lap, mark(lap, 100, 60) - 4, 32); let m = 0; for (let t = 0; t < 1.4; t += DT) { b.update(DT, t, hold({ steer: -1, drift })); if (!b.offRoad) m = Math.max(m, Math.abs(b.lean)); } return m; }; expect(over(true)).toBeGreaterThan(over(false)); });
  it('stands up again by itself, and never wobbles', () => {
    const b = at(lap, straight - 40, 34); let t = 0; for (; t < .4; t += DT) b.update(DT, t, hold({ steer: 1 })); expect(Math.abs(b.lean) / DEG).toBeGreaterThan(8);
    const l: number[] = []; for (let u = 0; u < 1.8; u += DT) { b.update(DT, t += DT, GAS); l.push(b.lean / DEG); }
    expect(Math.min(...l), 'past the middle: it leans the other way once, to come round along the road again').toBeGreaterThan(-22); let swings = 0; l.forEach((x, i) => { if (i > 1 && Math.abs(x) > 1 && (x - l[i - 1]) * (l[i - 1] - l[i - 2]) < 0) swings++; }); expect(swings).toBeLessThan(3); expect(Math.max(...l.slice(66).map(Math.abs)), 'left of it after 1.1 s').toBeLessThan(4); expect(Math.abs(l.at(-1)!)).toBeLessThan(2);
  });
  it('is the same for the rivals', () => { let most = 0; const r = makeRival(bikes[2], garage, .94, 0); expect(r).toBeInstanceOf(AiBike); for (let t = 0; t < 70; t += DT) { r.update(DT, t, noControls(), r.progress); most = Math.max(most, Math.abs(r.lean)); } expect(most / DEG).toBeGreaterThan(34); });
  it('is nothing cars do', () => { const c = makePlayer(SPECS[0], { ...lap, kind: 'car' }) as PlayerCar; let t = 0; while (c.progress < lap.path.length && t < 60) { c.update(DT, t += DT, drive(c)); if (lap.path.index(c.progress) && !c.offRoad) expect(Math.abs(c.lean) + c.rear).toBeLessThan(.15); } });
});

/** A bike in place of the real models. */
function toy() { // round tyres, two pipes low on the sides
  const g = new THREE.Group(), part = (geo: THREE.BufferGeometry, y: number, z: number, x = 0) => { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial()); m.position.set(x, y, z); g.add(m); }; part(new THREE.BoxGeometry(.5, .7, 1.9), .95, 0); part(new THREE.BoxGeometry(.12, .12, .8), .5, .5, .42); part(new THREE.BoxGeometry(.12, .12, .8), .5, .5, -.42);
  for (const [n, z] of [['wheel_f', -1.05], ['wheel_r', 1.05]] as const) { const w = new THREE.Group(); w.name = n; w.position.set(0, .5, z); w.add(new THREE.Mesh(new THREE.TorusGeometry(.36, .14, 20, 60).rotateY(Math.PI / 2), new THREE.MeshStandardMaterial())); g.add(w); } return g;
}
describe('the wheels of a leaning bike', () => {
  const path = new Path({ halfWidth: 5, points: Array.from({ length: 24 }, (_, i) => { const a = i / 24 * Math.PI * 2; return [Math.cos(a) * 45, 0, Math.sin(a) * 45] as [number, number, number]; }) }), f = newFrame();
  const flat = () => { const g = new THREE.PlaneGeometry(120, 120, 8, 8).rotateX(-Math.PI / 2), m = new THREE.Mesh(g, new THREE.MeshBasicMaterial()); m.updateMatrixWorld(true); return new Ground(path, [m]); };
  /** Lowest point of the tyres, each, and of all the rest. */
  const low = (m: Model) => { m.root.updateMatrixWorld(true); const p = V(), wheels: number[] = []; let body = Infinity; m.root.traverse(o => { const a = (o as THREE.Mesh).geometry?.attributes.position; if (!a || (o as THREE.Mesh).material instanceof THREE.ShaderMaterial) return; let y = Infinity; for (let i = 0; i < a.count; i++) y = Math.min(y, p.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld).y); if (/^wheel_/.test(o.parent!.name)) wheels.push(y); else body = Math.min(body, y); }); return { wheels, body }; };
  it('stay on the road at every lean, and nothing else touches it', async () => {
    await need(hop.id); const g = flat(), m = new Model(hop.id, '#fff'); let deep = 0;
    for (let d = -50; d <= 50; d += 5) {
      path.frame(30, f); m.root.position.copy(f.pos); m.root.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(f.right, f.up, f.tan.clone().negate())).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -d * DEG))); m.stand(g, 30, d * DEG); const { wheels, body } = low(m); expect(wheels).toHaveLength(2);
      for (const y of wheels) { expect(y, `${d} degrees`).toBeGreaterThan(-.03); expect(y, `${d} degrees`).toBeLessThan(.03); } expect(body, `body at ${d} degrees`).toBeGreaterThan(-.03); deep = Math.max(deep, Math.acos(V(0, 1, 0).applyQuaternion(m.root.quaternion).y) / DEG);
    } expect(deep, 'the lean is not taken away').toBeGreaterThan(35);
  });
  it('lift only at the front in a wheelie', async () => {
    await need(hop.id); const g = flat(), m = new Model(hop.id, '#fff'); path.frame(30, f); m.root.position.copy(f.pos); m.root.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(f.right, f.up, f.tan.clone().negate())); m.stand(g, 30, 0, false, 0, .3); const [a, b] = low(m).wheels, [front, back] = a > b ? [a, b] : [b, a]; expect(front).toBeGreaterThan(.4); expect(Math.abs(back)).toBeLessThan(.03);
  });
});

describe('riding', () => {
  it('lets an ordinary player ride mostly on the road, and a clumsy one get to the finish', () => {
    for (const [w, name] of [[garage, 'garage'], [full, 'practice']] as const) for (const [slop, most] of [[.5, 2.5], [1, 4.5]] as const) { // nobody rides for them, yet it is not easy to leave the road: a beginner does it once or so a lap, others less than that
      const a = [0, 10, 20, 30].flatMap(k => bikes.map((s, i) => ride(s, w, driver(k + i + 1, slop), undefined, DT, 300))); console.log(name, slop, 'off in a race', (a.reduce((n, x) => n + (x.ev.off ?? 0) + (x.ev.over ?? 0), 0) / a.length).toFixed(1), 'longest', Math.max(...a.map(x => x.longest)).toFixed(1), 'race s', (a.reduce((n, x) => n + x.t, 0) / a.length).toFixed(0), 'to', Math.max(...a.map(x => x.t)).toFixed(0)); for (const x of a) { expect(x.b.finish, name).toBeTruthy(); expect(x.longest, name).toBeLessThan(8); }
      expect(a.reduce((n, x) => n + (x.ev.off ?? 0) + (x.ev.over ?? 0), 0) / a.length, `${name}, ${slop}: times off the road in a race`).toBeLessThan(most);
    }
  });
  it.each(bikes.map(s => [s.id, s] as const))('the test driver never leaves the road or hits anything: %s', (_, s) => { const { ev, b } = ride(s, garage, drive); expect(b.finish).toBeTruthy(); expect(ev.off ?? 0).toBe(0); expect(ev.hit ?? 0).toBe(0); });
  it('is the same at 30, 60 and 120 pictures a second', () => {
    // As the game does it: small steps of at most a 90th of a second, whatever the screen does.
    const out = [30, 60, 120].map(fps => { const n = Math.ceil(90 / fps - 1e-9), at: number[] = []; let i = 0; const b = makePlayer(hop, garage) as PlayerBike; let t = 0, lean = 0, rear = 0; while (t < 40) { const c = drive(b); for (let k = 0; k < n; k++) b.update(1 / fps / n, t += 1 / fps / n, c); lean = Math.max(lean, Math.abs(b.lean)); rear = Math.max(rear, b.rear); if (t > (i + 1) * 5) { at.push(b.progress); i++; } } return { at, lean, rear }; });
    for (const o of out.slice(1)) { o.at.forEach((s, i) => expect(Math.abs(s - out[0].at[i]) / s, `after ${(i + 1) * 5} s`).toBeLessThan(.01)); expect(Math.abs(o.lean - out[0].lean) / DEG).toBeLessThan(2.5); expect(Math.abs(o.rear - out[0].rear) / DEG).toBeLessThan(2.5); }
  });
  it('gets off the line faster than a car of the same ratings, and turns in sooner', () => {
    const car = SPECS.find(s => s.id === 'plumcrunch')!, cw: World = { ...lap, kind: 'car' }; const go = (s: Spec, w: World) => { const r = makePlayer(s, w) as PlayerCar; r.progress = r.safe = straight - 40; r.v = 0; for (let t = 0; t < 1; t += DT) r.update(DT, t, GAS); return r.v; }; expect(go(hop, lap)).toBeGreaterThan(go(car, cw) * 1.05);
    const side = (s: Spec, w: World) => { const r = makePlayer(s, w) as PlayerCar; r.progress = r.safe = straight - 40; r.v = 32; for (let t = 0; t < .3; t += DT) r.update(DT, t, hold({ steer: 1 })); return r.lateral; }; expect(side(hop, lap)).toBeGreaterThan(side(car, cw) * 1.15);
  });
  it('slides on oil, more than a car would, and gets its grip back', () => {
    const w = garage, oil = w.path.patches.find(q => q.kind === 'oil')!; expect(oil).toBeTruthy(); expect(PATCHES.oil.slip).toBeGreaterThan(.5);
    for (const d of [-1, 0, 1]) { const b = at(w, oil.s - 14, 36, Math.max(-w.path.hw[0], oil.d + d * .8)); let most = 0, t = 0, off = 0; b.onEvent = e => { if (e === 'off') off++; }; const human = driver(5 + d, .5); while (t < 4) { b.update(DT, t += DT, human(b, t)); most = Math.max(most, b.slick); } expect(b.slick, 'grip taken after four seconds').toBeLessThan(.05); expect(off).toBeLessThan(2); expect(b.v).toBeGreaterThan(20); expect(b.offRoad).toBe(false); expect(most).toBeLessThanOrEqual(1); }
  });
});

describe('tricks', () => {
  it('lifts the front wheel off the line and for a boost, a little, and puts it down again', () => {
    const b = at(lap, straight - 45, 0); let line = 0, burst = 0, t = 0; for (; t < .6; t += DT) { b.update(DT, t, GAS); line = Math.max(line, b.rear); } expect(line / DEG).toBeGreaterThan(3);
    for (let u = 0; u < 1; u += DT) b.update(DT, t += DT, GAS); expect(b.rear / DEG, 'rolling along').toBeLessThan(2); b.boost = 1;
    for (let u = 0; u < .9; u += DT) { b.update(DT, t += DT, hold({ boost: true })); burst = Math.max(burst, b.rear); } expect(burst / DEG).toBeGreaterThan(9); expect(burst / DEG).toBeLessThan(22);
    for (let u = 0; u < 1; u += DT) b.update(DT, t += DT, GAS); expect(b.rear / DEG).toBeLessThan(1);
  });
  it('rewards a jump that lands straight, and only that', () => {
    const s = straight - 30, fly = (steer: number) => { const b = at(lap, s, 30); b.boost = .2; (b as unknown as { leave(along: number, across: number, up: number): void }).leave(30, 0, 12); (b as unknown as { skew: number }).skew = steer; let t = 0, n = 0; while (b.flying && t < 2) { b.update(DT, t += DT, noControls()); n++; } for (let k = 0; k < 4; k++) b.update(DT, t += DT, hold({ steer })); return { b, n }; };
    const good = fly(0), bad = fly(1); expect(good.n).toBeGreaterThan(20); expect([good.b.awards, good.b.award]).toEqual([1, 'clean']); expect(good.b.boost).toBeGreaterThan(.31); expect(good.b.boosting).toBe(true); expect(bad.b.awards, 'landing sideways').toBe(0); expect(bad.b.boosting).toBe(false);
  });
  it('flies over the bumps of the garage, and always comes down on the road', () => { let hops = 0, high = 0, air = 0, most = 0; ride(hop, garage, drive, b => { high = Math.max(high, b.alt); if (b.airborne) { if (!air) hops++; air += DT; most = Math.max(most, air); expect(Math.abs(b.lateral)).toBeLessThan(garage.path.hw[garage.path.index(b.progress)]); } else air = 0; }); expect(hops / garage.laps).toBeGreaterThan(3); expect(high).toBeGreaterThan(.4); expect(high).toBeLessThan(7); /* over the ramp that falls away under the great leap */ expect(most).toBeLessThan(1.7); });
  it('earns boost with a drift, like a car', () => { const b = at(lap, mark(lap, 100, 60) - 6, 32), p = lap.path, k = Math.sign(p.k[p.index(b.progress + 14)]); b.boost = .1; let t = 0; for (; t < 1.3; t += DT) b.update(DT, t, hold({ steer: Math.max(-1, Math.min(1, (Math.max(-.35, Math.min(.35, (k * 2 - b.lateral) * .07)) - b.h) * 2.2 + p.k[p.index(b.progress + b.v * .15)] * 12)), drift: true })); expect(b.stage).toBeGreaterThan(0); b.update(DT, t += DT, noControls()); expect(b.boost).toBeGreaterThan(.19); });
});

describe('together', () => {
  /** Two others side by side, and one that comes through between them. */
  const through = (kind: 'bike' | 'car') => {
    const w: World = { ...lap, kind }, mine = vehiclesFor(kind), me = makePlayer(mine[0], w) as PlayerCar, two = [-1.75, 1.75].map((d, i) => { const r = makePlayer(mine[i + 1], w) as PlayerCar; r.progress = r.safe = straight - 20; r.lateral = d; r.v = 24; return r; }), all: Racer[] = [me, ...two]; me.progress = me.safe = straight - 34; me.v = 38; let bumps = 0, t = 0;
    while (t < 2.2 && me.progress < two[0].progress + 6) { t += DT; for (const r of all) r.update(DT, t, GAS, me.progress); two.forEach((r, i) => { r.v = 24; r.lateral = i ? 1.75 : -1.75; }); bumpCars(all, () => bumps++); for (const r of two) if (clash(me, r) > .01) bumps++; } return { bumps, past: me.progress > two[0].progress + 3 };
  };
  it('slip through a gap that a car has to go round', () => { expect(through('bike')).toEqual({ bumps: 0, past: true }); expect(through('car').bumps).toBeGreaterThan(0); });
  it('never stand in each other, however far they lean, and pass each other', () => {
    let deep = 0, two = 0, n = 0, long = 0, passes = 0; const was = new Map<string, number>();
    for (let i = 0; i < 6; i++) { const { player: me, racers: rs } = makeField(bikes[i], rivalsFor(bikes[i], dice(i)), garage), d = driver(i + 1, 1), run = new Map<string, number>(), front = new Map<string, boolean>(); let t = 0; while (!me.finish && t < 200) { t += DT; const c = d(me as PlayerCar, t); for (const r of rs) r.update(DT, t, c, me.progress); bumpCars(rs, () => {}); for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) { const x = rs[a], y = rs[b], k = a + '' + b; if ((x as PlayerCar).ghost || (y as PlayerCar).ghost || Math.abs(garage.path.delta(garage.path.wrap(x.progress), garage.path.wrap(y.progress))) > 4 || Math.abs((x as PlayerCar).alt - (y as PlayerCar).alt) > 1) { run.set(k, 0); continue; } const c = clash(x, y); n++; if (c > .12) { const l = (run.get(k) ?? 0) + DT; run.set(k, l); long = Math.max(long, l); } else run.set(k, 0); deep = Math.max(deep, c); two = Math.max(two, Math.min(c, was.get(k) ?? 0)); was.set(k, c); const f = x.progress > y.progress; if (front.has(k) && front.get(k) !== f) passes++; front.set(k, f); } } }
    expect(n).toBeGreaterThan(500); expect(passes).toBeGreaterThan(6); expect(two, 'deepest overlap for more than one picture').toBeLessThan(.5); expect(deep, 'deepest overlap').toBeLessThan(.8); /* a rider who may steer as wildly as he likes can be a little deep in another for a single picture */ expect(long, 'seconds spent in each other').toBeLessThan(.25);
  });
  it('line up on the grid as cars do', () => { const { racers } = makeField(hop, bikes.slice(1, 4), garage); expect(racers).toHaveLength(4); expect(new Set(racers.map(r => r.progress)).size).toBe(4); expect(CAR_GRID.slot).toBeGreaterThan(3.2); });
});

describe('the view', () => {
  it('tips a little with the bike, never much, and never jerks', () => {
    const cam = new THREE.PerspectiveCamera(60, 1.6, .1, 900), st = chaseState(), w = garage, r = V(), f = V(); let most = 0, rate = 0, was = 0, first = true, turning = 0, moved = 0, tipped = 0;
    ride(hop, w, drive, (b, t) => { chase(cam, st, b, w, { dt: DT, now: t, intro: 0, shake: 0 }); if (w.path.up[w.path.index(b.progress)].y < .995) tipped = t; if (t - tipped < .3) { first = true; return; } /* where the road itself is tipped, and just after, the view goes with it */ r.set(1, 0, 0).applyQuaternion(cam.quaternion); f.set(0, 0, -1).applyQuaternion(cam.quaternion); const roll = Math.asin(r.y / Math.hypot(1, f.y)) / DEG; if (!first && t > 2) { most = Math.max(most, Math.abs(roll)); rate = Math.max(rate, Math.abs(roll - was) / DT); if (Math.abs(b.lean) > .5) { turning++; if (roll * b.lean < 0) moved++; } } was = roll; first = false; });
    expect(most).toBeGreaterThan(1.2); expect(most).toBeLessThan(8); expect(rate).toBeLessThan(45); expect(turning).toBeGreaterThan(50); expect(moved / turning, 'the same way as the bike').toBeGreaterThan(.7);
  });
});
