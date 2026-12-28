/** Helicopters: up and down straight away, a real hover, upright on any slope, and nobody steers but the player. */
import { describe, expect, it } from 'vitest';
import { PerspectiveCamera, Vector3 } from 'three';
import { berth } from '../src/berth';
import { fly } from '../src/bot';
import { chase, chaseState } from '../src/camera';
import { AiCopter, PlayerCopter, headings } from '../src/copter';
import { makeField, makePlayer, makeRival, rivalsFor } from '../src/field';
import { cyl, gate, hoops } from '../src/layout';
import { Path, V } from '../src/path';
import { GRAVITY } from '../src/physics';
import { PlayerPlane, bumpPlanes } from '../src/plane';
import { RACES } from '../src/races';
import { type Controls, type RaceEvent, type Racer, type World, noControls } from '../src/racers';
import { SPECS, starters } from '../src/specs';
import { dice, flier, turn } from './people';

declare const process: { env: Record<string, string | undefined> };
const DT = 1 / 60, DEG = 180 / Math.PI, all = SPECS.filter(s => s.kind === 'copter'), hold = (c: Partial<Controls>): Controls => ({ ...noControls(), ...c });
const sky = new Path({ halfWidth: 5, points: [[0, 60, 200], [0, 60, 0], [0, 60, -300], [0, 60, -600], [0, 60, -900], [150, 60, -1100], [400, 60, -1150], [600, 60, -900], [600, 60, -400], [600, 60, 200], [400, 60, 450], [150, 60, 400]] }), here = sky.nearest(V(0, 60, 0)).s;
const open: World = { kind: 'copter', path: sky, laps: 3, colliders: [], gates: [], movers: [], winds: [], bounds: { x: 1e4, y: 1e4, z: 1e4 } };
/** On its own in clear air, cruising level towards -z. */
function free(spec = all[0], w = open) { const p = new PlayerCopter(spec, w, true); p.place(here, 0); p.v = p.tune.top; for (let i = 0; i < 60; i++) p.update(DT, i * DT, noControls()); p.pos.set(0, 60, 0); p.yaw = 0; return p; }
function run(p: PlayerCopter, s: number, c: Partial<Controls> = {}, each?: () => void, dt = DT) { const t = p.now; for (let i = 1; i <= Math.round(s / dt); i++) { p.update(dt, t + i * dt, hold(c)); each?.(); } return p; }
/** Up a screw, over the top and down a steeper, tighter one in a round room. */
function screw(R = 45, slope = .95, down = 1.5, r2 = 24): World {
  const H = 90, pts: [number, number, number][] = [], go = (r: number, k: number, a0: number, y0: number, y1: number) => { const turns = Math.abs(y1 - y0) / (2 * Math.PI * r * k), n = Math.ceil(turns * 10); for (let i = 0; i <= n; i++) { const a = a0 + i / n * turns * 2 * Math.PI; pts.push([Math.cos(a) * r, y0 + (y1 - y0) * i / n, Math.sin(a) * r]); } return a0 + turns * 2 * Math.PI; };
  let a = go(R, slope, 0, 25, 25 + H); for (let i = 1; i < 6; i++) { const b = a + i * .45, r = R + (r2 - R) * i / 6; pts.push([Math.cos(b) * r, 25 + H + 5 * Math.sin(i / 6 * Math.PI), Math.sin(b) * r]); } a = go(r2, down, a + 2.7, 25 + H, 25);
  for (let b = a + .5; b < Math.ceil(a / 6.283) * 6.283 - .2; b += .5) { const k = (b - a) / (Math.ceil(a / 6.283) * 6.283 - a), r = r2 + (R - r2) * k; pts.push([Math.cos(b) * r, 25 - 6 * Math.sin(k * Math.PI), Math.sin(b) * r]); }
  const path = new Path({ halfWidth: 5, points: pts }), at = Array.from({ length: Math.floor(path.length / 75) }, (_, i) => path.pos[path.index(20 + i * 75)]);
  return { ...open, path, laps: 2, gates: hoops(path, at.map(p => [p.x, p.y, p.z, 7.5])), bounds: { x: R + 20, y: 150, z: R + 20, round: true } };
}
const upright = (r: Racer) => Math.acos(Math.min(1, V(0, 1).applyQuaternion(r.quat).y)) * DEG;
const tower = (await RACES.find(r => r.id === 'tower')!.load()).layout().world;

