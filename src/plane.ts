import * as THREE from 'three';
import { Path, V, clamp, damp, lerp, newFrame } from './path';
import { Collider, Controls, Gate, Racer, World, gatePos, moverPose, noControls } from './racers';
import { Spec } from './specs';

const f = newFrame(), g0 = newFrame(), e1 = new THREE.Euler(), q1 = new THREE.Quaternion();
const a1 = V(), a2 = V(), a3 = V(), tip = V(), hoop = V(), dir = V(), side = V(), norm = V(), wind = V(), slip = V();
const TAU = Math.PI * 2, ease = (t: number) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const turnTo = (from: number, to: number) => { const d = (to - from) % TAU; return d > Math.PI ? d - TAU : d < -Math.PI ? d + TAU : d; };

/** How the field lines up: rivals' skill and lanes, grid spacing and offset, and speed off the line. */
export const PLANE_GRID = { skills: [.97, .935, .86], lanes: [-2.2, 2.2, 0], slot: 4.5, side: 2.3, v0: 12 };

/** Size of a plane for touching things: smaller than it looks, so a wing tip never costs anything. */
const R = 1.05;
/** Steepest climb or dive the stick asks for, and the bank of a full normal and tight turn. */
const STEEP = .6, LEAN = 1.02, HARD = 1.25;
/** Paper planes: gravity along the nose, and as shares of their top speed: what they always come back to, and where the nose starts to drop. */
const G = 9.2, FLOAT = .92, STALL = .68;

/** Within this distance of the next hoop nobody is lost. */
const CLOSE = 60;
/** How many times faster than the plane its place in the race may move, when it has to catch up. */
const CATCH = 6;
/**
 * How the player's plane answers the stick. Nothing here knows where the course goes: it flies where it is steered, and straight and level when let go.
 * The stick turns the nose at once; the bank rolls in behind it and deepens the turn, so a tap nudges and a held key hauls it round. The stick also slides the plane that way, which is what makes small corrections easy.
 * press, let: how fast the turn builds and stops (toy, paper). first: share of a full turn there without any bank. wide: how much wider it turns when faster than its top speed. even: toy planes, share of top speed below which a long turn gets no tighter, so that its end does not run away from slower hands. slide, rise: sideways and upwards speed at full stick; in, out: how fast that comes and goes. nose, level: how fast the nose tips and comes back. back: how much faster it rolls out of a turn than in. help: how much more of a turn it gives that already leads towards a hoop well off to that side; never without a stick, never against it. ease: share of speed a full turn costs. room: how far outside the ring of a hoop still counts.
 */
export const HAND = { press: { plane: 11, paper: 10 }, let: 36, first: .3, wide: .4, even: .94, help: .3, slide: 9, rise: 8, in: 14, out: 20, nose: 9, level: 13, back: 1.6, ease: .16, room: 2.6 };
/** The stick towards what is asked, building at one rate and letting go at another. */
const follow = (x: number, to: number, on: number, off: number, dt: number) => x + (to - x) * damp(to * x < 0 || Math.abs(to) < Math.abs(x) ? off : on, dt);

/** Eases to a target without overshoot, both starting and stopping gently, and the same at any frame rate. */
class Spring {
  x = 0; /** Rate of change. */ d = 0;
  to(target: number, rate: number, dt: number) { const e = this.x - target, c = this.d + rate * e, k = Math.exp(-rate * dt); this.x = target + (e + c * dt) * k; this.d = (this.d - rate * c * dt) * k; }
  set(x: number) { this.x = x; this.d = 0; }
}

/** Moving air at a point: fills in the push and returns how strongly it blows, 0 to 1. A wind with a `time` swells and dies away. */
export function windAt(w: World, p: THREE.Vector3, t: number, out: THREE.Vector3) {
  let most = 0; out.set(0, 0, 0);
  for (const b of w.winds) {
    if (p.x < b.min[0] || p.y < b.min[1] || p.z < b.min[2] || p.x > b.max[0] || p.y > b.max[1] || p.z > b.max[2]) continue;
    const k = b.time ? .5 - .5 * Math.cos(t / b.time * TAU) : 1; most = Math.max(most, k);
    out.x += b.push[0] * k; out.y += b.push[1] * k; out.z += b.push[2] * k;
  }
  return most;
}

/** Room for error around every point of the course: how far a plane may stray before something solid is near. */
const known = new WeakMap<World, Float32Array>();
function clearance(w: World) {
  let out = known.get(w); if (out) return out;
  const b = w.bounds; out = new Float32Array(w.path.n);
  w.path.pos.forEach((q, i) => {
    let d = Math.min(b.x - Math.abs(q.x), b.z - Math.abs(q.z), q.y, b.y - q.y);
    for (const c of w.colliders) d = Math.min(d, c.t === 'box' ? a1.copy(q).clamp(c.min, c.max).distanceTo(q) : Math.hypot(Math.max(0, Math.hypot(q.x - c.x, q.z - c.z) - c.r), Math.max(0, c.y0 - q.y, q.y - c.y1)));
    out![i] = clamp(d - R - .8, .8, 5.5);
  });
  known.set(w, out); return out;
}

/** The next hoop that counts, from k on. k runs on from lap to lap, over all hoops; golden ones are never "next". */
const counts = (gates: Gate[], k: number) => { for (let i = 0; i < gates.length; i++) if (!gates[(k + i) % gates.length].gold) return k + i; return k; };
/** How far right (x) and up (y) of the course a hoop is when a plane d away at speed v gets there. */
function hoopOff(p: Path, g: Gate, t: number, out: THREE.Vector3) { const i = p.index(g.s + .01); gatePos(g, t, hoop).sub(p.pos[i]); return out.set(hoop.dot(p.right[i]), hoop.dot(p.up[i]), 0); }

