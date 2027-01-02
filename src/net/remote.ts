import * as THREE from 'three';
import { Car, PlayerCar } from '../car';
import { beside } from '../camera';
import { V, clamp, damp, newFrame } from '../path';
import { GRAVITY } from '../physics';
import { PlayerPlane, amid, turnTo } from '../plane';
import { Racer, type Woe, type World } from '../racers';
import { type Spec, flies } from '../specs';
import { WORD } from './talk';

const f = newFrame(), basis = new THREE.Matrix4(), q = new THREE.Quaternion(), to = new THREE.Quaternion(), rel = new THREE.Quaternion(), at = V(), was = V(), stood = new THREE.Quaternion(), ONE = new THREE.Quaternion(), UP = V(0, 1), e1 = new THREE.Euler();
/** Which way the road lies there, as a turn. */
const lie = () => q.setFromRotationMatrix(basis.makeBasis(f.right, f.up, at.copy(f.tan).negate()));
const BOOST = 1, FLYING = 2, BESIDE = 4, LOST = 8, GHOST = 16, RUSH = 32, RAM = 64, GLUED = 128, KNOCKED = 256, /** Knocked to the left, not to the right. */ LEFT = 512;
const near = (x: number, n = 1000) => Math.round(x * n) / n;

/**
 * Puts where the player's vehicle is into numbers for the others. 0: race time, 1: how far it has come, 2: how fast that grows, 8 to 11: the way it stands, 12: speed, 13: steering, 15: flags, 19: leg of the race.
 * On the road everything is told as seen from there, so that the other side can work out how it goes on: a car keeps to its lane through a bend, where a straight guess would leave the road. 3 to 5: how far from the road's line ahead, right and up, 6, 7: how fast the last two change, 14: drift, 16: wheelie, 17: height, 18: how far it leans.
 * In the air nobody has to keep to a course, so there it is told as seen from the room, with the bend it is flying. 3 to 5: place, 6 to 8 are then 6, 7 and 16: how fast it goes each way, 17: how fast that comes round, 14: how fast it climbs more, 18: how hard its rotor works.
 */
export class Teller {
  private old?: { t: number; s: number; x: number; y: number; z: number; v?: THREE.Vector3 }; private leg = 0;
  tell(me: PlayerCar | PlayerPlane, t: number, leg = 0): number[] {
    if (leg !== this.leg) { this.leg = leg; this.old = undefined; } const o = this.old, dt = o ? t - o.t : 0, ok = dt > .005 && dt < .3, s = me.reached, { woe } = me;
    const rate = (x: number, y: number, most: number) => { const v = (x - y) / dt; return ok && Math.abs(v) < most ? near(v, 100) : 0; }; // put back on the road is no movement
    const flags = (me.boosting ? BOOST : 0) | (me.ghost ? GHOST : 0) | (me.rush > 0 ? RUSH : 0) | (me.ram > 0 ? RAM : 0) | (woe ? woe.kind === 'glue' ? GLUED : KNOCKED : 0) | (woe && woe.side < 0 ? LEFT : 0);
    if (me instanceof PlayerPlane) {
      const { x, y, z } = me.pos, v = o && V(rate(x, o.x, 110), rate(y, o.y, 110), rate(z, o.z, 110)), u = o?.v, flat = v && u ? Math.min(Math.hypot(v.x, v.z), Math.hypot(u.x, u.z)) : 0;
      const turn = flat > 4 ? clamp(turnTo(Math.atan2(u!.x, u!.z), Math.atan2(v!.x, v!.z)) / dt, -4, 4) : 0, climb = v && u && ok ? clamp((v.y - u.y) / dt, -40, 40) : 0; this.old = { t, s, x, y, z, v };
      return [near(t), near(s), o ? rate(s, o.s, 110) : 0, near(x), near(y), near(z), v?.x ?? 0, v?.y ?? 0, near(me.quat.x, 1e4), near(me.quat.y, 1e4), near(me.quat.z, 1e4), near(me.quat.w, 1e4), near(me.v, 100), near(me.steerView, 100), near(climb, 100), flags, v?.z ?? 0, near(turn), near(me.work), leg];
    }
    const p = me.world.path; p.frame(me.progress, f); rel.copy(lie()).invert().multiply(me.quat); at.copy(me.pos).sub(f.pos); const x = at.dot(f.tan), y = at.dot(f.right), z = at.dot(f.up); this.old = { t, s, x, y, z };
    return [near(t), near(s), o ? rate(s, o.s, 110) : 0, near(x), near(y), near(z), o ? rate(y, o.y, 50) : 0, o ? rate(z, o.z, 50) : 0, near(rel.x, 1e4), near(rel.y, 1e4), near(rel.z, 1e4), near(rel.w, 1e4), near(me.v, 100), near(me.steerView, 100), near(me.drifting, 100),
      flags | (me.flying ? FLYING : 0) | (beside(me) ? BESIDE : 0) | (me.lost ? LOST : 0), near(me.rear), near(me.alt), near(me.lean), leg];
  }
}

