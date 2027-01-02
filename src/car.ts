import * as THREE from 'three';
import { type Path, SurfaceKind, V, clamp, damp, lerp, newFrame } from './path';
import { GRAVITY } from './physics';
import { Controls, Mover, Racer, type Woe, World, moverPose, noControls } from './racers';
import { type Kind, PATCHES, SURFACES, Spec } from './specs';
import { drive } from './bot';
import { OffRoad } from './offroad';
import { Thrown } from './thrown';

const f = newFrame(), f0 = newFrame(), tumble = new THREE.Quaternion(), rolled = new THREE.Euler();

/** How the field lines up: rivals' skill and lanes, grid spacing and offset. */
export const CAR_GRID = { skills: [.950, .930, .900], closer: .75, lanes: [-3.2, 3.2, 0], slot: 5, side: 2.8, v0: 0 };

/** What the road allows at every sample: how far a car may go to the left and right, the least speed that keeps it pressed to the road in a loop (hold), and the narrowest half width coming up (soon: a car or two ahead, later: about a second). jumps: every gap, see Jump. launchers: see Launcher; lead: which one pulls at a sample, counted from 1. */
export interface Limits { jumps: Jump[]; launchers: Launcher[]; lead: Uint8Array; reach: [Float32Array, Float32Array]; hold: Float32Array; soon: Float32Array; later: Float32Array }
/** A gap in the road: first and last sample of the road on either side, the least speed at the lip that lands on the far side, and where a car that fell in is put back: before the run-up. */
export interface Jump { a: number; b: number; need: number; back: number }
/** The toy launcher in the road before every jump and loop, from sample a to b: whoever is slower than v is pulled evenly, just hard enough to have that speed at b. `jump` is the one it is for, if it is no loop. */
export interface Launcher { a: number; b: number; v: number; jump?: Jump }
/** Length of a launcher, how far over the far edge the slowest one still comes, and how hard a car is pressed to the top of a loop, in times gravity. */
const RUN = 20, MARGIN = .6, PRESS = 1.3;
/** Free flight off the lip at sample `a` with speed v: how high above the road it is at sample b. Only gravity acts on it. */
export function arc(p: Path, a: number, b: number, v: number) {
  const t = p.tan[(a - 1 + p.n) % p.n], flat = Math.hypot(t.x, t.z); let d = 0; for (let i = a; i !== b; i = (i + 1) % p.n) d += Math.hypot(p.pos[(i + 1) % p.n].x - p.pos[i].x, p.pos[(i + 1) % p.n].z - p.pos[i].z);
  const time = d / (v * flat); return p.pos[a].y + v * t.y * time - GRAVITY / 2 * time * time - p.pos[b].y;
}
const known = new WeakMap<World, Limits>();
/** Car centre to road edge when the wheels touch the lip, and how far the table shoulder reaches past an open edge. */
const LIP = .75, SHOULDER = 5;
/**
 * How much room each kind takes. lip: see LIP. fat: radius against a moving obstacle, seen from the side. For rivals: edge and room, how far they stay from the lip; file: below this half width they go one behind another;
 * berth: sideways room for the player and for each other; beside: within this they are in each other's way; aside, close: the same for the player. toll: room wanted round a spill. tow, touch, near: sideways distance of a slipstream, of touching and of a close pass. firm: how hard two are pushed apart; rim: how close to the edge; tall: one this much higher up flies over the other.
 */
