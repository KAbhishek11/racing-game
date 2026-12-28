import { describe, expect, it } from 'vitest';
import { InstancedMesh, Matrix4, PerspectiveCamera, Quaternion, Vector3 } from 'three';
import { Path, V } from '../src/path';
import { box, cyl, gate } from '../src/layout';
import { AiPlane, PLANE_GRID, PlayerPlane, bumpPlanes, windAt } from '../src/plane';
import { Controls, RaceEvent, Racer, World, gatePos, moverPose, noControls } from '../src/racers';
import { Kind, SPECS, starters, tuning } from '../src/specs';
import { fly } from '../src/bot';
import { chase, chaseState } from '../src/camera';
import { Rings } from '../src/fx';
import { makeField, rivalsFor } from '../src/field';
import { GRAVITY } from '../src/physics';
import { RACES } from '../src/races';
import { dice, pilot as human, turn } from './people';

const DT = 1 / 60, planes = SPECS.filter(s => s.kind === 'plane'), papers = SPECS.filter(s => s.kind === 'paper');
/** A made-up room with a bit of everything: a tight hairpin, a climb, a dive, furniture, two swaying hoops, a golden one, warm air and two things that move. */
const path = new Path({ halfWidth: 5, points: [
  [-60, 28, 72], [-20, 26, 72], [25, 28, 70], [70, 38, 66], [100, 50, 48], [112, 60, 16], [108, 60, -20], [96, 54, -54], [68, 42, -70], [44, 30, -54], [37, 24, -28], [37, 22, -4], [37, 21, 18], [31.4, 20.5, 31.4], [18, 20, 37], [4.6, 19, 31.4], [-1, 18, 18],
  [-1, 16, -4], [-4, 14, -26], [-20, 13, -50], [-48, 18, -64], [-82, 30, -72], [-106, 44, -52], [-112, 52, -20], [-112, 50, 16], [-108, 40, 48], [-90, 32, 68]] });
function room(kind: Kind, more: Partial<World> = {}): World {
  const gates = ([[-20, 26, 72], [25, 28, 70], [100, 50, 48], [109, 60, -15], [68, 42, -70], [37, 23, -12], [-1, 16, 0], [-48, 18, -64], [-112, 52, -20], [-108, 40, 48]] as const).map(([x, y, z], i) => gate(path, x, y, z, 6, i === 1 ? { sway: { by: [0, 4, 0], time: 5 } } : i === 7 ? { sway: { by: [2, 0, -4], time: 6 } } : {}));
  gates.push(gate(path, 39, 25, -34, 4.5, { gold: [7, 3] })); gates.sort((a, b) => a.s - b.s);
  return { kind, path, laps: 3, gates, bounds: { x: 130, y: 92, z: 96 }, colliders: [box(-45, 0, 0, 50, 26, 50), box(62, 0, 0, 14, 70, 20), cyl(18, -5, 7, 0, 60), cyl(18, -5, 9, 60, 74)],
    movers: [{ id: 'balloon', r: 4, h: 9, move: { k: 'slide', a: [58, 20, 70], b: [58, 42, 70], time: 7 } }, { id: 'train', r: 3, h: 8, move: { k: 'circle', at: [-100, 44, 0], r: 14, time: 9 } }],
    winds: [{ min: [-125, 0, -70], max: [-90, 80, -20], push: [0, kind === 'paper' ? 19 : 9, 0] }, { min: [0, 0, 45], max: [40, 60, 80], push: [0, 0, 8], time: 4 }], ...more };
}
/** Open sky, with a course that runs dead straight along -z for as long as any test needs. */
const sky = new Path({ halfWidth: 5, points: [[0, 60, 200], [0, 60, 0], [0, 60, -300], [0, 60, -600], [0, 60, -900], [150, 60, -1100], [400, 60, -1150], [600, 60, -900], [600, 60, -400], [600, 60, 200], [400, 60, 450], [150, 60, 400]] }), here = sky.nearest(V(0, 60, 0)).s;
const empty = (kind: Kind) => room(kind, { path: sky, gates: [], colliders: [], movers: [], winds: [], bounds: { x: 1e4, y: 1e4, z: 1e4 } });
/** On its own in clear air, flying level towards -z. */
function free(i: number, kind: Kind, v = 46, w = empty(kind)) { const p = new PlayerPlane(SPECS.filter(s => s.kind === kind)[i], w, true); p.place(here, 0); p.pos.set(0, 60, 0); p.yaw = 0; p.v = v; for (let k = 0; k < 60; k++) { p.update(DT, k * DT - 1, noControls()); p.pos.set(0, 60, 0); p.yaw = 0; } p.place(here, 0); p.v = v; return p; }
const hold = (c: Partial<Controls>): Controls => ({ ...noControls(), ...c });
function count(r: Racer) { const ev: Partial<Record<RaceEvent, number>> = {}; r.onEvent = e => { ev[e] = (ev[e] ?? 0) + 1; }; return ev; }
type Pilot = (p: PlayerPlane, t: number) => Controls;
function solo(p: PlayerPlane, d: Pilot, dt = DT, limit = 260) { const ev = count(p); let t = 0, slowest = 99; p.progress || p.place(-8, 0); p.v ||= 12; while (!p.finish && t < limit) { t += dt; p.update(dt, t, d(p, t)); if (t > 2) slowest = Math.min(slowest, p.v); if (!Number.isFinite(p.pos.x + p.pos.y + p.v + p.quat.w)) throw new Error('NaN at ' + t); } return { t, ev, slowest, laps: p.lapTimes }; }


function race(mine: number, specs: typeof planes, w: World, d: Pilot, dt = DT) {
  const me = new PlayerPlane(specs[mine], w, true), rs: Racer[] = [me, ...specs.filter((_, i) => i !== mine).slice(0, 3).map((s, i) => new AiPlane(s, w, PLANE_GRID.skills[i], PLANE_GRID.lanes[i]))], ev = count(me);
  rs.forEach((r, i) => { const slot = i ? i - 1 : 3; r.progress = -5 - slot * PLANE_GRID.slot; r.lateral = (slot % 2 ? 1 : -1) * PLANE_GRID.side; if (r === me) me.place(r.progress, r.lateral); else r.update(1e-5, 0, noControls(), r.progress); r.v = PLANE_GRID.v0; });
  let t = 0, bumps = 0, close = 0, n = 0; while (!me.finish && t < 240) { t += dt; const c = d(me, t); for (const r of rs) r.update(dt, t, c, me.progress); bumpPlanes(rs, () => bumps++); for (let i = 1; i < 4; i++) for (let j = i + 1; j < 4; j++) { n++; if (rs[i].pos.distanceTo(rs[j].pos) < 2.6) close++; } }
  const gaps = rs.slice(1).map(r => r.progress - me.progress); return { t, bumps, ev, gaps, close: close / n, place: 1 + gaps.filter(g => g > 0).length };
}

