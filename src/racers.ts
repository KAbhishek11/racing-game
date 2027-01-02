import * as THREE from 'three';
import { Path, SurfaceKind, V, clamp } from './path';
import { GRAVITY } from './physics';
import { Kind, Spec, Tuning, tuning } from './specs';

export interface Controls { steer: number; pitch: number; /** Cars and bikes only: without it they do not drive. */ gas: boolean; brake: boolean; drift: boolean; boost: boolean }
export const noControls = (): Controls => ({ steer: 0, pitch: 0, gas: false, brake: false, drift: false, boost: false });

/** Solid things. Boxes are axis aligned; cylinders are vertical. */
export type Collider =
  | { t: 'box'; min: THREE.Vector3; max: THREE.Vector3 }
  | { t: 'cyl'; x: number; z: number; r: number; y0: number; y1: number; support?: boolean };

/** A hoop to fly through. */
export interface Gate {
  pos: THREE.Vector3; dir: THREE.Vector3; r: number; s: number; open: boolean;
  /** A small golden hoop off the easy line: worth a big boost, no penalty for skipping it. */ gold?: boolean;
  /** Drifts to and fro by this much each side of pos, once every `time` seconds. */ sway?: { by: [number, number, number]; time: number };
}
/**
 * Something that moves. `id` is the name of its model in the room file, built round its own origin.
 * Everything runs off the race clock, so it is the same for physics and picture, and for every restart.
 */
export interface Mover {
  id: string;
  /** Solid upright cylinder round `tip` (in the model's own space); r 0 is only for show. */ r: number; h: number; tip?: [number, number, number];
  /** For cars: reaches this much further than r to the front and the back. */ long?: number;
  /** Height of the ground it stands or drives on, for the dark patch under it. A free ball finds its own. */ floor?: number;
  /** Runs only in a race. Behind the first page and in the garage it stands where it starts, or it would slide through the picture. */ parks?: boolean;
  /** Turn about the vertical, before any movement. */ yaw?: number; /** Head start in turns, 0..1. */ phase?: number;
  move:
    | { k: 'still'; at: [number, number, number] }
    /**
     * To and fro between a and b; `time` is there and back. face: turn round at each end. What drives it (`by`) says how it gets there:
     * nothing given: a crank, easing at the ends.
     * motor: one steady speed, as wind-up toys and lifts have. rest: share of each way that it stands at the end, where it turns round on the spot. step: walks with steps this long, from one foot to the other.
     * roll: a free ball of radius `ball`, turning as far as it rolls. slope: how steep the ground gets behind a and behind b, where it rolls up until gravity brings it back; 0 is a cushion, which throws it back. Its speed follows from `time`.
     * air: hangs in moving air, back by another way than there, `wide` to each side, so it never stops.
     */ | { k: 'slide'; a: [number, number, number]; b: [number, number, number]; time: number; face?: boolean; by?: 'motor' | 'roll' | 'air'; rest?: number; step?: number; ball?: number; slope?: [number, number]; wide?: number }
    /** Round a level circle, facing along it. fly: held up by a rotor, so it leans into the bend. */ | { k: 'circle'; at: [number, number, number]; r: number; time: number; fly?: boolean }
    /** Turning on the spot. */ | { k: 'spin'; at: [number, number, number]; time: number; /** Lies on its side and turns about this instead of upright; a negative time turns it the other way. */ axis?: 'x' | 'z' }
    /** Pendulum from its origin; angle is each side, axis is the one it turns about. Its `time` is not free: see swingTime. */ | { k: 'swing'; at: [number, number, number]; angle: number; time: number; axis: 'x' | 'z' };
}
/** Moving air: pushes anything flying in the box. Units per second per second; a paper plane is carried up at about push / 1.1 units per second. `time` makes it come and go. */
export interface Wind { min: [number, number, number]; max: [number, number, number]; push: [number, number, number]; time?: number }