/** Seconds that it is trusted to go on as it was last heard to. After that it stands until there is news. */ const TRUST = .4;
/** Further off than this, in units, it is put where it belongs at once instead of gliding there. */ const FAR = 14;
/** It shows what a power-up does at once, and for so long without any word of it: that is on its way. Seconds after one in which nothing can strike it again. */ const GRACE = .6, SORE = 1.5;
/** Nothing turns faster than this on purpose, in radians a second. */ const WHIRL = 16;
/** Apart by so much count those in another leg of a race, so that whoever is a leg ahead is ahead. */ const LEG = 1e4;

/** What all of them have in common. */
interface Told { /** How much of it is left to see: it shrinks away once its driver has gone, or is in another leg of the race. */ left: number; gone: boolean; /** Seconds since the last word. */ quiet: number; /** The leg it was last heard in, 0 or 1, and the one this picture of it belongs to. */ leg: number; here: number; /** A power-up of the player has struck it: its own browser has to be told. `side`: which way it goes, -1 or 1. */ onStruck: (kind: Woe['kind'], side: number) => void }
/**
 * What is known of a friend's vehicle. It is driven on another computer, and word of it comes about 20 times a second, a moment old. So it is shown where it must be by now if it went on the same way, and whatever that guess was off by melts away over the next moments, never in a jump.
 */