const run = (p: PlayerPlane, s: number, c: Partial<Controls>, each?: (t: number) => void, from = 0) => { const k = hold(c); for (let t = from; t < from + s; t += DT) { p.update(DT, t, k); each?.(t); } };
/** Gap between a plane's middle and the nearest solid, still or moving; negative inside. */
function gap(p: PlayerPlane, t: number) {
  const q = V(), tip = V(); let d = 99; const tube = (x: number, z: number, r: number, y0: number, y1: number) => Math.max(Math.hypot(p.pos.x - x, p.pos.z - z) - r, y0 - p.pos.y, p.pos.y - y1);
  for (const c of p.world.colliders) d = Math.min(d, c.t === 'box' ? q.copy(p.pos).clamp(c.min, c.max).distanceTo(p.pos) || -1 : tube(c.x, c.z, c.r, c.y0, c.y1));
  for (const m of p.world.movers) if (m.r) { moverPose(m, t, q, spin, tip); d = Math.min(d, tube(tip.x, tip.z, m.r, tip.y, tip.y + m.h)); } return d;
}
const spin = new Quaternion();

describe.each([['toy', 'plane', planes], ['paper', 'paper', papers]] as [string, Kind, typeof planes][])('%s planes', (_, kind, specs) => {
  const paper = kind === 'paper';
  it('turn at once, with the bank rolling in behind to deepen the turn, and never jerk', () => {
    const p = free(0, kind), roll: number[] = [], rate: number[] = []; let yaw = p.yaw;
    run(p, 1.2, { steer: 1 }, () => { roll.push(-p.roll); rate.push(turn(yaw - p.yaw) / DT); yaw = p.yaw; });
    const top = Math.max(...rate), full = Math.max(...roll), when = (a: number[], x: number) => (a.findIndex(v => v > x) + 1) * DT; expect(full).toBeGreaterThan(.8);
    expect(rate[2]).toBeGreaterThan(top * .1); expect(when(roll, full * .9)).toBeGreaterThan(.15); expect(when(roll, full * .9)).toBeLessThan(.5); expect(when(rate, top * .9)).toBeGreaterThan(.2); // starts within three frames, and builds with the bank
    // The bank starts and stops gently: no frame changes the roll rate by much.
    const step = roll.map((x, i) => x - (roll[i - 1] ?? 0)); expect(step[0]).toBeLessThan(.023); expect(Math.max(...step.map((x, i) => Math.abs(x - (step[i - 1] ?? 0))))).toBeLessThan(.034);
    expect(full - roll[roll.length - 1]).toBeLessThan(.03); // no overshoot
    // Straight from full left to full right: the turn may change by only so much a frame, and the roll still flows.
    p.place(here, 0); let last = 0, was = 0, worst = 0, jolt = 0, before = 0; run(p, .5, { steer: 1 }); yaw = p.yaw; was = p.roll; run(p, .5, { steer: -1 }, t => { const x = p.roll - was; if (t > .5 + DT * 1.5) { worst = Math.max(worst, Math.abs(turn(p.yaw - yaw) - last)); jolt = Math.max(jolt, Math.abs(x - before)); } last = turn(p.yaw - yaw); yaw = p.yaw; was = p.roll; before = x; }, .5); expect(worst).toBeLessThan(.032); expect(jolt).toBeLessThan(.05);
  });
  it('level off and stop turning when the stick is let go', () => {
    const p = free(0, kind); run(p, .4, { steer: 1, pitch: 1 }); const yaw = p.yaw; run(p, 1, {}, undefined, 1);
    expect(Math.abs(p.roll)).toBeLessThan(.02); expect(Math.abs(p.pitch)).toBeLessThan(.06); expect(Math.abs(turn(p.yaw - yaw))).toBeLessThan(.12);
  });
  it('go up with the up key, slow down climbing and speed up diving', () => {
    const a = free(0, kind), b = free(0, kind), c = free(0, kind); run(a, 1.2, { pitch: 1 }); run(b, 1.2, { pitch: -1 }); run(c, 1.2, {});
    expect(a.pos.y).toBeGreaterThan(75); expect(b.pos.y).toBeLessThan(45); expect(a.v).toBeLessThan(c.v - 2); expect(b.v).toBeGreaterThan(c.v + 2);
  });
  it('trade speed for a tighter turn, and boost for speed', () => {
    const lap = (c: Partial<Controls>) => { const p = free(0, kind); run(p, 1, c); let yaw = p.yaw, sum = 0, d = 0; run(p, 1, c, () => { sum += turn(yaw - p.yaw); yaw = p.yaw; d += p.v * DT; }, 1); return { r: d / sum, v: p.v }; };
    const n = lap({ steer: 1 }), h = lap({ steer: 1, drift: true }); expect(h.r).toBeLessThan(n.r * .8); expect(h.v).toBeLessThan(n.v * .95); expect(h.r).toBeLessThan(10.5); expect(n.r).toBeLessThan(15.5);
    const p = free(0, kind, 40), v = p.v; p.boost = 1; run(p, .7, { boost: true }); expect(p.v).toBeGreaterThan(v + 5); expect(p.boost).toBeLessThan(.85);
  });
  it('slide along a wall they barely touch, and are knocked once by one they fly into', () => {
    for (const [angle, keep, knocks] of [[.35, .75, 0], [.8, .5, 1]]) {
      const p = free(0, kind, 46, { ...empty(kind), colliders: [box(20, 0, -100, 10, 200, 600)] }); p.yaw = -angle; const ev = count(p); let yaw = p.yaw, jump = 0, slow = 99;
      run(p, 2.5, {}, t => { jump = Math.max(jump, Math.abs(turn(p.yaw - yaw))); yaw = p.yaw; slow = Math.min(slow, p.v); expect(gap(p, t)).toBeGreaterThan(1); });
      expect(ev.hit ?? 0, `at ${angle}`).toBe(knocks); expect(ev.respawn).toBeUndefined(); expect(slow).toBeGreaterThan(46 * keep * (paper ? .85 : 1)); expect(jump).toBeLessThan(.2); expect(Math.abs(p.yaw)).toBeLessThan(paper ? .32 : .2);
    }
  });
  it('get going again after flying straight into something, even with the stick held into it', () => {
    for (const steer of [0, 1, -1]) for (const c of [box(0, 0, -40, 60, 200, 10), cyl(0, -40, 8, 0, 200)]) {
      const p = free(0, kind, 46, { ...empty(kind), colliders: [c] }); let jump = 0, yaw = p.yaw; run(p, 1, {}, () => { jump = Math.max(jump, Math.abs(turn(p.yaw - yaw))); yaw = p.yaw; }); const was = p.pos.clone(); run(p, .7, { steer }, t => { expect(gap(p, t)).toBeGreaterThan(1); }, 1);
      expect(jump).toBeLessThan(.5); expect(p.pos.distanceTo(was)).toBeGreaterThan(14); expect(p.v).toBeGreaterThan(20);
    }
  });
  it('land on top of round things instead of being thrown sideways', () => { const p = free(0, kind, 46, { ...empty(kind), colliders: [cyl(0, -40, 25, 0, 50)] }); run(p, 1.1, { pitch: -.5 }); expect(p.pos.y).toBeGreaterThan(51); expect(Math.abs(p.pos.x)).toBeLessThan(1); });
  it('are carried by wind, and told once on the way in', () => {
    const w = { ...empty(kind), winds: [{ min: [-500, 0, -500], max: [500, 500, 500], push: [12, 0, 0] }] } as World, p = free(0, kind, 46, w), ev = count(p), x = p.pos.x; run(p, 1.5, {}); expect(p.pos.x - x).toBeGreaterThan(paper ? 5 : 3); expect(ev.gust ?? 0).toBeLessThan(2);
    const q = free(0, kind, 46, { ...w, winds: [{ min: [-500, 0, -90], max: [500, 500, -40], push: [0, 14, 0] }] } as World), e = count(q); q.yaw = 0; run(q, 1.6, {}); expect(e.gust).toBe(1); expect(q.pos.y).toBeGreaterThan(61);
    const o = V(), pulse = { ...w, winds: [{ min: [-5, 0, -5], max: [5, 9, 5], push: [0, 9, 0], time: 4 }] } as World, s = Array.from({ length: 80 }, (_, i) => windAt(pulse, V(0, 4, 0), i / 10, o)); expect(Math.min(...s)).toBeLessThan(.1); expect(Math.max(...s)).toBeGreaterThan(.9); expect(windAt(pulse, V(0, 40, 0), 1, o)).toBe(0);
  });
  it('cannot fly through things that move', () => {
    const w = { ...empty(kind), movers: [{ id: 'balloon', r: 5, h: 30, move: { k: 'slide', a: [-12, 45, -45], b: [12, 45, -45], time: 3 } }] } as World; let hits = 0;
    for (let i = 0; i < 8; i++) { const p = free(i % 4, kind, 46, w), ev = count(p); p.pos.x = i - 4; run(p, 3, {}, t => { expect(gap(p, t)).toBeGreaterThan(.6); }, i * .4); hits += ev.hit ?? 0; } expect(hits).toBeGreaterThan(1);
  });
  it('count hoops where they are, not where they hang at rest', () => {
    const w = empty(kind), g = w.gates[0] = { ...gate(path, 0, 0, 0, 5), pos: V(0, 60, -30), dir: V(0, 0, -1), s: here + 30, sway: { by: [16, 0, 0], time: 4 } }, q = V();
    const go = (t0: number, x: number) => { const p = new PlayerPlane(specs[0], w, true); p.place(here, 0); p.v = 46; p.boosting = false; const at = gatePos(g, t0 + .64, q).x; p.pos.x = at + x; const ev = count(p); run(p, 1, {}, undefined, t0); return [ev.gate ?? 0, ev.miss ?? 0]; };
    for (const t of [0, 1, 2, 3]) { expect(go(t, 0), `${t}`).toEqual([1, 0]); expect(go(t, 14)).toEqual([0, 1]); }
  });
  it('take golden hoops as a bonus: a big boost, never next, nothing lost by missing one', () => {
    const w = room(kind, { colliders: [], movers: [], winds: [] }), k = w.gates.findIndex(g => g.gold), g = w.gates[k], fill = (hit: boolean) => {
      const p = new PlayerPlane(specs[0], w, true), ev = count(p); p.place(g.s - 12, 0); p.respawn(g.s - 12); p.v = 45; p.boost = .2; expect(w.gates[p.nextGate % w.gates.length].gold).toBeFalsy();
      if (!hit) p.pos.y += 14; else p.pos.copy(g.pos).addScaledVector(g.dir, -12); p.yaw = Math.atan2(-g.dir.x, -g.dir.z); for (let t = 0; t < .5; t += DT) p.update(DT, t, noControls()); return { p, ev }; };
    const a = fill(true), b = fill(false); expect(a.ev.gate).toBe(1); expect(a.ev.pad).toBe(1); expect(a.p.boost).toBeGreaterThan(.55); expect(a.p.lastGate).toBe(k); expect(a.p.v).toBeGreaterThan(b.p.v + 3); expect(b.ev.miss).toBeUndefined(); expect(b.p.slow).toBe(0);
  });
  it('lose a little for a missed hoop, not the race', () => {
    const w = room(kind, { colliders: [], movers: [], winds: [], laps: 1 }), skip = (n: number) => { const p = new PlayerPlane(specs[0], w, true); let left = n, seen = -1; const r = solo(p, () => { const c = fly(p); if (left && p.nextGate !== seen) { seen = p.nextGate; p.nextGate++; left--; p.onEvent('miss'); p.slow = .8; } return c; }); return r.t; };
    const cost = (skip(4) - skip(0)) / 4; expect(cost).toBeGreaterThan(-.1); expect(cost).toBeLessThan(.8);
  });
  it('are evenly matched to begin with, and fly the same at any frame rate', () => {
    const w = room(kind), t = specs.filter(s => !s.price).map(s => solo(new PlayerPlane(s, w, true), fly).t); expect(Math.max(...t) / Math.min(...t)).toBeLessThan(1.05);
    for (const dt of [1 / 30, 1 / 120]) expect(Math.abs(solo(new PlayerPlane(specs[0], w, true), fly, dt).t / t[0] - 1), `${dt}`).toBeLessThan(.03);
    const path1 = [30, 60, 120].map(fps => { const p = free(0, kind); for (let i = 0; i < fps * 2; i++) p.update(1 / fps, i / fps, hold({ steer: i < fps ? 1 : -.5, pitch: i < fps ? .5 : 0, drift: i > fps })); return p.pos.clone(); }); expect(path1[0].distanceTo(path1[1])).toBeLessThan(2.5); expect(path1[2].distanceTo(path1[1])).toBeLessThan(1.5);
  });
  it('never break, whatever is pressed', () => {
    for (let i = 0; i < 6; i++) { const w = room(kind), p = new PlayerPlane(specs[i % 4], w, true), r = dice(i), b = w.bounds; let c = noControls(); p.place(-8, 0); p.v = 12; for (let t = 0, n = 0; t < 60; t += DT, n++) { if (n % 25 === 0) c = hold({ steer: Math.round(r() * 2 - 1), pitch: Math.round(r() * 2 - 1), drift: r() > .7, boost: r() > .6, brake: r() > .85 }); p.update(DT, t, c); expect(Number.isFinite(p.pos.x + p.pos.y + p.pos.z + p.v + p.quat.w + p.progress + p.boost)).toBe(true); expect(Math.abs(p.pos.x) < b.x && Math.abs(p.pos.z) < b.z && p.pos.y > 0 && p.pos.y < b.y).toBe(true); expect(p.boost).toBeLessThanOrEqual(1); expect(p.boost).toBeGreaterThanOrEqual(0); } }
  });
  it('race closely: rivals finish, spread out, stay out of the furniture, and can be beaten', () => {
    const w = room(kind), places: number[] = []; let last = 0;
    for (let i = 0; i < 4; i++) { const a = race(i, specs, w, fly), b = race(i, specs, w, human(i + 3, .5)); places.push(b.place); expect(a.place, 'flown well').toBeLessThanOrEqual(2); last += b.place === 4 ? 1 : 0; expect(Math.max(...b.gaps.map(Math.abs))).toBeLessThan(260); expect(b.close).toBeLessThan(.05); }
    expect(last, places.join()).toBeLessThan(4);
    const rs = specs.slice(0, 3).map((s, i) => new AiPlane(s, w, PLANE_GRID.skills[i], PLANE_GRID.lanes[i])); rs.forEach((r, i) => { r.progress = -5 - i * 4.5; r.v = 12; }); let t = 0, inside = 0, n = 0, turnRoll = 0;
    while (rs.some(r => !r.finish) && t < 200) { t += DT; for (const r of rs) { r.update(DT, t, noControls(), r.progress); n++; if (gap(r as unknown as PlayerPlane, t) < .6) inside++; turnRoll = Math.max(turnRoll, Math.abs(r.steerView)); } bumpPlanes(rs, () => {}); }
    expect(rs.every(r => r.finish > 0)).toBe(true); expect(inside / n).toBeLessThan(.002); expect(turnRoll).toBeGreaterThan(.5);
  }, 60000);
});

