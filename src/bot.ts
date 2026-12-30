import { V, clamp, newFrame } from './path';
import { PlayerCar, clearLine } from './car';
import type { PlayerPlane } from './plane';
import { Controls, noControls } from './racers';

const f = newFrame();
/** Since when a car has not moved though it tried to, until when it backs out of there, and when it was last asked. */
const stuck = new WeakMap<PlayerCar, { since: number; back: number; last: number }>();

/** Where to pass a spring pad that would throw it straight on over a bend, or 0: on the inside of it, if there is room. */
function around(p: PlayerCar) {
  const path = p.world.path; for (const h of path.hops) {
    const s = path.delta(p.progress, h.s); if (s < -1 || s > 8 + p.v * .8) continue; let bend = 0; for (let x = 0; x < p.v * .75; x += 2) bend += path.k[path.index(h.s + x)] * 2;
    const d = h.d + Math.sign(bend) * (h.w + 1.6); if (Math.abs(bend) > .35 && Math.abs(d) < path.widthAt(h.s) - 1) return d;
  } return 0;
}
/** Stand-in human for cars and bikes: does everything itself, as a player has to. Steers at a point ahead, on the inside of a bend, lifts and brakes for one that is too sharp, and goes round spills and moving things. Finds its way back from anywhere, and backs out of a corner. */
export function drive(p: PlayerCar): Controls {
  const path = p.world.path, c = noControls(), v = Math.abs(p.v), far = 6 + v * .2, k = path.k[path.index(p.progress + far)], room = path.widthAt(p.progress + far) - 2, line = around(p) || clearLine(p);
  path.frame(p.progress + far, f);
  const to = f.pos.clone().addScaledVector(f.right, line || clamp(k * 26, -room, room)).sub(p.pos), fwd = V(0, 0, -1).applyQuaternion(p.quat), up = V(0, 1, 0).applyQuaternion(p.quat); if (p.spec.kind === 'bike') up.applyAxisAngle(fwd, -p.lean); // a leaning rider still looks along the level
  const right = fwd.clone().cross(up), err = Math.atan2(to.dot(right), to.dot(fwd));
  // The turn that ends at that point, as a share of what the wheel can do right now.
  c.steer = clamp(2 * v * Math.sin(clamp(err, -1.57, 1.57)) / Math.max(4, to.length()) / Math.max(.2, p.lock(Math.sign(err))), -1, 1); if (Math.abs(err) > 1.57) c.steer = Math.sign(err); c.steer = Math.sign(c.steer) * (Math.sqrt(.36 + 1.6 * Math.abs(c.steer)) - .6) / .8;
  let much = Math.abs(err) > 1.8 ? v - 7 : Math.abs(err) > .9 ? v - 14 : -9; // too fast by so much, for the worst bend ahead that can still be braked for
  for (let s = 0; s < 4 + v * v / 80; s += 3) { const i = path.index(p.progress + s); if (!path.loop[i] && !path.gap[i]) much = Math.max(much, v - Math.sqrt(p.hold * .97 / (Math.abs(path.k[i]) + 1e-4) + 80 * Math.max(0, s - 4))); }
  c.gas = much < .3; c.brake = much > 2.5; c.boost = Math.abs(err) < .15 && much < -6 && p.boost > (p.boosting ? .05 : .5);
  let s = stuck.get(p); if (!s || Math.abs(p.now - s.last) > .3) stuck.set(p, s = { since: p.now, back: 0, last: 0 }); s.last = p.now; if (v > 1.5 || p.flying || p.lost) s.since = p.now;
  if (p.now - s.since > (p.offRoad ? 4 : .9)) { s.back = p.now + .9; s.since = p.now; } if (p.now < s.back) { c.gas = c.boost = false; c.brake = true; c.steer = -Math.sign(c.steer); }
  return c;
}
/** The same for whatever flies. */
export const fly = (p: PlayerPlane): Controls => p.guide(noControls());