export interface World {
  kind: Kind; path: Path; laps: number; colliders: Collider[]; gates: Gate[]; movers: Mover[]; winds: Wind[];
  /** Table half extents for cars, room bounds for planes. round: the wall is a circle of radius x round the middle (give z the same). */
  bounds: { x: number; y: number; z: number; round?: boolean };
}
export type RaceEvent = 'boost' | 'pad' | 'hit' | 'drift' | 'gate' | 'miss' | 'respawn' | 'jump' | 'land' | 'off' | 'back' | 'lap'
  /** Threw off a spring pad; lost grip on a spill; stuck in one; rattled over crumbs; caught by moving air. */ | 'hop' | 'slip' | 'stick' | 'rattle' | 'gust'
  /** Cars and bikes: went over the lip or rail beside the road; fell off the edge of the table; ran into something standing beside the road. */ | 'over' | 'fall' | 'bump'
  /** A power-up: the player's ram has knocked somebody off course. */ | 'ram';
/** What a power-up has done to a rival. glue: it crawls. knock: it was thrown off the course and has to find its way back. t: seconds since; side: which way it went, -1 or 1. */
export interface Woe { kind: 'glue' | 'knock'; t: number; side: number }

const basis = new THREE.Matrix4(), q1 = new THREE.Quaternion(), e1 = new THREE.Euler();