const TAKES = {
  car: { lip: LIP, fat: 1.15, keep: 1, edge: 1.1, room: 1.4, file: 4.1, berth: [3.9, 3.1], beside: 2.4, aside: 4.2, close: 2.1, toll: 1.9, tow: 1.9, touch: 1.95, near: 3.1, firm: 12, rim: 1, tall: 1.1 },
  bike: { lip: .5, fat: .75, keep: .75, edge: .85, room: 1.05, file: 2.9, berth: [4, 2.5], beside: 1.7, aside: 4.2, close: 2.1, toll: 1.4, tow: 1.5, touch: 1.25, near: 2.4, firm: 26, rim: .7, tall: 1.9 },
};
const takes = (k: Kind) => k === 'bike' ? TAKES.bike : TAKES.car;
export function limits(w: World): Limits {
  const old = known.get(w); if (old) return old;
  const p = w.path, n = p.n, { lip } = takes(w.kind), out: Limits = { jumps: [], launchers: [], lead: new Uint8Array(n), reach: [new Float32Array(n), new Float32Array(n)], hold: new Float32Array(n), soon: p.hw.slice(), later: p.hw.slice() };
  const clear = (x: number, z: number, y: number) => (p.def.grounds ?? []).some(g => g.y === y && x > g.x0 + 1.5 && x < g.x1 - 1.5 && z > g.z0 + 1.5 && z < g.z1 - 1.5)
    && w.colliders.every(c => c.t !== 'cyl' || c.y1 < y + .3 || c.y0 > y + 3 || Math.hypot(x - c.x, z - c.z) > c.r + 1.2);
  out.reach.forEach((reach, k) => {
    const side = k ? 1 : -1;
    for (let i = 0; i < n; i++) {
      const hw = p.hw[i]; reach[i] = hw - lip; if (p.wall[i]) continue;
      for (reach[i] = hw; reach[i] < hw + SHOULDER; reach[i] += .25) { const d = side * (reach[i] + .25); if (!clear(p.pos[i].x + p.right[i].x * d, p.pos[i].z + p.right[i].z * d, p.base[i])) break; }
    }
    // Funnel back in ahead of props and of the next lip, so a car is always led round them.
    for (let i = 2 * n - 1; i >= 0; i--) reach[i % n] = Math.min(reach[i % n], reach[(i + 1) % n] + .3 * p.ds);
    for (let i = 1; i < 2 * n; i++) reach[i % n] = Math.min(reach[i % n], reach[(i - 1) % n] + 1.2 * p.ds);
  });
  for (let i = 0; i < n; i++) {
    for (let o = 1; o <= 30; o++) { const hw = p.hw[(i + o) % n]; if (o <= 11) out.soon[i] = Math.min(out.soon[i], hw); out.later[i] = Math.min(out.later[i], hw); }
  }
  const launch = (b: number, v: number, jump?: Jump) => { const len = Math.round(RUN / p.ds); out.launchers.push({ a: (b - len + n) % n, b, v, jump }); for (let o = len; o >= 0; o--) out.lead[(b - o + n) % n] = out.launchers.length; };
  for (let i = 0; i < n; i++) if (p.loop[i] && !p.loop[(i - 1 + n) % n]) {
    // Without any motor it would still go round: what the climb takes comes back on the way down.
    let top = -Infinity, foot = Infinity, e = i; for (; p.loop[e]; e = (e + 1) % n) { top = Math.max(top, p.pos[e].y); foot = Math.min(foot, p.pos[e].y); }
    for (let j = i; j !== e; j = (j + 1) % n) out.hold[j] = Math.sqrt(GRAVITY * (PRESS * (top - foot) / 2 + 2 * (top - p.pos[j].y)));
    launch(i, out.hold[i]);
  }
  for (let i = 0; i < n; i++) if (p.gap[i] && !p.gap[(i - 1 + n) % n]) {
    let b = i; while (p.gap[b]) b = (b + 1) % n; let need = 8; while (need < 60 && arc(p, i, b, need) < MARGIN) need += .1;
    const j = { a: i, b, need, back: ((i - Math.round(RUN / p.ds) - 14 + n) % n) * p.ds }; out.jumps.push(j); launch(i, need, j);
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
function toll(d: number, wide = TAKES.car.toll) { let c = 0; for (let i = 0; i < seen.n; i++) c += seen.cost[i] * clamp((seen.half[i] + wide - Math.abs(d - seen.at[i])) / 1.4, 0, 1); return c; }
/** Best line for someone who sees everything and has the road to themselves. */
export function clearLine(c: PlayerCar) {
  const i = c.world.path.index(c.progress), room = c.lim.soon[i] - 1.5; look(c.world, c.progress, c.v, c.now, 1, 0, 0); if (!seen.n) return 0;
  let best = Infinity, pick = 0; for (let k = 0; k < 13; k++) { const d = lerp(-room, room, k / 12), cost = toll(d, c.takes.toll) + Math.abs(d) * .35 + Math.abs(d - c.lateral) * .2; if (cost < best) { best = cost; pick = d; } }
  return pick;
}

// ---------------------------------------------------------------- cars
/** Take-off speed of a power 1 spring pad: nearly three quarters of a second, two car heights up. */
const SPRING = 11.6;
/** How far below the far edge of a jump the wheels may be and still climb it, and how far below the road is lost for good, for a rival and for the player, whose fall is worth seeing. */
const CLIMB = .55, LOST = 14, MISSED = 2.5;
/** How far a car must fly on over a crest before it counts as leaving the road, in seconds; from HOP on it is worth telling the player. WAFT: how fast steering brings its flight round, in radians a second: next to nothing. */
const HANG = .28, HOP = .5, WAFT = .25;
/** The worst place of a flight: how far to the side of the road, and in how many seconds. */
const land = { d: 0, t: 0 }, vel = V(), away = V();
/** How far a road that goes along t leans to its right r. */
const banked = (t: THREE.Vector3, r: THREE.Vector3) => Math.asin(clamp(-r.y / Math.max(.2, Math.hypot(t.x, t.z)), -1, 1));
/** How far each model reaches from its middle: nose, tail and half its width. Measured from the .glb files. */
const SIZE: Record<string, [number, number, number]> = {
  tigertail: [1.7, 1.42, 1.06], plumcrunch: [1.4, 1.44, 1.02], gumbrick: [1.37, 1.32, .94], bluezipper: [1.78, 1.62, .9], mudpup: [1.65, 1.6, .96],
  tinrocket: [1.72, 1.6, .98], noodle: [2.01, 1.75, .98], nightowl: [1.62, 1.6, .85], sundae: [1.67, 1.58, .99], starhopper: [1.9, 1.62, .98],
};
/** The same for bikes, and how high they stand: they lean over, so that counts too. */
const LEANS: Record<string, [number, number, number, number]> = {
  mudhopper: [1.46, 1.52, .49, 1.95], doubleshot: [1.5, 1.59, .53, 1.87], milkround: [1.34, 1.58, .58, 1.9], pinkbolt: [1.5, 1.58, .49, 1.74],
  parcelpost: [1.36, 1.43, .56, 1.94], longweekend: [1.5, 1.61, .54, 1.75], redseventy: [1.57, 1.55, .43, 1.75], starroller: [1.39, 1.5, .55, 1.91],
};
const leans = (r: Racer) => LEANS[r.spec.id] ?? [1.55, 1.5, .5, 1.5];
export const sizeOf = (r: Racer): [number, number, number] => { if (r.spec.kind !== 'bike') return SIZE[r.spec.id] ?? [1.7, 1.6, 1]; const [a, b, c] = leans(r); return [a, b, c]; };

/** What the player and the rivals share: flying off spring pads, spills under the wheels and knocks from moving things. */
export abstract class Car extends Racer {
  airborne = false; /** Height above the road's line, straight up; below 0 for one that is falling short in a jump. */ alt = 0; /** No wheel on the road: only gravity acts on it. */ flying = false; /** How hard it came down last, straight into the road, in units per second, and how often it has come down. */ impact = 0; landings = 0; /** 0 to 1: how much grip a spill has taken. */ slick = 0;
  /** How far the nose is up in a wheelie, in radians; only bikes do that. */ rear = 0;
  readonly lim = limits(this.world); readonly takes = takes(this.spec.kind); protected movers = movingIn(this.world);
  protected vy = 0; protected y = 0; protected airTime = 0; protected hitWait = 0; protected contact = 0; private way = 0;
  /** Speed over the ground in the air, in the room's own directions, and as seen from the road below: along it and to its right. */ private fx = 0; private fz = 0; protected fore = 0; protected across = 0;
  /** How the body stands in the air: nose up, right side down. The same left over from a landing, and how far the wheels still are below an edge they climb. */ private tip = 0; private bank = 0; protected settle = 0; protected rock = 0; protected sag = 0;
  /** A small hop over a bump, which nobody needs to be told about. */ protected hush = false;

  /** Throws the car up if it crossed a spring pad between s0 and s0 + ds. */
  protected spring(s0: number, ds: number, along: number, across: number) {
    const p = this.world.path; if (this.flying || ds <= 0) return false;
    for (let j = 0; j < p.hops.length; j++) {
      const h = p.hops[j], a = p.delta(s0, h.s); if (a < 0 || a >= ds || Math.abs(this.lateral - h.d) > h.w + .7) continue;
      this.leave(along, across, SPRING * clamp(h.power, .4, 1.6)); return true;
    }
    return false;
  }
  /** Leaves the road where it falls away faster than anything can fall. */
  protected crest(along: number, across: number) {
    if (this.flying || !this.flung(along, across, HANG) && !this.flung(along, across, HANG * .7)) return false; // over a short hump the longer look already meets its foot
    this.hush = !this.flung(along, across, HOP); this.leave(along, across); return true;
  }
  /** Height of the road at s along the lap, in the lane it is in. */
  private ledge(s: number) { const p = this.world.path, x = p.wrap(s) / p.ds, a = Math.floor(x) % p.n, b = (a + 1) % p.n; return lerp(p.pos[a].y + p.right[a].y * this.lateral, p.pos[b].y + p.right[b].y * this.lateral, x - Math.floor(x)); }
  /** How that lane climbs here. Where a bend begins to lean, the outer lane climbs more than the middle of the road. */
  private rise() { return this.ledge(this.progress + 1) - this.ledge(this.progress - 1); }
  /** Would a stone thrown from here still be above the road a moment later? */
  private flung(v: number, across: number, hang: number) {
    const p = this.world.path, i = p.index(this.progress); if (v < 20 || p.loop[i] || p.gap[i] || p.up[i].y < .8) return false;
    for (let k = 1; k < 5; k++) { const j = p.index(this.progress + v * hang * k / 3); if (p.gap[j] || p.loop[j]) return false; } // a real jump comes next
    const y = this.ledge(this.progress), up = clamp(this.rise() / 2, -.7, .7) * v, over = (t: number) => y + up * t - GRAVITY / 2 * t * t - this.ledge(this.progress + v * t);
    if (over(hang) < .12 || over(hang / 2) < .06 || over(hang / 4) < 0 || over(hang / 8) < -.01) return false;
    // In a bend it would go straight on. If that ends beside the road, or is a hop too low to see that turns the nose off the bend, springs and tyres hold it down instead.
    let d = this.lateral, c = across, t = 0, most = 0; for (const h = .04; t < 1.2 && (t < hang || over(t) > 0); t += h) { most = Math.max(most, over(t)); c -= p.k[p.index(this.progress + v * t)] * v * v * h; d += c * h; }
    return Math.abs(d) < p.hw[p.index(this.progress + v * t)] - this.takes.lip && (most > .35 || Math.abs(c - across) < .06 * v);
  }
  /** Height of the road under it. */
  protected bed() { this.world.path.frame(this.progress, f0); return f0.pos.y + f0.right.y * this.lateral; }
  /** Leaves the road as it was going, and with this much more speed upwards. From here on `v` is its speed over the ground, which nothing changes until it lands. */
  protected leave(along: number, across: number, up = 0) { this.y = this.bed(); this.airTime = 0; const t = f0.tan; t.y = clamp(this.rise() / 2, -.7, .7); t.normalize(); this.off(t, f0.right, along, across, up); }
  private off(t: THREE.Vector3, r: THREE.Vector3, along: number, across: number, up: number) {
    vel.copy(t).multiplyScalar(along).addScaledVector(r, across); this.fx = vel.x; this.fz = vel.z; this.vy = vel.y + up; this.v = Math.hypot(vel.x, vel.z);
    this.flying = true; this.alt = 1e-3; this.impact = 0; this.tip = Math.asin(clamp(t.y, -1, 1)); this.bank = banked(t, r); this.seen(t);
    // A rival about to miss the road is set straight here, by the lip or the spring, and not on the way. The player flies where they were going.
    if (!this.isPlayer) for (let k = 0; k < 3; k++) { const over = this.outlook(); if (over <= 0) break; this.swerve(this.across - Math.sign(land.d) * (over + .1) / land.t); }
  }
  /** Works out `fore` and `across` from its speed over the ground. */
  private seen(t: THREE.Vector3) { const l = Math.hypot(t.x, t.z) || 1, x = t.x / l, z = t.z / l; this.fore = this.fx * x + this.fz * z; this.across = this.fz * x - this.fx * z; }
  /** Changes the direction of its flight so that it goes this fast to the right of the road, at the same speed. */
  protected swerve(across: number) { const v = Math.hypot(this.fx, this.fz); across = clamp(across, -v * .8, v * .8); this.veer(Math.atan2(across, Math.sqrt(Math.max(0, v * v - across * across))) - Math.atan2(this.across, this.fore)); }
  /** Turns its flight to the right by so many radians. */
  private veer(a: number) { const c = Math.cos(a), s = Math.sin(a), { fx, fz, fore, across } = this; this.fx = fx * c - fz * s; this.fz = fz * c + fx * s; this.fore = fore * c - across * s; this.across = across * c + fore * s; }
  /** Looks where this flight goes if nobody does anything about it, and fills in `land`. Returns how far that is past the edge of the road; below 0 is on it. */
  private outlook() {
    const p = this.world.path, h = .03; let s = this.progress, d = this.lateral, a = this.fore, c = this.across, y = this.y, vy = this.vy, t = 0, i = p.index(s), most = -9;
    while (t < 3) {
      const T = p.tan[i], ds = a * h / Math.max(.3, Math.hypot(T.x, T.z)) / Math.max(.35, 1 - p.k[i] * d), k = p.k[i] * ds; s += ds; d += c * h; const b = a; a += c * k; c -= b * k; y += vy * h - GRAVITY / 2 * h * h; vy -= GRAVITY * h; t += h;
      i = p.index(s); const out = Math.abs(d) - p.hw[i] + this.takes.lip - .3 + .6 * Math.min(1, t / .4); if (t > .14 && out > most) { most = out; land.d = d; land.t = t; } if (p.loop[i] || !p.gap[i] && t > .12 && y <= p.pos[i].y + p.right[i].y * d) break;
    }
    return most;
  }
  /** Rolled over the lip of a jump: from there it flies, though this step has carried it a little further already. */
  protected lip(along: number, across: number) {
    const p = this.world.path; if (this.flying || !p.gap[p.index(this.progress)]) return; const s = p.wrap(this.progress), n = p.n, o = (i: number) => (p.index(s) - i + n) % n, j = this.lim.jumps.reduce((a, b) => o(b.a) < o(a.a) ? b : a), i = (j.a - 1 + n) % n;
    along = this.isPlayer ? Math.max(1, along) : Math.max(along, j.need); const t = p.tan[i], late = Math.max(0, p.delta(j.a * p.ds, s)) / along; this.hush = false; this.airTime = late; this.y = p.pos[j.a].y + p.right[i].y * this.lateral;
    this.off(t, p.right[i], along, across, 0); this.y += this.vy * late - GRAVITY / 2 * late * late; this.vy -= GRAVITY * late; this.alt = this.y - this.bed();
  }
  /** Free flight: a parabola, straight on, whatever the road does below. steer: -1 to 1, which hardly matters here. Falling short of the far edge of a jump ends in `fell`. */
  protected fly(dt: number, steer: number) {
    const p = this.world.path, l = Math.hypot(this.fx, this.fz), over0 = p.gap[p.index(this.progress)] === 1; if (l > 1e-6) { this.fx *= this.v / l; this.fz *= this.v / l; } // a knock may have changed it
    if (this.isPlayer) this.veer(steer * WAFT * dt);
    else { const over = this.outlook(), side = Math.sign(land.d); if (over > 0) this.veer(-side * Math.min(2 * over / land.t ** 2, 14) / Math.max(8, this.v) * dt); } // knocked off course in the air: the driver leans back in
    p.frame(this.progress, f0); const x = f0.pos.x + f0.right.x * this.lateral + this.fx * dt, z = f0.pos.z + f0.right.z * this.lateral + this.fz * dt;
    for (let k = 0; k < 4; k++) { // which place on the road that is
      if (k) p.frame(this.progress, f0); const { tan: t, right: r } = f0, dx = x - f0.pos.x, dz = z - f0.pos.z, det = t.x * r.z - t.z * r.x; if (Math.abs(det) < .2) break;
      this.lateral = (t.x * dz - t.z * dx) / det; this.progress += clamp((dx * r.z - dz * r.x) / det / Math.max(.35, 1 - f0.k * this.lateral), -3, 3);
    }
    this.y += this.vy * dt - GRAVITY / 2 * dt * dt; this.vy -= GRAVITY * dt; this.airTime += dt; const was = this.alt, i = p.index(this.progress); this.alt = this.y - this.bed(); this.seen(f0.tan);
    this.tip += (Math.atan2(this.vy, Math.max(6, this.v)) * .55 - this.tip) * damp(2.6, dt); this.bank -= this.bank * damp(1.5, dt); // the nose follows the flight, but lazily, so the back wheels come down first or all of them at once
    if (this.isPlayer && Math.abs(this.lateral) > p.hw[i] + .3) return; // no road below: what it comes down on there is not decided here
    if (p.gap[i]) { if (this.alt < -(this.isPlayer ? MISSED : LOST) || this.y < p.base[i]) this.fell(); return; }
    if (this.alt > (this.airTime < .1 && !over0 ? -.04 : 0) && !(p.loop[i] && f0.tan.y > .8)) return; // the road is made of short straight pieces: brushing one on the way up is no landing
    if (over0 && this.alt < -CLIMB) { this.fell(); return; } // into the edge
    // What goes into the road is gone, what goes along it stays.
    const late = was > 0 && !over0 ? 1 - was / (was - this.alt) : 0, { tan: t, up: u, right: r } = f0; vel.set(this.fx, this.vy + GRAVITY * dt * late, this.fz); this.impact = Math.max(0, -vel.dot(u)); vel.addScaledVector(u, this.impact); this.landings++;
    this.fore = vel.dot(t); this.across = vel.dot(r); this.v = Math.hypot(this.fore, this.across); this.settle = clamp(this.tip - Math.asin(clamp(t.y, -1, 1)), -.5, .5); this.rock = clamp(this.bank - banked(t, r), -.5, .5); this.sag = over0 ? Math.min(0, this.alt) : 0; this.flying = false; this.alt = this.vy = 0;
  }
  /** It fell short of the far side of a jump. */
  protected abstract fell(): void;
  /** Way back to before the run-up of the jump it is in. */
  protected before() { const p = this.world.path, s = p.wrap(this.progress), j = this.lim.jumps.reduce((a, b) => Math.abs(p.delta(b.b * p.ds, s)) < Math.abs(p.delta(a.b * p.ds, s)) ? b : a); return p.delta(s, j.back); }
  /** Turns it the way it stands: on the road, or in the air, where the road below has no say. */
  protected stance(dt: number, yaw: number, roll: number) {
    const { tan: t, up: u, right: r } = f; let nose = this.settle, over = this.rock;
    if (this.flying) { nose = this.tip; over = this.bank; t.setY(0).normalize(); u.set(0, 1, 0); r.copy(t).cross(u); } else { this.settle -= nose * damp(13, dt); this.rock -= over * damp(13, dt); this.sag -= this.sag * damp(12, dt); }
    // Nose up first, then over to a side, as a leaning road does it: the other way round it would also turn the nose aside.
    if (nose) { const c = Math.cos(nose), s = Math.sin(nose); away.copy(t); t.multiplyScalar(c).addScaledVector(u, s); u.multiplyScalar(c).addScaledVector(away, -s); }
    if (over) { const c = Math.cos(over), s = Math.sin(over); away.copy(r); r.multiplyScalar(c).addScaledVector(u, -s); u.multiplyScalar(c).addScaledVector(away, s); }
    this.orient(t, u, r, yaw, roll);
  }
  /** What the motor gives at speed v, in units per second per second, if v runs out at `cap`. push: 0 to 1, how much a boost adds. */
  protected motor(cap: number, push = 0) { return this.tune.accel * (1 + 1.1 * push) * (1.12 - this.v / (cap * 1.02)) * 1.35; }
  /** What a launcher in the road, or the hold of a loop, does for one that is too slow. spare: so much more of v squared all the way round, for a loop that is wider than it is high. */
  protected launch(dt: number, spare = 0) {
    const p = this.world.path, i = p.index(this.progress), k = this.lim.lead[i], hold = this.lim.hold[i] && Math.sqrt(this.lim.hold[i] ** 2 + spare); if (hold) { if (this.v < hold) this.v = Math.min(hold, this.v + 95 * dt); return; }
    if (!k) return; const { b, v } = this.lim.launchers[k - 1]; if (this.v >= v) return;
    const left = Math.max(.3, p.delta(p.wrap(this.progress), b * p.ds)); this.v = Math.min(v, this.v + Math.min(260, (v * v - this.v * this.v) / (2 * left) + GRAVITY * Math.max(0, p.tan[i].y)) * dt);
  }
  /** How fast it may go to a side, at most, so near a jump that it could no longer turn back: Infinity elsewhere. */
  protected strait(side: number) {
    const p = this.world.path, k = this.lim.lead[p.index(this.progress)], j = k ? this.lim.launchers[k - 1].jump : undefined; if (!j) return Infinity;
    const left = p.delta(p.wrap(this.progress), j.b * p.ds) / Math.max(20, this.v); return Math.max(.5, (p.hw[j.b] - this.takes.lip - .4 - this.lateral * side) / left);
  }
  /** Number of the spill under the wheels, or -1. */
  protected spill() {
    const p = this.world.path, s = p.wrap(this.progress); if (this.flying) return -1;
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
      const size = sizeOf(this), [nose, tail] = size, fwd = tmp.set(0, 0, -1).applyQuaternion(this.quat), ahead = -dx * fwd.x - dz * fwd.z, beside = dx * fwd.z - dz * fwd.x, half = size[2] + (this.spec.kind === 'bike' ? Math.max(0, Math.sin(this.lean) * Math.sign(beside)) * leans(this)[3] * .8 : 0), gap = Math.hypot(ahead - clamp(ahead, -tail, nose), beside - clamp(beside, -half, half));
      const d2 = dx * dx + dz * dz, big = Math.max(rad + this.takes.fat, Math.sqrt(d2) + rad - gap);
      if (d2 > big * big || this.pos.y > q.y + m.list[j].h || this.pos.y + 1.1 < q.y) continue;
      const i = p.index(this.progress), r = p.right[i], t = p.tan[i], d = Math.sqrt(d2) + 1e-4, nx = dx / d, nz = dz / d, side = nx * r.x + nz * r.z, on = this.onward, along = (nx * t.x + nz * t.z) * (on < 0 ? -1 : 1), u = m.vel[j];
      const aside = ox * r.x + oz * r.z, wide = rad + long * Math.abs(m.dir[j].x * r.x + m.dir[j].z * r.z), mid = this.lateral - aside, er = this.isPlayer ? this.lim.reach[1][i] : p.hw[i] - this.takes.keep, el = this.isPlayer ? this.lim.reach[0][i] : er, right = er - (mid + wide + half), left = el + (mid - wide - half); // space left on either side of it; the player may be pushed onto the shoulder
      if (!this.way) { // picks a side once, and sticks to it: behind something that walks across, rather than along in front of it
        const past = aside - (u.x * r.x + u.z * r.z) * .25; this.way = Math.abs(past) > .3 ? Math.sign(past) : right > left ? 1 : -1;
      }
      // Room is what will be left once it is past: in front of a ball that rolls to the edge there is none, so it waits and goes round behind.
      const goes = (u.x * r.x + u.z * r.z) * clamp((rad + tail - along * d) / Math.max(8, this.v), 0, 1.5), there = this.way > 0 ? right - goes : left + goes, other = this.way > 0 ? left + goes : right - goes;
      if (there < 0 && other > .3 && Math.abs(side) < .6) { this.way = -this.way; if (along < 0) this.v = Math.min(this.v, 9); }
      const way = Math.abs(side) > .6 ? Math.sign(side) : this.way, need = long && Math.abs(side) < .6 ? wide + half - way * aside : big - d;
      const closing = (u.x - t.x * this.v * on - r.x * this.slide) * nx + (u.z - t.z * this.v * on - r.z * this.slide) * nz; touch = true;
      if (!this.hitWait && closing > 3) { hard = clamp(closing / 34, .2, 1); if (along < -.25) this.v *= 1 + along * .45 * hard; this.hitWait = .7; }
      // Head-on it is the speed that goes, at once, rather than the car that is flung aside.
      if (along < -.35) { const deep = d < big - .05; this.v = Math.max(Math.min(this.v, deep ? 6 : 13), this.v - (deep ? 1300 : 90) * dt); } else if (along > .5) this.v = Math.max(this.v, Math.min(this.v + 45 * dt, 30, u.x * t.x + u.z * t.z));
      const was = this.lateral, to = was + way * Math.min(need + .05, 15 * dt); this.lateral = Math.abs(to) > (to > 0 ? er : el) && Math.abs(to) > Math.abs(this.lateral) ? this.lateral : to; this.shoved(way * (hard ? 4 + 6 * hard : 5));
      if (this.isPlayer) continue; // a rival stops short of it, and slips off its end when there is no room beside it
      if (along < -.35 && big - d > .3) this.v = Math.min(this.v, Math.max(2, u.x * t.x + u.z * t.z)); else if (this.lateral !== was) continue;
      const by = Math.min(big - d, 18 * dt) * (Math.abs(along) > .35 ? along : along < 0 ? -.6 : .6); this.progress += by; this.pos.addScaledVector(t, by);
    }
    if (!touch) this.way = 0; this.contact = touch ? this.contact + dt : Math.max(0, this.contact - dt); if (this.contact > (this.isPlayer ? .9 : 2)) { this.ghost = 1; this.contact = 0; } // pinned: let it through
    return hard;
  }
  /** How much of its speed goes along the road: 1 straight on, -1 the wrong way round. Rivals always go straight on. */
  get onward() { return 1; }
  /** Sideways speed picked up from a knock. */
  protected abstract shoved(v: number): void;
}

/** Glue on a rival: for how long, in seconds, and what share of its speed it leaves. How long after a power-up it gets no help to catch up again. When a knock is over: up to this share of its top speed, or after so long back on the road. */
const GLUED = 2.5, GLUEY = .5, SORE = 12, WELL = [.6, 1.5];
/** Cars close by, reused every frame. */
const NEAR = 8, nAt = new Float32Array(NEAR), nDs = new Float32Array(NEAR), nW = new Float32Array(NEAR), nBerth = new Float32Array(NEAR);

/** Computer driver: follows the path, holds a lane, gives way in traffic, goes single file where it is narrow, and steers round most of what it sees. */
export class AiCar extends Car {
  /** Beside the road, thrown there by a power-up, with something under its wheels. */ offRoad = false; /** Above 0 while it tumbles through the air or lies where it fell: the seconds since. Nothing may stand it on its wheels then. */ lost = 0; private thrown?: Thrown; private sore = 0; private well = 0;
  private limit: Float32Array; private want = 0; private jam = 0; private sharp: number; private wobble = 0; /** Which way the nose points, and how far it is turned into a bend. */ private aim = 0; private tuck = 0; /** 0 to 1: the more, the fewer mistakes, and the less it eases off when it leads. Set by makeField. */ keen = 0;
  constructor(spec: Spec, world: World, public skill: number, private lane: number) {
    super(spec, world, false);
    const p = world.path, n = p.n; this.sharp = clamp(.62 + (skill - .925) * 12, .35, .95);
    this.limit = new Float32Array(n);
    const grip = 3.15 + spec.handling * .05;
    for (let i = 0; i < n; i++) this.limit[i] = Math.min(this.tune.top * SURFACES[p.surface[i]].speed, grip / (Math.abs(p.k[i]) + 1e-4));
    // Sweep backwards twice so each braking zone starts early enough.
    for (let i = 2 * n - 1; i >= 0; i--) {
      const a = i % n, b = (a + 1) % n;
      this.limit[a] = Math.min(this.limit[a], Math.sqrt(this.limit[b] ** 2 + 2 * 38 * p.ds));
    }
  }
  protected shoved(v: number) { if (this.flying) this.swerve(v); else if (Math.abs(v) > Math.abs(this.slide) || v * this.slide < 0) this.slide = v; }
  /** `side`: away from whoever did it. One hit square from behind may go either way. */
  struck(kind: Woe['kind'], by: Racer) {
    if (this.woe || this.finish || this.isPlayer) return false; const d = this.lateral - by.lateral, square = Math.abs(d) < 1.3, side = Math.abs(d) > .25 ? Math.sign(d) : Math.sign(this.lateral) || 1; this.sore = SORE;
    if (kind === 'glue') this.woe = { kind, t: 0, side }; else (this.thrown ??= new Thrown(this)).start(side, square); return true;
  }
  protected fell() { this.progress += this.before(); this.flying = false; this.alt = this.vy = 0; this.v = 20; this.ghost = 1.5; }
  update(dt: number, time: number, _c: Controls, leader: number) {
    const p = this.world.path, i = p.index(this.progress);
    this.padTime = Math.max(0, this.padTime - dt); this.ghost = Math.max(0, this.ghost - dt); this.hitWait = Math.max(0, this.hitWait - dt); this.sore = Math.max(0, this.sore - dt); const { woe } = this;
    if (woe) { woe.t += dt; if (woe.kind === 'glue') { if (woe.t > GLUED) this.woe = undefined; } else if (this.thrown!.on) { if (this.thrown!.update(dt, time)) { this.steerView = 0; if (this.thrown!.on) this.well = 0; this.countLaps(time); return; } } else if (this.v > this.tune.top * WELL[0] || (this.well += dt) > WELL[1]) this.woe = undefined; }
    const ahead = p.k[p.index(this.progress + this.v * .45)], left = p.length * this.world.laps - this.progress;
    // Gentle rubber band keeps the pack in sight without ever teleporting. It lets go over the last lap, so the finish is earned.
    const band = 1 + clamp((leader - this.progress) / 320, -.1 * (1 - this.keen * .5), this.sore ? 0 : .05) * clamp(left / p.length, .35, 1);
    let target = this.limit[i] * (this.skill + this.spurred(leader)) * band;
    this.boosting = this.padTime > 0;
    if (this.boosting) target = Math.max(target, this.tune.top * 1.16);
    const j = this.spill(), c = j < 0 ? undefined : PATCHES[p.patches[j].kind], over = c ? c.safe ? clamp((this.v - c.safe) / (this.tune.top - c.safe), 0, 1) : 1 : 0, loss = c ? Math.max(0, c.slip) * over : 0;
    this.slick += (loss - this.slick) * damp(loss > this.slick ? 10 : 3, dt); if (c) target *= 1 - c.drag * over; target *= 1 - this.slick * .14;
    if (this.finish) target *= .75; const stuck = this.woe?.kind === 'glue'; if (stuck) target = Math.min(target, this.tune.top) * GLUEY;
    target = this.traffic(target, ahead, time);
    if (p.loop[i]) target = Math.max(target, this.lim.hold[i] * 1.05); // no giving way upside down: slower than this it would drop off
    const before = this.lateral;
    if (this.flying) { this.fly(dt, 0); this.slide = this.across; }
    else {
      // Pulls no harder than the player's motor does, so hills cost it as much; downhill it lets it run, unless a bend comes.
      const steep = p.tan[i].y; if (steep < 0 && this.limit[i] > this.tune.top * .97) target *= 1 + Math.min(.05, -steep * .15);
      this.v -= GRAVITY * steep * dt; this.v += clamp(target - this.v, -(p.loop[i] ? 13 : 40) * dt, clamp(this.motor(this.tune.top * (this.boosting ? 1.16 : 1), +this.boosting), 0, this.tune.accel * (this.boosting ? 2 : 1)) * dt); this.launch(dt);
      const edge = Math.max(.5, this.lim.soon[i] - this.takes.edge); // the nose gets to a narrow place before its middle does
      this.lateral += this.weave(dt, p.k[i]) * dt; if (Math.abs(this.lateral) > edge) this.lateral += clamp(Math.sign(this.lateral) * edge - this.lateral, -14 * dt, 14 * dt);
      const s0 = p.wrap(this.progress), ds = this.v * dt / Math.max(.4, 1 - p.k[i] * this.lateral);
      this.progress += ds; this.lip(this.v, this.slide); if (!this.spring(s0, ds, this.v, this.slide)) this.crest(this.v, this.slide);
      if (!this.flying) this.checkPads(s0, s0 + this.v * dt, this.lateral);
    }
    this.airborne = this.flying;
    p.frame(this.progress, f);
    this.pos.copy(f.pos).addScaledVector(f.right, this.lateral); this.pos.y = this.flying ? this.y : this.pos.y + this.sag;
    this.wobble += dt * 11; const yaw = Math.atan2(clamp((this.lateral - before) / Math.max(dt, 1e-4), -14, 14), Math.max(16, this.v)); this.aim += (yaw - this.aim) * damp(this.flying ? 30 : 11, dt); // a shove moves the whole car, and the nose only comes round after it
    if (!this.flying) this.tuck += (clamp(f.k * 3.2, -.22, .22) - this.tuck) * damp(30, dt);
    this.stance(dt, this.aim + this.tuck + Math.sin(this.wobble) * (this.slick * .35 + (stuck && !this.flying ? .09 : 0)), this.roll(dt, p.k[i]));
    this.steerView = clamp(f.k * 14, -1, 1);
    this.knocked(dt, time); this.countLaps(time);
  }

  /** How far it leans over on purpose. */
  protected roll(_dt: number, _k: number) { return 0; }
  /** Distance to another car along the road, positive when it is in front. */
  private gapTo(o: Racer) { const p = this.world.path; return p.delta(p.wrap(this.progress), p.wrap(o.progress)); }

  /** Picks the freest line near its own lane, and eases off when a car is in the way. Returns the speed to aim for. */
  private traffic(target: number, bend: number, time: number) {
    const i = this.world.path.index(this.progress), T = this.takes, room = Math.max(.3, this.lim.soon[i] - T.room), file = this.lim.later[i] < T.file; // no room for two here or just ahead
    const home = file ? clamp(this.lane, -.4, .4) : clamp(this.lane + clamp(bend * 25, -1, 1), -room, room); let n = 0;
    look(this.world, this.progress, this.v, time, Math.min(.95, this.sharp + this.keen * .15), this.lane, this.lap);
    if (!this.ghost) for (const o of this.pack) {
      if (o === this || o.ghost) continue;
      // The player gets extra room to come past from behind.
      const ds = this.gapTo(o), ahead = 12 + Math.max(0, target - o.v) * 1.6, behind = o.isPlayer && o.v > this.v - 1 ? 15 : 6;
      // Single file: whoever is a nose in front goes first, the other drops in behind. A car that has all but stopped is passed instead.
      if (file && o.v > 9 && ds < 16 && (ds > .4 || ds > -.4 && this.lane > o.lateral)) target = Math.min(target, Math.max(8, o.v + (ds - 6) * 1.6));
      if (file && o.v > 9 && Math.abs(ds) > 3.4) continue;
      const w = ds >= 0 ? 1 - ds / ahead : 1 + ds / behind; if (w <= 0) continue;
      if (n < NEAR) { nAt[n] = o.lateral + clamp(o.slide * .3, -3, 3); nDs[n] = ds; nW[n] = w; nBerth[n++] = o.isPlayer ? T.berth[0] : T.berth[1]; }
      if (o.isPlayer && Math.abs(ds) < 5 && Math.abs(o.lateral + o.slide * .3 - this.lateral) < T.aside) target = ds > -1 ? Math.min(target, Math.max(0, o.v - (Math.abs(o.lateral - this.lateral) < T.close ? 13 : 7))) : Math.max(target, Math.min(o.v + 4, this.tune.top * 1.08)); // no lingering side by side
      if (ds > 0 && Math.abs(o.lateral - this.lateral) < T.beside) target = Math.min(target, Math.max(0, o.v + (ds - 4.2) * 1.3));
    }
    let best = Infinity, pick = home;
    for (let k = -1; k < 11; k++) {
      const c = k < 0 ? home : lerp(-room, room, k / 10); let cost = Math.abs(c - home) * .5 + Math.abs(c - this.want) * .3 + toll(c, T.toll);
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
    const hold = 1 - this.slick;
    const quick = Math.min(9, 2 + this.v * .4); this.slide += clamp(clamp((this.want - this.lateral) * 3, -quick, quick) - this.slide, -45 * dt * hold, 45 * dt * hold) - k * this.v * this.v * .1 * this.slick * dt;
    for (const o of this.pack) if (o !== this && !o.ghost && Math.abs(this.gapTo(o)) < 3.4) { const d = o.lateral - this.lateral; if (Math.abs(d) < this.takes.beside && d * this.slide > 0) this.slide = 0; }
    const side = Math.sign(this.slide), most = this.strait(side); if (this.slide * side > most) this.slide = side * Math.max(most, this.slide * side - 90 * dt);
    return this.slide;
  }
}
const dtOf = (r: Racer, time: number) => clamp(time - r.now, 0, .1);

/** The same direction, as an angle from -pi to pi. */
const turned = (a: number) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));
/** Fastest in reverse. What a rolling one loses by itself, always and for each unit of its speed: from top speed it stands after 3.6 seconds. How steep a slope a standing one stays on, as the pull it resists. */
const REVERSE = 10, ROLL = [6, .25], STAND = 12;
/** What the tyres hold sideways, always and for each point of handling, and how much stronger than the bend it leads into a turn may be made. */
const HOLD = [104, 2.4], HELP = 1.28;
/** What a friend's power-up does to the player. glue: what share of the top speed it leaves, what share of a boost gets through, and how fast it takes the rest away. time: seconds a knock has the car in hand, `air` of them off the ground. slow: speed it is left with. daze: for so many seconds after that it only gets back to its full speed bit by bit, from a share `weak` of it. mid: what it tumbles about. rest: for so long nothing can hit it again. room: so much road it wants ahead of a loop or a jump; late: after waiting so long for that, as when it stands there, nothing comes of it. */
const WOE = { glue: .5, boost: .3, brake: 34, time: 1.3, air: .86, slow: 7, daze: 3, weak: .2, mid: .7, rest: 3, room: 12, late: 5 };
/** What helps to stay on the road. Nothing of it works for idle hands. ease: how far off the way the road goes the nose comes, in radians, before a held key turns it no further; near an edge less. meant: held longer than so many seconds past that way it is on purpose, and turns on as it likes. after: for so many seconds after the key is let go it settles along the road, `rate` a second, and takes `share` of a bend that way, if the nose is no further off than `within`. */
const AID = { ease: .38, meant: .6, after: .7, rate: 3, share: .6, within: .3, narrow: .7 };

