import { AiCar, PlayerCar, type Car } from './car';
import { clamp, lerp } from './path';
import { GRAVITY } from './physics';

/** The furthest a bike goes over: in a bend, and more in a drift. */
const MOST = .82, DRIFT = .92;
/** How far the front wheel comes up for a boost and off the line, in radians. */
const WHEELIE = .3, LAUNCH = .2;
/** Follows a target like a good spring does: quickly, without overshoot, and the same at any frame rate. */
class Ease { x = 0; private v = 0; constructor(private r: number) {} to(want: number, dt: number) { const d = this.x - want, c = this.v + this.r * d, e = Math.exp(-this.r * dt); this.x = want + (d + c * dt) * e; this.v = (this.v - this.r * c * dt) * e; return this.x; } }

/** The body English of a bike, for the player and the rivals alike. It is for show: the road decides where the bike goes, this decides how it looks going there. */
class Balance {
  private over = new Ease(9.5); private front = new Ease(9); private pull = 0;
  /** turning: sideways pull of the bend it is taking. more: what the rider adds. room: how far the top may hang out to the left and right. */
  lean(b: Car, dt: number, turning: number, more: number, most: number) {
    this.pull += (turning - this.pull) * (1 - Math.exp(-18 * dt)); const p = b.world.path, i = p.index(b.progress), camber = p.loop[i] ? 0 : Math.asin(clamp(-p.right[i].y, -.5, .5)); // on a banked bend the road does some of it
    let to = Math.atan(this.pull / GRAVITY) - camber * .7 + more * clamp(b.v / 22, 0, 1);
    if (b.flying) to = this.over.x * .6; /* nothing to lean against: it comes upright, slowly */ if ((b as Car & { offRoad?: boolean }).offRoad) most = .25;
    to = most * Math.tanh(to / most);
    // Not out over the lip, where things stand beside the road.
    const side = Math.sign(to), left = p.hw[i] + .15 - b.lateral * side; to = side * Math.min(Math.abs(to), Math.asin(clamp(left / 1.5, .12, 1)));
    return this.over.to(to, dt);
  }
  /** kick: 0 to 1, how hard it is being pushed. */
  wheelie(b: Car, dt: number, kick: number) { b.rear = Math.max(0, this.front.to(b.flying ? 0 : kick * (1 - .6 * clamp(Math.abs(b.lean) / .6, 0, 1)), dt)); if (b.rear < .002) b.rear = 0; }
}

/** Two wheels: the same road as a car, but it leans, lifts its front wheel, flies off crests and fits through narrower gaps. */
export class PlayerBike extends PlayerCar {
  private body = new Balance(); private was = 0; private kicked = 0;
  protected feel = { quick: 1.35, slips: 1.12, holds: 1.35, tail: 1.2, prize: [.6, .12], kerb: [2.2, .15, 0, 3] };
  protected jolt(v: number) { super.jolt(v); if (v > 3) this.kicked = .55; }
  protected roll(dt: number) {
    if (dt <= 0) return this.lean;
    const p = this.world.path, i = p.index(this.progress), turn = clamp((this.h - this.was) / dt, -2, 2); this.was = this.h; this.kicked = Math.max(0, this.kicked - dt);
    const off = !this.finish && this.v > .5 && this.v < 17 && !this.pedal && !this.offRoad ? LAUNCH * clamp((17 - this.v) / 6, 0, 1) : 0;
    this.body.wheelie(this, dt, Math.max(off, this.kicked && this.v > 8 && !this.pedal ? WHEELIE : 0));
    // Less for a turn nobody steers: the road straightening the bike out would otherwise throw it over to the other side.
    return this.body.lean(this, dt, this.v * (p.k[i] * this.v * Math.cos(this.h) + turn * lerp(.22, .5, clamp(this.steer * Math.sign(turn) * 3, 0, 1))), this.steer * .2 + this.drifting * .28, Math.abs(this.drifting) > .3 ? DRIFT : MOST);
  }
}
export class AiBike extends AiCar {
  private body = new Balance(); private was = 0;
  protected roll(dt: number, k: number) {
    if (dt <= 0) return this.lean;
    const aside = clamp((this.slide - this.was) / dt, -45, 45); this.was = this.slide;
    this.body.wheelie(this, dt, Math.max(this.v > .5 && this.v < 17 && this.now < 6 ? LAUNCH * clamp((17 - this.v) / 6, 0, 1) : 0, this.padTime > .5 ? WHEELIE : 0));
    return this.body.lean(this, dt, k * this.v * this.v + aside * .5, 0, MOST);
  }
}