/** How long something takes to swing there and back when its weight hangs this far below the nail. A sheet hung by its edge counts as two thirds of its length. */
export const swingTime = (length: number, angle = 0) => Math.PI * 2 * Math.sqrt(length / GRAVITY) * (1 + angle * angle / 16);
/** Share of the way covered at share x of the time: one steady speed, with a short start and stop. */
const steady = (x: number, soft = .08) => x < soft ? x * x / (2 * soft * (1 - soft)) : x > 1 - soft ? 1 - (1 - x) ** 2 / (2 * soft * (1 - soft)) : (x - soft / 2) / (1 - soft);
/** A cushion gives a little and is done with the ball in this many seconds. */ const CUSHION = .26; /** A ball takes the foot of a slope over this far to both sides: rubber gives, and it never meets it as a sharp corner. */ const FOOT = .7;
/** How far a free ball is along its way from a (0) to b (`l`) at t seconds into its round, and how fast it is there. Below 0 and above l it is up a slope, or in a cushion. */
export function rolled(l: number, time: number, slope: readonly [number, number], t: number) {
  // A solid ball rolling on a slope feels five sevenths of the pull along it. The time on a slope grows with the speed, the time on the level falls with it; together they have to make up `time`.
  const pull = slope.map(k => GRAVITY * 5 / 7 * k / Math.hypot(1, k)), up = pull.reduce((a, p) => a + (p ? 2 / p : 0), 0), left = time - pull.filter(p => !p).length * CUSHION;
  const v = up ? (left - Math.sqrt(Math.max(0, left * left - 8 * up * l))) / (2 * up) : 2 * l / left, way = l / v, end = (i: number) => pull[i] ? 2 * v / pull[i] : CUSHION, beyond = (i: number, x: number) => pull[i] ? v * x - pull[i] * x * x / 2 : v * CUSHION / Math.PI * Math.sin(x / CUSHION * Math.PI);
  t -= Math.floor(t / time) * time; if (t < way) return { s: v * t, v }; if ((t -= way) < end(1)) return { s: l + beyond(1, t), v }; if ((t -= end(1)) < way) return { s: l - v * t, v }; return { s: -beyond(0, t - way), v };
}
const swing = new THREE.Quaternion(), AX = { x: V(1), z: V(0, 0, 1) }, UP = V(0, 1);
/** Where a mover is at race time t: fills in pos and quat, and returns the middle of its solid part's foot in `tip`. */
export function moverPose(m: Mover, t: number, pos: THREE.Vector3, quat: THREE.Quaternion, tip?: THREE.Vector3) {
  const v = m.move, turn = v.k === 'still' ? 0 : t / v.time + (m.phase ?? 0), a = turn * Math.PI * 2; let yaw = m.yaw ?? 0;
  if (v.k === 'slide' && !v.by) {
    const u = turn - Math.floor(turn), w = .5 - .5 * Math.cos(a); pos.set(...v.a).lerp(tmpB.set(...v.b), w);
    if (v.face) yaw += Math.atan2(-(v.b[0] - v.a[0]), -(v.b[2] - v.a[2])) + (u < .5 ? 0 : Math.PI);
  } else if (v.k === 'slide' && v.by === 'motor') {
    const u = (turn - Math.floor(turn)) * 2, back = u >= 1, w = back ? u - 1 : u, rest = v.rest ?? .12, x = w < 1 - rest ? steady(w / (1 - rest)) : 1, g = w < 1 - rest ? 0 : (w - 1 + rest) / rest, k = g * g * (3 - 2 * g);
    pos.set(...v.a).lerp(tmpB.set(...v.b), back ? 1 - x : x); if (v.face) yaw += Math.atan2(-(v.b[0] - v.a[0]), -(v.b[2] - v.a[2])) + Math.PI * (+back + k);
    if (v.step) { const rock = .07 * Math.sin(Math.PI * (k ? 2 * k : Math.round(Math.hypot(v.b[0] - v.a[0], v.b[2] - v.a[2]) / v.step) * x)); pos.y += rock * rock * 18; quat.setFromAxisAngle(UP, yaw + rock * .8).multiply(swing.setFromAxisAngle(AX.z, rock)); tip?.set(...(m.tip ?? [0, 0, 0])).applyQuaternion(quat).add(pos); return; } // on the foot that is down
  } else if (v.k === 'slide' && v.by === 'roll') {
    const l = Math.hypot(v.b[0] - v.a[0], v.b[2] - v.a[2]), k = v.slope ?? [0, 0], R = v.ball ?? m.r, { s } = rolled(l, v.time, k, turn * v.time), over = s < 0 ? s : Math.max(0, s - l), past = s < l / 2 ? -s : s - l, up = past < -FOOT ? 0 : past < FOOT ? (past + FOOT) ** 2 / (4 * FOOT) : past, steep = k[s < l / 2 ? 0 : 1], h = Math.hypot(1, steep), x = (v.b[0] - v.a[0]) / l, z = (v.b[2] - v.a[2]) / l, on = Math.min(l, Math.max(0, s)) + over / h;
    pos.set(v.a[0] + x * on, v.a[1] + up * steep / h, v.a[2] + z * on); tip?.copy(pos); // the solid part stays upright, the ball turns inside it
    quat.setFromAxisAngle(tmpB.set(z, 0, -x), s / R); if (yaw) quat.multiply(swing.setFromAxisAngle(UP, yaw)); pos.y += R; pos.sub(tmpB.set(0, R, 0).applyQuaternion(quat)); return;
  } else if (v.k === 'slide') { const l = Math.hypot(v.b[0] - v.a[0], v.b[2] - v.a[2]) || 1, by = Math.sin(a) * (v.wide ?? 0); pos.set(...v.a).lerp(tmpB.set(...v.b), .5 - .5 * Math.cos(a)); pos.x -= (v.b[2] - v.a[2]) / l * by; pos.z += (v.b[0] - v.a[0]) / l * by; }
  else if (v.k === 'circle') {
    pos.set(v.at[0] + Math.cos(a) * v.r, v.at[1], v.at[2] + Math.sin(a) * v.r); yaw += Math.atan2(Math.sin(a), -Math.cos(a)) + (v.time < 0 ? Math.PI : 0);
    if (v.fly) { quat.setFromAxisAngle(UP, yaw).multiply(swing.setFromAxisAngle(AX.z, -Math.sign(v.time) * Math.atan(v.r * (Math.PI * 2 / v.time) ** 2 / GRAVITY))); tip?.set(...(m.tip ?? [0, 0, 0])).applyQuaternion(quat).add(pos); return; }
  } else { pos.set(...v.at); if (v.k === 'spin' && !v.axis) yaw += a; }
  quat.setFromAxisAngle(UP, yaw); if (v.k === 'swing') quat.premultiply(swing.setFromAxisAngle(AX[v.axis], Math.sin(a) * v.angle)); else if (v.k === 'spin' && v.axis) quat.premultiply(swing.setFromAxisAngle(AX[v.axis], a));
  tip?.set(...(m.tip ?? [0, 0, 0])).applyQuaternion(quat).add(pos);
}
const tmpB = V();
/** Where a hoop is at race time t. */
export const gatePos = (g: Gate, t: number, out: THREE.Vector3) => { out.copy(g.pos); if (g.sway) out.addScaledVector(tmpB.set(...g.sway.by), Math.sin(t / g.sway.time * Math.PI * 2)); return out; };

