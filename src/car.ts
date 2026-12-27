import * as THREE from 'three';
import { SurfaceKind, V, clamp, damp, lerp, newFrame } from './path';
import { Controls, Mover, Racer, World, moverPose, noControls } from './racers';
import { PATCHES, SURFACES, Spec } from './specs';

const f = newFrame();

/** How the field lines up: rivals' skill and lanes, grid spacing and offset. */
export const CAR_GRID = { skills: [.947, .937, .925], lanes: [-3.2, 3.2, 0], slot: 5, side: 2.8, v0: 0 };

/** What the road allows at every sample: how far a car may go to the left and right, the least speed that clears the loop and the jump, and the narrowest half width coming up (soon: a car or two ahead, later: about a second). */
export interface Limits { reach: [Float32Array, Float32Array]; hold: Float32Array; soon: Float32Array; later: Float32Array }
const known = new WeakMap<World, Limits>();
/** Car centre to road edge when the wheels touch the lip, and how far the table shoulder reaches past an open edge. */
const LIP = .75, SHOULDER = 5;
export function limits(w: World): Limits {
  const old = known.get(w); if (old) return old;
  const p = w.path, n = p.n, out: Limits = { reach: [new Float32Array(n), new Float32Array(n)], hold: new Float32Array(n), soon: p.hw.slice(), later: p.hw.slice() };
  const clear = (x: number, z: number, y: number) => p.def.grounds!.some(g => g.y === y && x > g.x0 + 1.5 && x < g.x1 - 1.5 && z > g.z0 + 1.5 && z < g.z1 - 1.5)
    && w.colliders.every(c => c.t !== 'cyl' || c.y1 < y + .3 || c.y0 > y + 3 || Math.hypot(x - c.x, z - c.z) > c.r + 1.2);
  out.reach.forEach((reach, k) => {
    const side = k ? 1 : -1;
    for (let i = 0; i < n; i++) {
      const hw = p.hw[i]; reach[i] = hw - LIP; if (p.wall[i]) continue;
      for (reach[i] = hw; reach[i] < hw + SHOULDER; reach[i] += .25) { const d = side * (reach[i] + .25); if (!clear(p.pos[i].x + p.right[i].x * d, p.pos[i].z + p.right[i].z * d, p.base[i])) break; }
    }
    // Funnel back in ahead of props and of the next lip, so a car is always led round them.
    for (let i = 2 * n - 1; i >= 0; i--) reach[i % n] = Math.min(reach[i % n], reach[(i + 1) % n] + .3 * p.ds);
    for (let i = 1; i < 2 * n; i++) reach[i % n] = Math.min(reach[i % n], reach[(i - 1) % n] + 1.2 * p.ds);
  });
  for (let i = 0; i < n; i++) {
    for (let o = 1; o <= 30; o++) { const hw = p.hw[(i + o) % n]; if (o <= 11) out.soon[i] = Math.min(out.soon[i], hw); out.later[i] = Math.min(out.later[i], hw); }
    const v = p.loop[i] ? 29 : p.gap[i] ? 26 : 0; if (!v) continue;
    for (let o = -4; o <= 24; o++) { const j = (i - o + n) % n; out.hold[j] = Math.max(out.hold[j], v); }
  }
  known.set(w, out); return out;
}

// ---------------------------------------------------------------- moving obstacles
/** Solid movers. Where each one is now, and, so rivals can plan, where on the road it will be at any moment of its cycle. */
class Moving {
  list: Mover[]; at: THREE.Vector3[]; vel: THREE.Vector3[]; /** Which way the long ones point. */ dir: THREE.Vector3[]; private t = -1;
  private cycle: { time: number; s: Float32Array; d: Float32Array; /** Half its width across the road. */ half: Float32Array; on: Uint8Array }[];
  constructor(w: World) {
    const p = w.path, q = V(), r = new THREE.Quaternion(), tip = V(); this.list = w.movers.filter(m => m.r > 0);
    this.at = this.list.map(() => V()); this.vel = this.list.map(() => V()); this.dir = this.list.map(() => V());
    this.cycle = this.list.map(m => {
      const n = m.move.k === 'still' ? 1 : 96, time = m.move.k === 'still' ? 1 : m.move.time, c = { time, s: new Float32Array(n), d: new Float32Array(n), half: new Float32Array(n), on: new Uint8Array(n) };
      for (let i = 0; i < n; i++) {
        moverPose(m, i / n * time, q, r, tip); const near = p.nearest(tip).i, o = p.pos[near], wide = m.r + (m.long ?? 0) * Math.abs(tmp.set(0, 0, 1).applyQuaternion(r).dot(p.right[near])); tip.sub(o); c.half[i] = wide;
        c.s[i] = near * p.ds; c.d[i] = tip.dot(p.right[near]); c.on[i] = +(Math.abs(c.d[i]) < p.hw[near] + wide + 1 && Math.abs(tip.dot(p.tan[near])) < m.r + 3 && tip.y < 1.2 && tip.y + m.h > .1);
      }
      return c;
    });
  }
  /** Moves everything to race time t. Every car asks, only the first one in a step does the work. */
  to(t: number) {
    if (t === this.t) return; const dt = t - this.t; this.t = t;
    for (let i = 0; i < this.list.length; i++) { const v = this.vel[i].copy(this.at[i]); moverPose(this.list[i], t, tmp, quat, this.at[i]); this.dir[i].set(0, 0, 1).applyQuaternion(quat); if (dt > 0 && dt < .1) v.sub(this.at[i]).multiplyScalar(-1 / dt); else v.set(0, 0, 0); }
  }
  /** Fills in `spot` with where mover i will be on the road at time t. False if it is not on it. */
  spot(i: number, t: number) { const c = this.cycle[i], n = c.s.length, u = t / c.time, k = Math.min(n - 1, Math.floor((u - Math.floor(u)) * n)); spot.s = c.s[k]; spot.d = c.d[k]; spot.half = c.half[k]; return c.on[k] === 1; }
}
const spot = { s: 0, d: 0, half: 0 }, tmp = V(), quat = new THREE.Quaternion(), moving = new WeakMap<World, Moving>();
const movingIn = (w: World) => { let m = moving.get(w); if (!m) moving.set(w, m = new Moving(w)); return m; };

