import * as THREE from 'three';
import { airway } from './airway';
import { V, clamp, lerp, newFrame } from './path';
import type { Racer, World } from './racers';
import { flies } from './specs';

/** What the camera does before a race: seconds it flies along the course, and seconds it takes past everyone on the grid and round to its place behind the player. */
export const SWEEP = 1.9, GRID = 2.7, LENGTH = SWEEP + GRID;
/** speed: how fast it flies, along the course. ahead: how far down the course it looks. fov: of the flight, and past the grid. */
const ROAD = { speed: 44, ahead: 27, high: [6.5, 3.1], fov: [66, 40], way: [[4, 4.2, 1.3], [-7, 7.8, 1.5], [-17, 8.6, 2.2], [-27, 8, 4]] }, AIR = { speed: 50, ahead: 30, high: [0, 0], fov: [68, 46], way: [[7, 6.2, .7], [-4, 8.4, 1], [-15, 9.4, 2.2], [-28, 9, 5.5]] };
interface Shot { /** Where on the lap it sets off, 0 to 1. */ s: number; /** Height over the road there and at the end of the stretch. */ high?: [number, number]; /** Which side of the grid it passes on: 1 right, -1 left, away from the player. */ side?: 1 | -1; /** How much nearer or further out than usual it passes, and how much higher. */ wide?: number; up?: number }
/** The best stretch of each lap to show, and the free side of the grid. test/flyover.test.ts makes sure that nothing is in the way. */
export const SHOTS: Record<string, Shot> = {
  kitchen: { s: .2457, up: .8 }, dining: { s: .2529, up: .7 }, living: { s: .1471 }, bedroom: { s: .4152 }, garage: { s: .7936, high: [10, 3.2], side: 1, wide: 1.2 }, stairs: { s: .1228 }, sewing: { s: .1382, high: [10, 3.2] }, attic: { s: .8426, wide: 1.7 }, tower: { s: .7079 }, garden: { s: .6655 }, pool: { s: .4777, high: [10, 3.2] }, balcony: { s: .5897 }, games: { s: .5814 }, final: { s: .4192, high: [10, 3.2] },
  counter: { s: .8848 },
  freezer: { s: .5452 },
  cab: { s: .776 },
  rooftops: { s: .4316 },
  airmail: { s: .7614 },
  lighthouse: { s: .3988 },
};

const f = newFrame(), q = V(), Y = V(0, 1), roll = new THREE.Quaternion(), was = V(), turn = new THREE.Quaternion(), m = new THREE.Matrix4();
const ease = (t: number) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

/** The way of the camera before a race. It only looks: nothing in the race knows about it. */
export class Flyover {
  private shot: Shot; private set: typeof ROAD; private air: boolean; private way: THREE.CatmullRomCurve3; private looks: THREE.CatmullRomCurve3;
  constructor(id: string, private w: World, racers: Racer[]) {
    this.air = flies(w.kind); this.set = this.air ? AIR : ROAD; const { side = -1, wide = 1, up = 0, s } = this.shot = SHOTS[id] ?? { s: .5 }; this.from = s * w.path.length;
    this.way = new THREE.CatmullRomCurve3(this.set.way.map(([along, out, high]) => { w.path.frame(along, f); return f.pos.clone().addScaledVector(f.right, side * out * wide).add(V(0, high + up)); }), false, 'centripetal');
    // From the one in front to the player, who starts last.
    const [me, ...rest] = racers.map(r => r.pos.clone().add(V(0, .5))); this.looks = new THREE.CatmullRomCurve3([...rest, me, me.clone().addScaledVector(Y, .01)], false, 'catmullrom', .5);
  }
  private from: number;
  /** How far along the lap the camera is while it flies, so that the way through the hoops lights up in front of it. */
  at(t: number) { return t < SWEEP ? this.from + this.set.speed * t : undefined; }
  /** The middle of the course, with its small wrinkles ironed out. */
  private course(s: number, out: THREE.Vector3) {
    out.set(0, 0, 0); for (let o = -8; o <= 8; o += 4) { if (this.air) airway(this.w.path, this.w.gates, s + o, 0, q); else q.copy(this.w.path.pos[this.w.path.index(s + o)]); out.addScaledVector(q, .2); } return out;
  }
  /** Moves the camera to where it is after `t` seconds. It has to stand in its place for the race when this is called: that is where it arrives, without a jump. */
  place(camera: THREE.PerspectiveCamera, t: number) {
    const { speed, ahead, high, fov } = this.set, tall = clamp(1.25 / camera.aspect, 1, 1.9), wider = (deg: number) => Math.atan(Math.tan(deg * Math.PI / 360) * tall) * 360 / Math.PI;
    if (t < SWEEP) {
      const s = this.from + speed * t, [a, b] = this.shot.high ?? high, k = this.w.path.k[this.w.path.index(s + 12)];
      this.course(s, camera.position).addScaledVector(Y, lerp(a, b, ease(t / SWEEP))); this.course(s + ahead, q).addScaledVector(Y, this.air ? 0 : 1);
      camera.up.copy(Y); camera.lookAt(q); camera.quaternion.multiply(roll.setFromAxisAngle(was.set(0, 0, 1), clamp(-k * 3.5, -.13, .13))); camera.fov = Math.min(88, wider(fov[0]));
    } else {
      const u = clamp((t - SWEEP) / GRID, 0, 1), go = u * (1.25 - .25 * u), home = ease((u - .34) / .66); was.copy(camera.position); turn.copy(camera.quaternion);
      this.way.getPoint(Math.min(1, go), camera.position); this.looks.getPoint(Math.min(1, go * 1.12), q);
      camera.position.lerp(was, home); m.lookAt(camera.position, q, Y); camera.quaternion.setFromRotationMatrix(m).slerp(turn, home); camera.fov = lerp(Math.min(84, wider(fov[1])), camera.fov, home);
    }
    camera.updateProjectionMatrix();
  }
}