describe('a helicopter in the hands', () => {
  it.each(all.map(s => [s.name, s] as const))('flies level and straight on with hands off, by itself: %s', (_, s) => {
    const p = run(free(s), 1.4); expect(Math.abs(p.pos.y - 60)).toBeLessThan(.01); expect(Math.abs(p.pos.x)).toBeLessThan(.01); expect(p.yaw).toBeCloseTo(0, 6); expect(-p.pos.z / 1.4).toBeGreaterThan(p.tune.top * .97); expect(upright(p)).toBeLessThan(16);
  });
  it('is never steered along the course: it flies straight on where the course bends or climbs, and misses the hoop', () => {
    for (const w of [tower, screw()]) for (let s = 0; s < w.path.length; s += 41) {
      const p = makePlayer(all[0], { ...w, colliders: [], movers: [], winds: [], bounds: { x: 1e4, y: 1e4, z: 1e4 } }) as PlayerCopter; p.place(s, 0); p.v = 36; for (let i = 0; i < 20; i++) p.update(DT, i * DT, noControls()); const yaw = p.yaw, y = p.pos.y; for (let i = 20; i < 80; i++) p.update(DT, i * DT, noControls()); expect(Math.abs(turn(p.yaw - yaw)), `turned at ${s}`).toBeLessThan(.005); expect(Math.abs(p.pos.y - y), `climbed at ${s}`).toBeLessThan(.05);
    }
  });
  it('brakes to a hover, and holds height and heading there for as long as one likes', () => {
    for (const s of all) { const p = free(s); let reset = false; p.onEvent = e => { if (e === 'respawn') reset = true; }; run(p, 1.6, { brake: true }); expect(p.v, s.id).toBeLessThan(.5); const at = p.pos.clone(); run(p, 12, { brake: true }); expect(p.pos.distanceTo(at), 'wanders about its place').toBeLessThan(1); expect(Math.abs(p.pos.y - at.y)).toBeLessThan(.3); expect(p.yaw).toBeCloseTo(0, 6); expect(reset).toBe(false); expect(-at.z, 'way to stop').toBeLessThan(26); run(p, 2); expect(p.v, 'and off again').toBeGreaterThan(p.tune.top * .85); }
  });
  it('climbs and sinks at once, nearly as well when it hangs still', () => {
    const rate = (c: Partial<Controls>) => { const p = free(); if (c.brake) run(p, 1.6, { brake: true }); const y = p.pos.y; run(p, .8, c); return (p.pos.y - y) / .8; }, up = rate({ pitch: 1 }), down = rate({ pitch: -1 }), upStill = rate({ pitch: 1, brake: true }), downStill = rate({ pitch: -1, brake: true });
    expect(up).toBeGreaterThan(23); expect(-down).toBeGreaterThan(up); expect(upStill / up).toBeGreaterThan(.75); expect(downStill / down).toBeGreaterThan(.75);
    const p = run(free(), 1, { pitch: 1 }); expect(p.pitch * DEG, 'way up').toBeGreaterThan(45); run(p, .25); const y = p.pos.y; run(p, .5); expect(Math.abs(p.pos.y - y), 'level again as soon as the key is up').toBeLessThan(.3);
  });
  it('turns on the spot, tighter than a plane, and tighter still with the turn button', () => {
    const radius = (p: PlayerPlane, c: Partial<Controls>) => { const h = hold(c); for (let i = 0; i < 60; i++) p.update(DT, p.now + DT, h); const y = p.yaw, a = p.pos.clone(); let l = 0; for (let i = 0; i < 30; i++) { p.update(DT, p.now + DT, h); l += p.pos.distanceTo(a); a.copy(p.pos); } return l / Math.abs(turn(p.yaw - y)); };
    const plane = new PlayerPlane(SPECS.find(s => s.kind === 'plane')!, { ...open, kind: 'plane' }, true); plane.place(here, 0); plane.v = plane.tune.top; const other = radius(plane, { steer: 1 });
    for (const s of all) { const r = radius(free(s), { steer: 1 }); expect(r, s.id).toBeLessThan(12); expect(r).toBeLessThan(other * .85); expect(radius(free(s), { steer: 1, drift: true })).toBeLessThan(r * .75); }
    const p = run(free(), 1.6, { brake: true }), yaw = p.yaw, at = p.pos.clone(); run(p, 1, { brake: true, steer: 1 }); expect(Math.abs(turn(p.yaw - yaw))).toBeGreaterThan(1.5); expect(p.pos.distanceTo(at)).toBeLessThan(9);
  });
  it('dips its nose to go, lifts it to stop, and banks into turns', () => {
    const nose = (p: PlayerCopter) => Math.asin(V(0, 0, -1).applyQuaternion(p.quat).y); const p = free(), level = nose(p); expect(level).toBeLessThan(-.05);
    p.boost = 1; let low = 0; run(p, .8, { boost: true }, () => { low = Math.min(low, nose(p)); }); expect(low).toBeLessThan(level - .1); expect(p.v).toBeGreaterThan(p.tune.top * 1.2); const q = free(); let high = -1; run(q, 1, { brake: true }, () => { high = Math.max(high, nose(q)); }); expect(high).toBeGreaterThan(.1);
    const r = run(free(), .5, { steer: 1 }); expect(V(1).applyQuaternion(r.quat).y, 'right side down').toBeLessThan(-.3); expect(upright(r)).toBeLessThan(55);
  });
  /** How far the rotor points to the right and forwards, and the speed gathered that way, as anybody sees it from one picture to the next. */
  const feel = (p: PlayerCopter, s: number, c: Partial<Controls>) => { const out: { side: number; fore: number; toSide: number; toFore: number; work: number; v: number }[] = [], was = p.pos.clone(), vel = V(), old = V(); let n = 0; run(p, s, c, () => { vel.copy(p.pos).sub(was).divideScalar(DT); was.copy(p.pos); if (n++ > 1) { const a = vel.clone().sub(old).divideScalar(DT), up = V(0, 1).applyQuaternion(p.quat), R = V(Math.cos(p.yaw), 0, -Math.sin(p.yaw)), F = V(-Math.sin(p.yaw), 0, -Math.cos(p.yaw)); out.push({ side: up.dot(R), fore: up.dot(F), toSide: a.dot(R), toFore: a.dot(F), work: p.work, v: p.v }); } old.copy(vel); }); return out; };
  it('leans the way it is made to go: into turns, forwards to gather speed, back to lose it', () => {
    for (const s of all) for (const [name, c, way] of [['right', { steer: 1 }, 1], ['left', { steer: -1 }, -1], ['tight', { steer: 1, drift: true }, 1]] as const) {
      const l = feel(free(s), .9, c), late = l.slice(20); for (const o of late) { expect(o.toSide * way, `${s.id} ${name}: goes round`).toBeGreaterThan(40); expect(Math.asin(o.side * way) * DEG, `${s.id} ${name}: leans in`).toBeGreaterThan(28); }
      expect(l[2].side * way, 'has begun to lean within three pictures').toBeGreaterThan(.005); expect(l[2].side * way, 'but not all at once').toBeLessThan(.25);
    }
    const p = free(); p.boost = 1; const go = feel(p, .6, { boost: true }).slice(8), q = free(), stop = feel(q, .8, { brake: true }).slice(10); for (const o of go) if (o.toFore > 6) expect(o.fore, 'nose down to go').toBeGreaterThan(.2); for (const o of stop) if (o.toFore < -20) expect(o.fore, 'back to stop').toBeLessThan(-.05);
  });
  it('leans by gravity for small things, and only as far as it still looks like flying for big ones', () => {
    const p = free(all[0]); const l = feel(p, .9, { steer: .12 }).slice(30); for (const o of l) { const want = Math.atan(o.toSide / GRAVITY); expect(Math.asin(o.side) / want, `${o.toSide.toFixed(1)} asks ${(want * DEG).toFixed(0)}`).toBeGreaterThan(.6); expect(Math.asin(o.side) / want).toBeLessThan(1.25); }
  });
  it('has weight: swings past level by a touch when let go, and is still soon after', () => {
    const p = free(); run(p, .7, { steer: 1 }); const l = feel(p, 1.2, {}).map(o => Math.asin(o.side) * DEG); expect(l[0]).toBeGreaterThan(15); expect(Math.min(...l), 'past level').toBeLessThan(-1); expect(Math.min(...l)).toBeGreaterThan(-14); expect(Math.abs(l.at(-1)!)).toBeLessThan(1);
  });
  it('turns its rotor by what it has to carry', () => {
    const mean = (c: Partial<Controls>, still = false) => { const p = free(); if (still) run(p, 2.5, { brake: true }); const l = feel(p, .8, c).slice(25); return l.reduce((a, o) => a + o.work, 0) / l.length; }, hover = mean({ brake: true }, true), up = mean({ pitch: 1 }), down = mean({ pitch: -1 }), turning = mean({ steer: 1 });
    expect(hover).toBeCloseTo(1, 1); expect(up).toBeGreaterThan(1.08); expect(down).toBeLessThan(.95); expect(turning).toBeGreaterThan(1.3); expect(up).toBeGreaterThan(down);
  });
  it('is thrown off what it hits, loses speed by it, and rocks and rights itself', () => {
    for (const s of all) for (const [name, x, dir] of [['straight on', 0, 0], ['at a slant', -14, .75]] as const) {
      const w: World = { ...open, colliders: [{ t: 'box', min: V(-60, 0, -440), max: V(60, 120, -434) }] }, p = free(s, w); p.pos.set(x, 60, -410); p.yaw = -dir; let hit = 0, z = 0; const t0 = p.now; p.onEvent = e => { if (e === 'hit' && !hit) { hit = p.now; z = p.pos.z; } }; const v = p.v; let back = 0, lean = 0, rest = 0, slow = 99;
      for (let i = 1; i < 150; i++) { p.update(DT, t0 + i * DT, noControls()); if (hit && p.now - hit < .5) { back = Math.max(back, p.pos.z - z); lean = Math.max(lean, V(0, 1).applyQuaternion(p.quat).z); if (p.now - hit < .06) rest = p.v; slow = Math.min(slow, p.pace); } }
      expect(hit, `${s.id} ${name}`).toBeGreaterThan(0); expect(rest / v, 'its own speed left').toBeLessThan(.95); expect(rest / v).toBeGreaterThan(.7); expect(slow / v, 'way forwards left').toBeLessThan(name === 'straight on' ? .35 : .75); expect(back, 'thrown away from it').toBeGreaterThan(name === 'straight on' ? .7 : .3); if (name === 'straight on') expect(lean, 'rotor back from the wall').toBeGreaterThan(.12); expect(upright(p), 'upright again').toBeLessThan(35);
    }
  });
  it('moves a little for a tap', () => { for (const [c, axis] of [[{ steer: 1 }, 'x'], [{ pitch: 1 }, 'y'], [{ pitch: -1 }, 'y']] as const) { const p = free(); run(p, .1, c); run(p, .6); const off = axis === 'y' ? Math.abs(p.pos.y - 60) : 0; if (axis === 'y') { expect(off).toBeGreaterThan(1); expect(off).toBeLessThan(2.4); } else { expect(Math.abs(p.yaw) * DEG).toBeGreaterThan(3); expect(Math.abs(p.yaw) * DEG).toBeLessThan(8.5); } } });
  it('flies the same at 30, 60 and 120 pictures a second', () => {
    const go = (dt: number) => { const p = free(); run(p, .5, { steer: 1 }, undefined, dt); run(p, .5, { pitch: 1 }, undefined, dt); run(p, .5, { steer: -1, drift: true }, undefined, dt); run(p, .5, { pitch: -1, boost: true }, undefined, dt); run(p, .5, { brake: true }, undefined, dt); run(p, .5, {}, undefined, dt); return p; }, a = go(1 / 120);
    for (const dt of [1 / 30, 1 / 60]) { const b = go(dt); expect(b.pos.distanceTo(a.pos)).toBeLessThan(1); expect(Math.abs(turn(b.yaw - a.yaw))).toBeLessThan(.03); expect(b.v).toBeCloseTo(a.v, 0); }
  });
});