// ---------------------------------------------------------------- reading the road ahead
/** Everything worth steering round, or towards, on the next stretch: sideways centre, half width, cost of driving over it. Reused, never allocated. */
const seen = { n: 0, at: new Float32Array(24), half: new Float32Array(24), cost: new Float32Array(24) };
const note = (at: number, half: number, cost: number) => { if (seen.n < 24) { seen.at[seen.n] = at; seen.half[seen.n] = half; seen.cost[seen.n++] = cost; } };
/** The moving ones among them: how far off, where across the road, half width. */
const block = { n: 0, ds: new Float32Array(4), at: new Float32Array(4), half: new Float32Array(4) };
/** Whether a driver notices thing j on this lap: chance, but the same every time. */
const spots = (j: number, sharp: number, who: number, lap: number) => { const x = Math.sin((j + 1) * 12.99 + who * 78.2 + lap * 37.7) * 43758.5; return x - Math.floor(x) < sharp; };
/** Looks about 1.6 seconds ahead. `sharp`, 0 to 1, is how likely the driver is to notice each thing on this lap; movers are always seen. */
function look(w: World, s: number, v: number, t: number, sharp: number, who: number, lap: number) {
  const p = w.path, m = movingIn(w), far = 10 + v * 1.45; seen.n = block.n = 0; s = p.wrap(s);
  for (let j = 0; j < p.patches.length; j++) {
    const q = p.patches[j], c = PATCHES[q.kind], ds = p.delta(s, q.s) - q.len / 2; if (ds > far || ds < -q.len || v < c.safe || !spots(j, sharp, who, lap)) continue;
    note(q.d, q.w, (Math.max(0, c.slip) * 6 + c.drag * 22 + c.shake * 2) * (1 - Math.max(0, ds) / far * .5));
  }
  for (let j = 0; j < p.pads.length; j++) { const ds = p.delta(s, p.pads[j].s); if (ds > 0 && ds < far && spots(j + 50, sharp, who, lap)) note(p.pads[j].d, .9, -5); }
  for (let j = 0; j < m.list.length; j++) {
    const v1 = Math.max(12, v); if (!m.spot(j, t)) { if (!m.spot(j, t + .8)) continue; }
    const eta = clamp(p.delta(s, spot.s) / v1, 0, 2); if (!m.spot(j, t + eta)) continue; // where it will be by the time we get there
    const ds = p.delta(s, spot.s); if (ds > -2 - m.list[j].r && ds < far) { note(spot.d, spot.half + .5, 26 * (1 - Math.max(0, ds) / far * .5)); if (ds > 0 && block.n < 4) { block.ds[block.n] = ds - m.list[j].r; block.at[block.n] = spot.d; block.half[block.n++] = spot.half; } }
  }
}
/** Cost of driving down line d past everything seen. */
function toll(d: number) { let c = 0; for (let i = 0; i < seen.n; i++) c += seen.cost[i] * clamp((seen.half[i] + 1.9 - Math.abs(d - seen.at[i])) / 1.4, 0, 1); return c; }
/** Best line for someone who sees everything and has the road to themselves. */
export function clearLine(c: PlayerCar) {
  const i = c.world.path.index(c.progress), room = c.lim.soon[i] - 1.5; look(c.world, c.progress, c.v, c.now, 1, 0, 0); if (!seen.n) return 0;
  let best = Infinity, pick = 0; for (let k = 0; k < 13; k++) { const d = lerp(-room, room, k / 12), cost = toll(d) + Math.abs(d) * .35 + Math.abs(d - c.lateral) * .2; if (cost < best) { best = cost; pick = d; } }
  return pick;
}

// ---------------------------------------------------------------- cars
/** Pull of gravity in the air and take-off speed of a power 1 spring pad: about two thirds of a second, two car heights up. */
const GRAVITY = 40, SPRING = 13;
/** Radius of a car against a moving obstacle, seen from the side. */
const BODY = 1.15;
/** How far each model reaches from its middle: nose, tail and half its width. Measured from the .glb files. */
const SIZE: Record<string, [number, number, number]> = {
  tigertail: [1.7, 1.42, 1.06], plumcrunch: [1.4, 1.44, 1.02], gumbrick: [1.37, 1.32, .94], bluezipper: [1.78, 1.62, .9], mudpup: [1.65, 1.6, .96],
  tinrocket: [1.72, 1.6, .98], noodle: [2.01, 1.75, .98], nightowl: [1.62, 1.6, .85], sundae: [1.67, 1.58, .99], starhopper: [1.9, 1.62, .98],
};
const sizeOf = (r: Racer) => SIZE[r.spec.id] ?? [1.7, 1.6, 1];

/** What the player and the rivals share: flying off spring pads, spills under the wheels and knocks from moving things. */
export abstract class Car extends Racer {
  airborne = false; /** Height above the road. */ alt = 0; /** 0 to 1: how much grip a spill has taken. */ slick = 0;
  readonly lim = limits(this.world); protected movers = movingIn(this.world);
  protected vy = 0; protected airTime = 0; protected hitWait = 0; protected contact = 0; private way = 0;

