import * as THREE from 'three';
import { V, clamp, damp, lerp, newFrame } from './path';
import { GRAVITY } from './physics';
import { AiPlane, PlayerPlane, Spring, dodge, follow, hoopOff, turnTo } from './plane';
import type { Controls, Woe, World } from './racers';
import type { Spec } from './specs';

/**
 * How a helicopter answers the hands. It always stays upright: up and down are a true vertical speed, forwards is another, and only the picture leans.
 * climb, sink: top vertical speed at full stick, as shares of its own speed; what goes into height is taken off the way forwards, so it covers the same ground up a slope as along the level. low: share of its top speed that the rotor gives the climb even when it hangs still.
 * press, let: how fast a turn builds and stops. first: share of a full turn there at once; build: how fast the rest comes. slide: sideways speed at full stick. slow: share of the turn it has when it hovers. help: the same small help as planes have in a turn that already leads to a hoop.
 * on, off: how fast the stick and the vertical speed come and go. cut: how fast the way forwards gives way to height. ease: share of its speed that a full turn costs, which leaves slower hands time to come round. lean, hard: how far the view and the panel take a full turn to lean, normal and tight.
 * drag: what holds it back in the air at top speed, in units per second per second. So much has its rotor to pull forwards only to keep going.
 */
export const COPTER = { climb: .8, sink: .9, low: .85, press: 13, let: 36, first: .3, build: 9, slide: 8, slow: .8, help: .3, wide: .4, ease: .25, on: 14, off: 20, cut: 7, lean: .62, hard: .85, drag: 7 };
/** Half a stick asks for less than half, for thumbs; and back again. */
const shape = (x: number) => x * .6 + Math.sign(x) * Math.max(0, Math.abs(x) - .4) / .6 * .4, unshape = (y: number) => Math.sign(y) * (Math.abs(y) < .24 ? Math.abs(y) / .6 : Math.min(1, (Math.abs(y) + .8 / 3) / (.6 + 2 / 3)));
const f = newFrame(), e1 = new THREE.Euler(), to = V(), off = V();

/** Leans towards a target and swings past it by a touch, the way something hanging from a rotor does. */
function sway(s: Spring, target: number, rate: number, calm: number, dt: number) { s.d += (rate * rate * (target - s.x) - 2 * calm * rate * s.d) * dt; s.x += s.d * dt; }
/** The furthest it ever leans. */ const MOST = 1.05;
/**
 * How far it leans to gather speed at this rate, forwards, back or to a side: its only pull is along the rotor, so the lift that is tipped over is what moves it.
 * True to gravity for small things; the hardest turns of a toy would lay it flat on its side, so there the angle grows less and less.
 */
const leans = (a: number) => { const t = Math.atan(Math.abs(a) / GRAVITY); return Math.sign(a) * MOST * (1 - Math.exp(-t / MOST)); };
/** How fast the rotor has to turn, as a share of hanging still: the lift grows with the square of it. fore, side, up: speed gathered that way per second, with what the air takes. */
const effort = (fore: number, side: number, up: number) => clamp(Math.sqrt(Math.hypot(fore, side, Math.max(4, GRAVITY + up)) / GRAVITY), .75, 1.5);
/** What the air takes off at speed v, along that way. */
const dragged = (v: number, top: number) => COPTER.drag * v * Math.abs(v) / (top * top);
/** Hanging still it wanders about its place, and leans the way that moves it: how far off it is `t` seconds in, to the right, up and back. */
const WANDER = [[.3, 1.45, 0], [.12, 1.1, 1], [.24, 1.7, 2]] as const, wander = (t: number, k: number) => WANDER[k][0] * Math.sin(t * WANDER[k][1] + WANDER[k][2]);