/** A hoop right where a plane is set down: fills in how far aside its middle is, less and less for one further off, so that nobody waits with a wing through its frame. */
function amid(w: World, s: number, out: THREE.Vector3) {
  out.set(0, 0, 0); for (const g of w.gates) if (!g.gold) { const k = ease(1.6 - Math.abs(w.path.delta(w.path.wrap(s), g.s)) / 10); if (k > 0) { hoopOff(w.path, g, 0, out).multiplyScalar(k); break; } } return out;
}
/** Keeps wings off the frames of the hoops ahead: through the middle of an ordinary one, and well inside or well outside a golden one, whichever it is on already. x, y: where the plane is now. */
const FRAME = 3.7;
function thread(w: World, s: number, v: number, time: number, x: number, y: number, off: THREE.Vector3, gold: boolean) {
  for (const g of w.gates) {
    if (!gold && g.gold) continue; const d = w.path.delta(w.path.wrap(s), g.s); if (d < -4 || d > 58) continue;
    hoopOff(w.path, g, time + Math.max(0, d) / Math.max(20, v), a1); const k = ease(1 - (d - 24) / 34), dx = off.x - a1.x, dy = off.y - a1.y, l = Math.hypot(dx, dy); let to = l;
    if (!g.gold) to = Math.min(l, g.r - FRAME); else if (Math.abs(l - g.r) < FRAME) to = Math.hypot(x - a1.x, y - a1.y) < g.r ? g.r - FRAME : g.r + FRAME;
    if (l > .05 && to !== l) { off.x += dx / l * (to - l) * k; off.y += dy / l * (to - l) * k; }
  }
}

/** Looks a second ahead for things that move. Adds to `off` (right, up) whatever it takes to go round them. */
function dodge(w: World, s: number, v: number, time: number, off: THREE.Vector3) {
  for (const m of w.movers) if (m.r) for (let t = 0; t < 1.6; t += .26) {
    moverPose(m, time + t, a2, q1, tip); w.path.frame(s + v * t, g0);
    a3.copy(g0.pos).addScaledVector(g0.right, off.x).addScaledVector(g0.up, off.y); tip.y = clamp(a3.y, tip.y, tip.y + m.h); a3.sub(tip);
    const d = a3.length(), need = m.r + 4.2 - d; if (need <= 0 || Math.abs(a3.dot(g0.tan)) > m.r + 5) continue;
    let x = a3.dot(g0.right), y = a3.dot(g0.up); const l = Math.hypot(x, y); if (l < .3) { x = 1; y = .3; } else { x /= l; y /= l; }
    off.x += x * need; off.y += y * need;
  }
}

/** The same for walls and furniture, which a lane can lead into where rivals make way for each other. Their wings need this much. */
const SPAN = 3;
/** What stands within reach of each stretch of the course, looked up once: rivals ask several times a frame. */
const beside = new WeakMap<World, Collider[][]>(), STRETCH = 8;
function near(w: World, s: number) {
  let l = beside.get(w); if (!l) { l = []; for (let i = 0; i * STRETCH < w.path.length; i++) { w.path.frame((i + .5) * STRETCH, g0); const q = g0.pos; l.push(w.colliders.filter(c => (c.t === 'box' ? a3.copy(q).clamp(c.min, c.max).distanceTo(q) : Math.hypot(Math.max(0, Math.hypot(q.x - c.x, q.z - c.z) - c.r), Math.max(0, c.y0 - q.y, q.y - c.y1))) < 22)); } beside.set(w, l); }
  return l[Math.floor(w.path.wrap(s) / STRETCH)] ?? w.colliders;
}
function shy(w: World, s: number, v: number, off: THREE.Vector3) {
  for (let t = 0; t < 1.1; t += .2) {
    const solid = near(w, s + v * t); w.path.frame(s + v * t, g0); a3.copy(g0.pos).addScaledVector(g0.right, off.x).addScaledVector(g0.up, off.y);
    for (const c of solid) {
      if (c.t === 'box') tip.set(clamp(a3.x, c.min.x, c.max.x), clamp(a3.y, c.min.y, c.max.y), clamp(a3.z, c.min.z, c.max.z)); else { const l = Math.hypot(a3.x - c.x, a3.z - c.z), k = Math.min(1, c.r / (l || 1)); tip.set(c.x + (a3.x - c.x) * k, clamp(a3.y, c.y0, c.y1), c.z + (a3.z - c.z) * k); }
      tip.sub(a3).negate(); let d = tip.length(); if (d > SPAN) continue; if (d < .05) { tip.copy(g0.pos).sub(a3); d = -.5; } // already in it: back towards the course
      const x = tip.dot(g0.right), y = tip.dot(g0.up), l = Math.hypot(x, y); if (l < .05) continue; off.x += x / l * (SPAN - d); off.y += y / l * (SPAN - d); a3.copy(g0.pos).addScaledVector(g0.right, off.x).addScaledVector(g0.up, off.y);
    }
  }
}

/** Paper never holds quite still: a small rattle that grows with whatever it is being put through. */
const flutter = (t: number, seed: number, amount: number) => (Math.sin(t * 13.1 + seed) * .6 + Math.sin(t * 21.7 + seed * 2) * .4) * amount;