  /** Throws the car up if it crossed a spring pad between s0 and s0 + ds. */
  protected spring(s0: number, ds: number, slope: number) {
    const p = this.world.path; if (this.alt > 0 || ds <= 0) return false;
    for (let j = 0; j < p.hops.length; j++) {
      const h = p.hops[j], a = p.delta(s0, h.s); if (a < 0 || a >= ds || Math.abs(this.lateral - h.d) > h.w + .7) continue;
      const up = SPRING * clamp(h.power, .4, 1.6); this.vy = Math.max(up + clamp(slope, -4, 2), slope + up * .6); this.alt = 1e-3; this.airTime = 0; return true;
    }
    return false;
  }
  /** Free flight, over whatever the road does below. Where the road drops away the car follows it part of the way, and a high or long flight is pulled down harder, so it always lands soon. */
  protected fall(dt: number, slope: number, loop: boolean) {
    if (this.alt <= 0) return;
    const g = GRAVITY * (this.airTime > .9 ? 2.5 : 1 + Math.max(0, this.alt - 2.4) * .8); this.airTime += dt; if (slope < 0) slope *= .35;
    this.alt += (this.vy - g * dt / 2 - slope) * dt; this.vy -= g * dt; if (loop) this.alt -= dt * 20;
    if (this.alt <= 0) this.alt = this.vy = 0;
  }
  /** Number of the spill under the wheels, or -1. */
  protected spill() {
    const p = this.world.path, s = p.wrap(this.progress); if (this.alt > 0) return -1;
    for (let j = 0; j < p.patches.length; j++) { const q = p.patches[j], a = p.delta(q.s, s) / (q.len / 2 + .6), b = (this.lateral - q.d) / (q.w + .4); if (a * a + b * b < 1) return j; }
    return -1;
  }
  /** Keeps the car out of moving obstacles. A touch knocks it aside and costs some speed, never all of it. Returns how hard a fresh knock was, 0 to 1. */
  protected knocked(dt: number, time: number) {
    const m = this.movers, p = this.world.path; if (!m.list.length) return 0; m.to(time); let hard = 0, touch = false;
    if (!this.ghost) for (let j = 0; j < m.list.length; j++) {
      const q = m.at[j], rad = m.list[j].r, long = m.list[j].long ?? 0, ox = this.pos.x - q.x, oz = this.pos.z - q.z; let dx = ox, dz = oz; if (dx * dx + dz * dz > (rad + long + 2.6) ** 2) continue;
      if (long) { const a = m.dir[j], k = clamp(dx * a.x + dz * a.z, -long, long); dx -= a.x * k; dz -= a.z * k; }
      // The bumper is further out than the doors: find the point of the car nearest to it.
      const [nose, tail, half] = sizeOf(this), fwd = tmp.set(0, 0, -1).applyQuaternion(this.quat), ahead = -dx * fwd.x - dz * fwd.z, beside = dx * fwd.z - dz * fwd.x, gap = Math.hypot(ahead - clamp(ahead, -tail, nose), beside - clamp(beside, -half, half));
      const d2 = dx * dx + dz * dz, big = Math.max(rad + BODY, Math.sqrt(d2) + rad - gap);
      if (d2 > big * big || this.pos.y > q.y + m.list[j].h || this.pos.y + 1.1 < q.y) continue;
      const i = p.index(this.progress), r = p.right[i], t = p.tan[i], d = Math.sqrt(d2) + 1e-4, nx = dx / d, nz = dz / d, side = nx * r.x + nz * r.z, along = nx * t.x + nz * t.z, u = m.vel[j];
      const aside = ox * r.x + oz * r.z, wide = rad + long * Math.abs(m.dir[j].x * r.x + m.dir[j].z * r.z), mid = this.lateral - aside, er = this.isPlayer ? this.lim.reach[1][i] : p.hw[i] - 1, el = this.isPlayer ? this.lim.reach[0][i] : er, right = er - (mid + wide + half), left = el + (mid - wide - half); // space left on either side of it; the player may be pushed onto the shoulder
      if (!this.way) { // picks a side once, and sticks to it: behind something that walks across, rather than along in front of it
        const past = aside - (u.x * r.x + u.z * r.z) * .25; this.way = Math.abs(past) > .3 ? Math.sign(past) : right > left ? 1 : -1;
        if ((this.way > 0 ? right : left) < 0 && (this.way > 0 ? left : right) > 0 && Math.abs(side) < .6) { this.way = -this.way; if (along < 0) this.v = Math.min(this.v, 9); }
      }
      const way = Math.abs(side) > .6 ? Math.sign(side) : this.way, need = long && Math.abs(side) < .6 ? wide + half - way * aside : big - d;
      const closing = (u.x - t.x * this.v - r.x * this.slide) * nx + (u.z - t.z * this.v - r.z * this.slide) * nz; touch = true;
      if (!this.hitWait && closing > 3) { hard = clamp(closing / 34, .2, 1); if (along < -.25) this.v *= 1 + along * .45 * hard; this.hitWait = .7; }
      if (along < -.35) { const deep = d < big - .5; this.v = Math.max(Math.min(this.v, deep ? 6 : 13), this.v - (deep ? 260 : 90) * dt); } else if (along > .5) this.v = Math.max(this.v, Math.min(30, u.x * t.x + u.z * t.z));
      const was = this.lateral, to = was + way * Math.min(need + .05, (this.isPlayer ? 30 : 34) * dt); this.lateral = Math.abs(to) > (to > 0 ? er : el) && Math.abs(to) > Math.abs(this.lateral) ? this.lateral : to; this.shoved(way * 5);
      if (this.isPlayer) continue; // a rival stops short of it, and slips off its end when there is no room beside it
      if (along < -.35 && big - d > .3) this.v = Math.min(this.v, Math.max(2, u.x * t.x + u.z * t.z)); else if (this.lateral !== was) continue;
      const by = Math.min(big - d, 30 * dt) * (Math.abs(along) > .35 ? along : along < 0 ? -.6 : .6); this.progress += by; this.pos.addScaledVector(t, by);
    }
    if (!touch) this.way = 0; this.contact = touch ? this.contact + dt : Math.max(0, this.contact - dt); if (this.contact > (this.isPlayer ? .9 : 2)) { this.ghost = 1; this.contact = 0; } // pinned: let it through
    return hard;
  }
  /** Sideways speed picked up from a knock. */
  protected abstract shoved(v: number): void;
}

/** Cars close by, reused every frame. */
const NEAR = 8, nAt = new Float32Array(NEAR), nDs = new Float32Array(NEAR), nW = new Float32Array(NEAR), nBerth = new Float32Array(NEAR);

/** Computer driver: follows the path, holds a lane, gives way in traffic, goes single file where it is narrow, and steers round most of what it sees. */
export class AiCar extends Car {
  private limit: Float32Array; private want = 0; private jam = 0; private sharp: number; private wobble = 0;
  constructor(spec: Spec, world: World, public skill: number, private lane: number) {
    super(spec, world, false);
    const p = world.path, n = p.n; this.sharp = clamp(.62 + (skill - .925) * 12, .35, .95);
    this.limit = new Float32Array(n);
    const grip = 3.05 + spec.handling * .05;
    for (let i = 0; i < n; i++) this.limit[i] = Math.min(this.tune.top * SURFACES[p.surface[i]].speed, grip / (Math.abs(p.k[i]) + 1e-4));
    // Sweep backwards twice so each braking zone starts early enough.
    for (let i = 2 * n - 1; i >= 0; i--) {
      const a = i % n, b = (a + 1) % n;
      this.limit[a] = Math.min(this.limit[a], Math.sqrt(this.limit[b] ** 2 + 2 * 38 * p.ds));
    }
  }
  protected shoved(v: number) { this.slide = v; }
  update(dt: number, time: number, _c: Controls, leader: number) {
    const p = this.world.path, i = p.index(this.progress);
    this.padTime = Math.max(0, this.padTime - dt); this.ghost = Math.max(0, this.ghost - dt); this.hitWait = Math.max(0, this.hitWait - dt);
    const ahead = p.k[p.index(this.progress + this.v * .45)], left = p.length * this.world.laps - this.progress;
    // Gentle rubber band keeps the pack in sight without ever teleporting. It lets go over the last lap, so the finish is earned.
    const band = 1 + clamp((leader - this.progress) / 320, -.1, .05) * clamp(left / p.length, .35, 1);
    let target = this.limit[i] * this.skill * band;
    this.boosting = this.padTime > 0;
    if (this.boosting) target = Math.max(target, this.tune.top * 1.16);
    const j = this.spill(), c = j < 0 ? undefined : PATCHES[p.patches[j].kind], over = c ? c.safe ? clamp((this.v - c.safe) / (this.tune.top - c.safe), 0, 1) : 1 : 0, loss = c ? Math.max(0, c.slip) * over : 0;
    this.slick += (loss - this.slick) * damp(loss > this.slick ? 10 : 3, dt); if (c) target *= 1 - c.drag * over; target *= 1 - this.slick * .14;
    if (this.finish) target *= .75;
    target = this.traffic(target, ahead, time);
    target = Math.max(target, this.lim.hold[i] * .8);
    if (this.alt <= 0) this.v += clamp(target - this.v, -40 * dt, this.tune.accel * (this.boosting ? 2 : 1) * dt);
    const before = this.lateral, edge = Math.max(.5, this.lim.soon[i] - 1.1); // the nose gets to a narrow place before its middle does
    this.lateral += this.weave(dt, p.k[i]) * dt; if (Math.abs(this.lateral) > edge) this.lateral += clamp(Math.sign(this.lateral) * edge - this.lateral, -14 * dt, 14 * dt);
    const s0 = p.wrap(this.progress), slope = p.tan[i].y * this.v, ds = this.v * dt / Math.max(.4, 1 - p.k[i] * this.lateral);
    this.progress += ds; this.fall(dt, slope, p.loop[i] === 1); this.spring(s0, ds, slope);
    if (this.alt < .5) this.checkPads(s0, s0 + this.v * dt, this.lateral);
    this.airborne = this.alt > 0 || p.gap[p.index(this.progress)] === 1;
    p.frame(this.progress, f);
    this.pos.copy(f.pos).addScaledVector(f.right, this.lateral).addScaledVector(f.up, this.alt);
    this.wobble += dt * 11; const yaw = Math.atan2((this.lateral - before) / Math.max(dt, 1e-4), Math.max(8, this.v));
    this.orient(f.tan, f.up, f.right, yaw + clamp(f.k * 3.2, -.22, .22) + Math.sin(this.wobble) * this.slick * .35, 0, this.alt > 0 ? clamp(this.vy * .012, -.16, .16) : 0);
    this.steerView = clamp(f.k * 14, -1, 1);
    this.knocked(dt, time); this.countLaps(time);
  }