describe.each([['toy', 'plane', planes], ['paper', 'paper', papers]] as [string, Kind, typeof planes][])('%s planes fly only where they are steered', (_, kind, specs) => {
  /** In open sky on a straight road, `x` to the right of its middle. */
  const straight = (x = 0) => { const p = new PlayerPlane(specs[0], empty(kind), true); p.place(here, 0); p.pos.set(x, 60, 0); p.yaw = 0; p.v = 44; return p; };
  it('with no hands it leaves the course at the first bend, misses the hoops and comes last', () => {
    const w = room(kind, { movers: [], gates: [], winds: [], colliders: [], bounds: { x: 1e4, y: 1e4, z: 1e4 } });
    for (let s = 20; s < path.length; s += 40) { const p = new PlayerPlane(specs[0], w, true); p.place(s, 0); p.v = 44; const q = V(-Math.sin(p.yaw), 0, -Math.cos(p.yaw)), yaw = p.yaw; run(p, .8, {}); expect(Math.abs(turn(p.yaw - yaw)), `${s}`).toBeLessThan(.01); expect(V(-Math.sin(p.yaw), 0, -Math.cos(p.yaw)).dot(q)).toBeGreaterThan(.999); }
    specs.forEach((_, i) => { const p = new PlayerPlane(specs[i], room(kind), true), r = solo(p, () => noControls(), DT, 120); expect(r.ev.miss ?? 0).toBeGreaterThan(r.ev.gate ?? 0); });
    expect(race(0, specs.slice(0, 4), room(kind), () => noControls()).place).toBe(4);
  });
  it('off to one side, or too low, it stays there until told otherwise', () => {
    for (const x of [-9, 9]) { const p = straight(x); run(p, 4, {}); expect(p.pos.x).toBeCloseTo(x, 1); }
    const p = straight(); p.pos.y = 50; run(p, 3, {}); expect(p.pos.y).toBeLessThan(50.1); // toy planes fly level, paper planes sink
    const w = empty(kind); w.gates = [{ ...gate(path, 0, 0, 0, 6), pos: V(9, 66, -80), dir: V(0, 0, -1), s: here + 80 } as World['gates'][0]]; const q = new PlayerPlane(specs[0], w, true); q.place(here, 0); q.pos.set(0, 60, 0); q.yaw = 0; q.v = 44; run(q, 2.4, {}); expect(Math.abs(q.pos.x)).toBeLessThan(.1); expect(q.pos.y).toBeLessThan(60.1); // no hoop pulls at it either
  });
  it('left, right, up and down each do what they say, at once', () => {
    for (const side of [1, -1]) { const p = straight(); run(p, .4, { steer: side }); expect(-p.yaw * side).toBeGreaterThan(.1); const yaw = p.yaw; run(p, .5, {}, undefined, .4); const kept = p.yaw; expect(p.pos.x * side).toBeGreaterThan(3); expect(Math.abs(kept - yaw)).toBeLessThan(.3); run(p, .6, {}, undefined, .9); expect(Math.abs(p.yaw - kept)).toBeLessThan(.03); } // and it holds the new heading
    const up = straight(), level = straight(), down = straight(); run(up, .8, { pitch: 1 }); run(level, .8, {}); run(down, .8, { pitch: -1 }); expect(up.pos.y).toBeGreaterThan(level.pos.y + 6); expect(down.pos.y).toBeLessThan(level.pos.y - 6); run(up, 1, {}, undefined, .8); expect(Math.abs(up.pitch)).toBeLessThan(.03);
  });
  it('is easy enough for an ordinary player: nearly every hoop, no tight turns needed, and a clumsy one gets round', () => {
    const w = room(kind); let miss = 0, all = 0; for (let i = 0; i < 6; i++) { const d = human(i + 1, .5), r = solo(new PlayerPlane(specs[i % specs.length], w, true), (p, t) => ({ ...d(p, t), drift: false })); miss += r.ev.miss ?? 0; all += (r.ev.miss ?? 0) + (r.ev.gate ?? 0); expect(r.ev.respawn).toBeUndefined(); } expect(miss / all).toBeLessThan(.15);
    for (let i = 0; i < 4; i++) { const p = new PlayerPlane(specs[i], w, true), r = solo(p, human(i + 1, 1)); expect(p.finish).toBeGreaterThan(0); expect(r.ev.gate ?? 0).toBeGreaterThan(r.ev.miss ?? 0); }
  });
});