describe('steep courses', () => {
  it.each([['screw', screw()], ['tower', tower]] as const)('the stand-in pilot gets every hoop, never lost and never far off: %s', (_, w) => {
    for (const s of starters('copter')) { const p = makePlayer(s, w) as PlayerCopter, ev: Partial<Record<RaceEvent, number>> = {}; p.onEvent = e => { ev[e] = (ev[e] ?? 0) + 1; }; p.place(-10, 0); let t = 0; while (!p.finish && t < 200) p.update(DT, t += DT, fly(p)); expect(p.finish, s.id).toBeGreaterThan(0); expect(ev.miss ?? 0, s.id).toBe(0); expect(ev.respawn ?? 0).toBe(0); expect(ev.gate).toBeGreaterThanOrEqual(w.laps * w.gates.filter(g => !g.gold).length); }
  });
  it('flies on by itself after the flag, with the view off the walls', () => {
    const w: World = { ...tower, laps: 1 }, p = makePlayer(all[0], w) as PlayerCopter, c = new PerspectiveCamera(60, 16 / 9), cam = chaseState(); let t = 0, back = 0; p.onEvent = e => { if (e === 'respawn') back++; }; p.place(-10, 0); while (!p.finish && t < 60) p.update(DT, t += DT, fly(p)); expect(p.finish).toBeGreaterThan(0);
    for (let i = 0; i < 1200; i++) { p.update(DT, t += DT, noControls()); chase(c, cam, p, w, { dt: DT, now: t, intro: 0, shake: 0 }); expect(Math.hypot(c.position.x, c.position.z)).toBeLessThan(w.bounds.x - .9); } expect(back).toBe(0); expect(p.progress).toBeGreaterThan(w.path.length + 300);
  });
  it.each([['screw', screw()], ['tower', tower]] as const)('rivals stay upright, face the way they fly and turn smoothly: %s', (_, w) => {
    const r = makeRival(all[1], w, .95, 0) as AiCopter, was = V(), q = r.quat.clone(), way = V(); let t = 0, lean = 0, swing = 0; r.progress = 0;
    while (t < 40) { was.copy(r.pos); q.copy(r.quat); r.update(DT, t += DT, noControls(), r.progress); if (t < 1) continue; lean = Math.max(lean, upright(r)); swing = Math.max(swing, q.angleTo(r.quat) / DT * DEG); way.copy(r.pos).sub(was); const l = Math.hypot(way.x, way.z); if (l / DT > 14) expect(Math.abs(turn(Math.atan2(-way.x, -way.z) - Math.atan2(...((v: Vector3) => [-v.x, -v.z] as const)(V(0, 0, -1).applyQuaternion(r.quat))))), `at ${r.progress.toFixed(0)}`).toBeLessThan(.6); }
    expect(lean).toBeLessThan(62); expect(lean, 'banks as the player does').toBeGreaterThan(20); expect(swing).toBeLessThan(260); expect(r.progress).toBeGreaterThan(900);
  });
  it('reads the bend of a course from above', () => { const w = screw(), k = headings(w); let most = 0; for (const x of k) most = Math.max(most, Math.abs(x)); expect(Number.isFinite(most)).toBe(true); expect(1 / most).toBeGreaterThan(8); });
  it('puts one that is lost back on the course, upright and flying', () => { const w = screw(), p = makePlayer(all[0], w) as PlayerCopter; p.place(120, 0); p.v = 36; let t = 0, back = 0; p.onEvent = e => { if (e === 'respawn') back++; }; while (!back && t < 20) p.update(DT, t += DT, hold({ pitch: 1, steer: .3 })); expect(back).toBe(1); expect(upright(p)).toBeLessThan(25); expect(w.path.nearest(p.pos).dist).toBeLessThan(12); });
  it('keeps the view level, and shows a hoop well above or below', () => {
    const c = new PerspectiveCamera(60, 16 / 9, .3, 2400), s = V(); for (const y of [30, 0, -30]) { const path = sky, w: World = { ...open, gates: [gate(path, 0, 60, -45, 8)] }; w.gates[0].pos.y = 60 + y; const p = new PlayerCopter(all[0], w, true); p.place(here, 0); p.pos.set(0, 60, 0); p.yaw = 0; const cam = chaseState(); let t = 0; for (let i = 0; i < 40; i++) { p.update(DT, t += DT, hold({ brake: true })); p.nextGate = 0; chase(c, cam, p, w, { dt: DT, now: t, intro: 0, shake: 0 }); } c.updateMatrixWorld(); s.copy(w.gates[0].pos).project(c); expect(s.z, `${y}`).toBeLessThan(1); expect(Math.abs(s.x)).toBeLessThan(.9); expect(Math.abs(s.y), `hoop ${y} up`).toBeLessThan(.95); s.copy(p.pos).project(c); expect(Math.abs(s.y), 'and itself').toBeLessThan(.98); expect(Math.abs(V(1).applyQuaternion(c.quaternion).y)).toBeLessThan(.02); }
  });
});