/** Where a rival is spurred on by the power-ups used against it: in full as long as it is this far behind the player or further (below 0: behind), and less and less over the next so many units. So it catches up, but does not get past because of them, and nobody is worse off for using one. */
export const SPUR_FULL = -15, SPUR_FADE = 22;
export abstract class Racer {
  pos = V(); quat = new THREE.Quaternion(); v = 0;
  /** Distance raced since the start line; negative on the grid. */
  progress = 0; lateral = 0;
  /** The same, without the smoothing that `progress` has for a plane that cut a bend: what places and laps are judged by. */ get reached() { return this.progress; }
  tune: Tuning; boosting = false; padTime = 0; drifting = 0; steerView = 0;
  finish = 0; lap = 0; /** Race time at which this vehicle set off; later than 0 only on a second leg. */ start = 0; lapTimes: number[] = [];
  /** Sideways speed along the road; rivals use it to guess where a car is heading. */ slide = 0;
  /** Seconds left in which no other car can touch this one. */ ghost = 0;
  /** Everyone in the race, filled in by bumpRacers. */ pack: Racer[] = [];
  /** Race clock, length of the last step, and when each other racer was last knocked. */ now = 0; step = 0; knocks = new Map<Racer, number>();
  /** Power-ups (power.ts): seconds of extra speed left, and seconds in which touching a rival knocks it off course. */ rush = 0; ram = 0; /** A rival: how much quicker it has become for the rest of the race, because the player used some. */ spur = 0; /** What one is doing to this vehicle, until it has got over it. */ woe?: Woe;
  /** Hit by a power-up of `by`. False if it does nothing: to somebody still getting over the last one, or after the flag. */ struck(_kind: Woe['kind'], _by: Racer, _side?: number): boolean { return false; }
  onEvent: (e: RaceEvent) => void = () => {};
  constructor(public spec: Spec, public world: World, public isPlayer: boolean) { this.tune = tuning(spec); }
  /** What is added to a rival's skill for that now. One ahead of the player gets nothing. */
  spurred(leader: number) { return this.spur * clamp(1 - (this.progress - leader - SPUR_FULL) / SPUR_FADE, 0, 1); }
  abstract update(dt: number, time: number, c: Controls, leader: number): void;
  /** What the wheels are on. */
  get surface(): SurfaceKind { return this.world.path.surfaceAt(this.progress); }

  protected countLaps(time: number) {
    const L = this.world.path.length; this.step = time - this.now; this.now = time; const gone = Math.min(this.step, .1); this.rush = Math.max(0, this.rush - gone); this.ram = Math.max(0, this.ram - gone);
    while (!this.finish && this.reached >= (this.lap + 1) * L) {
      this.lap++;
      this.lapTimes.push(time - this.start - this.lapTimes.reduce((a, b) => a + b, 0));
      if (this.lap >= this.world.laps) this.finish = time;
      this.onEvent('lap');
    }
  }
  /** How far it is rolled on purpose. */ lean = 0;
  /** How fast a rotor has to turn for what it is doing, as a share of what hanging still takes. */ work = 1;
  protected orient(tan: THREE.Vector3, up: THREE.Vector3, right: THREE.Vector3, yaw: number, roll: number, pitch = 0) {
    this.lean = roll;
    basis.makeBasis(right, up, V().copy(tan).negate());
    this.quat.setFromRotationMatrix(basis).multiply(q1.setFromEuler(e1.set(pitch, -yaw, -roll, 'YXZ')));
  }
  protected checkPads(s0: number, s1: number, d: number) {
    for (const p of this.world.path.pads) {
      const a = this.world.path.delta(s0, p.s);
      if (a >= 0 && a <= s1 - s0 + 1 && Math.abs(d - p.d) < 2.7 && this.padTime < .6) { this.padTime = 1.05; this.onEvent('pad'); }
    }
  }
}