/** The bend of a course as something upright has to fly it: how fast the heading comes round per unit flown. Kept per world. */
const bends = new WeakMap<World, Float32Array>();
export function headings(w: World) {
  let k = bends.get(w); if (k) return k; const p = w.path, n = p.n, yaw = (i: number) => { const t = p.tan[(i + n) % n]; return Math.atan2(t.x, -t.z); }; k = new Float32Array(n);
  for (let i = 0; i < n; i++) k[i] = turnTo(yaw(i - 3), yaw(i + 3)) / (6 * p.ds); bends.set(w, k); return k;
}

/** Flies the same hoops as a plane, but climbs and sinks straight, stands still in the air and turns on the spot. */
export class PlayerCopter extends PlayerPlane {
  /** Speed forwards and upwards. `v` is what the rotor makes of it all: the two together while it flies along. */ ahead = 0; rise = 0;
  /** Share of a turn that has built up, and of `v` that goes forwards. */ private built = 0; private flat = 1; private nod = new Spring(); private gain = 0; private halt = false;
  /** How far it leans to the side, which is what is seen; `bank` is the steadier one that the view goes by. */ private tip = new Spring(); private drive = 0; private went = 0; /** Share of its way forwards that a hit has just taken: it comes back as the rotor takes hold again. */ private reeling = 0; private clock = 0; private hang = [0, 0, 0]; private heading = V();
  /** For the sound: -1 sinking to 1 climbing, and how hard the rotor works, 0 to 1. */ get climb() { return clamp(this.rise / (this.rise > 0 ? COPTER.climb : COPTER.sink) / this.tune.top, -1, 1); } get load() { return clamp(Math.max(0, this.climb) * .9 + Math.abs(this.gain) / 45, 0, 1); }
  /** How fast it really goes, and how steeply the view should take it: never up or down by much when it hangs still. */ get pace() { return Math.hypot(this.ahead, this.rise); } get slope() { return Math.atan2(this.rise, Math.max(this.ahead, 24)); }

