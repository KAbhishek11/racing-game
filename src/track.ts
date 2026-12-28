import { Path } from './path';
import { Collider } from './racers';

export interface TrackLayout {
  colliders: Collider[];
  /** Block towers under raised road. */ supports: { x: number; z: number; y0: number; top: number; yaw: number }[];
  /** Corner arrow boards; dir is the way the road bends. */ chevrons: { x: number; y: number; z: number; yaw: number; dir: number }[];
  /** Posts holding the loop. */ braces: { x: number; z: number; y0: number; yaw: number; h: number }[];
}

/** Places everything that holds up or decorates a toy track. */
export function trackLayout(path: Path): TrackLayout {
  const out: TrackLayout = { colliders: [], supports: [], chevrons: [], braces: [] }, hw = path.halfWidth;
  /** True where a point is over solid ground at that height. */
  const solid = (x: number, z: number, y0: number, r: number) => !path.def.grounds || path.def.grounds.some(g => Math.abs(g.y - y0) < .1 && x > g.x0 + r && x < g.x1 - r && z > g.z0 + r && z < g.z1 - r);
  /** True where another, lower stretch of road passes. */
  const crossed = (i: number, x: number, z: number, r: number) => path.pos.some((p, j) => Math.abs(p.y - path.pos[i].y) > 3 && p.y < path.pos[i].y && Math.hypot(p.x - x, p.z - z) < path.hw[j] + r);
  const yaw = (i: number) => Math.atan2(-path.tan[i].x, -path.tan[i].z);
  for (let i = 0; i < path.n; i += 9) {
    if (Math.abs(path.k[i]) < .034 || path.gap[i] || path.loop[i]) continue;
    const s = -Math.sign(path.k[i]), p = path.pos[i].clone().addScaledVector(path.right[i], s * (path.hw[i] + 1.7));
    if (!solid(p.x, p.z, path.base[i] || 0, 1.2) || path.pos.some((q, j) => Math.abs(q.y - p.y) < 9 && Math.hypot(q.x - p.x, q.z - p.z) < path.hw[j] + 1.2)) continue; // never over the edge or on another road
    out.chevrons.push({ x: p.x, y: p.y, z: p.z, yaw: yaw(i), dir: -s });
  }
  // Both ends of a jump stand on a tower of their own, however low they are; the others follow at even steps.
  const ends: number[] = []; for (let i = 0; i < path.n; i++) if (path.gap[i] !== path.gap[(i + 1) % path.n]) ends.push(path.gap[i] ? (i + 3) % path.n : (i - 2 + path.n) % path.n);
  for (const i of [...ends, ...Array.from({ length: Math.ceil(path.n / 13) }, (_, j) => j * 13).filter(i => !ends.some(e => Math.abs(path.delta(e * path.ds, i * path.ds)) < 7))]) {
    const p = path.pos[i], y0 = path.base[i] || 0; if (p.y - y0 < (ends.includes(i) ? .8 : 1.6) || path.gap[i] || path.loop[i] || [-3, 0, 3].some(o => path.surface[(i + o + path.n) % path.n] !== 'track') || !solid(p.x, p.z, y0, 1.6) || crossed(i, p.x, p.z, 3)) continue;
    out.supports.push({ x: p.x, z: p.z, y0, top: p.y - .5, yaw: yaw(i) });
    out.colliders.push({ t: 'cyl', x: p.x, z: p.z, r: 2.4, y0, y1: p.y - .5, support: true });
  }
  let li = -1; for (const loop of [path.def.loop ?? []].flat()) {
    li = path.loop.findIndex((v, i) => v === 1 && !path.loop[(i + path.n - 1) % path.n] && Math.hypot(path.pos[i].x - loop.x, path.pos[i].z - loop.z) < loop.shift + 12); if (li < 0) continue;
    for (const side of [loop.shift + hw + 2.4, -hw - 2.4]) {
      const p = path.pos[li].clone().addScaledVector(path.right[li], side), y0 = path.base[li] || 0;
      out.braces.push({ x: p.x, z: p.z, y0, yaw: yaw(li), h: p.y - y0 + loop.radius * 2 + 2.5 });
      out.colliders.push({ t: 'cyl', x: p.x, z: p.z, r: 1.2, y0, y1: p.y + 20 });
    }
  }
  return out;
}
