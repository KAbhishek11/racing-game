import * as THREE from 'three';
import { V, clamp, damp } from './path';
import { PlayerCar } from './car';
import type { Player } from './field';
import { airway } from './airway';
import { moverPose, type World } from './racers';
import { flies } from './specs';

/** Numbers that shape the view behind each kind of vehicle. dist and high: where the camera sits. stiff: how fast it follows. */
const CAR = { dist: 6.1, high: 2.15, stiff: 7.5, lean: .075, ahead: 6, fov: 58, rush: 14, top: 84 };
const FLY = { dist: 7.8, high: 2.1, stiff: 8, lean: .3, ahead: 10, fov: 58, rush: 14, top: 84 };

export const chaseState = () => ({ fwd: V(0, 0, -1), up: V(0, 1, 0), fov: 60, bank: 0, /** How far the camera is drawn in towards a plane to stay out of the furniture, 0 to 1. */ pull: 0 });
type State = ReturnType<typeof chaseState>;
const right = V(), up = V(), fwd = V(), tmp = V(), view = V(), ahead = V(), Y = V(0, 1, 0);

/** Is a point inside something, or right up against it? */
const held = V(), tip = V(), spin = new THREE.Quaternion();
function buried(w: World, x: number, y: number, z: number, time: number) {
  for (const m of w.movers) if (m.r) { moverPose(m, time, held, spin, tip); if (y > tip.y - .5 && y < tip.y + m.h + .5 && Math.hypot(x - tip.x, z - tip.z) < m.r + .5) return true; }
  for (const c of w.colliders) if (c.t === 'box' ? x > c.min.x - .5 && x < c.max.x + .5 && y > c.min.y - .5 && y < c.max.y + .5 && z > c.min.z - .5 && z < c.max.z + .5 : y > c.y0 - .5 && y < c.y1 + .5 && Math.hypot(x - c.x, z - c.z) < c.r + .5) return true;
  return false;
}

/** Turns `fwd`, the way a plane points, partly towards where the road in the air goes next, so that a bend opens up before the plane is in it. Less when the plane is pointing somewhere else altogether. */
function lookAhead(p: Player, w: World, time: number) {
  airway(w.path, w.gates, p.progress + 10 + p.v * .75, time, ahead).sub(p.pos).normalize();
  fwd.lerp(ahead, .35 * clamp((fwd.dot(ahead) + .1) / .8, 0, 1)).normalize();
}

/** Places the camera for this frame. intro runs from 1 to 0 over the countdown. */
export function chase(camera: THREE.PerspectiveCamera, cam: State, p: Player, w: World, o: { dt: number; now: number; intro: number; shake: number; /** Race clock, for whatever moves. */ time?: number }) {
  const { dt, now, intro, shake, time = now } = o, plane = flies(w.kind), C = plane ? FLY : CAR, table = p instanceof PlayerCar && p.offRoad;
  right.set(1, 0, 0).applyQuaternion(p.quat); up.set(0, 1, 0).applyQuaternion(p.quat); fwd.set(0, 0, -1).applyQuaternion(p.quat);
  const k = damp(C.stiff, dt); if (plane && !p.finish) lookAhead(p, w, time);
  cam.fwd.lerp(p.finish ? tmp.copy(fwd).applyAxisAngle(Y, 2.5) : fwd, p.finish ? damp(1.4, dt) : k).normalize();
  tmp.set(0, 1, 0); if (!plane) tmp.lerp(up, table ? .2 : .9); cam.up.lerp(tmp, k).normalize();
  // Lean the view into turns, more at speed, like a head-mounted camera.
  cam.bank += (p.steerView * clamp(p.v / 45, 0, 1) * (C.lean + (plane ? 0 : Math.abs(p.drifting) * .05)) - cam.bank) * damp(4.5, dt); view.copy(cam.up).applyAxisAngle(cam.fwd, cam.bank);
  const portrait = clamp(1.25 / camera.aspect, 1, 1.9), dist = C.dist * (portrait > 1 ? 1 + (portrait - 1) * .55 : 1) + intro * 7 + (plane ? clamp((cam.fov - 72) * .1, 0, 1.2) : 0), high = C.high + intro * 5;
  camera.position.copy(p.pos).addScaledVector(cam.fwd, -dist).addScaledVector(cam.up, high);
  if (plane) {
    const b = w.bounds, c = camera.position; c.set(clamp(c.x, 1 - b.x, b.x - 1), clamp(c.y, 1, b.y - 1), clamp(c.z, 1 - b.z, b.z - 1));
    // Draw the camera in if furniture is in the way: quickly in, gently out.
    let want = 0; for (let k = .3; k <= 1.01; k += .14) if (buried(w, p.pos.x + (c.x - p.pos.x) * k, p.pos.y + (c.y - p.pos.y) * k, p.pos.z + (c.z - p.pos.z) * k, time)) { want = Math.min(.75, 1.12 - k); break; }
    cam.pull += (want - cam.pull) * damp(want > cam.pull ? 12 : 3, dt); c.lerp(p.pos, cam.pull);
  }
  if (shake > 0) camera.position.addScaledVector(cam.up, Math.sin(now * 71) * shake * .8).addScaledVector(right, Math.cos(now * 57) * shake * .6);
  camera.up.copy(view); camera.lookAt(tmp.copy(p.pos).addScaledVector(cam.fwd, C.ahead).addScaledVector(cam.up, .95));
  cam.fov += ((p.boosting ? C.top : C.fov + clamp(p.v / 55, 0, 1) * C.rush) - cam.fov) * damp(5, dt); camera.fov = cam.fov * (portrait > 1 ? 1.12 : 1); camera.updateProjectionMatrix();
}