/** Computer pilot: follows the course in its own lane, through every hoop, and round anything that moves. */
export class AiPlane extends Racer {
  private limit: Float32Array; private room: Float32Array; private x = new Spring(); private y = new Spring(); private bank = new Spring(); private next = 0; private charge = .4; private set = false; private idle = 0;
  /** `waits`: the slowest of the field, who hangs back for the player when ahead or only just behind, so that a beginner too has someone to race. */
  constructor(spec: Spec, world: World, public skill: number, private lane: number, private waits = false) {
    super(spec, world, false);
    const p = world.path, n = p.n, paper = world.kind === 'paper', t = this.tune; let top = (t.top + (paper ? 39 : 42.1)) / 2; // rivals are closer matched than the vehicles are
    this.room = clearance(world); this.next = counts(world.gates, 0);
    this.limit = new Float32Array(n); let mean = 0, turning = 0; for (let i = 0; i < n; i++) { mean += p.pos[i].y / n; turning += Math.min(1, Math.abs(p.k[i]) * 58 / t.turn) / n; }
    if (paper) top *= 1 - .9 * (turning - .27); // with no engine, a twisty course is a slow one
    // A paper plane trades height for speed, so it is quick down low and slow up high.
    for (let i = 0; i < n; i++) this.limit[i] = Math.min(paper ? Math.sqrt(Math.max(24 * 24, (top * 1.075) ** 2 + 2 * G * .8 * (mean - p.pos[i].y))) : top * 1.015 - p.tan[i].y * 4, t.turn * 1.28 / (Math.abs(p.k[i]) + 1e-4));
    // Sweep backwards twice so each braking zone starts early enough.
    for (let i = 2 * n - 1; i >= 0; i--) {
      const a = i % n, b = (a + 1) % n;
      this.limit[a] = Math.min(this.limit[a], Math.sqrt(this.limit[b] ** 2 + 2 * 26 * p.ds));
    }
  }
  update(dt: number, time: number, c: Controls, leader: number) {
    const w = this.world, p = w.path, i = p.index(this.progress), t = this.tune, paper = w.kind === 'paper';
    if (!this.set) { this.set = true; amid(w, this.progress, a1); this.x.set(this.lateral + a1.x); this.y.set(a1.y); }
    this.padTime = Math.max(0, this.padTime - dt); this.charge += dt * .1; p.frame(this.progress, f);
    const ahead = p.k[p.index(this.progress + this.v * .4)], left = p.length * w.laps - this.progress;
    // Gentle rubber band keeps the pack in sight without ever teleporting. It lets go over the last lap, so the finish is earned; only for someone well behind do they ease off right to the end, and not for a plane that nobody has touched for a while (`c` is what the player does).
    this.idle = c.steer || c.pitch ? 0 : this.idle + dt;
    const lag = leader - this.progress, alone = this.idle > 5, band = 1 + clamp(lag / 240, alone ? 0 : -.11, .06) * clamp(left / p.length, .35, 1) + (alone ? 0 : this.waits ? clamp((lag - 40) / 250, -.25, 0) : clamp((lag + 60) / 900, -.22, 0));
    let target = this.limit[i] * this.skill * band;
    if (this.charge > 1 && !this.finish && Math.abs(p.k[i]) + Math.abs(ahead) + Math.abs(p.k[p.index(this.progress + this.v)]) < .03) { this.charge = 0; this.padTime = .9; }
    this.boosting = this.padTime > 0; if (this.boosting) target *= 1.14;
    if (this.finish) target *= .75;

    // Where to be: its own lane where there is room, squeezing up for hoops and tight places, and cutting bends a little.
    const room = Math.min(this.room[i], this.room[p.index(this.progress + this.v * .5)]), near = lerp(.75, 1.5, ease((room - 1.5) / 3));
    slip.set(this.lane * near + clamp(ahead * 60, -1.6, 1.6), Math.sin(this.progress * .019 + this.lane * 1.7) * 1.7 * near, 0); let sum = slip.length(); if (sum > room) slip.multiplyScalar(room / sum);
    if (w.gates.length) {
      const n = w.gates.length; let g = w.gates[this.next % n], d = g.s + Math.floor(this.next / n) * p.length - this.progress;
      if (d < -2) { this.next = counts(w.gates, this.next + 1); g = w.gates[this.next % n]; d = g.s + Math.floor(this.next / n) * p.length - this.progress; }
      const k = ease(1 - (d - 18) / 40); if (k > 0) { sum = slip.length(); const most = g.r - 3; if (sum > most) slip.multiplyScalar(lerp(1, most / sum, k)); slip.addScaledVector(hoopOff(p, g, time + Math.max(0, d) / Math.max(20, this.v), a1), k); }
    }
    for (const o of this.pack) if (o !== this) { // give each other room, more so for the player
      a1.copy(this.pos).sub(o.pos); const ds = a1.dot(f.tan); if (Math.abs(ds) > 9) continue;
      const x = a1.dot(f.right), y = a1.dot(f.up), l = Math.hypot(x, y) || 1, berth = (o.isPlayer ? 5 : 4) * (1 - Math.abs(ds) / 9);
      if (l < berth) { slip.x += (l > .2 ? x / l : 1) * (berth - l) * 1.3; slip.y += y / l * (berth - l) * 1.3; if (ds < 0 && l < 2.6) target = Math.min(target, o.v - 1); }
    }
    sum = slip.length(); const most = Math.max(room, 2.6) + 4.5; if (sum > most) slip.multiplyScalar(most / sum);
    thread(w, this.progress, this.v, time, this.x.x, this.y.x, slip, true); shy(w, this.progress, this.v, slip); dodge(w, this.progress, this.v, time, slip); thread(w, this.progress, this.v, time, this.x.x, this.y.x, slip, false);

    const blow = windAt(w, this.pos, time, wind); if (blow) { const k = paper ? 1 : .6; this.x.d += wind.dot(f.right) * k * dt; this.y.d += wind.dot(f.up) * k * dt; target += clamp(wind.dot(f.tan) * k * .5, -5, 5); }
    target = Math.min(target, t.top * t.boostTop); // never faster than the same plane is in the player's hands
    this.v += clamp(target - this.v, -34 * dt, (paper ? 30 : t.accel * 1.15) * (this.boosting ? 1.6 : 1) * dt);
    this.x.to(slip.x, 3.4, dt); this.y.to(slip.y, 3.4, dt); this.lateral = this.x.x; this.slide = this.x.d;
    this.progress += this.v * dt / Math.max(.4, 1 - p.k[i] * this.lateral);
    p.frame(this.progress, f); this.pos.copy(f.pos).addScaledVector(f.right, this.x.x).addScaledVector(f.up, this.y.x);

    // The nose points where it is really going, and it banks for the turn it is really making.
    dir.copy(f.tan).multiplyScalar(Math.max(10, this.v)).addScaledVector(f.right, this.x.d).addScaledVector(f.up, this.y.d).normalize();
    const pull = (f.k + p.k[p.index(this.progress + this.v * .15)]) * .5 * this.v * this.v + clamp((slip.x - this.x.x) * 11.5 - this.x.d * 6.8, -45, 45);
    this.bank.to(-Math.atan(pull / 72), paper ? 4.6 : 7.5, dt); this.steerView = clamp(-this.bank.x / LEAN, -1, 1);
    const shake = paper ? flutter(time, this.lane * 3, .03 + .09 * Math.abs(this.steerView) + .08 * blow) : 0;
    this.quat.setFromEuler(e1.set(Math.asin(clamp(dir.y, -1, 1)), Math.atan2(-dir.x, -dir.z) + shake * .25, this.bank.x + shake, 'YXZ'));
    this.countLaps(time);
  }
  /** Knocked sideways by another plane. */
  shoved(way: THREE.Vector3, by: number) { this.world.path.frame(this.progress, f); this.x.d += way.dot(f.right) * by; this.y.d += way.dot(f.up) * by; }
}

