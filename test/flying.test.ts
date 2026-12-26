import { describe, expect, it } from 'vitest';
import { InstancedMesh, Matrix4, PerspectiveCamera, Quaternion } from 'three';
import { Path, V } from '../src/path';
import { box, cyl, gate } from '../src/layout';
import { AiPlane, PLANE_GRID, PlayerPlane, bumpPlanes, windAt } from '../src/plane';
import { Controls, RaceEvent, Racer, World, gatePos, moverPose, noControls } from '../src/racers';
import { Kind, SPECS } from '../src/specs';
import { fly } from '../src/bot';
import { chase, chaseState } from '../src/camera';
import { Rings } from '../src/fx';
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
    winds: [{ min: [-125, 0, -70], max: [-90, 80, -20], push: [0, 9, 0] }, { min: [0, 0, 45], max: [40, 60, 80], push: [0, 0, 8], time: 4 }], ...more };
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
  it('bank first, and turn because they are banked', () => {
    const p = free(0, kind), roll: number[] = [], rate: number[] = []; let yaw = p.yaw;
    run(p, 1.6, { steer: 1 }, () => { roll.push(-p.roll); rate.push(turn(yaw - p.yaw) / DT); yaw = p.yaw; });
    const top = Math.max(...rate), full = Math.max(...roll), when = (a: number[], x: number) => a.findIndex(v => v > x) * DT; expect(top).toBeGreaterThan(1.2); expect(full).toBeGreaterThan(.8);
    expect(when(rate, top / 2)).toBeGreaterThan(when(roll, full / 2)); expect(when(roll, full * .9)).toBeGreaterThan(.15); expect(when(roll, full * .9)).toBeLessThan(paper ? .9 : .6);
    // Starts and stops gently: no frame changes the roll rate by much.
    const step = roll.map((x, i) => x - (roll[i - 1] ?? 0)); expect(step[0]).toBeLessThan(.02); expect(Math.max(...step.map((x, i) => Math.abs(x - (step[i - 1] ?? 0))))).toBeLessThan(.03);
    expect(full - roll[roll.length - 1]).toBeLessThan(.03); // no overshoot
  });
  it('level off and stop turning when the stick is let go', () => {
    const p = free(0, kind); run(p, .4, { steer: 1, pitch: 1 }); const yaw = p.yaw; run(p, 1.6, {}, undefined, 1);
    expect(Math.abs(p.roll)).toBeLessThan(.02); expect(Math.abs(p.pitch)).toBeLessThan(.06); expect(Math.abs(turn(p.yaw - yaw))).toBeLessThan(.6);
  });
  it('go up with the up key, slow down climbing and speed up diving', () => {
    const a = free(0, kind), b = free(0, kind), c = free(0, kind); run(a, 1.2, { pitch: 1 }); run(b, 1.2, { pitch: -1 }); run(c, 1.2, {});
    expect(a.pos.y).toBeGreaterThan(75); expect(b.pos.y).toBeLessThan(45); expect(a.v).toBeLessThan(c.v - 2); expect(b.v).toBeGreaterThan(c.v + 2);
  });
  it('trade speed for a tighter turn, and boost for speed', () => {
    const lap = (c: Partial<Controls>) => { const p = free(0, kind); run(p, 1, c); let yaw = p.yaw, sum = 0, d = 0; run(p, 1, c, () => { sum += turn(yaw - p.yaw); yaw = p.yaw; d += p.v * DT; }, 1); return { r: d / sum, v: p.v }; };
    const n = lap({ steer: 1 }), h = lap({ steer: 1, drift: true }); expect(h.r).toBeLessThan(n.r * .7); expect(h.v).toBeLessThan(n.v * .9); expect(h.r).toBeLessThan(13.5); expect(n.r).toBeLessThan(26);
    const p = free(0, kind), v = p.v; p.boost = 1; run(p, .7, { boost: true }); expect(p.v).toBeGreaterThan(v + 5); expect(p.boost).toBeLessThan(.85);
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
  it('are evenly matched, and fly the same at any frame rate', () => {
    const w = room(kind), t = specs.map(s => solo(new PlayerPlane(s, w, true), fly).t); expect(Math.max(...t) / Math.min(...t)).toBeLessThan(1.05);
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

describe('paper planes only', () => {
  it('sink gently, stall softly and recover by themselves', () => {
    const p = free(0, 'paper', 40); run(p, 4, {}); expect(p.pos.y).toBeLessThan(59); expect(p.pos.y).toBeGreaterThan(40);
    const q = free(0, 'paper', 40); let droop = 0; run(q, 20, { pitch: 1 }, () => { droop = Math.max(droop, q.droop); }); expect(droop).toBeGreaterThan(.3); run(q, 2.5, {}, undefined, 20); expect(q.droop).toBeLessThan(.3); expect(q.v).toBeGreaterThan(22);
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