describe('a round room', () => {
  const w: World = { ...screw(), bounds: { x: 60, y: 150, z: 60, round: true } }, out = (p: Vector3) => Math.hypot(p.x, p.z);
  it('lets neither player nor lens through its wall', () => {
    const c = new PerspectiveCamera(60, 1.7), away = V(), r = dice(3); for (let k = 0; k < 24; k++) { const p = makePlayer(all[k % 8], w) as PlayerCopter; p.place(r() * w.path.length, 0); p.yaw = r() * 7; const cam = chaseState(); let t = 0; const h = hold({ steer: r() < .4 ? 0 : r() * 2 - 1, pitch: r() * 2 - 1, boost: r() < .5 }); for (let i = 0; i < 180; i++) { p.update(DT, t += DT, h); chase(c, cam, p, w, { dt: DT, now: t, intro: 0, shake: 0 }); expect(out(p.pos)).toBeLessThan(60); expect(out(c.position)).toBeLessThan(59.6); berth(w, p.pos, p.quat, V(1.5, .85, 1.8), t, away); expect(out(away.add(p.pos))).toBeLessThan(60 - 1.4); } }
  });
  it('keeps rivals off it', () => { const near: World = { ...w, bounds: { x: 48, y: 150, z: 48, round: true } }; for (const lane of [-2.2, 0, 2.2]) { const r = makeRival(all[2], near, .95, lane); r.progress = 5; let t = 0; while (t < 25) { r.update(DT, t += DT, noControls(), r.progress); expect(out(r.pos), `${r.progress.toFixed(0)}`).toBeLessThan(47); } } });
});