/** The quickest a knock turns the nose, together with what the hands do, in radians a second. */
const SPIN = 5;
/** Player plane: free flight through the room, with hoops to hit in order. The stick banks it, and the bank turns it. */
export class PlayerPlane extends Racer {
  yaw = 0; boost = .35; /** Counts up over all hoops, lap after lap; never rests on a golden one. */ nextGate = 0; /** The hoop just flown through, for the picture. */ lastGate = 0;
  missed = 0; slow = 0; wrongWay = false; bump = 0;
  /** How far a paper plane is into a stall, 0 to 1. */ droop = 0;
  private bank = new Spring(); private nose = new Spring(); private steer = 0; private lift = 0; private hard = 0; private slip = 0; private hop = 0; private wasBoost = false; private prev = V();
  /** Movement on top of flying forwards: wind, knocks, and being shoved. */ readonly air = V();
  /** Last thing touched, for as long as it matters. */ private wall = V(); private touch = 0;
  private gust = 0; private gustPower = 0; private launch = 0; private stalled = false; private blow = 0; private inWind = 0; private back = 0; private still = 0; private far = 0; private idle = 0; private off = 0; /** Nearest it has been to the next hoop, which one that was, and seconds since it last got nearer. */ private best = 0; private aimed = -1; private away = 9;
  /** Where it really is on the course, laps included. `progress`, which everyone else reads, follows it without leaping. */ private on = 0;
  private near = { s: 0, i: 0, dist: 0 }; private auto = noControls(); private gold: Float64Array;
  get reached() { return this.on; } get roll() { return this.bank.x; } get pitch() { return this.nose.x; }
  constructor(spec: Spec, world: World, isPlayer: boolean) { super(spec, world, isPlayer); this.gold = new Float64Array(world.gates.length).fill(-1e9); this.nextGate = counts(world.gates, 0); if (world.kind === 'paper') this.launch = .85; }

  place(s: number, lateral: number) {
    const p = this.world.path; p.frame(s, f);
    this.progress = this.on = this.far = s; this.lateral = lateral; amid(this.world, s, a1); this.pos.copy(f.pos).addScaledVector(f.right, lateral + a1.x).addScaledVector(f.up, a1.y); this.prev.copy(this.pos);
    this.yaw = Math.atan2(-f.tan.x, -f.tan.z); this.nose.set(Math.asin(clamp(f.tan.y, -1, 1))); this.bank.set(0);
    this.aimed = -1; this.away = 9; this.hands = false; this.steer = this.lift = this.hard = this.slip = this.hop = this.droop = this.touch = this.back = this.still = this.idle = this.spared = 0; this.stalled = this.wrongWay = this.knocked = false; this.air.set(0, 0, 0);
    this.pose(0);
  }
  private pose(time: number) {
    const paper = this.world.kind === 'paper', jolt = Math.max(0, this.bump - .1) * Math.sin(time * 34) * .5;
    const shake = jolt + (paper ? flutter(time, 0, .025 + .1 * Math.abs(this.steerView) + .05 * this.hard + .14 * this.droop + .07 * this.blow) : 0);
    const float = paper ? 1 - Math.abs(this.steerView) : 0; // paper rides the air: a slow nod and sway, only in the picture
    this.quat.setFromEuler(e1.set(this.nose.x + float * .02 * Math.sin(time * 1.7), this.yaw + shake * .2, this.bank.x + shake + float * .05 * Math.sin(time * 1.15), 'YXZ'));
  }
  /** Knocked sideways by another plane. */
  shoved(way: THREE.Vector3, by: number) { this.air.addScaledVector(way, by); }
  private aim() { const c = Math.cos(this.nose.x); return dir.set(-Math.sin(this.yaw) * c, Math.sin(this.nose.x), -Math.cos(this.yaw) * c); }