  /** Distance to another car along the road, positive when it is in front. */
  private gapTo(o: Racer) { const p = this.world.path; return p.delta(p.wrap(this.progress), p.wrap(o.progress)); }

  /** Picks the freest line near its own lane, and eases off when a car is in the way. Returns the speed to aim for. */
  private traffic(target: number, bend: number, time: number) {
    const i = this.world.path.index(this.progress), room = Math.max(.3, this.lim.soon[i] - 1.4), file = this.lim.later[i] < 4.1; // no room for two here or just ahead
    const home = file ? clamp(this.lane, -.4, .4) : clamp(this.lane + clamp(bend * 25, -1, 1), -room, room); let n = 0;
    look(this.world, this.progress, this.v, time, this.sharp, this.lane, this.lap);
    if (!this.ghost) for (const o of this.pack) {
      if (o === this || o.ghost) continue;
      // The player gets extra room to come past from behind.
      const ds = this.gapTo(o), ahead = 12 + Math.max(0, target - o.v) * 1.6, behind = o.isPlayer && o.v > this.v - 1 ? 15 : 6;
      // Single file: whoever is a nose in front goes first, the other drops in behind. A car that has all but stopped is passed instead.
      if (file && o.v > 9 && ds < 16 && (ds > .4 || ds > -.4 && this.lane > o.lateral)) target = Math.min(target, Math.max(8, o.v + (ds - 6) * 1.6));
      if (file && o.v > 9 && Math.abs(ds) > 3.4) continue;
      const w = ds >= 0 ? 1 - ds / ahead : 1 + ds / behind; if (w <= 0) continue;
      if (n < NEAR) { nAt[n] = o.lateral + clamp(o.slide * .3, -3, 3); nDs[n] = ds; nW[n] = w; nBerth[n++] = o.isPlayer ? 3.9 : 3.1; }
      if (o.isPlayer && Math.abs(ds) < 5 && Math.abs(o.lateral + o.slide * .3 - this.lateral) < 4.2) target = ds > -1 ? Math.min(target, o.v - (Math.abs(o.lateral - this.lateral) < 2.1 ? 13 : 7)) : Math.max(target, Math.min(o.v + 4, this.tune.top * 1.08)); // no lingering side by side
      if (ds > 0 && Math.abs(o.lateral - this.lateral) < 2.4) target = Math.min(target, Math.max(0, o.v + (ds - 4.2) * 1.3));
    }
    let best = Infinity, pick = home;
    for (let k = -1; k < 11; k++) {
      const c = k < 0 ? home : lerp(-room, room, k / 10); let cost = Math.abs(c - home) * .5 + Math.abs(c - this.want) * .3 + toll(c);
      for (let q = 0; q < n; q++) {
        cost += Math.max(0, nBerth[q] - Math.abs(c - nAt[q])) * nW[q] * 4;
        if (Math.abs(nDs[q]) < 5 && (nAt[q] - this.lateral) * (nAt[q] - c) < 0) cost += 20; // no squeezing through a car alongside
      }
      if (cost < best) { best = cost; pick = c; }
    }
    // Something is still in the way: no faster than leaves time to get round it.
    const [nose, , half] = sizeOf(this);
    for (let q = 0; q < block.n; q++) { const side = pick < block.at[q] ? -1 : 1, aside = block.half[q] + half + .3 - (this.lateral - block.at[q]) * side; if (aside > 0) target = Math.min(target, Math.max(4, (block.ds[q] - nose - .5) * 8 / aside)); }
    // Held up at walking pace for too long, by whatever: slip through.
    this.jam = this.v < 6 && time > 4 && !this.finish ? this.jam + dtOf(this, time) : 0; if (this.jam > 1.5) { this.ghost = 1.6; this.jam = 0; }
    this.want = pick; return target;
  }
  /** Sideways speed towards the chosen line; never leans on a car alongside. On a spill the car goes where it was going. */
  private weave(dt: number, k: number) {
    const hold = (1 - this.slick) * (this.alt > 0 ? .3 : 1);
    this.slide += clamp(clamp((this.want - this.lateral) * 3, -9, 9) - this.slide, -45 * dt * hold, 45 * dt * hold) - k * this.v * this.v * .1 * this.slick * dt;
    for (const o of this.pack) if (o !== this && !o.ghost && Math.abs(this.gapTo(o)) < 3.4) { const d = o.lateral - this.lateral; if (Math.abs(d) < 2.4 && d * this.slide > 0) this.slide = 0; }
    return this.slide;
  }
}
const dtOf = (r: Racer, time: number) => clamp(time - r.now, 0, .1);

/** Seconds of held drift for each stage, and what letting go is worth: seconds of free push, share of the boost tank. */
const STAGE = { at: [0, .45, 1, 1.7], push: [0, .4, .7, 1.05], fill: [0, .1, .2, .34] };