/** Seconds of held drift for each stage, and what letting go is worth: seconds of free push, share of the boost tank. */
const STAGE = { at: [0, .45, 1, 1.7], push: [0, .4, .7, 1.05], fill: [0, .1, .2, .34] };

/**
 * Player car. It always lives in road space (distance, offset, heading), which is what makes loops and
 * banking work with no physics engine. What happens at the edge of the road and beyond it is in offroad.ts.
 *
 * Boost: the tank fills from clean drifts (three stages), slipstreaming, close passes and tidy landings, and empties while boosting.
 * Tank, pads and drift pushes all feed one `push`, so they blend instead of piling up, start with a kick and fade out softly.
 */
export class PlayerCar extends Car {
  h = 0; boost = .35; wrongWay = false; /** Beside the road, with ground under the wheels. */ offRoad = false;
  /** How far the gas is down, 0 to 1. */ throttle = 0; /** 0 to 1: how much the tyres slide because it is taking a bend too fast. */ skid = 0; /** 0 while it can be driven. Above 0 it is falling, or lost, and about to be put back on the road; seconds since that began. */ lost = 0;
  /** Drift stage reached so far, 0 to 3, and progress to the next one, 0 to 1. */ stage = 0; stageFill = 0;
  /** 0 to 1: how well the car sits in another one's slipstream. */ draft = 0;
  /** Counts up with every small reward, with the reason, for the screen to show. */ awards = 0; award: 'near' | 'clean' | 'draft' = 'near';
  /** Last spot on solid road. */ safe = 0;
  private slip = 0; private driftCharge = 0; private driftDir = 0; private counter = 0; protected steer = 0; private lat = 0;
  private push = 0; private turbo = 0; private kick = 0; private kickWait = 0; private burning = false; private burnFor = 0; private asked = false; private wasPad = false; private rushed = false;
  private scrape = 0; private rub = 0; protected pedal = 0; private clock = 0; /** Seconds spent facing the wrong way. */ private astray = 0;
  private told = -1; private toldWait = 0; private passes = new Float32Array(NEAR); private missWait = 0; private drafted = 0;
  /** How fast the nose comes round in the room, to the right, in radians a second. */ protected yaw = 0; /** Somebody is on the gas, or a boost pushes. */ private driven = false; /** Beside the road, or back on it a moment ago: so many seconds of a stronger pull are left, for as long as it is slow and the gas is down. */ private again = 0;
  /** 1 just after a landing or a knock, when the tyres have yet to bite. */ private loose = 0; /** How far the nose points off the way it flies. */ private skew = 0; /** Seconds a key has turned the nose further off the way the road goes, what is left of the settling after it was let go, 1 to 0, and which side it was. */ private past = 0; private calm = 0; private last = 0; /** Beside the road. */ readonly away: OffRoad = new OffRoad(this);
  /** What sets a bike apart. quick: how fast the steering follows the hand. slips, holds: how much a spill takes, and how fast the grip returns. tail: how far the back steps out in a drift. prize: seconds of push and share of the tank for a tidy landing. */
  protected feel = { quick: 1, slips: 1, holds: 1, tail: 1, prize: [.35, .08] };
  /** After a power-up: seconds until the next one can hit. */ private sore = 0; /** On its way through the air from a knock, and how it was going. */ private toss?: { t: number; v: number; v1: number; d0: number; d1: number; h: number }; /** How long a knock has been waiting for room. */ private held = 0; /** Seconds since a knock beside the road, where it is only spun round. */ private spun = 0;
  /** How the car would stand if it did not tumble: what the view goes by during a knock. */ private upright = new THREE.Quaternion(); get view() { return this.toss || this.spun ? this.upright : this.quat; }
  /** Seconds of a daze after a knock that are left. */ private daze = 0;
  /** What share of its speed it is left with by glue, or just after a knock. */ get glued() { return this.woe?.kind === 'glue' ? WOE.glue : this.daze ? lerp(1, WOE.weak, this.daze / WOE.daze) : 1; }
  get surface(): SurfaceKind { return this.away?.on ? this.away.kind : super.surface; }
  /** Laps are driven on the road: beside it only the place where it left counts. */ get reached() { return this.away?.on ? this.away.left : this.progress; }
  get onward() { return Math.cos(this.h); }
  protected shoved(v: number) { if (this.flying) this.swerve(v); else { if (Math.abs(v) > Math.abs(this.lat) || v * this.lat < 0) this.lat = v; this.loose = 1; } }