describe.each([['toy', 'plane', planes, 5.2, .14, 6], ['paper', 'paper', papers, 5, .18, 8]] as [string, Kind, typeof planes, number, number, number][])('%s planes answer the hands', (_, kind, specs, most, quick, after) => {
  const DEG = 180 / Math.PI, RATES = [30, 60, 120], ready = (i: number, w = empty(kind)) => { const p = free(i, kind, 40, w); p.v = p.tune.top * (kind === 'paper' ? .96 : 1); p.pos.set(0, 60, 0); p.yaw = 0; return p; };
  /** Holds the controls for s seconds at so many frames a second. */
  const press = (p: PlayerPlane, s: number, c: Partial<Controls>, fps = 60, each?: (t: number, rate: number, v: Vector3) => void) => { const n = Math.round(s * fps), q = V(), t0 = p.now; for (let i = 1; i <= n; i++) { const yaw = p.yaw; q.copy(p.pos); p.update(1 / fps, t0 + i / fps, hold(c)); each?.(i / fps, turn(yaw - p.yaw) * fps, q.sub(p.pos).multiplyScalar(-fps)); } return p; };
  it('at a usual speed that leaves time to think, and starters are close', () => {
    const top = starters(kind).map(s => tuning(s).top); expect(Math.min(...top)).toBeGreaterThan(kind === 'paper' ? 38 : 40); expect(Math.max(...top)).toBeLessThan(kind === 'paper' ? 41 : 43.5);
    for (let i = 0; i < 4; i++) { const p = ready(i), v = p.tune.top; p.boost = 1; let best = 0; press(p, 1.5, { boost: true }, 60, () => { best = Math.max(best, p.v); }); expect(best / v).toBeGreaterThan(1.17); expect(best / v).toBeLessThan(1.32); }
  });
  it.each(RATES)('turning: quick to start, tighter while held, and enough without the tight turn, at %i a second', fps => {
    for (let i = 0; i < specs.length; i++) for (const side of [1, -1]) {
      const go = (drift: boolean) => { const r: number[] = [], w: number[] = [], p = press(ready(i), 1, { steer: side, drift }, fps, (_, rate, v) => { w.push(rate * side); r.push(Math.hypot(v.x, v.z) / rate * side); }); return { p, w, at: (t: number) => r[Math.round(t * fps) - 1] }; }, n = go(false), h = go(true), name = specs[i].id;
      expect((n.w.findIndex(x => x > Math.max(...n.w) / 2) + 1) / fps, name).toBeLessThan(quick + 1 / fps); expect(n.at(.4), name).toBeGreaterThan(13); expect(n.at(.4), name).toBeLessThan(16.2); expect(n.at(.8)).toBeLessThan(n.at(.4)); expect(n.at(.2)).toBeGreaterThan(n.at(.4) * 1.2);
      expect(h.at(.4), name).toBeLessThan(11.8); expect(h.at(.8), name).toBeLessThan(11); expect(h.at(.8), name).toBeGreaterThan(7.5); expect(n.p.v / n.p.tune.top).toBeGreaterThan(.78);
    }
  });
  it.each(RATES)('letting go: it stops where it points, with no swing back, at %i a second', fps => {
    for (let i = 0; i < specs.length; i++) for (const s of [.2, .4, .6]) { const p = press(ready(i), s, { steer: 1 }, fps), yaw = p.yaw; let back = 0; press(p, .4, {}, fps, (_, rate) => { back = Math.min(back, rate); }); expect((yaw - p.yaw) * DEG).toBeLessThan(after); expect(back).toBeGreaterThan(-1e-6); }
  });
  it.each(RATES)('a tap nudges, sideways and up and down, at %i a second', fps => {
    for (let i = 0; i < specs.length; i++) for (const k of [1, -1]) {
      const p = press(press(ready(i), .1, { steer: k }, fps), .3, {}, fps); expect(-p.yaw * DEG * k).toBeGreaterThan(2); expect(-p.yaw * DEG * k).toBeLessThan(most); expect(p.pos.x * k).toBeGreaterThan(1); expect(p.pos.x * k).toBeLessThan(2.2);
      const q = press(press(ready(i), .1, { pitch: k }, fps), .4, {}, fps), level = press(ready(i), .5, {}, fps); expect((q.pos.y - level.pos.y) * k).toBeGreaterThan(1); expect((q.pos.y - level.pos.y) * k).toBeLessThan(2.3); expect(Math.abs(q.pitch) * DEG).toBeLessThan(1); // and flies on level
    }
  });
  it('the stick also slides them, at once, and that is gone soon after', () => {
    for (const [c, way] of [[{ steer: 1 }, V(1)], [{ steer: -1 }, V(-1)], [{ pitch: 1 }, V(0, 1)], [{ pitch: -1 }, V(0, -1)]] as const) {
      const p = ready(0); let aside = 0; const slip = (v: Vector3) => { const nose = V(-Math.sin(p.yaw) * Math.cos(p.pitch), Math.sin(p.pitch), -Math.cos(p.yaw) * Math.cos(p.pitch)); return v.addScaledVector(nose, -p.v).applyAxisAngle(V(0, 1), -p.yaw).dot(way); }, sink = () => kind === 'paper' ? -way.y * p.sink() : 0;
      press(p, .1, c, 60, (_, __, v) => { aside = slip(v) - sink(); }); expect(aside).toBeGreaterThan(4); press(p, .25, c, 60, (_, __, v) => { aside = slip(v) - sink(); }); expect(aside).toBeGreaterThan(kind === 'paper' && way.y > 0 ? 5.7 : 6.5); expect(aside).toBeLessThan(11.5); press(p, .2, {}, 60, (_, __, v) => { aside = slip(v) - sink(); }); expect(Math.abs(aside)).toBeLessThan(1);
    }
  });
  it('half a stick does less than half, smoothly, for thumbs and gamepads', () => {
    const at = (steer: number) => { let w = 0; press(ready(0), .6, { steer }, 60, (_, rate) => { w = rate; }); return w; }, rise = (pitch: number) => press(ready(0), .6, { pitch }).pitch, full = at(1), top = rise(1); let a = 0, b = 0;
    for (const s of [.1, .25, .5, .75, 1]) { expect(at(s)).toBeGreaterThan(a); a = at(s); expect(rise(s)).toBeGreaterThan(b); b = rise(s); } expect(at(.5) / full).toBeLessThan(.5); expect(at(.5) / full).toBeGreaterThan(.2); expect(rise(.5) / top).toBeLessThan(kind === 'paper' ? .57 : .5); /* paper has not the speed for a full climb */ expect(at(.1) / full).toBeGreaterThan(.02);
  });
  it('touching something never stops them or turns them round', () => {
    for (const angle of [.2, .5, .9, 1.2]) for (const steer of [0, 1]) { const p = free(0, kind, 40, { ...empty(kind), colliders: [box(20, 0, -100, 10, 200, 600)] }); p.yaw = -angle; let slow = 99, far = 0; press(p, 2, { steer }, 60, t => { slow = Math.min(slow, p.v); if (t < 1.5 || !steer) far = Math.max(far, Math.cos(p.yaw) < 0 ? 1 : 0); }); expect(slow, `${angle}`).toBeGreaterThan(20); if (!steer) expect(far).toBe(0); }
  });
  it('a hoop only strengthens a turn that already leads to it, by a third at most', () => {
    const go = (x: number, steer: number) => { const w = empty(kind); w.gates = [{ ...gate(path, 0, 0, 0, 6), pos: V(x, 60, -60), dir: V(0, 0, -1), s: here + 60 } as World['gates'][0]]; const p = ready(0, w); press(p, .35, { steer }); return p; };
    const plain = go(0, 1).yaw; expect(go(80, 1).yaw / plain).toBeGreaterThan(1.1); expect(go(80, 1).yaw / plain).toBeLessThan(1.31); expect(go(-80, 1).yaw).toBeCloseTo(plain, 6); expect(go(-80, -1).yaw).toBeCloseTo(-go(80, 1).yaw, 6);
    for (const x of [-80, 0, 80]) { const p = go(x, 0); expect(p.yaw).toBe(0); expect(p.pos.x).toBeCloseTo(0, 9); }
  });
  // The course bulges 100 out to the side between two hoops that face each other.
  const bulge = new Path({ halfWidth: 5, points: [[0, 60, 150], [0, 60, 60], [15, 60, 15], [80, 60, -5], [100, 60, -50], [80, 60, -95], [15, 60, -115], [0, 60, -160], [0, 60, -300], [-150, 60, -350], [-250, 60, -100], [-150, 60, 200], [-40, 60, 230]] });
  const bulging = () => { const w = { ...empty(kind), path: bulge }; w.gates = [[0, 60, 60], [0, 60, -160]].map(([a, b, c]) => gate(bulge, a, b, c, 8)).sort((a, b) => a.s - b.s); const p = new PlayerPlane(specs[0], w, true), ev = count(p), s = w.gates[0].s; p.place(s - 30, 0); p.respawn(s - 30); ev.respawn = 0; p.pos.x = 0; p.yaw = 0; return { p, ev, w }; };
  it('may fly straight from hoop to hoop where the course goes the long way round, and its place in the race follows without a leap', () => {
    for (const [x, want] of [[0, [2, 0]], [13, [1, 1]], [25, [1, 1]]] as const) for (const fps of [30, 60, 120]) { // through the second hoop, and past it
      const { p, ev, w } = bulging(); expect(w.gates[1].s - w.gates[0].s).toBeGreaterThan(290); let wrong = false, was = p.progress, leap = 0;
      press(p, 1, {}, fps); p.pos.x = x; was = p.progress; press(p, 6, {}, fps, () => { wrong ||= p.wrongWay; p.pos.y = 60; leap = Math.max(leap, Math.abs(p.progress - was) * fps / p.v); was = p.progress; });
      expect(ev.respawn).toBe(0); expect(wrong).toBe(false); expect([ev.gate ?? 0, ev.miss ?? 0]).toEqual(want); expect(p.progress).toBeGreaterThan(w.gates[1].s); expect(leap).toBeLessThan(6.5);
    }
  });
  // A round course with ten hoops, 1257 round.
  const ring = new Path({ halfWidth: 5, points: Array.from({ length: 20 }, (_, i) => [200 * Math.cos(i * Math.PI / 10), 60, 200 * Math.sin(i * Math.PI / 10)] as [number, number, number]) });
  const round = () => { const w = { ...empty(kind), path: ring }; w.gates = Array.from({ length: 10 }, (_, i) => ring.length * (i + .5) / 10).map(s => { const q = ring.pos[ring.index(s)]; return gate(ring, q.x, q.y, q.z, 7); }); const p = new PlayerPlane(specs[0], w, true); p.place(-8, 0); p.v = 30; return { p, w, ev: count(p) }; };
  const face = (p: PlayerPlane, q: Vector3) => { p.yaw = Math.atan2(-(q.x - p.pos.x), -(q.z - p.pos.z)); };
  it('gains nothing by leaving out a third of the course', () => {
    const { p, w, ev } = round(), L = ring.length, to = ring.pos[ring.index(L * .55)]; let t = 0, high = 0;
    for (; t < 40 && !ev.respawn; t += 1 / 60) { // follow the course through two hoops, then fly straight across to the sixth
      face(p, p.nextGate >= 2 ? to : ring.pos[ring.index(p.progress + 12)]); p.update(1 / 60, t, hold({})); p.pos.y = 60; high = Math.max(high, p.progress);
      expect(p.progress).toBeLessThan(w.gates[p.nextGate % 10].s + 8); // never past a hoop neither flown through nor missed
      if (Math.hypot(to.x - p.pos.x, to.z - p.pos.z) < 5) break;
    }
    for (let i = 0; i < 180; i++) { t += 1 / 60; p.update(1 / 60, t, hold({})); high = Math.max(high, p.progress); }
    expect(ev.respawn).toBeGreaterThan(0); expect(high).toBeLessThan(L * .45); expect(p.lap).toBe(0);
  });
  it('gains nothing by flying backwards, or by turning round to take a hoop twice', () => {
    const { p, ev } = round(); let t = 0, wrong = false, high = -99; p.yaw += Math.PI;
    for (let i = 0; i < 60 * 25; i++) { t += 1 / 60; if (ev.respawn) break; face(p, ring.pos[ring.index(p.progress - 12)]); p.update(1 / 60, t, hold({})); p.pos.y = 60; wrong ||= p.wrongWay; high = Math.max(high, p.progress); }
    expect(wrong).toBe(true); expect(ev.respawn).toBe(1); expect(ev.gate ?? 0).toBe(0); expect(high).toBeLessThan(0); expect(p.nextGate).toBe(0); expect(p.lap).toBe(0);
    const one = round(); one.w.gates.length = 1; const o = new PlayerPlane(specs[0], one.w, true), e = count(o), g = one.w.gates[0]; o.place(g.s - 20, 0); o.v = 35; press(o, 1, {}); expect(e.gate).toBe(1);
    const after = o.nextGate; o.pos.copy(g.pos).addScaledVector(g.dir, -15); o.yaw = Math.atan2(-g.dir.x, -g.dir.z); press(o, 1, {}); expect(e.gate).toBe(1); expect(o.nextGate).toBe(after); expect(o.progress).toBeLessThan(ring.length / 2); expect(o.lap).toBe(0);
  });
  it('is still fetched back when it is lost, stuck or getting nowhere', () => {
    const lost = bulging(); press(lost.p, 1, {}); lost.p.yaw = Math.PI / 2; press(lost.p, 6, {}, 60, () => { lost.p.pos.y = 60; }); expect(lost.ev.respawn).toBeGreaterThan(0); // away from everything
    const stuck = bulging(); press(stuck.p, 1.5, {}); const at = stuck.p.pos.clone(); press(stuck.p, 7, {}, 60, () => { if (!stuck.ev.respawn) stuck.p.pos.copy(at); }); expect(stuck.ev.respawn).toBe(1);
    const circling = bulging(); press(circling.p, 1, {}); press(circling.p, 14, { steer: 1 }, 60, () => { circling.p.pos.y = 60; }); expect(circling.ev.respawn).toBeGreaterThan(0);
  });
  /** Flies at a wall on its left, `off` units short of it, at `deg` degrees to it. */
  const meet = (deg: number, off: number, c: Partial<Controls>, s: number, fps = 60, each?: (p: PlayerPlane) => void) => {
    const p = new PlayerPlane(specs[0], { ...empty(kind), colliders: [{ t: 'box', min: V(-400, 0, -400), max: V(-20, 200, 400) }] }, true), ev = count(p); p.place(here, 0); p.pos.set(-20 + 1.05 + off, 60, 0); p.yaw = deg * Math.PI / 180; p.v = p.tune.top; press(p, s, c, fps, () => each?.(p)); return { p, ev };
  };
  it('hands off, it flies straight at a wall and turns only once it touches', () => {
    for (const deg of [20, 45, 80]) { let turned = 0, touched = false; meet(deg, 12, {}, 1.1, 60, p => { touched ||= p.pos.x < -18.9; if (!touched) turned = Math.max(turned, Math.abs(p.yaw - deg * Math.PI / 180)); }); expect(touched, `${deg}`).toBe(true); expect(turned).toBeLessThan(1e-6); }
  });
  it.each([30, 60, 120])('slides along what it meets at up to 45 degrees when already steering clear, at %i fps', fps => {
    const clear = meet(42, 1.5, { steer: 1 }, .6, fps); expect(clear.ev.hit ?? 0).toBe(0); expect(clear.p.v).toBeGreaterThan(clear.p.tune.top * .85);
    for (const steer of [0, -1]) { expect(meet(42, 1.5, { steer }, .6, fps).ev.hit, `stick ${steer}`).toBe(1); }
    expect(meet(65, 1.5, { steer: 1 }, .6, fps).ev.hit).toBe(1); // too steep to be let off
  });
  it('is knocked once for one mishap, and again for the next', () => {
    for (const [wait, hits] of [[.5, 1], [1.4, 2]]) { const { p, ev } = meet(60, 1.5, {}, wait); expect(ev.hit).toBe(1); p.pos.x = -20 + 1.05 + 1.5; p.yaw = Math.PI / 3; press(p, .3, {}); expect(ev.hit, `${wait} s later`).toBe(hits); }
  });
  it('a hoop just brushed on the outside counts, one flown past does not', () => {
    const go = (x: number) => { const w = empty(kind); w.gates = [{ ...gate(path, 0, 0, 0, 7.5), pos: V(0, 60, -20), dir: V(0, 0, -1), s: here + 20 } as World['gates'][0]]; const p = ready(0, w), ev = count(p); p.pos.x = x; press(p, .8, {}); return [ev.gate ?? 0, ev.miss ?? 0]; };
    for (const x of [0, 7.5, 9.8, -9.8]) expect(go(x), `${x}`).toEqual([1, 0]); expect(go(11)).toEqual([0, 1]);
  });
});