  update(dt: number, time: number, c: Controls) {
    const t = this.tune, w = this.world, p = w.path, paper = w.kind === 'paper';
    if (this.finish) { pilot(this, this.auto); this.auto.boost = this.auto.drift = false; c = this.auto; } // hand over to a gentle autopilot after the flag
    this.padTime = Math.max(0, this.padTime - dt); this.slow = Math.max(0, this.slow - dt); this.bump = Math.max(0, this.bump - dt); this.touch = Math.max(0, this.touch - dt); this.spared = Math.max(0, this.spared - dt); this.ghost = Math.max(0, this.ghost - dt);
    const tight = c.drift && !this.finish;

    // Leaning on something solid does nothing.
    let ask = clamp(c.steer || 0, -1, 1), rise = clamp(c.pitch || 0, -1, 1); if (ask || rise) this.hands = true; this.wantX = ask; this.wantY = rise;
    if (this.touch) { side.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)); const n = side.dot(this.wall); if (n * ask < 0) ask *= 1 - Math.min(1, Math.abs(n) * 1.3); if (this.wall.y * rise < 0) rise *= 1 - Math.min(1, Math.abs(this.wall.y) * 1.3); }

    // Boost. A toy plane burns it for as long as you hold on. A paper plane lets go a stored gust, up to a third of the bar at a time.
    const want = c.boost && !tight && (paper ? this.gust <= 0 && this.boost > .1 : this.boost > (this.wasBoost ? 0 : .06));
    if (paper) {
      this.gust = Math.max(0, this.gust - dt); if (want) { const a = Math.min(.34, this.boost); this.boost -= a; this.gust = .8; this.gustPower = a / .34 * t.gust; this.onEvent('boost'); }
      this.boost = Math.min(1, this.boost + .022 * dt); this.boosting = this.gust > 0 || this.padTime > 0;
    } else {
      if (want && !this.wasBoost) this.onEvent('boost'); this.wasBoost = want;
      this.boost = clamp(this.boost + (want ? -t.boostDrain : .022 + .09 * this.hard * Math.abs(this.steer)) * dt, 0, 1); this.boosting = want || this.padTime > 0;
    }

    this.blow = windAt(w, this.pos, time, wind); this.speed(dt, c, paper);
    this.inWind = Math.max(0, this.inWind - dt); if (this.blow > .25) { if (!this.inWind) this.onEvent('gust'); this.inWind = 1; }
    this.air.addScaledVector(wind, (paper ? 1 : .7) * dt).multiplyScalar(Math.exp(-(paper ? 1.1 : 2.4) * dt));

    this.off = this.toHoop(time); this.prev.copy(this.pos); const yaw = this.yaw, n = Math.max(1, Math.ceil(dt * 120 - .01)); for (let k = 0; k < n; k++) this.fly(dt / n, ask, rise, tight, paper); // small steps, so it handles the same at any frame rate
    this.pos.addScaledVector(this.air, dt);
    this.own = turnTo(yaw, this.yaw); this.collide(dt, time); this.pose(time);

    // Progress along the course.
    this.find(); this.on += p.delta(p.wrap(this.on), this.near.s); if (!this.finish) this.shortcut(time);
    p.frame(this.near.s, f); this.lateral = a1.copy(this.pos).sub(f.pos).dot(f.right);
    this.back = this.away > .4 && this.aim().dot(f.tan) < -.35 ? this.back + dt : 0; this.wrongWay = this.back > .5;
    if (!this.finish) { this.hoops(dt, time); this.rescue(dt, time); }
    const most = Math.max(20, this.v) * CATCH * dt; this.progress += clamp(this.on - this.progress, -most, most);
    this.countLaps(time);
  }

  /** Which way the next hoop is, in radians to the right of the nose; 0 without one near. Used only to give a little more of a turn already asked for. */
  private toHoop(time: number) {
    const g = this.world.gates, n = g.length; if (!n || this.finish) return 0;
    gatePos(g[this.nextGate % n], time, hoop).sub(this.pos); return hoop.lengthSq() > 160 * 160 ? 0 : -turnTo(this.yaw, Math.atan2(-hoop.x, -hoop.z));
  }
  /** One small step of flying where the hands say. */
  private fly(dt: number, ask: number, rise: number, tight: boolean, paper: boolean) {
    const t = this.tune, H = HAND, lean = LEAN * (paper ? .86 : 1);
    this.steer = follow(this.steer, ask, H.press[paper ? 'paper' : 'plane'], H.let, dt); this.lift = follow(this.lift, rise, 14, 20, dt); this.hard += ((tight ? 1 : 0) - this.hard) * damp(9, dt);
    this.slip = follow(this.slip, ask * H.slide, H.in, H.out, dt); this.hop = follow(this.hop, rise * H.rise, H.in, H.out, dt);
    // The bank follows the stick, and the more it leans the way it is turning, the tighter it turns.
    const roll = -ask * lerp(lean, lean * HARD / LEAN, this.hard); this.bank.to(roll, t.roll * (roll * this.bank.x < 0 || Math.abs(roll) < Math.abs(this.bank.x) ? H.back : 1), dt);
    const s = -Math.sin(this.bank.x) / Math.sin(lean); this.steerView = clamp(s, -1, 1); this.drifting = this.hard * this.steerView;
    const most = t.turn * lerp(1, 1.4, this.hard) * Math.min(1, Math.pow(t.top / Math.max(this.v, 1), H.wide), paper ? 1 : lerp(clamp(this.v / t.top / H.even, .8, 1), 1, this.hard)) * (1 - .25 * this.droop) * (1 + H.help * clamp((this.off * Math.sign(this.steer) - .2) / .5, 0, 1));
    const by = this.steer * lerp(H.first, 1, clamp(s * Math.sign(this.steer), 0, 1)) * most * dt; this.yaw -= by / 2;
    // The stick sets how steep; let go and it levels off by itself. Small movements are finer still.
    const steep = lerp((this.lift * .6 + Math.sign(this.lift) * Math.max(0, Math.abs(this.lift) - .4) / .6 * .4) * STEEP, -.3, this.droop);
    this.nose.to(steep, steep * this.nose.x < 0 || Math.abs(steep) < Math.abs(this.nose.x) ? H.level : H.nose, dt);
    this.pos.addScaledVector(this.aim(), this.v * dt); this.pos.x += Math.cos(this.yaw) * this.slip * dt; this.pos.z -= Math.sin(this.yaw) * this.slip * dt; this.pos.y += (this.hop - (paper ? this.sink() : 0)) * dt; this.yaw -= by / 2;
  }

  /** How fast a paper plane drops through the air: hardly at all at speed, more as it slows. */
  sink() { return this.boosting ? 0 : lerp(.6, 2.4, clamp((this.tune.top * .95 - this.v) / 14, 0, 1)); }

  private speed(dt: number, c: Controls, paper: boolean) {
    const t = this.tune, up = Math.sin(this.nose.x), turning = Math.abs(this.steerView);
    let push = wind.dot(this.aim()) * (paper ? .7 : .45);
    if (paper) {
      // No engine. Diving earns speed and climbing spends it, but level flight always comes back to an easy glide.
      const glide = t.top * FLOAT, over = this.v - glide;
      push -= up * G + (over > 0 ? over * t.drag * Math.max(1, (this.v / t.top) ** 2) : over * .5) + (3 * turning + this.hard * (2 + 2 * turning) + (c.brake ? 12 : 0) + (this.slow > 0 ? 1 : 0)) * clamp((this.v - 18) / 9, 0, 1); // nothing the player does can hold it down at a crawl
      if (this.gust > 0) push += this.gustPower / .8; if (this.launch > 0) { this.launch -= dt; push += Math.max(0, t.top - this.v) * 4; }
      if (this.v > t.top * 1.35) push -= (this.v - t.top * 1.35) * 2; if (this.finish) push -= Math.max(0, this.v - 28) * .6;
      if (wind.y > 0) { push += wind.y * .4; this.boost = Math.min(1, this.boost + wind.y * .014 * dt); } // warm air
      // Held up for too long: it dips a little, gathers speed and carries on.
      if (this.v < t.top * STALL && this.nose.x > .05) this.stalled = true; else if (this.v > t.top * STALL + 4 || this.nose.x < -.25) this.stalled = false;
      this.droop += ((this.stalled ? 1 : 0) - this.droop) * damp(this.stalled ? 2.5 : 3, dt);
      this.v = Math.max(14, this.v + push * dt); return;
    }
    const cap = t.top * (this.boosting ? t.boostTop : 1) * lerp(1, .86, this.hard) * (c.brake ? .55 : 1) * (this.slow > 0 ? .95 : 1) * (this.finish ? .62 : 1) * (1 - HAND.ease * turning), e = cap - this.v;
    push += e > 0 ? Math.min(e * 1.7 + 1.5, t.accel) * (this.boosting ? 2.2 : 1) : Math.max(e * (this.hard > .5 || c.brake ? 2 : 1.4), -30);
    this.v = Math.max(10, this.v + (push - up * 11) * dt);
  }

  /** Nearest point of the course, looking only around where the plane was, so crossing stretches do not steal it. */
  private find() { this.closest(this.on, 45, 45); }
  private closest(at: number, back: number, ahead: number) {
    const p = this.world.path, c = p.index(at), q = this.pos; let best = c, bd = Infinity;
    for (let o = -Math.round(back / p.ds); o <= Math.round(ahead / p.ds); o++) { const i = (c + o + p.n) % p.n, d = p.pos[i].distanceToSquared(q); if (d < bd) { bd = d; best = i; } }
    this.near.i = best; this.near.dist = Math.sqrt(bd); this.near.s = p.wrap(best * p.ds + clamp(a1.copy(q).sub(p.pos[best]).dot(p.tan[best]), -p.ds, p.ds));
  }
  /** Distance of the next hoop along the course, laps included. */
  private due() { const g = this.world.gates, n = g.length, k = this.nextGate; return n ? g[k % n].s + Math.floor(k / n) * this.world.path.length : Infinity; }
  /** How much of the course may be left out on the way to the next hoop. Never near a whole lap, so nobody wins one by turning round. */
  private cut() { return Math.min(320, this.world.path.length * .45); }
  /** Off the line and flying at the next hoop, where the course goes the long way round: it is on the stretch leading up to that hoop, but never past it. */
  private shortcut(time: number) {
    const g = this.world.gates, due = this.due(), lag = due - this.on, was = this.near; if (!g.length) return;
    gatePos(g[this.nextGate % g.length], time, hoop).sub(this.pos);
    if (was.dist < 12 || hoop.length() > CLOSE || lag < 45 || lag > this.cut() || this.aim().dot(hoop) < 0 || this.aim().dot(g[this.nextGate % g.length].dir) < 0) return;
    const { s, i, dist } = was; this.closest(due, CLOSE, 0);
    if (this.near.dist < dist * .6) this.on = Math.min(due, due + this.world.path.delta(this.world.path.wrap(due), this.near.s)); else { was.s = s; was.i = i; was.dist = dist; }
  }

  /** Did this step go through hoop g, or past it by no more than `by`? */
  private through(g: Gate, dt: number, time: number, by = g.gold ? 1.8 : HAND.room) {
    const a = a1.copy(this.prev).sub(gatePos(g, time - dt, hoop)).dot(g.dir), b = a1.copy(this.pos).sub(gatePos(g, time, hoop)).dot(g.dir);
    return a <= 0 && b > 0 && a1.lengthSq() - b * b < (g.r + by) ** 2;
  }
  private hoops(dt: number, time: number) {
    const w = this.world, n = w.gates.length, paper = w.kind === 'paper'; if (!n) return;
    for (let i = 0; i < n; i++) if (w.gates[i].gold && this.on - this.gold[i] > 60 && Math.abs(w.path.delta(this.on, w.gates[i].s)) < 40 && this.through(w.gates[i], dt, time)) {
      this.gold[i] = this.on; this.lastGate = i; this.boost = Math.min(1, this.boost + .4); this.padTime = 1.2; if (paper) this.v += 10; this.onEvent('gate'); this.onEvent('pad');
    }
    const k = this.nextGate, g = w.gates[k % n], due = this.due(), lag = due - this.on;
    if (lag > -40 && lag < Math.max(40, this.cut()) && this.through(g, dt, time)) {
      if (lag > 0) { this.on = due; this.find(); }
      this.lastGate = k; this.nextGate = counts(w.gates, k + 1); this.missed = 0; this.slow = 0; this.boost = Math.min(1, this.boost + (paper ? .11 : .09));
      if (paper) this.v += fresh(this.v, this.tune.top) * this.tune.lift; else this.padTime = Math.max(this.padTime, .3); this.onEvent('gate');
    } else if (this.on > due + 7) { // a short sag in speed, and no boost earned
      this.nextGate = counts(w.gates, k + 1); this.missed++; this.slow = .6; this.onEvent('miss');
    }
  }
  /** Puts a plane that is lost, wedged or going nowhere back on the course. Whoever is still getting nearer to the next hoop is not lost, however far off the line. */
  private rescue(dt: number, time: number) {
    const g = this.world.gates, gap = g.length ? gatePos(g[this.nextGate % g.length], time, hoop).distanceTo(this.pos) : 1e9;
    if (this.nextGate !== this.aimed || gap < this.best - .5) { this.aimed = this.nextGate; this.best = gap; this.away = this.idle = 0; } else this.away += dt;
    this.still = this.pos.distanceTo(this.prev) < 7 * dt ? this.still + dt : 0;
    if (this.on > this.far + 1) { this.far = this.on; this.idle = 0; } else this.idle += dt;
    if (this.away > 1.5 && gap > CLOSE && (this.near.dist > 46 || this.missed >= 3 && this.near.dist > 13) || this.still > .8 || this.idle > 6) this.again();
  }

  /** Lost for the third time before the same hoop: the bend is the trouble, so set down past it, within sight of that hoop. Only for someone who is flying: a plane left alone gets nowhere. */
  private again() {
    this.respawn(this.world.gates.length && this.lostAt === this.nextGate && this.lost++ && this.hands ? Math.max(this.on, this.due() - 45) : undefined); if (this.lostAt !== this.nextGate) this.lost = 0; this.lostAt = this.nextGate;
  }

  private hit = false; private knocked = false; /** Seconds in which no second knock comes: whoever hit something has to get away from it first. */ /** How far the hands turned the nose in this frame. */ private own = 0; private spared = 0; /** What the hands ask, whatever is in the way. */ private wantX = 0; private wantY = 0; private lostAt = -1; private lost = 0; /** Whether anyone has steered since it was last set down. */ private hands = false;
  private push(x: number, y: number, z: number, depth: number) { this.pos.x += x * depth; this.pos.y += y * depth; this.pos.z += z * depth; norm.x += x; norm.y += y; norm.z += z; this.hit = true; }
  private tube(x: number, z: number, r: number, y0: number, y1: number) {
    const p = this.pos; if (p.y < y0 - R || p.y > y1 + R) return;
    const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz) || 1e-4, out = d - r; if (out > R) return;
    const over = Math.max(y0 - p.y, p.y - y1), s = p.y > (y0 + y1) / 2 ? 1 : -1;
    if (out > 0 && over > 0) { const l = Math.hypot(out, over); if (l < R) this.push(dx / d * out / l, s * over / l, dz / d * out / l, R - l); } // rounded rim
    else if (over > out) this.push(0, s, 0, R - over); else this.push(dx / d, 0, dz / d, R - out);
  }
  /** Keeps the plane out of anything solid, and turns it to slide along whatever it touched. */
  private collide(dt: number, time: number) {
    const p = this.pos, b = this.world.bounds; norm.set(0, 0, 0); this.hit = false;
    if (p.x > b.x - R) this.push(-1, 0, 0, p.x - b.x + R); if (p.x < R - b.x) this.push(1, 0, 0, R - b.x - p.x);
    if (p.z > b.z - R) this.push(0, 0, -1, p.z - b.z + R); if (p.z < R - b.z) this.push(0, 0, 1, R - b.z - p.z);
    if (p.y > b.y - R) this.push(0, -1, 0, p.y - b.y + R); if (p.y < R) this.push(0, 1, 0, R - p.y);
    for (const c of this.world.colliders) {
      if (c.t === 'cyl') { this.tube(c.x, c.z, c.r, c.y0, c.y1); continue; }
      const dx = p.x - clamp(p.x, c.min.x, c.max.x), dy = p.y - clamp(p.y, c.min.y, c.max.y), dz = p.z - clamp(p.z, c.min.z, c.max.z), d = Math.hypot(dx, dy, dz);
      if (d > R) continue; if (d > 1e-5) { this.push(dx / d, dy / d, dz / d, R - d); continue; }
      const x0 = p.x - c.min.x, x1 = c.max.x - p.x, y0 = p.y - c.min.y, y1 = c.max.y - p.y, z0 = p.z - c.min.z, z1 = c.max.z - p.z, m = Math.min(x0, x1, y0, y1, z0, z1); // centre is inside: leave by the nearest face
      if (m === x0) this.push(-1, 0, 0, m + R); else if (m === x1) this.push(1, 0, 0, m + R); else if (m === y0) this.push(0, -1, 0, m + R); else if (m === y1) this.push(0, 1, 0, m + R); else if (m === z0) this.push(0, 0, -1, m + R); else this.push(0, 0, 1, m + R);
    }
    for (const m of this.world.movers) if (m.r) { moverPose(m, time, a2, q1, tip); this.tube(tip.x, tip.z, m.r, tip.y, tip.y + m.h); }
    if (!this.hit || norm.lengthSq() < .01) { // just knocked clear: finish turning away, or it would only tap the same wall again
      const into = -this.aim().dot(this.wall); if (this.bump > 0 && this.knocked && into > 0) this.swing(a2.copy(dir).addScaledVector(this.wall, into * 1.06), damp(9, dt), dt); return;
    }
    norm.normalize(); this.wall.copy(norm); this.touch = .15; const drift = this.air.dot(norm); if (drift < 0) this.air.addScaledVector(norm, -drift);
    const into = -this.aim().dot(norm); if (into <= 0) return;
    const away = this.wantX * (Math.cos(this.yaw) * norm.x - Math.sin(this.yaw) * norm.z) + this.wantY * norm.y > .2; // already steering clear: up to 45 degrees it only slides along
    if (!this.spared && into > (away ? .7 : .5)) { this.spared = 1.2; this.v *= 1 - .15 * into; this.air.addScaledVector(norm, 3 + 7 * into); this.bump = .45; this.knocked = true; this.onEvent('hit'); } else this.v -= this.v * into * (away ? .1 : .4) * dt; // a knock once, then only rubbing
    this.v = Math.max(this.v, this.tune.top * .6);
    // Swing the nose along the surface. Straight into it, go the way the course goes.
    a2.copy(dir).addScaledVector(norm, into * 1.06);
    if (into > .85) { this.world.path.frame(this.progress + 12, g0); a3.copy(g0.pos).sub(p).normalize(); a3.addScaledVector(norm, -a3.dot(norm)); if (a3.lengthSq() < .02) a3.set(norm.z, .2, -norm.x); a2.addScaledVector(a3.normalize(), 1.2); }
    this.swing(a2, damp(13, dt), dt); if (this.nose.d * norm.y < 0) this.nose.d = 0;
  }
  /** Turns the nose some of the way towards a direction, never so fast that the view behind loses it. */
  private swing(to: THREE.Vector3, k: number, dt: number) {
    to.normalize(); const most = SPIN * dt, by = turnTo(this.yaw, Math.atan2(-to.x, -to.z)) * k * Math.min(1, Math.hypot(to.x, to.z) * 3); this.yaw += clamp(by, Math.min(0, -most - this.own), Math.max(0, most - this.own));
    this.nose.x += (clamp(Math.asin(clamp(to.y, -1, 1)), -.8, .8) - this.nose.x) * k;
  }

  respawn(s = this.on) {
    const g = this.world.gates, n = g.length, L = this.world.path.length;
    this.place(s, 0); this.v = this.tune.top * (this.world.kind === 'paper' ? .75 : .6); this.missed = 0; this.slow = 0; this.gust = 0; this.ghost = 1.5; if (this.world.kind === 'paper') this.boost = Math.max(this.boost, .34);
    if (n) { // next hoop is the first one still ahead of us
      let k = Math.max(0, Math.floor(s / L) * n); while (g[k % n].gold || g[k % n].s + Math.floor(k / n) * L < s + 4) k++;
      this.nextGate = Math.max(k, this.nextGate);
    }
    this.onEvent('respawn');
  }
}
/** A hoop gives a slow paper plane more than a fast one. */
const fresh = (v: number, top: number) => clamp(1.9 - v / top, .35, 1.4);