/**
 * Player car. It always lives in road space (distance, offset, heading), which is what makes loops and
 * banking work with no physics engine. Past an open edge it runs along the table beside the road and is led back on.
 *
 * Boost: the tank fills from clean drifts (three stages), slipstreaming, close passes and tidy landings, and empties while boosting.
 * Tank, pads and drift pushes all feed one `push`, so they blend instead of piling up, start with a kick and fade out softly.
 */
export class PlayerCar extends Car {
  h = 0; boost = .35; wrongWay = false; offRoad = false;
  /** Drift stage reached so far, 0 to 3, and progress to the next one, 0 to 1. */ stage = 0; stageFill = 0;
  /** 0 to 1: how well the car sits in another one's slipstream. */ draft = 0;
  /** Counts up with every small reward, with the reason, for the screen to show. */ awards = 0; award: 'near' | 'clean' | 'draft' = 'near';
  /** Last spot on solid road. */ safe = 0;
  private slip = 0; private driftCharge = 0; private driftDir = 0; private counter = 0; private steer = 0; private tilt = 0; private lat = 0;
  private push = 0; private turbo = 0; private kick = 0; private kickWait = 0; private burning = false; private burnFor = 0; private asked = false; private wasPad = false;
  private offTime = 0; private guard = 0; private scrape = 0; private rub = 0; private idle = 0; private ease = V(); private pedal = 0; private clock = 0;
  /** Seconds of bends taken with no hand on the wheel. */ private hands = 0; private told = -1; private toldWait = 0; private passes = new Float32Array(NEAR); private missWait = 0; private drafted = 0;
  get surface(): SurfaceKind { return this.offRoad ? 'table' : super.surface; }
  protected shoved(v: number) { this.lat = v; }

  update(dt: number, time: number, c: Controls) {
    const p = this.world.path, t = this.tune, lim = this.lim, i = p.index(this.progress), ground = SURFACES[this.surface];
    const loop = p.loop[i] === 1, gap = p.gap[i] === 1, air = gap || this.alt > 0; this.clock += dt;
    this.padTime = Math.max(0, this.padTime - dt); this.guard = Math.max(0, this.guard - dt); this.scrape = Math.max(0, this.scrape - dt); this.hitWait = Math.max(0, this.hitWait - dt);
    this.ghost = Math.max(0, this.ghost - dt); this.turbo = Math.max(0, this.turbo - dt); this.kickWait = Math.max(0, this.kickWait - dt); this.missWait = Math.max(0, this.missWait - dt);
    this.rub = Math.max(0, this.rub - dt * 1.5);
    if (this.finish) c = noControls();
    // Quick off the mark, then builds; lets go at once. Small stick movements are finer still.
    const raw = clamp(c.steer || 0, -1, 1), ask = raw * (.6 + .4 * Math.abs(raw));
    this.steer += (ask - this.steer) * damp(ask * this.steer < 0 || Math.abs(ask) < Math.abs(this.steer) ? 15 : lerp(9.5, 5.5, Math.abs(this.steer)), dt);
    this.steerView = this.steer; this.pedal = c.brake ? Math.min(1, this.pedal + dt * 3.4) : 0;

    // Spills.
    const j = this.offRoad || loop ? -1 : this.spill(), q = j < 0 ? undefined : PATCHES[p.patches[j].kind], over = q ? q.safe ? clamp((this.v - q.safe) / (t.top - q.safe), 0, 1) : 1 : 0;
    const loss = q ? Math.max(0, q.slip) * over : 0, saving = this.slick > .1 && this.steer * this.lat < -.2; // steering against the slide
    this.slick += (loss - this.slick) * damp(loss > this.slick ? 12 : saving ? 6 : 2.2, dt); if (this.slick < .004) this.slick = 0;
    this.toldWait = Math.max(0, this.toldWait - dt); if (j < 0 && !this.toldWait) this.told = -1;
    if (q && j !== this.told && (q.drag > .3 ? this.v > 9 : over > .12)) { this.told = j; this.onEvent(q.shake ? 'rattle' : q.drag > .3 ? 'stick' : 'slip'); }
    if (q) this.toldWait = .8;
    const shake = q ? q.shake * over : 0;

    this.power(dt, c, p.k);
    // Speed. Running wide in a bend scrubs a little off, so steering in pays.
    const wide = loop || air || this.finish ? 0 : Math.max(0, -this.h * Math.sign(p.k[i])) * clamp(Math.abs(p.k[i]) * 25, 0, 1) * (1 - Math.max(0, this.steer * Math.sign(p.k[i])));
    // Nobody steering: the road still leads the car round, but only at a stroll.
    this.hands = Math.abs(this.steer) > .1 ? Math.max(0, this.hands - dt * 5) : loop || air || Math.abs(p.k[i]) < .012 ? this.hands : Math.min(2, this.hands + dt);
    const stroll = 1 - .08 * clamp(this.hands - .8, 0, 1);
    const drag = q ? q.drag * over * (this.boosting ? .5 : 1) : 0;
    const cap = (1 - Math.min(.3, wide * t.scrub)) * t.top * ground.speed * (1 + (t.boostTop - 1) * this.push + .03 * this.draft)  * stroll * (1 - drag) * (this.offRoad ? .68 : 1) * lerp(1, .55, clamp((this.rub - .2) * 1.6, 0, 1)) * (this.finish ? .55 : 1);
    if (!air) {
      if (c.brake && !this.offRoad) this.v = Math.max(this.v > 0 ? 0 : -6, this.v - (this.v > 0 ? lerp(18, 48, this.pedal) * (1 - .5 * this.slick) : 14) * dt); // a tap only lifts
      else if (this.v < cap) this.v += t.accel * (1 + 1.1 * this.push) * (1.12 - this.v / (cap * 1.02)) * 1.35 * dt;
      else this.v = Math.max(cap, this.v - (this.offRoad ? 26 : drag > .1 ? 34 : 13) * dt);
      if (!loop) this.v -= p.tan[i].y * 13 * dt;
      const kick = this.kick * damp(14, dt); this.kick -= kick; if (!c.brake) this.v += kick;
    }
    // Always enough speed for the loop and the jump, and to get back from the table.
    const least = Math.max(lim.hold[i], this.offRoad ? 17 : 0);
    if (this.v < least) this.v = Math.min(least, this.v + 95 * dt);

    this.drift(dt, c, air, p.k[i]);
    this.head(dt, loop || gap, ground.grip, shake);
    this.sideways(dt, lim, loop);
    this.wrongWay = this.v < -3;
    this.touchdown(gap);
    this.idle = Math.abs(this.v) < 3 && !c.brake ? this.idle + dt : 0; if (this.idle > 2) this.respawn(); // safety net
    this.pose(dt, shake);
    const hard = this.knocked(dt, time); if (hard) { this.drop(); this.missWait = 1; this.onEvent('hit'); }
    this.company(dt);
    this.countLaps(time);
  }