describe('paper planes only', () => {
  it('sink gently, stall softly and recover by themselves', () => {
    const p = free(0, 'paper', 40); run(p, 4, {}); expect(p.pos.y).toBeLessThan(59); expect(p.pos.y).toBeGreaterThan(40);
    const q = free(0, 'paper', 40); let droop = 0, low = 99, jump = 0, nose = 0; run(q, 1.8, { pitch: 1 }, () => { droop = Math.max(droop, q.droop); }); expect(droop).toBe(0); // a climb as long as any room is high
    q.pos.y = 60; run(q, 20, { pitch: 1 }, () => { q.pos.set(0, 60, 0); droop = Math.max(droop, q.droop); low = Math.min(low, q.v); jump = Math.max(jump, Math.abs(q.pitch - nose)); nose = q.pitch; }, 1.8); expect(droop).toBeGreaterThan(.3); expect(low).toBeGreaterThan(22); run(q, 2.5, {}, undefined, 21.8); expect(q.droop).toBeLessThan(.3); expect(q.v).toBeGreaterThan(27);
  });
  it('need no care: left alone they come back to an easy glide, and ordinary turns cost little height or speed', () => {
    for (let i = 0; i < 4; i++) for (const v of [22, 50]) { const p = free(i, 'paper', v); run(p, 6, {}); expect(p.v).toBeGreaterThan(p.tune.top * .88); expect(p.v).toBeLessThan(p.tune.top); }
    const p = free(0, 'paper', 39); const near = () => { p.pos.x = 0; }, ev = count(p); for (let k = 0; k < 6; k++) { run(p, .5, { steer: k % 2 ? 1 : -1 }, near, k * 1.5); run(p, 1, {}, near, k * 1.5 + .5); } expect(ev.respawn).toBeUndefined(); expect(p.pos.y).toBeGreaterThan(47); expect(p.v).toBeGreaterThan(33); // six turns, nine seconds: a turn costs about one unit of height
  });
  it('are lifted by warm air, which also fills the bar', () => { const w = { ...empty('paper'), winds: [{ min: [-900, 0, -900], max: [900, 900, 900], push: [0, 9, 0] }] } as World, a = free(0, 'paper', 40, w), b = free(0, 'paper', 40); a.boost = b.boost = .2; run(a, 3, {}); run(b, 3, {}); expect(a.pos.y).toBeGreaterThan(b.pos.y + 15); expect(a.boost).toBeGreaterThan(b.boost + .2); });
  it('are never stranded, however badly they are flown', () => {
    for (const s of papers) for (const c of [{ pitch: 1 }, { pitch: 1, steer: 1, drift: true }, { brake: true }, { pitch: 1, brake: true }, { pitch: -1 }]) {
      const w = room('paper'), p = new PlayerPlane(s, w, true); p.place(-8, 0); p.v = 12; p.boost = 0; let slow = 0, worst = 0; run(p, 40, c, t => { slow = p.v < 18 ? slow + DT : 0; if (t > 2) worst = Math.max(worst, slow); }); expect(worst, JSON.stringify(c)).toBeLessThan(3);
      const r = solo(p, fly); expect(p.finish, `${s.name} ${JSON.stringify(c)}`).toBeGreaterThan(0); expect(r.t).toBeLessThan(120);
    }
  }, 60000);
});