/** Flies along the course: used after the flag, and by the stand-in human.  Fills in and returns c. */
export function pilot(p: PlayerPlane, c: Controls) {
  const w = p.world, path = w.path, t = p.tune, look = 7 + p.v * .22; slip.set(0, 0, 0);
  let bend = 0; for (let d = 2; d < 9 + p.v * .3; d += 3) bend = Math.max(bend, Math.abs(path.k[path.index(p.progress + d)]));
  if (w.gates.length) {
    const n = w.gates.length, g = w.gates[p.nextGate % n], d = g.s + Math.floor(p.nextGate / n) * path.length - p.progress;
    if (d > 0) hoopOff(path, g, p.now + d / Math.max(15, p.v), slip).multiplyScalar(ease(1.25 - d / 48));
  }
  dodge(w, p.progress, p.v, p.now, slip);
  path.frame(p.progress + look, f); a1.copy(f.pos).addScaledVector(f.right, slip.x).addScaledVector(f.up, slip.y).sub(p.pos).addScaledVector(p.air, -look / Math.max(20, p.v)); if (w.kind === 'paper') a1.y += p.sink() * look / Math.max(20, p.v); // allow for where the air is carrying it
  const e = -turnTo(p.yaw, Math.atan2(-a1.x, -a1.z)), up = Math.atan2(a1.y, Math.hypot(a1.x, a1.z));
  c.steer = clamp((w.kind === 'paper' ? e * 4 - p.steerView : e * 3.2), -1, 1); c.pitch = clamp(up * 1.1 / STEEP, -1, 1); c.brake = false;
  c.drift = Math.abs(e) > .14 && bend * p.v > t.turn * .95 || Math.abs(e) > .6;
  c.boost = !c.drift && bend < .022 && Math.abs(e) < .15 && p.boost > (p.boosting && !p.padTime ? .05 : .4); return c;
}