  private give(why: PlayerCar['award'], fill: number) { this.boost = Math.min(1, this.boost + fill); this.award = why; this.awards++; }
  /** Loses the drift with nothing to show for it. */
  private drop() { this.driftDir = this.driftCharge = this.stage = this.stageFill = this.counter = 0; }

  /** Works out this.push, the one number behind every kind of boost. */
  private power(dt: number, c: Controls, k: Float32Array) {
    const p = this.world.path, t = this.tune;
    if (!c.boost && this.burnFor <= 0 || this.boost <= 0 || this.offRoad) this.burning = false;
    if (c.boost && !this.burning && !this.offRoad && this.boost > (this.asked ? .25 : .08)) { // held down since the tank ran dry: wait for a worthwhile refill
      this.burning = true; this.burnFor = .3; this.boost -= .045; this.onEvent('boost'); this.jolt(3.6); // lighting it costs a little, so tapping is no trick
    }
    this.asked = c.boost; this.burnFor = Math.max(0, this.burnFor - dt);
    const pad = this.padTime > 0; if (pad && !this.wasPad) this.jolt(3.6); this.wasPad = pad;
    this.boosting = this.burning || pad || this.turbo > 0;
    // Eases itself back when the road bends too hard for the extra speed, and uses less of the tank while it does.
    const bend = Math.max(Math.abs(k[p.index(this.progress)]), Math.abs(k[p.index(this.progress + this.v * .25)]), Math.abs(k[p.index(this.progress + this.v * .5)])), ease = 1 - .7 * clamp((bend * this.v * this.v - 50) / 50, 0, 1);
    const n = +this.burning + +pad + +(this.turbo > 0), want = n ? (this.burning || pad ? 1 : .75) * ease + (n > 1 ? .2 * ease : 0) : 0; // two at once add a fifth, not double
    this.push += (want - this.push) * damp(want > this.push ? 11 : this.boosting ? 4 : 1.7, dt); if (this.push < .002) this.push = 0;
    if (this.burning) this.boost = Math.max(0, this.boost - t.boostDrain * (.45 + .55 * ease) * dt); else this.boost = Math.min(1, this.boost + .015 * dt);
  }
  /** The shove in the back at the start of a boost. Not again for a moment, so tapping gains nothing. */
  private jolt(v: number) { if (!this.kickWait) { this.kick = v; this.kickWait = .9; } }

  /** Drift: more turn, some slide, and it earns boost. Steer in to tighten, against it to open the line; let go, or hold against it, to leave. */
  private drift(dt: number, c: Controls, air: boolean, k: number) {
    const hold = c.drift && !this.offRoad && this.v > 14;
    if (hold && !air && !this.driftDir && Math.abs(this.steer) > .2) this.driftDir = Math.sign(this.steer);
    if (this.driftDir) {
      const into = this.steer * this.driftDir; this.counter = into < -.5 ? this.counter + dt : 0;
      if (this.offRoad) this.drop();
      else if (!hold || this.counter > .4) {
        const s = this.stage; if (s) { this.turbo = Math.max(this.turbo, STAGE.push[s]); this.boost = Math.min(1, this.boost + STAGE.fill[s]); this.jolt(1 + s * .8); this.onEvent('drift'); }
        this.drop();
      } else if (!air) {
        // A real bend charges it fastest; weaving down a straight hardly does.
        this.driftCharge += dt * lerp(.45, 1, clamp(k * this.driftDir * 32, 0, 1)) * (into < -.2 ? .6 : 1);
        while (this.stage < 3 && this.driftCharge >= STAGE.at[this.stage + 1]) this.stage++;
        this.stageFill = this.stage > 2 ? 1 : (this.driftCharge - STAGE.at[this.stage]) / (STAGE.at[this.stage + 1] - STAGE.at[this.stage]); this.v -= 2.5 * dt;
      }
    }
    this.drifting += ((this.driftDir || 0) - this.drifting) * damp(this.driftDir ? 9 : 14, dt); if (!this.driftDir && Math.abs(this.drifting) < .05) this.drifting = 0;
    this.slip += (this.drifting * lerp(.42, .3, clamp(-this.steer * this.driftDir, 0, 1)) + clamp(this.lat * .09, -.38, .38) * this.slick - this.slip) * damp(7, dt); // on a spill the tail steps out
  }

  /** Heading, relative to the road. */
  private head(dt: number, rails: boolean, grip: number, shake: number) {
    const p = this.world.path, i = p.index(this.progress), side = Math.sign(this.lateral) || 1, from = Math.abs(this.lateral) - p.hw[i], v = Math.abs(this.v);
    p.frame(this.progress, f);
    if (this.offRoad) { // the road calls the car back, whatever the player does
      this.offTime += dt;
      const back = -side * clamp(.24 + from * .05, .24, .45);
      this.h += (back - this.h) * damp(1 + 7 * Math.min(1, this.offTime / .7), dt); return;
    }
    // Heavier the faster it goes, except that a boost never takes any steering away.
    const push = Math.abs(this.steer), calm = clamp(v / 12, 0, 1) * (1.42 - Math.min(v, this.tune.top) * .0115) * (this.v < 0 ? -1 : 1), free = this.alt > 0;
    let turn = this.steer * this.tune.turn * calm * (1 + .3 * this.pedal); // braking tucks the nose in
    if (this.driftDir) turn = turn * 1.28 + this.driftDir * .42;
    if (this.steer * side > 0 && this.guard) turn *= .2; // just back on: no steering straight off again
    turn *= this.steer * this.lat < 0 ? 1 : 1 - .5 * this.slick; // on a spill the front washes out; steering against the slide still bites
    // Turning gets heavier the further the nose points off the road, so a long drift slides instead of spinning.
    if (turn * this.h > 0) turn *= clamp(1 - (Math.abs(this.h) - .3) / .75, 0, 1);
    if (rails) turn *= .35; else if (free) turn *= .5;
    // Near the edge the road leans the car inwards, less so in a real bend (that one is for the player to steer) or if they mean it. Ahead of a narrow place it starts early.
    const zone = Math.min(3, p.hw[i] * .55), near = Math.abs(this.lateral) - this.lim.soon[i], squeeze = p.hw[i] - this.lim.soon[i] > .4;
    if (this.v > 4) turn -= side * clamp(((squeeze ? near : from) + zone) / 2.4, 0, 1) * .75 * (squeeze ? 1.3 : clamp(1.3 - Math.abs(f.k) * 22, 0, 1)) * (1 - .8 * Math.max(0, this.steer * side));
    // The road does most of the bend while the player is not steering, and hands over as they do.
    const assist = rails || this.finish ? 1 : lerp(.68, .56, push) + .08 * Math.min(1, this.push) - .2 * this.slick, bend = f.k * this.v * Math.cos(this.h) / Math.max(.35, 1 - f.k * this.lateral);
    this.h += (turn - bend * (1 - (free ? 1 : assist))) * dt;
    this.h += (Math.sin(this.clock * 7) * this.slick + Math.sin(this.clock * 41) * 1.6 * shake) * dt; // the tail wanders, crumbs jiggle
    this.h -= this.h * damp((this.driftDir ? 1.7 : lerp(4.8, 3.1, push)) * grip * (1 - .75 * this.slick), dt);
    this.h = clamp(this.h, -1.1, 1.1);
  }