  place(s: number, lateral: number) { super.place(s, lateral); this.nose.set(0); this.nod.set(0); this.tip.set(0); this.hang = [0, 0, 0]; this.drive = this.clock = this.reeling = 0; this.work = 1; this.went = this.v; this.rise = this.built = this.gain = 0; this.flat = 1; this.ahead = this.v; this.halt = false; this.pose(0); }
  protected pose(_time: number) { this.quat.setFromEuler(e1.set(this.nod.x, this.yaw, clamp(this.tip.x, -1.2, 1.2), 'YXZ')); }
  update(dt: number, time: number, c: Controls) {
    const was = this.bump, fast = this.v; this.heading.copy(this.aim()); super.update(dt, time, c); if (this.bump <= was) return;
    // Hit something: what went into it is gone, and it is thrown off, rotor first, before it gets under way again. The rotor keeps turning, so `v` itself loses less than that of a plane.
    const into = clamp(-this.heading.dot(this.wall), 0, 1); this.v = Math.max(this.v, fast * (1 - .2 * into * into)); this.reeling = 1 - Math.sqrt(1 - into * into); this.air.addScaledVector(this.wall, 4 * into + 6 * into ** 6); this.reel(this.wall, 3 + 4 * into);
  }
  shoved(way: THREE.Vector3, by: number) { super.shoved(way, by); this.reel(way, by * .5); }
  /** Knocked over that way, by so many radians a second. */
  private reel(way: THREE.Vector3, by: number) { const s = Math.sin(this.yaw), c = Math.cos(this.yaw); this.tip.d -= (c * way.x - s * way.z) * by; this.nod.d += (s * way.x + c * way.z) * by; }
  /** A knock sends its body spinning round under the rotor, tipped over to the side it was thrown to. */
  protected whirl(w: Woe) {
    if (w.kind === 'glue') { super.whirl(w); return; } const x = clamp(w.t / 1.15, 0, 1), lie = Math.sin(Math.PI * Math.sqrt(x)); if (x === 1) return; this.quat.setFromEuler(e1.set(this.nod.x - .35 * lie * Math.cos(x * 9), this.yaw - w.side * Math.PI * 4 * (1 - (1 - x) ** 2), clamp(this.tip.x, -1, 1) * (1 - lie) - w.side * .95 * lie, 'YXZ'));
  }
  protected fly(dt: number, ask: number, rise: number, tight: boolean) {
    const t = this.tune, H = COPTER, strong = Math.max(this.v, t.top * H.low), all = Math.max(this.v, t.top), rose = this.rise, slid = this.slip, went = this.flat, wentAt = this.went;
    this.steer = follow(this.steer, ask, H.press, H.let, dt); this.built = follow(this.built, ask, H.build, H.let, dt); this.hard += ((tight ? 1 : 0) - this.hard) * damp(9, dt); this.slip = follow(this.slip, ask * H.slide, H.on, H.off, dt);
    const fast = clamp(this.v / t.top, 0, 1), most = t.turn * lerp(1, 1.4, this.hard) * Math.min(1, Math.pow(t.top / Math.max(this.v, 1), H.wide)) * lerp(H.slow, 1, fast) * (1 + H.help * clamp((this.off * Math.sign(this.steer) - .2) / .5, 0, 1));
    const by = this.steer * lerp(H.first, 1, clamp(this.built * Math.sign(this.steer), 0, 1)) * most * dt; this.yaw -= by / 2;
    // Height comes straight from the stick, whatever it does otherwise, and is gone when the stick is let go.
    this.lift = follow(this.lift, rise, H.on, H.off, dt); this.rise = follow(this.rise, shape(this.lift) * (this.lift > 0 ? H.climb : H.sink) * strong, H.on, H.off, dt);
    this.flat += (Math.sqrt(1 - Math.min(.9, (this.rise / all) ** 2)) - this.flat) * damp(H.cut, dt); this.reeling -= this.reeling * damp(7, dt); this.ahead = this.v * this.flat * (1 - this.reeling); this.nose.set(Math.atan2(this.rise, Math.max(this.ahead, 1e-3)));
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw); this.pos.x += (c * this.slip - s * this.ahead) * dt; this.pos.z -= (s * this.slip + c * this.ahead) * dt; this.pos.y += this.rise * dt; this.yaw -= by / 2;
    const still = 1 - clamp(this.v / 20, 0, 1), W = WANDER; this.clock += dt; const h = this.hang, x = h[0], y = h[1], z = h[2]; for (let k = 0; k < 3; k++) h[k] = still * wander(this.clock, k);
    this.pos.x += c * (h[0] - x) + s * (h[2] - z); this.pos.y += h[1] - y; this.pos.z += c * (h[2] - z) - s * (h[0] - x);
    // Only for the eye from here on: it leans the way it is made to go, by the hands and not by what comes of them, as a rotor has to tip before anything moves.
    // What it trades between forwards and height tips it by less than it should: true to the pull, every tap up or down would throw its nose about.
    const own = clamp((this.v - wentAt) / dt, -60, 60) * this.flat + dragged(this.ahead, t.top), fore = own + clamp(this.v * (this.flat - went) / dt, -16, 16) + h[2] * W[2][1] ** 2, side = ask * most * this.v * lerp(H.first, 1, Math.abs(ask)) + clamp((this.slip - slid) / dt, -25, 25) + dragged(this.slip, t.top) - h[0] * W[0][1] ** 2;
    this.drive += (fore - this.drive) * damp(16, dt); sway(this.nod, -leans(this.drive), 9, .55, dt); sway(this.tip, -leans(side), 9.5, .65, dt); this.went = this.v;
    this.work += (effort(own, side, clamp((this.rise - rose) / dt, -60, 60) + 14 * this.rise / t.top) - this.work) * damp(7, dt);
    sway(this.bank, -this.steer * lerp(H.lean, H.hard, this.hard) * lerp(.35, 1, fast), 8.5, .62, dt); this.steerView = clamp(-this.bank.x / H.lean, -1, 1); this.drifting = this.hard * this.steerView;
  }
  protected speed(dt: number, c: Controls) {
    const t = this.tune, was = this.v; this.halt = c.brake && !this.finish;
    const cap = this.halt ? 0 : t.top * (this.boosting ? t.boostTop : 1) * this.extra * lerp(1, .8, this.hard) * (this.slow > 0 ? .95 : 1) * (this.finish ? .62 : 1) * (1 - COPTER.ease * Math.abs(this.steer)), e = cap - this.v;
    const push = this.halt ? -clamp(this.v * 2.4, 6, 48) : e > 0 ? Math.min(e * 1.7 + 1.5, t.accel) * (this.boosting ? 2.2 : 1) : Math.max(e * (this.hard > .5 ? 2 : 1.4), -30);
    this.v = Math.max(0, this.v + push * dt); if (dt > 0) this.gain += ((this.v - was) / dt - this.gain) * damp(10, dt);
  }
  protected get rests() { return this.halt; }
  protected get least() { return this.halt ? 0 : this.tune.top * .5; }
  protected firm(into: number) { return into * this.pace > 14; }
  protected swing(way: THREE.Vector3, k: number, dt: number) {
    const y = clamp(way.y / (way.length() || 1), -.9, .9), n = this.nose.x; if (Math.abs(this.wall.y) < .7) super.swing(way, k * .5, dt); this.nose.x = n; // touching down or bumping its rotor turns it nowhere, and as a hit throws it clear, its nose comes round without a jerk
    this.rise += (y * this.pace - this.rise) * k;
  }
  /** Where it gets to within a time t if the keys are let go now, from where it is. */
  coast(t: number, out: THREE.Vector3) {
    const H = COPTER, on = this.v * (t - (1 - this.flat) * (1 - Math.exp(-H.cut * t)) / H.cut), up = (this.rise + shape(this.lift) * (this.lift > 0 ? H.climb : H.sink) * Math.max(this.v, this.tune.top * H.low)) / H.off * (1 - Math.exp(-H.off * .5 * t));
    return out.set(-Math.sin(this.yaw) * on, up, -Math.cos(this.yaw) * on).addScaledVector(this.air, (1 - Math.exp(-2.4 * t)) / 2.4);
  }

  /** The stand-in pilot: flies at a point ahead on the course, through the middle of the hoops, and round whatever moves. */
  guide(c: Controls) {
    const w = this.world, path = w.path, t = this.tune, look = 8 + this.v * .2, turns = headings(w); off.set(0, 0, 0);
    let bend = 0, steep = 0; for (let d = 2; d < 9 + this.v * .3; d += 3) { const i = path.index(this.progress + d); bend = Math.max(bend, Math.abs(turns[i])); steep = Math.max(steep, Math.abs(path.tan[i].y)); }
    if (w.gates.length) { const n = w.gates.length, g = w.gates[this.nextGate % n], d = g.s + Math.floor(this.nextGate / n) * path.length - this.progress; if (d > 0) { const k = clamp(1.25 - d / 48, 0, 1); hoopOff(path, g, this.now + d / Math.max(15, this.v), off).multiplyScalar(k * k * (3 - 2 * k)); } }
    dodge(w, this.progress, this.v, this.now, off);
    path.frame(this.progress + look, f); to.copy(f.pos).addScaledVector(f.right, off.x).addScaledVector(f.up, off.y).sub(this.pos).addScaledVector(this.air, -look / Math.max(20, this.v));
    const wide = Math.hypot(to.x, to.z), e = -turnTo(this.yaw, Math.atan2(-to.x, -to.z)) * clamp(wide / (look * .3), 0, 1), up = to.y / (Math.hypot(wide, to.y) || 1);
    c.steer = clamp(e * 3.4, -1, 1); c.pitch = clamp(unshape(clamp(up * 1.08 / (up > 0 ? COPTER.climb : COPTER.sink), -1, 1)), -1, 1); c.brake = up < -.94;
    c.drift = Math.abs(e) > .14 && bend * this.v > t.turn * .95 || Math.abs(e) > .6;
    c.boost = !c.drift && !c.brake && bend < .03 && steep < .75 && Math.abs(e) < .15 && this.boost > (this.boosting && !this.padTime ? .05 : .4); return c;
  }
}