  update(dt: number, time: number, c: Controls) {
    const p = this.world.path, t = this.tune, i = p.index(this.progress), ground = SURFACES[this.surface];
    const loop = p.loop[i] === 1, air = this.flying; this.clock += dt;
    this.padTime = Math.max(0, this.padTime - dt); this.scrape = Math.max(0, this.scrape - dt); this.hitWait = Math.max(0, this.hitWait - dt); this.loose = Math.max(0, this.loose - dt * 3.5);
    this.ghost = Math.max(0, this.ghost - dt); this.turbo = Math.max(0, this.turbo - dt); this.kickWait = Math.max(0, this.kickWait - dt); this.missWait = Math.max(0, this.missWait - dt);
    this.rub = Math.max(0, this.rub - dt * 1.5);
    if (this.finish) c = { ...drive(this), boost: false, drift: false }; // the race is over: it drives on by itself
    this.sore = Math.max(0, this.sore - dt); if (this.woe && this.suffer(dt, time)) return; if (this.spun) c = noControls();
    // Quick off the mark, then builds; lets go at once. Small stick movements are finer still.
    const raw = clamp(c.steer || 0, -1, 1), ask = raw * (.6 + .4 * Math.abs(raw)), was = this.steer;
    this.steer += (ask - this.steer) * damp(ask * this.steer < 0 || Math.abs(ask) < Math.abs(this.steer) ? 19 : 11 * this.feel.quick, dt); if (!ask && Math.abs(this.steer) < .003) this.steer = 0;
    this.steerView = this.steer; this.pedal = c.brake ? Math.min(1, this.pedal + dt * 3.4) : 0;

    // Spills.
    const j = this.offRoad || loop ? -1 : this.spill(), q = j < 0 ? undefined : PATCHES[p.patches[j].kind], over = q ? q.safe ? clamp((Math.abs(this.v) - q.safe) / (t.top - q.safe), 0, 1) : 1 : 0;
    const loss = q ? Math.max(0, q.slip) * over * this.feel.slips : 0, saving = this.slick > .1 && this.steer * this.lat < -.2; // steering against the slide
    this.slick += (loss - this.slick) * damp(loss > this.slick ? 12 : saving ? 6 : 2.2 * this.feel.holds, dt); if (this.slick < .004) this.slick = 0;
    this.toldWait = Math.max(0, this.toldWait - dt); if (j < 0 && !this.toldWait) this.told = -1;
    if (q && j !== this.told && (q.drag > .3 ? this.v > 9 : over > .12)) { this.told = j; this.onEvent(q.shake ? 'rattle' : q.drag > .3 ? 'stick' : 'slip'); }
    if (q) this.toldWait = .8;
    const shake = q ? q.shake * over : 0;

    this.power(dt, c);
    if (this.away.on) { this.contact = 0; this.away.update(dt, time, c); this.again = 1.5; if (this.away.on) this.stray(dt, false); else this.pose(dt); if (this.spun) this.whirl(this.spun); this.company(dt); this.countLaps(time); return; }
    const drag = q ? q.drag * over * (this.boosting ? .5 : 1) : 0;
    const cap = t.top * ground.speed * (1 + (t.boostTop - 1) * this.push * (this.glued < 1 ? WOE.boost : 1) + .03 * this.draft) * (1 - drag) * lerp(1, .55, clamp((this.rub - .2) * 1.6, 0, 1)) * (this.finish ? .55 : 1) * this.glued, stuck = this.glued < 1;
    const held = loop && this.v > this.lim.hold[i] * .55; // going round a loop: neither brakes nor doubts stop it
    this.pedals(dt, held && c.brake ? { ...c, brake: false } : c, stuck && loop ? Math.max(cap, this.lim.hold[i] * 1.05) : cap, loop ? 0 : p.tan[i].y * this.onward, air, drag > .1 || stuck);
    if (!air) { if (loop) this.v -= p.tan[i].y * GRAVITY * this.onward * dt; if (loop ? held || this.driven && this.v > 0 : this.driven && !c.brake && this.v > 0 && this.onward > .6) this.launch(dt, 160); }

    this.drift(dt, c, air, p.k[i]);
    this.head(dt, loop, ground.grip, shake, (was + this.steer) / 2);
    this.sideways(dt);
    if (this.away.on) { this.away.update(0, time, c); this.company(dt); this.countLaps(time); return; } // it has just left the road
    this.stray(dt, loop);
    this.touchdown();
    this.pose(dt, shake); if (this.spun) this.whirl(this.spun);
    const hard = this.knocked(dt, time); if (hard) { this.drop(); this.missWait = 1; this.onEvent('hit'); }
    this.company(dt);
    this.countLaps(time);
  }