  /** Moves the car, then deals with whatever is at the edge: a lip to slide along, or the open table. */
  private sideways(dt: number, lim: Limits, loop: boolean) {
    const p = this.world.path, i0 = p.index(this.progress), s0 = p.wrap(this.progress), ds = this.v * Math.cos(this.h) / Math.max(.35, 1 - f.k * this.lateral) * dt, slope = p.tan[i0].y * this.v;
    const was = this.lateral, free = this.alt > 0; let move = this.v * Math.sin(this.h) - this.drifting * this.v * .085 / SURFACES[this.surface].grip;
    // With grip the car goes where it points. Without, it keeps going where it was going, and a bend carries it outwards.
    if (free || this.slick) {
      const counter = this.steer * this.lat < -.2 ? 2.2 : 1;
      this.lat += (move - this.lat) * damp(free ? 4 : lerp(30, 1.4, Math.sqrt(this.slick)) * counter, dt); if (!free) this.lat = clamp(this.lat - f.k * this.v * this.v * .2 * this.slick * dt, -11, 11); move = this.lat;
    } else if (this.hitWait > .4 && this.contact) move = this.lat; else this.lat = move;
    this.progress += ds; this.fall(dt, slope, loop);
    if (!this.offRoad && this.spring(s0, ds, slope)) { this.airborne = true; this.onEvent('hop'); }
    if (this.alt < .5) this.checkPads(s0, s0 + Math.max(0, ds), this.lateral);
    const i = p.index(this.progress), side = Math.sign(this.lateral + move * dt) || 1;
    if (this.alt > 0) { // in the air: always comes down on the road
      const edge = p.hw[i] - LIP; this.lateral += move * dt;
      if (Math.abs(this.lateral) > edge) { this.lateral = side * Math.max(edge, Math.min(Math.abs(was), Math.abs(this.lateral)) - 9 * dt); this.lat = 0; if (this.h * side > 0) this.h -= this.h * damp(10, dt); }
      this.slide = (this.lateral - was) / Math.max(dt, 1e-4); return;
    }
    const reach = lim.reach[side > 0 ? 1 : 0][i];
    if (this.offRoad && move * side > 0) move *= clamp((reach - Math.abs(this.lateral)) / 2, 0, 1); // the shoulder runs out softly
    this.lateral += move * dt;
    if (Math.abs(this.lateral) > reach) {
      const into = Math.sin(this.h) * side; this.lateral = reach * side; if (this.lat * side > 0) this.lat = 0;
      if (p.wall[i]) {
        if (into > .4 && this.v > 18 && !this.scrape && !this.hitWait) { this.v *= 1 - into * .45; this.hitWait = 1.2; this.drop(); this.onEvent('hit'); }
        this.scrape = .15; this.rub = Math.min(1, this.rub + dt * 2.7); // a touch costs nothing, leaning on it does
      }
      if (into > 0) this.h -= this.h * damp(16, dt); // slide along it
    }
    this.slide = (this.lateral - was) / Math.max(dt, 1e-4);
    const out = Math.abs(this.lateral) - p.hw[i];
    if (!this.offRoad && out > .5) { this.offRoad = true; this.offTime = 0; this.drop(); this.onEvent('off'); }
    else if (this.offRoad && out < -.3) { this.offRoad = false; this.guard = 1.3; this.onEvent('back'); }
  }

  /** Leaving the ground and coming back to it. Down straight and tidy is worth a little push. */
  private touchdown(wasGap: boolean) {
    const p = this.world.path, air = this.alt > 0 || p.gap[p.index(this.progress)] === 1; if (!air) this.safe = this.progress;
    if (air === this.airborne) return; this.airborne = air;
    if (air) { this.onEvent('jump'); return; }
    this.onEvent('land'); if (Math.abs(this.h) < .22 && (this.airTime > .35 || wasGap) && !this.finish) { this.turbo = Math.max(this.turbo, .35); this.give('clean', .08); } this.airTime = 0;
  }

  /** What other cars and moving things are good for: slipstream behind them, and a little boost for a close pass. */
  private company(dt: number) {
    const p = this.world.path, s = p.wrap(this.progress); let tow = 0;
    for (let k = 0; k < this.pack.length && k < NEAR; k++) {
      const o = this.pack[k]; if (o === this) continue; const ds = p.delta(s, p.wrap(o.progress)), dl = Math.abs(o.lateral - this.lateral), was = this.passes[k]; this.passes[k] = ds;
      if (ds > 3 && ds < 18 && dl < 1.9 && this.v > 20) tow = 1;
      if (dl < 1.95 && Math.abs(ds) < 3) this.missWait = Math.max(this.missWait, .6); // touching is not a near miss
      else if (was > 0 && ds <= 0 && was - ds < 4 && dl < 3.1 && this.v - o.v > 5 && !this.missWait && !this.finish) { this.missWait = 1.5; this.give('near', .08); }
    }
    this.draft += (tow - this.draft) * damp(tow ? 2.2 : 4, dt); if (this.draft < .004) this.draft = 0;
    if (tow && !this.finish) { this.boost = Math.min(1, this.boost + .08 * this.draft * dt); this.drafted += dt; if (this.drafted > 1.2) { this.drafted = -9; this.give('draft', .04); } } else if (this.draft < .1) this.drafted = 0;
    const m = this.movers; if (this.v > 22 && !this.missWait && !this.finish && this.alt <= 0) for (let k = 0; k < m.list.length; k++) {
      const q = m.at[k], i = p.index(s), dx = q.x - this.pos.x, dz = q.z - this.pos.z, r = m.list[k].r + BODY; if (Math.abs(q.y - this.pos.y) > 3 || dx * dx + dz * dz > (r + 1.3) ** 2) continue;
      if (Math.abs(dx * p.tan[i].x + dz * p.tan[i].z) < .8) { this.missWait = 1.5; this.give('near', .1); }
    }
  }