/** A rival helicopter: keeps the course like a plane does, but stays upright on it however steep it gets. */
export class AiCopter extends AiPlane {
  protected wide = .8; private yaw = NaN; private nod = new Spring(); private gain = 0; private was = 0; private rose = 0;
  constructor(spec: Spec, world: World, skill: number, lane: number, waits = false) {
    super(spec, world, skill, lane, waits); const p = world.path, n = p.n, t = this.tune, top = (t.top + 36) / 2, turns = headings(world);
    for (let i = 0; i < n; i++) this.limit[i] = Math.min(top * 1.015, t.turn * 1.2 / (Math.abs(turns[i]) + 1e-4));
    for (let i = 2 * n - 1; i >= 0; i--) { const a = i % n; this.limit[a] = Math.min(this.limit[a], Math.sqrt(this.limit[(a + 1) % n] ** 2 + 2 * 26 * p.ds)); }
  }
  shoved(way: THREE.Vector3, by: number) { super.shoved(way, by); if (this.yaw === this.yaw) { const s = Math.sin(this.yaw), c = Math.cos(this.yaw); this.bank.d -= (c * way.x - s * way.z) * by * .3; this.nod.d += (s * way.x + c * way.z) * by * .3; } }
  /** A knock sends its body spinning round under the rotor, tipped over to the side it was thrown to. */
  protected reel(w: Woe) {
    if (w.kind === 'glue') { super.reel(w); return; } const x = clamp(w.t / 1.9, 0, 1); if (x >= 1) return; const lie = Math.sin(Math.PI * Math.sqrt(x)); this.quat.setFromEuler(e1.set(this.nod.x - .35 * lie * Math.cos(x * 9), this.yaw - w.side * Math.PI * 4 * (1 - (1 - x) ** 2), clamp(this.bank.x, -1, 1) * (1 - lie) - w.side * .95 * lie, 'YXZ')); this.work = 1 + .3 * lie;
  }
  protected attitude(dt: number, _time: number, way: THREE.Vector3, pull: number) {
    // Straight up or down there is no telling where it is heading: it keeps the way it faced.
    const flat = Math.hypot(way.x, way.z), want = Math.atan2(-way.x, -way.z); if (this.yaw !== this.yaw) { this.yaw = want; this.was = this.v * flat; this.rose = this.v * way.y; } this.yaw += turnTo(this.yaw, want) * damp(16 * clamp(flat * 2.5, 0, 1), dt);
    // The same laws as in the player's hands: what it gathers forwards, sideways and up is what its rotor has to pull for.
    const top = this.tune.top, on = this.v * flat, up = this.v * way.y; if (dt > 1e-4) { this.gain += ((on - this.was) / dt - this.gain) * damp(10, dt); this.work += (effort(this.gain + dragged(on, top), pull * flat, clamp((up - this.rose) / dt, -60, 60) + 14 * up / top) - this.work) * damp(7, dt); } this.was = on; this.rose = up;
    const n = Math.max(1, Math.ceil(dt * 120 - .01)), H = COPTER; for (let i = 0; i < n; i++) { sway(this.bank, -leans(pull * lerp(.35, 1, flat)), 8, .7, dt / n); sway(this.nod, -leans(this.gain + dragged(on, top)), 8, .6, dt / n); }
    this.steerView = clamp(-this.bank.x / H.lean, -1, 1); this.quat.setFromEuler(e1.set(this.nod.x, this.yaw, clamp(this.bank.x, -1, 1), 'YXZ'));
  }
}