  /** Hit by a friend's power-up; in a race alone nobody has one, and rivals never do. Glue makes it crawl, a knock throws it over towards `side`. */
  struck(kind: Woe['kind'], by: Racer, side = 0) {
    if (by instanceof AiCar || this.woe || this.finish || this.lost || this.ghost || this.sore) return false; this.woe = { kind, t: 0, side: Math.sign(side) || Math.sign(this.lateral - by.lateral) || (this.lateral > 0 ? -1 : 1) };
    if (kind === 'knock') { this.rush = this.turbo = this.padTime = this.burnFor = this.kick = 0; this.burning = false; } return true;
  }
  private well() { this.woe = this.toss = undefined; this.spun = this.held = this.daze = 0; this.sore = WOE.rest; }
  /** True while a knock has the car in hand. In a loop, over a jump or in the air it waits for the end of that. */
  private suffer(dt: number, time: number) {
    const w = this.woe!, p = this.world.path; if (w.kind === 'glue') { if ((w.t += dt) > GLUED) this.well(); return false; }
    if (this.daze) { w.t += dt; if ((this.daze -= dt) <= 0) this.well(); return false; }
    if (this.lost) { this.spun = 0; return false; } if (this.toss) { this.thrown(dt, time); return true; }
    if (this.spun) { this.spun += dt; w.t = this.spun; this.v -= this.v * damp(2.2, dt); if (this.spun > WOE.time) { this.ghost = .8; this.spun = 0; this.daze = WOE.daze; } return false; }
    if ((this.held += dt) > WOE.late) { this.well(); return false; } if (this.flying) return false; if (this.away.on) { this.spun = dt; return false; }
    const along = this.v * Math.cos(this.h), far = Math.max(0, along) * .7 + WOE.room; for (let s = -2; s < far; s += p.ds) { const i = p.index(this.progress + s); if (p.loop[i] || p.gap[i]) return false; }
    this.drop(); this.toss = { t: 0, v: along, v1: clamp(along, 4, WOE.slow), d0: this.lateral, d1: 0, h: this.h }; this.drifting = this.slip = this.skid = this.slick = this.sag = this.settle = this.rock = this.yaw = 0; this.thrown(dt, time); return true;
  }
  /** Over its side and round through the air, down on the road near its edge, and sliding to a crawl with the nose the right way: nobody has to find the way back. */
  private thrown(dt: number, time: number) {
    const o = this.toss!, w = this.woe!, p = this.world.path; w.t = o.t += dt; const k = Math.min(1, o.t / WOE.time), e = k * k * (3 - 2 * k), up = Math.max(0, GRAVITY / 2 * o.t * (WOE.air - o.t)), was = this.lateral, air = this.flying;
    this.v = lerp(o.v, o.v1, 1 - (1 - k) ** 2.5); const i = p.index(this.progress), edge = Math.max(0, p.hw[i] - 1.7); o.d1 = clamp(o.d0 + w.side * 7, -edge, edge); this.progress += this.v * dt / Math.max(.35, 1 - p.k[i] * this.lateral);
    const g = Math.min(1, o.t / WOE.air); this.lateral = clamp(lerp(o.d0, o.d1, 1 - (1 - g) ** 2), -Math.max(edge, Math.abs(was)), Math.max(edge, Math.abs(was))); this.slide = (this.lateral - was) / Math.max(dt, 1e-4); this.h = o.h * (1 - e); this.lat = 0; this.safe = this.progress; this.ghost = Math.max(this.ghost, .25);
    this.throttle = this.push = this.steer = this.steerView = this.pedal = this.alt = this.vy = this.astray = this.rear = 0; this.boosting = this.wrongWay = this.hush = false; this.flying = this.airborne = up > 0; this.alt = up;
    if (air && !up) { this.impact = GRAVITY / 2 * WOE.air; this.landings++; this.onEvent('land'); }
    p.frame(this.progress, f); this.pos.copy(f.pos).addScaledVector(f.right, this.lateral); this.pos.y += up; this.y = this.pos.y; this.orient(f.tan, f.up, f.right, this.h, 0); this.whirl(o.t, false);
    if (k === 1) { this.h = this.slide = 0; this.ghost = .8; this.toss = undefined; this.daze = WOE.daze; } this.countLaps(time);
  }
  /** Turns the picture of it over and round, t seconds after the knock. hop: also lifts it, for one that is not really in the air. */
  private whirl(t: number, hop = true) {
    this.upright.copy(this.quat); const w = this.woe; if (!w) return; const k = clamp(t / WOE.time, 0, 1), g = clamp(t / WOE.air, 0, 1), up = tmp.set(0, 1, 0).applyQuaternion(this.quat); if (hop) this.pos.addScaledVector(up, Math.max(0, GRAVITY / 2 * t * (WOE.air - t)) * .6);
    this.pos.addScaledVector(up, WOE.mid); this.quat.multiply(tumble.setFromEuler(rolled.set(0, -w.side * Math.PI * 2 * (1 - (1 - k) ** 2), -w.side * Math.PI * 2 * g, 'YXZ'))); this.pos.addScaledVector(tmp.set(0, 1, 0).applyQuaternion(this.quat), -WOE.mid); this.lean = 0;
  }

