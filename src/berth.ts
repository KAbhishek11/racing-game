import * as THREE from 'three';
import { World, moverPose } from './racers';

const V = () => new THREE.Vector3(), r = V(), u = V(), f = V(), p = V(), n = V(), at = V(), q = new THREE.Quaternion(), tip = V();
/** Furthest that a plane is shown from where it really is. */ const MOST = 2;
/** Skirting, door frames, glazing bars and pictures stand out this far from the walls. */ const TRIM = .6;
/**
 * A plane is steered as a small ball, or nobody would get through anything; its wings are wider than that. So near something solid
 * it is shown a little further away, by as much as its wings and nose need just then. `half`: half its width, height and length.
 */
export function berth(w: World, pos: THREE.Vector3, quat: THREE.Quaternion, half: THREE.Vector3, time: number, out: THREE.Vector3) {
  r.set(1, 0, 0).applyQuaternion(quat); u.set(0, 1, 0).applyQuaternion(quat); f.set(0, 0, 1).applyQuaternion(quat); out.set(0, 0, 0); const far = half.length(), b = w.bounds;
  const size = () => half.x * Math.abs(r.dot(n)) + half.y * Math.abs(u.dot(n)) + half.z * Math.abs(f.dot(n));
  const push = (d: number) => { const s = size() - d; if (s > 0) out.addScaledVector(n, s); };
  for (let k = 0; k < 2; k++) {
    for (const c of w.colliders) {
      p.copy(pos).add(out); if (c.t === 'cyl') { tube(c.x, c.z, c.r, c.y0, c.y1); continue; }
      if (p.x < c.min.x - far || p.x > c.max.x + far || p.y < c.min.y - far || p.y > c.max.y + far || p.z < c.min.z - far || p.z > c.max.z + far) continue;
      n.set(p.x - Math.max(c.min.x, Math.min(c.max.x, p.x)), p.y - Math.max(c.min.y, Math.min(c.max.y, p.y)), p.z - Math.max(c.min.z, Math.min(c.max.z, p.z))); const d = n.length(); if (d > far) continue; if (d > 1e-4) { n.divideScalar(d); push(d); continue; }
      let deep = Infinity; for (const a of ['x', 'y', 'z'] as const) for (const s of [-1, 1]) { const e = s > 0 ? c.max[a] - p[a] : p[a] - c.min[a]; if (e < deep) { deep = e; n.set(0, 0, 0); n[a] = s; } } push(-deep); // its middle is inside: out by the nearest face
    }
    for (const m of w.movers) if (m.r) { moverPose(m, time, at, q, tip); p.copy(pos).add(out); tube(tip.x, tip.z, m.r, tip.y, tip.y + m.h); }
    if (b.round) { p.copy(pos).add(out); const l = Math.hypot(p.x, p.z) || 1; n.set(-p.x / l, 0, -p.z / l); push(b.x - l - TRIM); } else for (const a of ['x', 'z'] as const) for (const s of [-1, 1]) { p.copy(pos).add(out); n.set(0, 0, 0); n[a] = -s; push(b[a] - s * p[a] - TRIM); }
    p.copy(pos).add(out); n.set(0, 1, 0); push(p.y);
  }
  function tube(x: number, z: number, rad: number, y0: number, y1: number) {
    const dx = p.x - x, dz = p.z - z, l = Math.hypot(dx, dz) || 1; if (l < rad && p.y > y0 && p.y < y1) { const over = Math.min(y1 - p.y, p.y - y0); if (over < rad - l) n.set(0, y1 - p.y < p.y - y0 ? 1 : -1, 0); else n.set(dx / l, 0, dz / l); push(-Math.min(over, rad - l)); return; }
    const side = Math.max(0, l - rad), y = p.y > y1 ? p.y - y1 : p.y < y0 ? p.y - y0 : 0, d = Math.hypot(side, y); if (d > far || d < 1e-4) return; n.set(dx / l * side, y, dz / l * side).divideScalar(d); push(d);
  }
  return out.clampLength(0, MOST);
}