class Ear {
  word?: number[]; private miss = V(); private turn = new THREE.Quaternion(); private clock = 0; private grace = 0; private sore = 0; private axis = V(0, 1); private whirl = 0;
  /** `aim` puts it where its last word says it must be at `age` seconds after. */
  constructor(private r: Racer & Told, private aim: (s: number[], age: number) => void) {}
  get here() { return !!this.word && this.r.leg === this.r.here; }
  /** Is it there to be met? */ get live() { return this.here && !this.r.gone && this.r.quiet < TRUST; }
  /** True if it was news. An old or a muddled word is dropped. */
  hear(s: number[]) {
    const { r, word: o } = this; if (s.length !== WORD || !s.every(Number.isFinite) || o && s[19] === o[19] && s[0] <= o[0] || o && s[19] < o[19]) return false;
    const first = !this.here; this.word = s; r.leg = s[19]; if (!this.here) return true;
    // How fast it is turning over or round, from how it stood in the word before.
    this.whirl = 0; const dt = o && !first ? s[0] - o[0] : 1; if (dt < .16) { rel.set(o![8], o![9], o![10], o![11]).normalize().invert().premultiply(to.set(s[8], s[9], s[10], s[11]).normalize()); if (rel.w < 0) rel.set(-rel.x, -rel.y, -rel.z, -rel.w); const a = 2 * Math.acos(Math.min(1, rel.w)), k = Math.sin(a / 2); if (k > .002 && a / dt < WHIRL) { this.axis.set(rel.x / k, rel.y / k, rel.z / k); this.whirl = a / dt; } }
    was.copy(r.pos); stood.copy(r.quat); this.put(this.clock);
    if (first || was.distanceTo(r.pos) > FAR) { this.miss.set(0, 0, 0); this.turn.identity(); } else { this.miss.copy(was).sub(r.pos); this.turn.copy(stood).multiply(to.copy(r.quat).invert()).normalize(); r.pos.copy(was); r.quat.copy(stood); }
    return true;
  }
  private put(t: number) { const s = this.word!, age = clamp(t - s[0], 0, TRUST); this.r.quat.set(s[8], s[9], s[10], s[11]).normalize(); if (this.whirl) this.r.quat.premultiply(to.setFromAxisAngle(this.axis, this.whirl * age)); this.aim(s, age); }
  /** Brings it up to date, and returns how sure that is: 1, and down to 0 when nothing has been heard for a while. Nothing if there is nothing to show. */
  update(dt: number, time: number) {
    const { r, word: s } = this; r.step = time - r.now; r.now = this.clock = time; r.left = clamp(r.left + (r.gone || r.leg !== r.here ? -1.6 : 3) * dt, 0, 1); this.fate(s, dt); if (!s) return; r.quiet = Math.max(0, time - s[0]); if (!this.here) { r.ghost = .2; r.boosting = false; return; }
    this.put(time); const k = damp(9, dt), on = clamp(1 - (r.quiet - TRUST) * 3, 0, 1); this.miss.multiplyScalar(1 - k); this.turn.slerp(ONE, k); r.pos.add(this.miss); r.quat.premultiply(this.turn);
    r.v = s[12] * on; r.steerView = s[13]; r.boosting = on === 1 && !!(s[15] & BOOST); r.rush = +!!(s[15] & RUSH); r.ram = +!!(s[15] & RAM); r.ghost = r.gone || on < 1 || s[15] & (GHOST | LOST | BESIDE) ? .2 : 0; r.lap = clamp(Math.floor(r.progress / r.world.path.length), 0, r.world.laps); return on;
  }
  /** What a power-up is doing to it: what it says itself, and until that can have come, what it was struck with here. */
  private fate(s: number[] | undefined, dt: number) {
    const { r } = this, told = s && this.here ? s[15] : 0, kind = told & KNOCKED ? 'knock' : told & GLUED ? 'glue' : undefined; this.grace = Math.max(0, this.grace - dt); this.sore = Math.max(0, this.sore - dt);
    if (kind) { const side = told & LEFT ? -1 : 1; this.grace = 0; if (r.woe?.kind === kind) r.woe.side = side; else r.woe = { kind, t: 0, side }; } else if (r.woe && !this.grace) { r.woe = undefined; this.sore = SORE; } if (r.woe) r.woe.t += dt;
  }
  struck(kind: Woe['kind'], side: number) { const { r } = this; if (r.woe || r.finish || this.sore || !this.live) return false; r.woe = { kind, t: 0, side }; this.grace = GRACE; r.onStruck(kind, side); return true; }
  /** How far it has come, for the places. */
  get reached() { const { r, word: s } = this; return r.leg === r.here ? r.progress : (r.leg - r.here) * LEG + (s?.[1] ?? 0); }
}

/** A friend's car or bike. */
export class RemoteCar extends Car implements Told {
  /** Beside the road, and falling. */ offRoad = false; lost = 0; left = 1; gone = false; quiet = 0; leg = 0; here = 0; onStruck: Told['onStruck'] = () => {};
  private ear = new Ear(this, (s, age) => this.aim(s, age));
  constructor(spec: Spec, world: World) { super(spec, world, false); }
  get reached() { return this.ear.reached; }