  /** Everything the feet do, and it changes nothing but `v`: gas, brake, reverse, rolling out, and the hill it is on. cap: as fast as the motor takes it here. slope: how much the way it points climbs. held: something sticky holds it back. */
  protected pedals(dt: number, c: Controls, cap: number, slope: number, air = false, held = false) {
    const on = c.gas && !c.brake ? 1 : 0; this.throttle += (on - this.throttle) * damp(on ? 12 : 8, dt); if (!on && this.throttle < .02) this.throttle = 0;
    if (on) this.again = this.v > 30 ? 0 : Math.max(0, this.again - dt); const work = c.brake ? 0 : Math.max(this.throttle, +this.boosting); this.driven = work > .2; if (air) return;
    if (c.brake) this.v = this.v > .6 ? Math.max(0, this.v - lerp(18, 48, this.pedal) * (1 - .5 * this.slick) * dt) : Math.max(-REVERSE, this.v - 17 * dt); // a tap only lifts
    else if (this.v < 0 && work) this.v += 48 * work * dt;
    else if (this.v < cap) this.v = Math.min(this.v + this.motor(cap, this.push) * (this.again > 0 ? 1.7 : 1) * work * dt, cap);
    else this.v = Math.max(cap, this.v - (held ? 34 : 13 * Math.min(1, (this.v / cap - 1) / .03)) * dt); // a little too fast hardly brakes it, so it runs on downhill
    this.v -= slope * GRAVITY * dt;
    // Nobody on the gas: it rolls out, and what stands stays standing, unless it is really steep.
    const fast = Math.abs(this.v), roll = c.brake ? 0 : (fast < 1.2 ? STAND : ROLL[0] + ROLL[1] * fast) * (1 - work) * dt; this.v = fast <= roll ? 0 : this.v - Math.sign(this.v) * roll;
    const kick = this.kick * damp(14, dt); this.kick -= kick; if (!c.brake) this.v += kick;
  }

  private stray(dt: number, loop: boolean) { this.astray = this.onward < -.25 && this.v > 3 && !loop && !this.lost ? this.astray + dt : 0; this.wrongWay = this.astray > .5; }

  private give(why: PlayerCar['award'], fill: number) { this.boost = Math.min(1, this.boost + fill); this.award = why; this.awards++; }
  /** Loses the drift with nothing to show for it. */
  private drop() { this.driftDir = this.driftCharge = this.stage = this.stageFill = this.counter = 0; }

  /** Works out this.push, the one number behind every kind of boost. */
  private power(dt: number, c: Controls) {
    const t = this.tune;
    if (!c.boost && this.burnFor <= 0 || this.boost <= 0 || this.offRoad) this.burning = false;
    if (c.boost && !this.burning && !this.offRoad && this.boost > (this.asked ? .25 : .08)) { // held down since the tank ran dry: wait for a worthwhile refill
      this.burning = true; this.burnFor = .3; this.boost -= .045; this.onEvent('boost'); this.jolt(3.6); // lighting it costs a little, so tapping is no trick
    }
    this.asked = c.boost; this.burnFor = Math.max(0, this.burnFor - dt);
    const pad = this.padTime > 0; if (pad && !this.wasPad) this.jolt(3.6); this.wasPad = pad;
    const rush = this.rush > 0; if (rush && !this.rushed) this.jolt(3.6); this.rushed = rush; // a turbo works like the tank, but takes nothing from it
    this.boosting = this.burning || pad || rush || this.turbo > 0;
    const n = +this.burning + +pad + +rush + +(this.turbo > 0), want = n ? (this.burning || pad || rush ? 1 : .75) + (n > 1 ? .2 : 0) : 0, bite = 1 - .7 * clamp((this.skid - .3) * 2, 0, 1); // two at once add a fifth, not double; sliding wheels pass little of it on
    this.push += (want * bite - this.push) * damp(want * bite > this.push ? 11 : this.boosting ? 4 : 1.7, dt); if (this.push < .002) this.push = 0;
    if (this.burning) this.boost = Math.max(0, this.boost - t.boostDrain * dt); else this.boost = Math.min(1, this.boost + .015 * dt);
  }
  /** The shove in the back at the start of a boost. Not again for a moment, so tapping gains nothing. */
  protected jolt(v: number) { if (!this.kickWait) { this.kick = v; this.kickWait = .9; } }

