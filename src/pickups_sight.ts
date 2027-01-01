import * as THREE from 'three';
import { airway } from './airway';
import { besideOf } from './beside';
import { V, newFrame } from './path';
import { gatePos, type World } from './racers';
import { flies } from './specs';
import { trackLayout } from './track';

/** Where the lens usually is behind each kind of vehicle, about as in camera.ts: this far back and this high. */
const LENS = { car: [6.1, 2.15], bike: [5.5, 1.95], plane: [9.4, 3.5], paper: [9.4, 3.5], copter: [9.8, 3.7] };
/** From how near to how far off it is looked for, in steps; how far to the side of straight on the picture still shows it well, as a cosine; how much of the way before the point asked about may be hidden, as that is the thing itself. */
const NEAR = 10, STEP = 2.5, MOST = 110, WIDE = Math.cos(.72), SKIN = 1.6;
/** A road from the side: how thick it is, and how high the lip or rail on its edge. */
const THICK = 1, LIP = 1.1, CELL = 4;
interface Block { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number; /** A cylinder of this radius in the middle, or a board turned by this angle. */ r?: number; yaw?: number }
const known = new WeakMap<World, Sight>(), f = newFrame(), eye = V(), on = V(), q = V();

/** Whether whoever drives along the middle of the course sees something on it coming, past furniture, arrow boards, crests, rails and whatever stands beside the road. */
export class Sight {
  static of(w: World) { let s = known.get(w); if (!s) known.set(w, s = new Sight(w)); return s; }
  private blocks: Block[]; private cells = new Map<number, number[]>(); private air: boolean;
  private constructor(private w: World) {
    this.air = flies(w.kind); const p = w.path, cyl = (x: number, z: number, r: number, y0: number, y1: number): Block => ({ x0: x - r, x1: x + r, z0: z - r, z1: z + r, y0, y1, r });
    this.blocks = w.colliders.map(c => c.t === 'box' ? { x0: c.min.x, x1: c.max.x, y0: c.min.y, y1: c.max.y, z0: c.min.z, z1: c.max.z } : cyl(c.x, c.z, c.r, c.y0, c.y1));
    for (const m of w.movers) if (m.r && m.move.k === 'still') { const [x, y, z] = m.move.at; this.blocks.push(cyl(x, z, m.r, y, y + m.h)); }
    if (this.air) return; for (const b of trackLayout(p).chevrons) this.blocks.push({ x0: b.x - 1.9, x1: b.x + 1.9, y0: b.y + .9, y1: b.y + 3.6, z0: b.z - 1.9, z1: b.z + 1.9, yaw: b.yaw });
    p.pos.forEach((o, i) => { if (p.gap[i]) return; const far = p.hw[i] + 2; for (let x = Math.floor((o.x - far) / CELL); x <= (o.x + far) / CELL; x++) for (let z = Math.floor((o.z - far) / CELL); z <= (o.z + far) / CELL; z++) { const k = x * 4096 + z, l = this.cells.get(k); if (l) l.push(i); else this.cells.set(k, [i]); } }); // every sample in all the squares its road reaches
  }
  private key(x: number, z: number) { return Math.floor(x / CELL) * 4096 + Math.floor(z / CELL); }
  /** From how far before `at` the point can be seen all the way up to it: 0 if not even from close by, `most` at best. */
  from(at: number, to: THREE.Vector3, most = MOST) { for (let d = NEAR; d <= most; d += STEP) if (!this.clear(at - d, to)) return d === NEAR ? 0 : d - STEP; return most; }
  /** Puts the lens where it is when the vehicle is `s` along the way through the hoops. */
  private behind(s: number) { const p = this.w.path, [back, high] = LENS[this.w.kind]; airway(p, this.w.gates, s, 0, eye); airway(p, this.w.gates, s + 24, 0, on).sub(eye).normalize(); eye.addScaledVector(on, -back).y += high; }
  /** Whether something this big, seen from `d` before it, lies clear of the rims of the next two hoops, and of any golden one near them, in the picture: well inside or well outside, not across. A hoop that sways is looked at in the middle and at both ends. */
  pastHoops(at: number, to: THREE.Vector3, d: number, size: number) {
    const p = this.w.path, s = p.wrap(at - d), g = this.w.gates.filter(x => !x.gold).sort((a, b) => p.wrap(a.s - s) - p.wrap(b.s - s)).slice(0, 2).concat(this.w.gates.filter(x => x.gold && p.wrap(x.s - s) < d + 60)), u = V(), v = V(), mid = V(); this.behind(at - d); q.copy(to).sub(eye); const wide = size / q.length(); q.normalize();
    for (const h of g) { u.crossVectors(h.dir, v.set(0, 1, 0)).normalize(); v.crossVectors(u, h.dir); for (const t of h.sway ? [0, .25, .75] : [0]) { gatePos(h, t * (h.sway?.time ?? 0), mid); for (let i = 0; i < 40; i++) { const a = i / 20 * Math.PI; on.copy(mid).addScaledVector(u, Math.cos(a) * h.r).addScaledVector(v, Math.sin(a) * h.r).sub(eye); const l = on.length(); if (on.normalize().angleTo(q) < wide + .45 / l) return false; } } }
    return true;
  }
  /** Seen by one who is `s` along the course? */
  clear(s: number, to: THREE.Vector3) {
    const p = this.w.path, [back, high] = LENS[this.w.kind]; if (this.air) this.behind(s); else { p.frame(s, f); if (p.loop[p.index(s)]) return false; on.copy(f.tan); eye.copy(f.pos).addScaledVector(f.tan, -back).addScaledVector(f.up, high); }
    q.copy(to).sub(eye); const l = q.length(); if (q.dot(on) < l * WIDE) return false; const end = 1 - SKIN / l; for (const b of this.blocks) if (this.hits(b, end)) return false; return this.air || this.overRoad(l, end);
  }
  /** Is this between the eye and `end` of the way? What the lens itself is in does not count: the camera steps out of that. */
  private hits(b: Block, end: number) {
    let a = 0, z = end; const cut = (o: number, d: number, lo: number, hi: number) => { if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) z = -1; return; } let u = (lo - o) / d, v = (hi - o) / d; if (u > v) [u, v] = [v, u]; a = Math.max(a, u); z = Math.min(z, v); };
    cut(eye.x, q.x, b.x0, b.x1); if (a > z) return false; cut(eye.z, q.z, b.z0, b.z1); if (a > z) return false; cut(eye.y, q.y, b.y0, b.y1); if (a > z) return false;
    const x = eye.x - (b.x0 + b.x1) / 2, y = eye.z - (b.z0 + b.z1) / 2;
    if (b.r) { const A = q.x * q.x + q.z * q.z, B = x * q.x + y * q.z, C = x * x + y * y - b.r * b.r, D = B * B - A * C; if (D < 0) return false; if (A > 1e-6) { a = Math.max(a, (-B - Math.sqrt(D)) / A); z = Math.min(z, (-B + Math.sqrt(D)) / A); } }
    if (b.yaw !== undefined) { const s = Math.sin(b.yaw), c = Math.cos(b.yaw); cut(x * c - y * s, q.x * c - q.z * s, -1.85, 1.85); cut(x * s + y * c, q.x * s + q.z * c, -.2, .2); }
    return a <= z && a > 0;
  }
  /** Goes along the line and looks for road that comes in between: a crest, a rail, another part of the course. Away from the road, for things that stand there. */
  private overRoad(l: number, end: number) {
    const p = this.w.path, map = besideOf(p);
    for (let t = 2; t < l * end; t += .8) {
      const x = eye.x + q.x * t / l, y = eye.y + q.y * t / l, z = eye.z + q.z * t / l; let near = false;
      for (const k of this.cells.get(this.key(x, z)) ?? []) {
        const o = p.pos[k], T = p.tan[k], R = p.right[k], U = p.up[k], dx = x - o.x, dy = y - o.y, dz = z - o.z; if (Math.abs(dx * T.x + dy * T.y + dz * T.z) > .8) continue; const d = Math.abs(dx * R.x + dy * R.y + dz * R.z) - p.hw[k], h = dx * U.x + dy * U.y + dz * U.z; if (d > 1.8 || Math.abs(h) > 7) continue; if (h > -THICK) near = true;
        if (d < .1 ? h < .1 && h > -THICK : d < .8 && p.wall[k] && h < LIP && h > -THICK) return false;
      }
      if (!near) { const h = map.at(x, z, y); if (h > y) return false; }
    }
    return true;
  }
}