  private pose(dt: number, shake = 0) {
    const p = this.world.path, side = Math.sign(this.lateral), down = this.alt > 0 ? 0 : clamp((Math.abs(this.lateral) - p.widthAt(this.progress)) / 2.4, 0, 1);
    p.frame(this.progress, f);
    this.pos.copy(f.pos).addScaledVector(f.right, this.lateral).addScaledVector(f.up, this.alt);
    const y = this.pos.y; if (down) this.pos.y = lerp(y, p.base[p.index(this.progress)] || 0, down * down * (3 - 2 * down)); // off the object and down to the table
    this.pos.y += Math.abs(Math.sin(this.clock * 47)) * .09 * shake;
    this.tilt += (clamp((y - (p.base[p.index(this.progress)] || 0)) * down * (1 - down) * 1.2, 0, .35) * side - this.tilt) * damp(14, dt);
    this.pos.add(this.ease); this.ease.multiplyScalar(1 - damp(9, dt));
    const nose = this.alt > 0 ? clamp(this.vy * .012, -.16, .16) : 0;
    this.orient(f.tan, f.up, f.right, this.h + this.slip + Math.sin(this.clock * 9) * .16 * this.slick, this.steer * -.05 + this.tilt + Math.sin(this.clock * 53) * .03 * shake, nose);
  }

  /** Back to the middle of the road, rolling and pointing the right way. The picture catches up smoothly. */
  respawn() {
    const was = this.pos.clone();
    this.progress = this.safe; this.lateral = this.h = this.slip = this.tilt = this.slide = this.idle = this.lat = this.alt = this.vy = this.slick = this.kick = this.rub = this.contact = 0; this.v = 24;
    this.offRoad = this.airborne = this.wrongWay = false; this.drop(); this.drifting = 0; this.ghost = 1.5;
    this.ease.set(0, 0, 0); this.pose(0); this.ease.copy(was).sub(this.pos); this.pos.copy(was);
    this.onEvent('respawn');
  }
}

const fa = V(), fb = V(), ra = V(), rb = V(), off = V(), out = V();
/** How deep two cars stand in each other, 0 if they are apart. `out` is then the shortest way out for a. */
function clash(a: Racer, b: Racer) {
  const [an, at, aw] = sizeOf(a), [bn, bt, bw] = sizeOf(b), al = (an + at) / 2, bl = (bn + bt) / 2;
  fa.set(0, 0, -1).applyQuaternion(a.quat); fb.set(0, 0, -1).applyQuaternion(b.quat); ra.set(1, 0, 0).applyQuaternion(a.quat); rb.set(1, 0, 0).applyQuaternion(b.quat);
  off.subVectors(a.pos, b.pos).addScaledVector(fa, an - al).addScaledVector(fb, bl - bn); const cos = Math.abs(fa.dot(fb)), sin = Math.abs(fa.dot(rb)); let least = Infinity;
  const along = (n: THREE.Vector3, reach: number) => { const d = off.dot(n), deep = reach - Math.abs(d); if (deep < least) { least = deep; out.copy(n).multiplyScalar(d < 0 ? -1 : 1); } };
  along(ra, aw + bw * cos + bl * sin); along(rb, bw + aw * cos + al * sin); along(fa, al + bl * cos + bw * sin); along(fb, bl + al * cos + aw * sin);
  return Math.max(0, least);
}
/** Keeps cars apart. The rival does nearly all of the moving, so that they never stand in each other and the player hardly feels it. onBump gets real knocks only, with a strength of 0 to 1. */
export function bumpCars(racers: Racer[], onBump: (strength: number) => void) {
  for (const r of racers) r.pack = racers;
  for (let i = 0; i < racers.length; i++) for (let j = i + 1; j < racers.length; j++) {
    const a = racers[i], b = racers[j], p = a.world.path;
    if (a.ghost || b.ghost || Math.abs(((a as Car).alt ?? 0) - ((b as Car).alt ?? 0)) > 1.1) continue; // one can fly over another
    const ds = p.delta(p.wrap(b.progress), p.wrap(a.progress)), dl = a.lateral - b.lateral;
    if (Math.abs(ds) > 4.5 || Math.abs(dl) > 4) continue;
    const deep = clash(a, b); if (!deep) continue;
    const k = p.index(a.progress), t = p.tan[k], r = p.right[k], on = out.dot(t), over = out.dot(r), nose = Math.abs(on) > Math.abs(over);
    const back = ds > 0 ? b : a, front = ds > 0 ? a : b, fresh = a.now - (a.knocks.get(b) ?? -9) > 1.2;
    // Nose to tail counts the speed difference, side by side counts how fast they came together.
    const knock = clamp(((nose ? back.v - front.v : (b.slide - a.slide) * Math.sign(dl)) - 5) / 13, 0, 1);
    const roomy = (a.lateral + b.lateral > 0) === a.isPlayer ? 1 : -1, dir = Math.abs(dl) > .2 ? Math.sign(dl) : roomy; // dead in line: the rival takes the wider side
    const apart = Math.min(12, deep * 12 + 1.5) * a.step, most = 30 * a.step, edge = p.widthAt(a.progress) - 1; let left = apart;
    const move = (r: Racer, s: number, k: number) => { const was = r.lateral; if (was * s < edge) r.lateral = s * Math.min(edge, was * s + k); const by = r.lateral - was; r.pos.addScaledVector(p.right[p.index(r.progress)], by); left -= Math.abs(by); return Math.abs(by); }; // never off the road
    /** Puts a rival outside the other car: aside if that is the short way, or else forwards or back. */
    const part = (r: Racer, s: number, share: number) => {
      const aside = Math.min(most, Math.abs(over) * deep * share), got = move(r, s, Math.max(aside, apart * Math.min(.85, share))); // out of room at the side: drops back or gets ahead
      const by = clamp((r === a ? on : -on) * deep * share, -most, most) + (r === front ? 1 : -1) * Math.min(most, Math.max(0, aside - got)); r.progress += by; r.pos.addScaledVector(t, by);
    };
    const first = a.isPlayer ? b : a, second = first === a ? b : a, way = first === a ? dir : -dir;
    part(first, way, second.isPlayer ? 1 : .5); if (second.isPlayer) move(second, -way, Math.max(0, left)); else part(second, -way, .5); // whatever the first has no room for, the second does
    // The one behind lifts off; a rival just ahead of the player is nudged along instead.
    if (back.v > front.v) { if (back.isPlayer && Math.abs(ds) > 1) { front.v = back.v + 1; if (fresh) back.v *= .98; } else if (!back.isPlayer) back.v = Math.max(front.v, nose ? 0 : back.v - 60 * a.step); else front.v -= 20 * a.step; }
    if (knock > 0 && fresh && (a.isPlayer || b.isPlayer)) { a.knocks.set(b, a.now); onBump(knock); }
  }
}