describe('the picture', () => {
  it('follows smoothly, leans with the plane, and keeps out of the furniture and the walls', () => {
    for (const [kind, specs] of [['plane', planes], ['paper', papers]] as [Kind, typeof planes][]) {
      const w = room(kind), p = new PlayerPlane(specs[0], w, true), cam = chaseState(), c = new PerspectiveCamera(60, 1.6), d = human(4, .5), was = V(), q = V(); p.place(-8, 0); p.v = 12; let t = 0, inside = 0, n = 0, jump = 0, far = 0, calm = 0;
      cam.fwd.set(0, 0, -1).applyQuaternion(p.quat); p.onEvent = e => { if (e === 'respawn' || e === 'hit') calm = 1; };
      while (!p.finish && t < 90) { t += DT; p.update(DT, t, d(p, t)); chase(c, cam, p, w, { dt: DT, now: t, intro: 0, shake: 0 }); n++; calm -= DT; expect(Number.isFinite(c.position.x + c.quaternion.w)).toBe(true); expect(Math.abs(c.position.x) < w.bounds.x && Math.abs(c.position.z) < w.bounds.z && c.position.y > 0).toBe(true);
        for (const o of w.colliders) if (o.t === 'box' ? q.copy(c.position).clamp(o.min, o.max).equals(c.position) : c.position.y > o.y0 && c.position.y < o.y1 && Math.hypot(c.position.x - o.x, c.position.z - o.z) < o.r) inside++;
        if (t > 1 && calm < 0) jump = Math.max(jump, q.copy(c.position).sub(was).length() / DT - p.v); was.copy(c.position); far = Math.max(far, c.position.distanceTo(p.pos)); }
      expect(p.finish).toBeGreaterThan(0); expect(inside / n).toBeLessThan(.004); expect(jump).toBeLessThan(60); expect(far).toBeLessThan(12);
    }
  });
  it('marks the next hoop, keeps gold apart, and draws swaying hoops where they count', () => {
    const w = room('plane'), rings = new Rings(w.gates, w.path), hoops = rings.group.children[0] as InstancedMesh, tint = hoops.geometry.getAttribute('aTint'), m = new Matrix4(), at = V(), q = V(), n = w.gates.length, gold = w.gates.findIndex(g => g.gold), look = (i: number) => [tint.getX(i), tint.getY(i), tint.getZ(i)].map(x => x.toFixed(2)).join();
    for (const next of [0, gold - 1, gold + 1, n - 1, n + 2]) for (const time of [0, 1.3, 4]) {
      rings.tick(DT, time, next, w.gates[next % n].s - 30, time); const looks = w.gates.map((_, i) => look(i)), rest = looks.filter((_, i) => i !== gold && i !== next % n); expect(rest).not.toContain(looks[next % n]); expect(looks.filter(x => x === looks[gold])).toHaveLength(1);
      let then = (next + 1) % n; if (then === gold) then = (then + 1) % n; expect(looks.filter(x => x === looks[then])).toHaveLength(1);
      w.gates.forEach((g, i) => { hoops.getMatrixAt(i, m); expect(at.setFromMatrixPosition(m).distanceTo(gatePos(g, time, q))).toBeLessThan(.001); });
    }
  });
});

