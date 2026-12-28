import { V, clamp, newFrame } from './path';
import { PlayerCar, clearLine } from './car';
import type { PlayerPlane } from './plane';
import { Controls, noControls } from './racers';

const f = newFrame();

/** Stand-in human: steers at a point ahead, with limited steering and no perfect line, and goes round spills and moving things. */
export function drive(p: PlayerCar): Controls {
  const path = p.world.path, c = noControls();
  path.frame(p.progress + 7 + p.v * .22, f);
  const to = f.pos.clone().addScaledVector(f.right, clearLine(p)).sub(p.pos), fwd = V(0, 0, -1).applyQuaternion(p.quat), up = V(0, 1, 0).applyQuaternion(p.quat); if (p.spec.kind === 'bike') up.applyAxisAngle(fwd, -p.lean); // a leaning rider still looks along the level
  const right = fwd.clone().cross(up);
  const err = Math.atan2(to.dot(right), to.dot(fwd));
  c.steer = clamp(err * 3, -1, 1); c.brake = Math.abs(err) > .42 && p.v > 30; c.boost = Math.abs(err) < .15 && p.boost > (p.boosting ? .05 : .5);
  return c;
}
/** The same for whatever flies. */
export const fly = (p: PlayerPlane): Controls => p.guide(noControls());
