import * as THREE from 'three';
import { Path, clamp } from './path';
import { PlayerCopter } from './copter';
import { HAND, type PlayerPlane } from './plane';
import { Gate, gatePos } from './racers';

const at = new THREE.Vector3(), REACH = 34;
const ease = (t: number) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
/** The hoop nearest behind s (way -1) or ahead of it (way 1), and how far off it is. */
let far = 0;
function nearest(path: Path, gates: Gate[], s: number, way: 1 | -1) { let best: Gate | undefined; far = Infinity; for (const g of gates) if (!g.gold) { const d = way > 0 ? path.wrap(g.s - s) : path.wrap(s - g.s); if (d < far) { far = d; best = g; } } return best; }
/** Adds k of the way from the course to hoop g. */
function lean(path: Path, g: Gate, time: number, k: number, out: THREE.Vector3) { if (k > 0) out.addScaledVector(gatePos(g, time, at).sub(path.pos[path.index(g.s + .01)]), k); }
/**
 * The road in the air: the course line, bent so that it runs through the middle of every hoop where that hoop is right now.
 * The picture draws it. Golden hoops are off to the side and do not bend it.
 */
export function airway(path: Path, gates: Gate[], s: number, time: number, out: THREE.Vector3) {
  const f = path.wrap(s) / path.ds, i = Math.floor(f) % path.n; out.copy(path.pos[i]).lerp(path.pos[(i + 1) % path.n], f - Math.floor(f));
  const a = nearest(path, gates, s, -1), da = far, b = nearest(path, gates, s, 1), db = far; if (!a || !b) return out;
  // Between two hoops close together one bend hands over to the other, so the line is dead centre in both.
  const reach = Math.min(REACH, Math.max(1, da + db)); lean(path, a, time, ease(1 - da / reach), out); if (db) lean(path, b, time, ease(1 - db / reach), out);
  return out;
}

/** Where the plane gets to within a time t if the keys are let go now, seen from where it is: straight on, levelling off as it does by itself, and carried by whatever air it is in. */
export function heading(p: PlayerPlane, t: number, out: THREE.Vector3) {
  if (p instanceof PlayerCopter) return p.coast(t, out);
  const paper = p.world.kind === 'paper', air = paper ? 1.1 : 2.4, r = HAND.level, gone = Math.exp(-r * t), up = Math.sin(p.pitch) * p.v * ((1 - gone) * 2 / r - t * gone);
  out.set(-Math.sin(p.yaw) * p.v * t, up, -Math.cos(p.yaw) * p.v * t).addScaledVector(p.air, (1 - Math.exp(-air * t)) / air); if (paper) out.y -= p.sink() * t; return out;
}
const go = new THREE.Vector3(), to = new THREE.Vector3(), sway = new THREE.Vector3();
/** How far from its middle the plane goes through hoop g if the keys are let go now, counting where a swaying hoop will be by then. Infinity when it is not heading for that side of it. `out`: how far the hoop moves until then. */
export function passes(p: PlayerPlane, g: Gate, time: number, out = sway) {
  if (p.v < 3) return Infinity; // hanging still
  let t = gatePos(g, time, at).distanceTo(p.pos) / Math.max(10, p.v); out.set(0, 0, 0);
  for (let i = 0; i < 2; i++) { // once more with the better guess at when
    gatePos(g, time + t, to).sub(p.pos); heading(p, t, go); const deep = to.dot(g.dir), pace = go.dot(g.dir); out.copy(to).add(p.pos).sub(at); if (deep <= 0 || pace < t * p.v * .15) return Infinity; t *= deep / pace;
  }
  return heading(p, t, go).sub(gatePos(g, time + t, to).sub(p.pos)).length();
}
