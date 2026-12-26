import * as THREE from 'three';
import { Path, clamp } from './path';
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
 * The picture draws it and the flying help follows it, so what you see is what you get. Golden hoops are off to the side and do not bend it.
 */
export function airway(path: Path, gates: Gate[], s: number, time: number, out: THREE.Vector3) {
  const f = path.wrap(s) / path.ds, i = Math.floor(f) % path.n; out.copy(path.pos[i]).lerp(path.pos[(i + 1) % path.n], f - Math.floor(f));
  const a = nearest(path, gates, s, -1), da = far, b = nearest(path, gates, s, 1), db = far; if (!a || !b) return out;
  // Between two hoops close together one bend hands over to the other, so the line is dead centre in both.
  const reach = Math.min(REACH, Math.max(1, da + db)); lean(path, a, time, ease(1 - da / reach), out); if (db) lean(path, b, time, ease(1 - db / reach), out);
  return out;
}