/** Keeps planes from flying through each other. onBump gets a strength of 0 to 1. */
export function bumpPlanes(racers: Racer[], onBump: (strength: number) => void) {
  for (const r of racers) r.pack = racers;
  const near = 3.2, wide = 4.6; // wings reach further than what counts as a knock: up to there only rivals give way, and the player feels nothing
  for (let i = 0; i < racers.length; i++) for (let j = i + 1; j < racers.length; j++) {
    const a = racers[i], b = racers[j]; if (a.ghost || b.ghost) continue;
    a1.copy(a.pos).sub(b.pos); const gap = a1.length(); if (gap > wide) continue;
    a.world.path.frame(a.progress, f); const ds = a1.dot(f.tan); a1.addScaledVector(f.tan, -ds); if (a1.lengthSq() < .01) a1.copy(f.right); a1.normalize();
    if (a instanceof AiPlane) shove(a, a1, (wide - gap) * 7); if (b instanceof AiPlane) shove(b, a1, -(wide - gap) * 7); if (gap > near) continue;
    shove(a, a1, (near - gap) * 9); shove(b, a1, -(near - gap) * 9);
    const back = ds > 0 ? b : a, front = ds > 0 ? a : b, d = back.v - front.v; if (d > 0 && Math.abs(ds) > near * .5) { const k = damp(8, a.step); back.v -= d * .6 * k; front.v += d * .4 * k; }
    if (a.now - (a.knocks.get(b) ?? -9) > 1.2 && (a.isPlayer || b.isPlayer)) { a.knocks.set(b, a.now); onBump(clamp(.35 + Math.abs(d) / 16, 0, 1)); }
  }
}
function shove(r: Racer, way: THREE.Vector3, by: number) { if (r instanceof PlayerPlane) r.shoved(way, by * r.step * 3); else if (r instanceof AiPlane) r.shoved(way, by * r.step * 9); }