describe('flying obeys the one gravity', () => {
  const energy = (p: PlayerPlane) => p.v * p.v / 2 + GRAVITY * p.pos.y;
  it('paper planes: whatever the stick does in still air, speed and height together only ever get less', () => {
    for (let i = 0; i < 4; i++) { const p = free(i, 'paper', 40), r = dice(i + 5); let c = hold({}), was = energy(p), worst = -99, thrown = 0, from = 0; p.onEvent = e => { if (e === 'respawn') thrown = 60; }; for (let k = 0; k < 1500; k++) { if (k % 25 === 0) c = hold({ steer: Math.round(r() * 2 - 1), pitch: Math.round(r() * 2 - 1), drift: r() < .2 }); p.update(DT, k * DT, c); const e = energy(p); if (thrown) { thrown--; was = e; from = k; } else if (k - from >= 30) { worst = Math.max(worst, (e - was) / .5 / p.v); was = e; from = k; } } expect(worst).toBeLessThan(1); }
  });
  it('toy planes: the same climb costs what the height is worth, less what the motor adds', () => {
    const p = free(0, 'plane', 42), v = p.v, y = p.pos.y; run(p, 1, { pitch: 1 }); const paid = (v * v - p.v * p.v) / 2, worth = GRAVITY * (p.pos.y - y); expect(paid).toBeGreaterThan(worth * .15); expect(paid).toBeLessThan(worth);
    const q = free(0, 'plane', 42), top = q.v; run(q, 1, { pitch: -1 }); expect(q.v).toBeGreaterThan(top + 5); run(q, 4, {}, undefined, 1); expect(Math.abs(q.v - top)).toBeLessThan(2); // and the air takes it off again
  });
  it('a hoop pushes, it does not throw: the speed comes over several pictures', () => {
    const path = sky, w = { ...empty('paper'), gates: [gate(path, 0, 60, -40, 8)] } as World, p = free(0, 'paper', 38, w), v = p.v; let most = 0, was = p.v, best = 0; run(p, 2, {}, () => { most = Math.max(most, p.v - was); was = p.v; best = Math.max(best, p.v); }); expect(best).toBeGreaterThan(v + 2); expect(most).toBeLessThan(1.2);
  });
  it('a knock throws them away from the wall, slower than they came', () => {
    for (const kind of ['plane', 'paper'] as Kind[]) for (const v of [16, 25, 42]) { const p = free(0, kind, v, { ...empty(kind), colliders: [box(0, 0, -30, 200, 400, 10)] }); let before = p.v, hit = 0; const after: number[] = []; p.onEvent = e => { if (e === 'hit') hit = 1; }; for (let t = 0; t < 3 && after.length < 6; t += DT) { if (!hit) before = p.v; p.update(DT, t, noControls()); if (hit) after.push(p.v); } expect(hit).toBe(1); expect(after[0]).toBeLessThan(before); expect(p.air.z).toBeGreaterThan(2); }
  });
  it('moving air comes up softly at its edges and has no hole where it is deep', () => {
    const w = { ...empty('paper'), winds: [{ min: [-50, 20, -50], max: [50, 90, 50], push: [0, 12, 0] }] } as World, out = V(); let was = 0, step = 0; for (let x = -60; x <= 60; x += .7) { windAt(w, V(x, 50, 0), 0, out); step = Math.max(step, Math.abs(out.y - was)); was = out.y; } expect(step).toBeLessThan(3.5); windAt(w, V(0, 50, 0), 0, out); expect(out.y).toBeCloseTo(12);
  });
  // Real courses: rivals are held to what wings can do, and to what stands or swings there.
  it.each(['living', 'attic', 'garden', 'games', 'bedroom', 'stairs', 'balcony'])('rivals fly like planes: %s', async id => {
    const w = (await RACES.find(r => r.id === id)!.load()).layout().world, tip = V(), at = V();
    for (const n of [0, 1]) {
      const mine = starters(w.kind)[n], { player, racers: rs } = makeField(mine, rivalsFor(mine, () => n * .27 + .1), w, undefined, 24, 0), me = player as PlayerPlane, was = rs.map(r => r.pos.clone()), vel = rs.map(() => V()), bent = rs.map(() => 0); let t = 0, pull = 0, inside = 0, flat = 0, turns = 0, close = 0;
      while (!me.finish && t < 150) {
        t += DT; const c = me.guide(noControls()); for (const r of rs) r.update(DT, t, c, me.progress); bumpPlanes(rs, () => {});
        rs.forEach((r, i) => { const v = r.pos.clone().sub(was[i]).divideScalar(DT), a = v.clone().sub(vel[i]).divideScalar(DT), side = (v.x * a.z - v.z * a.x) / Math.max(5, Math.hypot(v.x, v.z)); was[i].copy(r.pos); vel[i].copy(v); if (!i || t < 1) return;
          pull = Math.max(pull, a.length()); bent[i] += (side - bent[i]) * .1; if (Math.abs(bent[i]) > 45) { turns++; const right = V(1).applyQuaternion(r.quat); if (right.y * bent[i] > -.2 * Math.abs(bent[i])) flat++; }
          for (const m of w.movers) if (m.r) { moverPose(m, t, at, spin, tip); tip.y = Math.min(Math.max(r.pos.y, tip.y), tip.y + m.h); if (tip.distanceTo(r.pos) < m.r) inside++; } for (const s of w.colliders) if ((s.t === 'box' ? at.copy(r.pos).clamp(s.min, s.max).distanceTo(r.pos) : Math.hypot(Math.max(0, Math.hypot(r.pos.x - s.x, r.pos.z - s.z) - s.r), Math.max(0, s.y0 - r.pos.y, r.pos.y - s.y1))) < .5) inside++; });
        for (let i = 1; i < 4; i++) for (let j = i + 1; j < 4; j++) if (rs[i].pos.distanceTo(rs[j].pos) < 1.8) close++;
      }
      expect(pull, 'hardest pull').toBeLessThan(230); expect(inside, 'pictures inside something').toBe(0); expect(close, 'pictures inside each other').toBe(0); expect(flat / turns, 'turning without banking').toBeLessThan(.03);
    }
  }, 60000);
});