describe('rotors', () => {
  /** As built: rotors as radius, height and place along the body, then how far the tail reaches. */
  const SIZE: Record<string, { rotors: [number, number, number][]; tail: number }> = { bumble: { rotors: [[1.52, 1.15, 0]], tail: 2.52 }, redladder: { rotors: [[1.55, 1.24, 0]], tail: 2.5 }, minnow: { rotors: [[1.4, 1.07, 0]], tail: 2.1 }, dragonfly: { rotors: [[1.5, 1.12, 0]], tail: 2.67 }, doublewhisk: { rotors: [[1.06, 1.05, -1], [1.06, 1.33, 1.02]], tail: 1.6 }, gumdrop: { rotors: [[1.5, 1.17, 0]], tail: 2.3 }, nightshift: { rotors: [[1.56, 1.1, 0]], tail: 2.29 }, clockwork: { rotors: [[1.52, 1.17, 0]], tail: 2.42 } };
  /** Rotor discs as rims of points against the discs and the body of the other. */
  const parts = (r: Racer) => { const { rotors, tail } = SIZE[r.spec.id], at = (x: number, y: number, z: number) => V(x, y, z).applyQuaternion(r.quat).add(r.pos); return { up: V(0, 1).applyQuaternion(r.quat), discs: rotors.map(([R, y, z]) => ({ R, hub: at(0, y, z), rim: Array.from({ length: 16 }, (_, i) => at(Math.cos(i * Math.PI / 8) * R, y, z + Math.sin(i * Math.PI / 8) * R)) })), body: [-1, -.3, .5, .5 + (tail - .5) / 3, .5 + (tail - .5) / 1.5, tail].map((z, i) => ({ c: at(0, .1 + i * .05, z), r: i < 3 ? .6 : .25 })) }; };
  const cut = (a: Racer, b: Racer) => { if (a.pos.distanceTo(b.pos) > 5.5) return false; const A = parts(a), B = parts(b), v = V(), into = (X: typeof A, Y: typeof A) => X.discs.some(o => o.rim.some(p => Y.discs.some(k => { v.copy(p).sub(k.hub); const d = v.dot(Y.up); return Math.abs(d) < .15 && v.lengthSq() - d * d < k.R * k.R; }) || Y.body.some(o => o.c.distanceTo(p) < o.r))); return into(A, B) || into(B, A); };
  it('do not cut into each other in a race', () => {
    let n = 0, rivals = 0, mine = 0; for (let seed = 1; seed <= 8; seed++) { const s = all[seed % 8], { player, racers } = makeField(s, rivalsFor(s, dice(seed * 131)), tower), hand = flier(seed, 'practised'); let t = 0; while (t < 60) { t += DT; const c = hand(player as PlayerCopter, t); for (const r of racers) r.update(DT, t, c, player.progress); bumpPlanes(racers, () => {}); n++; for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) if (cut(racers[i], racers[j])) i ? rivals++ : mine++; } }
    if (process.env.ROTORS) console.log(`rotors cut: rivals ${rivals}, player ${mine} of ${n}`); expect(rivals).toBe(0); expect(mine / n, 'share of pictures, when the player flies into somebody').toBeLessThan(.004);
  }, 60000);
  it('are shown clear of a post beside the way', () => { const w = { ...open, colliders: [cyl(0, 0, 3, 0, 100)] } as World, p = V(4.05, 50, 0), q = free().quat, by = berth(w, p, q, V(1.5, .85, 1.8), 0, V()); expect(p.x + by.x - 1.5).toBeGreaterThan(2.95); });
});

describe('people on the tower', () => {
  it('get through nearly every hoop', () => {
    const share = (level: 'practised' | 'ordinary' | 'beginner') => { let miss = 0, n = 0; for (let seed = 1; seed <= 8; seed++) { const p = makePlayer(starters('copter')[seed % 4], tower) as PlayerCopter, hand = flier(seed, level); p.place(-18, 2); p.v = 12; p.onEvent = e => { if (e === 'miss') miss++; if (e === 'gate' && !tower.gates[p.lastGate % tower.gates.length].gold || e === 'miss') n++; }; let t = 0; while (!p.finish && t < 260) p.update(DT, t += DT, hand(p, t)); } return miss / n; };
    expect(share('practised')).toBeLessThan(.04); expect(share('ordinary')).toBeLessThan(.06); expect(share('beginner')).toBeLessThan(.26);
  }, 60000);
});
