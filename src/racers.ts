import * as THREE from 'three';
import { Path, SurfaceKind, V } from './path';
import { Kind, Spec, Tuning, tuning } from './specs';

export interface Controls { steer: number; pitch: number; brake: boolean; drift: boolean; boost: boolean }
export const noControls = (): Controls => ({ steer: 0, pitch: 0, brake: false, drift: false, boost: false });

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
  /** Turn about the vertical, before any movement. */ yaw?: number; /** Head start in turns, 0..1. */ phase?: number;
  move:
    | { k: 'still'; at: [number, number, number] }
    /** To and fro between a and b, easing at the ends; `time` is there and back. face: turn round at each end. */ | { k: 'slide'; a: [number, number, number]; b: [number, number, number]; time: number; face?: boolean }
    /** Round a level circle, facing along it. */ | { k: 'circle'; at: [number, number, number]; r: number; time: number }
    /** Turning on the spot. */ | { k: 'spin'; at: [number, number, number]; time: number }
    /** Pendulum from its origin; angle is each side, axis is the one it turns about. */ | { k: 'swing'; at: [number, number, number]; angle: number; time: number; axis: 'x' | 'z' };
}
/** Moving air: pushes anything flying in the box. Units per second per second; gravity on a paper plane is about 9. `time` makes it come and go. */
export interface Wind { min: [number, number, number]; max: [number, number, number]; push: [number, number, number]; time?: number }

export interface World {
  kind: Kind; path: Path; laps: number; colliders: Collider[]; gates: Gate[]; movers: Mover[]; winds: Wind[];
  /** Table half extents for cars, room bounds for planes. */
  bounds: { x: number; y: number; z: number };
}
export type RaceEvent = 'boost' | 'pad' | 'hit' | 'drift' | 'gate' | 'miss' | 'respawn' | 'jump' | 'land' | 'off' | 'back' | 'lap'
  /** Threw off a spring pad; lost grip on a spill; stuck in one; rattled over crumbs; caught by moving air. */ | 'hop' | 'slip' | 'stick' | 'rattle' | 'gust';

const basis = new THREE.Matrix4(), q1 = new THREE.Quaternion(), e1 = new THREE.Euler();

const swing = new THREE.Quaternion(), AX = { x: V(1), z: V(0, 0, 1) }, UP = V(0, 1);
/** Where a mover is at race time t: fills in pos and quat, and returns the middle of its solid part's foot in `tip`. */
export function moverPose(m: Mover, t: number, pos: THREE.Vector3, quat: THREE.Quaternion, tip?: THREE.Vector3) {
  const v = m.move, turn = v.k === 'still' ? 0 : t / v.time + (m.phase ?? 0), a = turn * Math.PI * 2; let yaw = m.yaw ?? 0;
  if (v.k === 'slide') {
    const u = turn - Math.floor(turn), w = .5 - .5 * Math.cos(a); pos.set(...v.a).lerp(tmpB.set(...v.b), w);
    if (v.face) yaw += Math.atan2(-(v.b[0] - v.a[0]), -(v.b[2] - v.a[2])) + (u < .5 ? 0 : Math.PI);
  } else if (v.k === 'circle') { pos.set(v.at[0] + Math.cos(a) * v.r, v.at[1], v.at[2] + Math.sin(a) * v.r); yaw += Math.atan2(Math.sin(a), -Math.cos(a)); }
  else { pos.set(...v.at); if (v.k === 'spin') yaw += a; }
  quat.setFromAxisAngle(UP, yaw); if (v.k === 'swing') quat.premultiply(swing.setFromAxisAngle(AX[v.axis], Math.sin(a) * v.angle));
  tip?.set(...(m.tip ?? [0, 0, 0])).applyQuaternion(quat).add(pos);
}
const tmpB = V();
/** Where a hoop is at race time t. */
export const gatePos = (g: Gate, t: number, out: THREE.Vector3) => { out.copy(g.pos); if (g.sway) out.addScaledVector(tmpB.set(...g.sway.by), Math.sin(t / g.sway.time * Math.PI * 2)); return out; };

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
  onEvent: (e: RaceEvent) => void = () => {};
  constructor(public spec: Spec, public world: World, public isPlayer: boolean) { this.tune = tuning(spec); }
  abstract update(dt: number, time: number, c: Controls, leader: number): void;
  /** What the wheels are on. */
  get surface(): SurfaceKind { return this.world.path.surfaceAt(this.progress); }

  protected countLaps(time: number) {
    const L = this.world.path.length; this.step = time - this.now; this.now = time;
    while (!this.finish && this.reached >= (this.lap + 1) * L) {
      this.lap++;
      this.lapTimes.push(time - this.start - this.lapTimes.reduce((a, b) => a + b, 0));
      if (this.lap >= this.world.laps) this.finish = time;
      this.onEvent('lap');
    }
  }
  /** How far it is rolled on purpose. */ lean = 0;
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