  /** Drift: more turn, some slide, and it earns boost. Steer in to tighten, against it to open the line; let go, or hold against it, to leave. */
  private drift(dt: number, c: Controls, air: boolean, k: number) {
    const hold = c.drift && this.v > 14;
    if (hold && !air && !this.driftDir && Math.abs(this.steer) > .2) this.driftDir = Math.sign(this.steer);
    if (this.driftDir) {
      const into = this.steer * this.driftDir; this.counter = into < -.5 ? this.counter + dt : 0;
      if (!hold || this.counter > .22) {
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
    this.slip += (this.drifting * this.feel.tail * lerp(.42, .3, clamp(-this.steer * this.driftDir, 0, 1)) + clamp(this.lat * .09, -.38, .38) * this.slick + Math.sign(this.yaw) * this.skid * .17 * +!this.driftDir - this.slip) * damp(7, dt); // on a spill the tail steps out, and a little in a bend taken too fast
  }

  /** How hard the tyres hold, as sideways pull in units per second per second: what they can turn at speed v is this over v. */
  get hold() { return (HOLD[0] + HOLD[1] * this.tune.grip) * Math.sqrt(SURFACES[this.surface].grip) * (this.driftDir ? 1.28 : 1) * (1 - .25 * this.slick); }
  /** The sharpest bend that way on the next few lengths, as seen from the seat: a hand that turns in early means that one. */
  private bend(side: number) {
    const p = this.world.path, on = this.onward; if (this.offRoad || Math.abs(on) < .3) return 0; let most = 0;
    for (let t = 0; t < 4; t++) { const k = p.k[p.index(this.progress + this.v * on * t * .07)]; most = Math.max(most, side * Math.sign(on) * k / Math.max(.5, 1 - k * this.lateral)); } return most;
  }
  /** How fast a wheel turned to `side` turns it, all the way or by a share of `hand`, in radians a second. A turn the player makes themselves is made strong enough for the bend it leads into, and no stronger once the nose is well inside it. Not more than the tyres hold. */
  lock(side: number, hand = 1) {
    const v = Math.abs(this.v), calm = clamp(v / 10, 0, 1) * (1.42 - Math.min(v, this.tune.top) * .0195), off = turned(this.h - (this.onward < 0 ? Math.PI : 0)) * side, inside = clamp(off / .4, 0, 1);
    const p = this.world.path, wide = clamp(-this.lateral * side * Math.sign(this.onward) / p.widthAt(this.progress), 0, 1); // whoever turned in late and is out wide has a little more in hand
    return Math.max(this.tune.turn * calm * (1 + .3 * this.pedal + 1.8 * clamp(-off / .3, 0, 1)) * hand, // back towards the way the road goes is quicker than away from it
       v * this.bend(side) * lerp(HELP + .2 * wide, .9 + .35 * wide, inside) * Math.min(1, hand * 1.4));
  }

  /** Heading, relative to the road. It is the player's alone: only a hand on the wheel turns it, and what aid() adds to that, except inside a loop and on the last bit of a launcher, where the toy grips the wheels. */
  private head(dt: number, loop: boolean, grip: number, shake: number, hand: number) {
    const p = this.world.path; p.frame(this.progress, f); if (this.flying) { this.yaw = 0; this.skid -= this.skid * damp(6, dt); return; }
    const back = this.v < 0 ? -1 : 1, side = Math.sign(hand), v = Math.abs(this.v); let turn = side * this.lock(side, Math.abs(hand)) * back;
    if (this.driftDir) { // round and round by itself, tighter with the wheel turned in, wider with it turned out; the further round the nose is, the heavier, so it slides instead of spinning
      const into = hand * this.driftDir, lock = this.lock(this.driftDir); turn = this.driftDir * lock * (into > 0 ? .55 + .72 * into : .55 + .75 * into); if (turn * this.h > 0) turn *= clamp(1 - (Math.abs(this.h) - .45) / .8, .25, 1);
    }
    turn *= hand * this.lat < 0 ? 1 : 1 - .35 * this.slick; // on a spill the front washes out; steering against the slide still bites
    if (!loop && !this.driftDir) turn = this.aid(dt, turn, hand);
    // Too fast for the bend: the tyres slide, it runs wide and loses speed until they hold again.
    const most = this.hold / Math.max(8, v), over = loop ? 0 : clamp((Math.abs(turn) / most - 1.1) * 2.5, 0, 1); this.skid += (over - this.skid) * damp(over > this.skid ? 9 : 6, dt); if (this.skid < .004) this.skid = 0;
    turn = clamp(turn, -most, most) * (1 - .1 * this.skid); if (!loop) this.v -= Math.sign(this.v) * Math.min(v, this.skid * this.tune.scrub * 8 * dt);
    if (loop) { turn *= .35; const on = this.onward < 0 ? Math.PI : 0, off = turned(this.h - on), to = clamp(this.lateral * (on ? .05 : -.05), -.2, .2); this.h += (to - off) * damp(4.5, dt); }
    this.yaw = turn; this.h += turn * dt + (Math.sin(this.clock * 7) * this.slick * Math.min(1, v / 20) + Math.sin(this.clock * 41) * 1.6 * shake) * dt; // the tail wanders, crumbs jiggle
    const k = this.lim.lead[p.index(this.progress)], left = k ? p.delta(p.wrap(this.progress), this.lim.launchers[k - 1].b * p.ds) : 99; if (left < 7 && this.driven && this.v > 8 && Math.abs(this.h) < .7) this.h -= this.h * damp(9, dt);
    this.h = turned(this.h);
  }

  /** Takes the sting out of a key held a little too long or let go a little too soon. It works on what the player does, and for a moment after; whoever does nothing in a bend still runs straight on. */
  private aid(dt: number, turn: number, hand: number) {
    const p = this.world.path, on = this.onward < 0 ? Math.PI : 0, off = turned(this.h - on), much = Math.abs(hand); if (this.v < 4 || Math.abs(off) > 1) { this.calm = this.past = 0; return turn; }
    const k = p.k[p.index(this.progress)], road = this.v * Math.cos(this.h) * k / Math.max(.5, 1 - k * this.lateral), away = hand * off > 0; // how fast the road itself turns under it
    if (much > .15) { this.calm = 1; this.last = Math.sign(hand); this.past = away ? this.past + dt : 0; } else { this.calm = Math.max(0, this.calm - dt / AID.after); this.past = Math.max(0, this.past - dt * 3); }
    if (much > .15 && away && (turn - road) * off > 0) {
      const edge = clamp((this.lateral * Math.sign(hand) * (on ? -1 : 1) - p.widthAt(this.progress)) / 2 + 1, 0, 1), ease = clamp(Math.abs(off) / AID.ease / (1 - AID.narrow * edge), 0, 1);
      turn = road + (turn - road) * (1 - ease * (1 - clamp((this.past - AID.meant) / .4, 0, 1)));
    }
    return turn + (road * AID.share * +(this.last * road > 0) - off * AID.rate) * Math.min(1, this.calm * 1.5) * (1 - clamp(much / .3, 0, 1)) * (1 - clamp((Math.abs(off) - AID.within) / .15, 0, 1));
  }

  /** Moves the car, on the ground or in the air, and hands it over where the road ends. */
  private sideways(dt: number) {
    const p = this.world.path, was = this.lateral;
    if (this.flying) {
      this.fly(dt, this.steer); if (!this.flying && this.airTime === 0) return; // put back after a fall
      this.h = turned(Math.atan2(this.across, this.fore) + this.skew); this.lat = this.across;
      if (!this.flying) { this.loose = 1; this.v *= Math.cos(this.skew); } // what is left of its speed is what the wheels roll along with
      else if (this.away.air(dt)) return; // out there the road, tipped in a bend, says nothing about where the ground is
      this.slide = (this.lateral - was) / Math.max(dt, 1e-4); return;
    }
    const s0 = p.wrap(this.progress), along = this.v * Math.cos(this.h), ds = along / Math.max(.35, 1 - f.k * this.lateral) * dt; let move = this.v * Math.sin(this.h) - this.drifting * this.v * .085 / SURFACES[this.surface].grip;
    // With grip the car goes where it points. Without, it keeps going where it was going, and a bend carries it outwards.
    if (this.slick || this.loose) {
      const counter = this.steer * this.lat < -.2 ? 2.2 : 1;
      this.lat += (move - this.lat) * damp(Math.min(lerp(30, 5, Math.sqrt(this.slick)) * counter, lerp(30, 7, this.loose)), dt); this.lat = clamp(this.lat - f.k * along * along * dt, -16, 16); move = this.lat;
    } else this.lat = move;
    this.progress += ds; p.frame(this.progress, f0); this.h = turned(this.h - Math.atan2(f0.tan.dot(f.right), f0.tan.dot(f.tan))); // the road bends away under it, the nose stays where it is
    this.over(along, move); if (this.spring(s0, ds, along, move)) { this.airborne = true; this.hush = false; this.onEvent('hop'); } else this.crest(along, move);
    if (this.flying) { this.skew = turned(this.h - Math.atan2(this.across, this.fore)); this.lateral += this.across * dt; this.slide = this.across; return; }
    if (ds > 0) this.checkPads(s0, s0 + ds, this.lateral);
    this.lateral += move * dt; this.away.edge(dt, move); if (this.away.on) return;
    this.slide = (this.lateral - was) / Math.max(dt, 1e-4);
  }
  /** Rolled over the edge of a jump, forwards at the lip or the wrong way at its far side: from there it flies, only as fast as it was going. */
  private over(along: number, across: number) {
    const p = this.world.path; if (this.flying || !p.gap[p.index(this.progress)]) return; if (along >= 0) { this.lip(along, across); return; }
    const s = p.wrap(this.progress), j = this.lim.jumps.reduce((a, b) => p.wrap(b.b * p.ds - s) < p.wrap(a.b * p.ds - s) ? b : a); this.hush = false; this.leave(along, across); this.y = p.pos[j.b].y + p.right[j.b].y * this.lateral; this.alt = this.y - this.bed();
  }

  /** Leaving the ground and coming back to it. Down straight and tidy is worth a little push. */
  private touchdown() {
    const air = this.flying; if (!air) this.safe = this.progress;
    if (air === this.airborne) return; this.airborne = air;
    if (air) { if (!this.hush) this.onEvent('jump'); return; }
    if (!this.hush || this.airTime > .4) this.onEvent('land'); const real = !this.hush; this.hush = false; if (real && Math.abs(this.h) < .22 && this.airTime > .35 && !this.finish) { this.turbo = Math.max(this.turbo, this.feel.prize[0]); this.give('clean', this.feel.prize[1]); } this.airTime = 0;
  }

  /** What other cars and moving things are good for: slipstream behind them, and a little boost for a close pass. */
  private company(dt: number) {
    const p = this.world.path, s = p.wrap(this.progress); let tow = 0;
    for (let k = 0; k < this.pack.length && k < NEAR; k++) {
      const o = this.pack[k]; if (o === this) continue; const ds = p.delta(s, p.wrap(o.progress)), dl = Math.abs(o.lateral - this.lateral), was = this.passes[k]; this.passes[k] = ds;
      if (ds > 3 && ds < 18 && dl < this.takes.tow && this.v > 20) tow = 1;
      if (dl < this.takes.touch && Math.abs(ds) < 3) this.missWait = Math.max(this.missWait, .6); // touching is not a near miss
      else if (was > 0 && ds <= 0 && was - ds < 4 && dl < this.takes.near && this.v - o.v > 5 && !this.missWait && !this.finish) { this.missWait = 1.5; this.give('near', .08); }
    }
    this.draft += (tow - this.draft) * damp(tow ? 2.2 : 4, dt); if (this.draft < .004) this.draft = 0;
    if (tow && !this.finish) { this.boost = Math.min(1, this.boost + .08 * this.draft * dt); this.drafted += dt; if (this.drafted > 1.2) { this.drafted = -9; this.give('draft', .04); } } else if (this.draft < .1) this.drafted = 0;
    const m = this.movers; if (this.v > 22 && !this.missWait && !this.finish && !this.flying) for (let k = 0; k < m.list.length; k++) {
      const q = m.at[k], i = p.index(s), dx = q.x - this.pos.x, dz = q.z - this.pos.z, r = m.list[k].r + this.takes.fat; if (Math.abs(q.y - this.pos.y) > 3 || dx * dx + dz * dz > (r + 1.3) ** 2) continue;
      if (Math.abs(dx * p.tan[i].x + dz * p.tan[i].z) < .8) { this.missWait = 1.5; this.give('near', .1); }
    }
  }

  private pose(dt: number, shake = 0) {
    const p = this.world.path; p.frame(this.progress, f);
    this.pos.copy(f.pos).addScaledVector(f.right, this.lateral); if (this.flying) this.pos.y = this.y; else this.pos.y += this.sag;
    this.pos.y += Math.abs(Math.sin(this.clock * 47)) * .09 * shake;
    this.stance(dt, this.h + this.slip + Math.sin(this.clock * 9) * .16 * this.slick, this.roll(dt) + Math.sin(this.clock * 53) * .03 * shake);
  }

  /** How far it leans over on purpose. Cars only sway a little on their springs. */
  protected roll(_dt: number) { return this.steer * -.05; }

  protected fell() { this.away.fell(); }
  /** Back on the middle of the road where it left it, standing, and pointing the right way. The picture cuts there at once. */
  respawn() {
    if (this.woe) this.well();
    this.progress = this.safe = this.away.place(); this.v = this.lateral = this.h = this.slip = this.slide = this.lat = this.alt = this.vy = this.slick = this.kick = this.rub = this.contact = this.loose = this.skew = this.sag = this.settle = this.rock = this.airTime = 0;
    this.lost = this.skid = this.yaw = this.throttle = this.push = this.turbo = this.astray = this.padTime = 0; this.offRoad = this.airborne = this.flying = this.wrongWay = this.burning = this.boosting = false; this.drop(); this.drifting = 0; this.ghost = 1.5; this.again = this.progress > 40 ? 1.5 : 0; // no trick for the start
    this.pose(0); this.onEvent('respawn');
  }
}

const fa = V(), fb = V(), ra = V(), rb = V(), off = V(), out = V();
/** The same for bikes, as leaning blocks: how far apart along the road they have to be moved. The three axes of each, its middle and its half sizes. */
const block3 = () => ({ ax: [V(), V(), V()], mid: V(), half: [0, 0, 0] }), A3 = block3(), B3 = block3(), axis = V();
function stood(r: Racer, o: typeof A3) {
  const [nose, tail, half, high] = leans(r); o.ax[0].set(1, 0, 0).applyQuaternion(r.quat); o.ax[1].set(0, 1, 0).applyQuaternion(r.quat); o.ax[2].set(0, 0, -1).applyQuaternion(r.quat);
  o.half[0] = half; o.half[1] = high / 2 - .1; o.half[2] = (nose + tail) / 2; o.mid.copy(r.pos).addScaledVector(o.ax[1], high / 2 + .1).addScaledVector(o.ax[2], (nose - tail) / 2);
}
function clashBikes(a: Racer, b: Racer) {
  stood(a, A3); stood(b, B3); off.subVectors(A3.mid, B3.mid); const flat = a.world.path.up[a.world.path.index(a.progress)]; let least = Infinity;
  for (let i = 0; i < 15; i++) {
    if (i < 3) axis.copy(A3.ax[i]); else if (i < 6) axis.copy(B3.ax[i - 3]); else { axis.crossVectors(A3.ax[Math.floor((i - 6) / 3)], B3.ax[(i - 6) % 3]); if (axis.lengthSq() < 1e-4) continue; axis.normalize(); }
    let reach = 0; for (let k = 0; k < 3; k++) reach += A3.half[k] * Math.abs(A3.ax[k].dot(axis)) + B3.half[k] * Math.abs(B3.ax[k].dot(axis));
    const d = off.dot(axis), deep = reach - Math.abs(d); if (deep <= 0) return 0;
    axis.addScaledVector(flat, -axis.dot(flat)); const level = axis.length(); if (level > .3 && deep / level < least) { least = deep / level; out.copy(axis).multiplyScalar((d < 0 ? -1 : 1) / level); }
  }
  return least === Infinity ? 0 : least;
}
/** How deep two cars stand in each other, 0 if they are apart. `out` is then the shortest way out for a. */
export function clash(a: Racer, b: Racer) {
  if (a.spec.kind === 'bike') return clashBikes(a, b);
  const [an, at, aw] = sizeOf(a), [bn, bt, bw] = sizeOf(b), al = (an + at) / 2, bl = (bn + bt) / 2;
  fa.set(0, 0, -1).applyQuaternion(a.quat); fb.set(0, 0, -1).applyQuaternion(b.quat); ra.set(1, 0, 0).applyQuaternion(a.quat); rb.set(1, 0, 0).applyQuaternion(b.quat);
  off.subVectors(a.pos, b.pos).addScaledVector(fa, an - al).addScaledVector(fb, bl - bn); const cos = Math.abs(fa.dot(fb)), sin = Math.abs(fa.dot(rb)); let least = Infinity;
  const along = (n: THREE.Vector3, reach: number) => { const d = off.dot(n), deep = reach - Math.abs(d); if (deep < least) { least = deep; out.copy(n).multiplyScalar(d < 0 ? -1 : 1); } };
  along(ra, aw + bw * cos + bl * sin); along(rb, bw + aw * cos + al * sin); along(fa, al + bl * cos + bw * sin); along(fb, bl + al * cos + aw * sin);
  return Math.max(0, least);
}
/** 1, or -1 for a player who faces the wrong way, and the speed along the road that comes of it. */
const facing = (r: Racer) => r.isPlayer && (r as PlayerCar).onward < 0 ? -1 : 1, speed = (r: Racer) => r.v * facing(r);
/** How much further a ram reaches than the cars themselves, along the road and to the side: a close pass is as good as a touch. */
const RAM = [1.2, 1.2];
/** Is `r` close enough to knock `o` off the road? Then it does, and drives on as if nothing had been there. */
function rams(r: Racer, o: Racer) {
  if (!r.isPlayer || r.finish || o.ghost || o.woe || Math.abs(((r as Car).alt ?? 0) - ((o as Car).alt ?? 0)) > takes(r.spec.kind).tall + 1) return false; const [an, at, aw] = sizeOf(r), [bn, bt, bw] = sizeOf(o), p = r.world.path, ds = p.delta(p.wrap(r.progress), p.wrap(o.progress));
  if (ds > an + bt + RAM[0] || ds < -at - bn - RAM[0] || Math.abs(o.lateral - r.lateral) > aw + bw + RAM[1] || !o.struck('knock', r)) return false; r.ram = 0; r.onEvent('ram'); return true;
}
/** Keeps cars apart. The rival does nearly all of the moving, so that they never stand in each other and the player hardly feels it. onBump gets real knocks only, with a strength of 0 to 1. */
export function bumpCars(racers: Racer[], onBump: (strength: number) => void) {
  for (const r of racers) r.pack = racers;
  for (let i = 0; i < racers.length; i++) for (let j = i + 1; j < racers.length; j++) {
    const a = racers[i], b = racers[j], p = a.world.path;
    if (a.ram && rams(a, b) || b.ram && rams(b, a)) continue;
    if (a.ghost || b.ghost || Math.abs(((a as Car).alt ?? 0) - ((b as Car).alt ?? 0)) > takes(a.spec.kind).tall) continue; // one can fly over another
    const ds = p.delta(p.wrap(b.progress), p.wrap(a.progress)), dl = a.lateral - b.lateral;
    if (Math.abs(ds) > 4.5 || Math.abs(dl) > 4) continue;
    const deep = clash(a, b); if (!deep) continue;
    const k = p.index(a.progress), t = p.tan[k], r = p.right[k], on = out.dot(t), over = out.dot(r), nose = Math.abs(on) > Math.abs(over);
    const back = ds > 0 ? b : a, front = ds > 0 ? a : b, fresh = a.now - (a.knocks.get(b) ?? -9) > 1.2;
    // Nose to tail counts the speed difference, side by side counts how fast they came together.
    const knock = clamp(((nose ? speed(back) - speed(front) : (b.slide - a.slide) * Math.sign(dl)) - 5) / 13, 0, 1);
    const roomy = (a.lateral + b.lateral > 0) === a.isPlayer ? 1 : -1, dir = Math.abs(dl) > .2 ? Math.sign(dl) : roomy; // dead in line: the rival takes the wider side
    const { firm, rim } = takes(a.spec.kind), apart = Math.min(firm, deep * firm + 1.5) * a.step, most = 30 * a.step, edge = p.widthAt(a.progress) - rim; let left = apart;
    const move = (r: Racer, s: number, k: number) => { const was = r.lateral; if (was * s < edge) r.lateral = s * Math.min(edge, was * s + k); const by = r.lateral - was; r.pos.addScaledVector(p.right[p.index(r.progress)], by); left -= Math.abs(by); return Math.abs(by); }; // never off the road
    /** Puts a rival outside the other car: aside if that is the short way, or else forwards or back. */
    const part = (r: Racer, s: number, share: number) => {
      const aside = Math.min(most, Math.abs(over) * deep * share), got = move(r, s, Math.max(aside, apart * Math.min(.85, share))); // out of room at the side: drops back or gets ahead
      const slip = 15 * a.step, by = clamp((r === a ? on : -on) * deep * share + (r === front ? 1 : -1) * Math.max(0, aside - got), -slip, slip); r.progress += by; r.pos.addScaledVector(t, by);
    };
    const first = a.isPlayer ? b : a, second = first === a ? b : a, way = first === a ? dir : -dir;
    if (!nose) first.slide = way * clamp(second.slide * way, first.slide * way, 22); // carried along by the shove, or it would steer straight back into it
    part(first, way, second.isPlayer ? 1 : .5); if (second.isPlayer) move(second, -way, Math.max(0, left, first.lateral * way >= edge - 1e-6 ? Math.min(apart, deep - (apart - left)) : 0)); else part(second, -way, .5); // whatever the first has no room for, the second does; a rival held at the edge steers back in every step, so the player gives way to all of it
  // Nose into tail: both end up at the same speed and nothing is gained; the player's car is the heavier one, as it feels better that way. Side by side the one behind lifts off.
    let v0 = speed(back), v1 = speed(front); if (v0 > v1) { if (back.isPlayer && Math.abs(ds) > 1) { const d = v0 - v1; v1 += d * .87; v0 -= d * .13; } else if (!back.isPlayer) { if (nose && fresh) v1 += (v0 - v1) * .13; v0 = Math.max(v1, nose || front.isPlayer && v0 < 1 ? 0 : v0 - 60 * a.step); } else if (v1 > 0) v1 -= 20 * a.step; back.v = v0 * facing(back); front.v = v1 * facing(front); }
    if (knock > 0 && fresh && (a.isPlayer || b.isPlayer)) { a.knocks.set(b, a.now); onBump(knock); }
  }
}

/**
 * The same when the others are friends, each driven on a computer of its own: an armed player knocks them away, or tells them so. There only the player's own car may be moved, and every browser does that for its own: so each gives way by its share, softly, because where the other one is can be a few centimetres off.
 */
export function nudge(me: PlayerCar, racers: Racer[], onBump: (strength: number) => void) {
  for (const r of racers) r.pack = racers; const p = me.world.path;
  for (const o of racers) {
    if (o === me || me.ram > 0 && !me.lost && me.woe?.kind !== 'knock' && rams(me, o) || me.ghost || o.ghost || me.lost || me['away'].on || Math.abs(me.alt - (o as Car).alt) > me.takes.tall || Math.abs(p.delta(p.wrap(o.progress), p.wrap(me.progress))) > 4.5) continue; const deep = clash(me, o); if (!deep) continue;
    const k = p.index(me.progress), on = out.dot(p.tan[k]), over = out.dot(p.right[k]), nose = Math.abs(on) > Math.abs(over), ahead = on > 0, fresh = me.now - (me.knocks.get(o) ?? -9) > 1.2, mine = speed(me), knock = clamp(((nose ? (ahead ? o.v - mine : mine - o.v) : (o.slide - me.slide) * Math.sign(over)) - 5) / 13, 0, 1);
    const by = Math.min(deep * damp(14, me.step), 15 * me.step), edge = p.widthAt(me.progress) - me.takes.rim, was = me.lateral, to = was + over * by; if (Math.abs(to) < Math.max(edge, Math.abs(was))) me.lateral = to; me.progress += on * by; me.pos.addScaledVector(p.right[k], me.lateral - was).addScaledVector(p.tan[k], on * by);
    // Into somebody's back takes the speed down to theirs; a shove from behind gives a little. Nobody gains more than the other one loses.
    if (nose && Math.abs(on) > .5) { const gap = o.v - mine; if (gap < 0 !== ahead) me.v = Math.max(0, me.v + gap * facing(me) * damp(ahead ? 3 : 8, me.step)); }
    if (knock > 0 && fresh) { me.knocks.set(o, me.now); onBump(knock); }
  }
}