  /** On the grid, before there is any word. */
  place(progress: number, lateral: number) { this.progress = progress; this.lateral = lateral; this.world.path.frame(progress, f); this.pos.copy(f.pos).addScaledVector(f.right, lateral); this.orient(f.tan, f.up, f.right, 0, 0); }
  hear(s: number[]) { const flew = this.flying, fell = this.ear.word?.[7] ?? 0; if (this.ear.hear(s) && flew && !this.flying) { this.landings++; this.impact = clamp(-fell, 0, 30); } }
  private aim(s: number[], age: number) {
    this.flying = !!(s[15] & FLYING); this.progress = s[1] + s[2] * age; this.world.path.frame(this.progress, f); this.lateral = s[4] + s[6] * age; const h = s[5] + s[7] * age - (this.flying ? GRAVITY / 2 * age * age : 0);
    this.pos.copy(f.pos).addScaledVector(f.tan, s[3]).addScaledVector(f.right, this.lateral).addScaledVector(f.up, h); this.quat.premultiply(lie());
  }
  update(dt: number, time: number) {
    const on = this.ear.update(dt, time), s = this.ear.word; if (on === undefined || !s) return; this.slide = s[6] * on; this.drifting = on ? s[14] : 0;
    this.offRoad = !!(s[15] & BESIDE); this.lost = s[15] & LOST ? 1 : 0; this.rear = s[16]; this.alt = this.flying ? s[17] : 0; this.airborne = this.flying; this.lean = s[18];
  }
  struck(kind: Woe['kind'], by: Racer) { const d = this.lateral - by.lateral; return this.ear.struck(kind, Math.abs(d) > .25 ? Math.sign(d) : Math.sign(this.lateral) || 1); }
  protected fell() {} protected shoved() {}
}

/** A friend's plane, paper plane or helicopter. */
export class RemotePlane extends Racer implements Told {
  left = 1; gone = false; quiet = 0; leg = 0; here = 0; onStruck: Told['onStruck'] = () => {};
  private ear = new Ear(this, (s, age) => this.aim(s, age));
  constructor(spec: Spec, world: World) { super(spec, world, false); }
  get reached() { return this.ear.reached; }

  /** On the grid, before there is any word. */
  place(progress: number, lateral: number) {
    this.progress = progress; this.lateral = lateral; amid(this.world, progress, at); this.world.path.frame(progress, f); this.pos.copy(f.pos).addScaledVector(f.right, lateral + at.x).addScaledVector(f.up, at.y);
    this.quat.setFromEuler(e1.set(this.world.kind === 'copter' ? 0 : Math.asin(clamp(f.tan.y, -1, 1)), Math.atan2(-f.tan.x, -f.tan.z), 0, 'YXZ'));
  }
  hear(s: number[]) { this.ear.hear(s); }
  private aim(s: number[], age: number) {
    this.progress = s[1] + s[2] * age; // its speed was taken over the time since the word before, so it is half that old already: see LAG
    at.set(s[6], 0, s[16]).applyAxisAngle(UP, s[17] * (age + LAG) / 2); this.pos.set(s[3] + at.x * age, s[4] + s[7] * age + s[14] * age * (age + LAG) / 4, s[5] + at.z * age);
  }
  update(dt: number, time: number) {
    const on = this.ear.update(dt, time), s = this.ear.word; if (on === undefined || !s) return;
    this.world.path.frame(this.progress, f); this.lateral = at.copy(this.pos).sub(f.pos).dot(f.right); this.work = s[18];
  }
  struck(kind: Woe['kind'], by: Racer) { this.world.path.frame(this.progress, f); const d = at.copy(this.pos).sub(by.pos).dot(f.right); return this.ear.struck(kind, Math.abs(d) > .3 ? Math.sign(d) : Math.sign(this.lateral) || 1); }
}
/** Seconds between two words. */ const LAG = .05;

export type Remote = RemoteCar | RemotePlane;
export const isRemote = (x: unknown): x is Remote => x instanceof RemoteCar || x instanceof RemotePlane;
export const makeRemote = (spec: Spec, world: World): Remote => new (flies(world.kind) ? RemotePlane : RemoteCar)(spec, world);
