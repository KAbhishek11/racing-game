import * as THREE from 'three';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Frame-rate independent smoothing factor. */
export const damp = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);
const smooth = (t: number) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const UP = V(0, 1, 0);

/** What the wheels are on. 'track' is the toy track; everything else is something found on the table. */
export type SurfaceKind = 'track' | 'table' | 'cloth' | 'wood' | 'metal' | 'book' | 'card' | 'stone' | 'felt';
/** A place on the lap: x, z, then the height too where the road crosses over itself. */
export type At = [number, number] | [number, number, number];
/** A stretch of the lap that runs over a household object instead of toy track. */
export interface SurfaceDef {
  id: string; kind: SurfaceKind;
  /** Start and end in racing direction: x, z. */ from: At; to: At;
  /** Height of the driving surface; the road is dead level across the whole object. */ y: number;
  /** Force the edges: true for rails, false for open. Left out, anything low over solid ground is open. */ rail?: boolean;
  /** Follows the heights of the path instead of lying level, for planks and folded sheets; y then only says about where. */ slope?: boolean;
}
export interface SurfaceSpan extends SurfaceDef { /** First and last sample on the object; may wrap past the end of the lap. */ i0: number; i1: number }

/** A flat top cars can roll on beside the road: a table, a worktop. No ground beside the road means it always has rails. */
export interface Ground { x0: number; x1: number; z0: number; z1: number; y: number; /** What it feels and sounds like; 'table' if left out. */ kind?: SurfaceKind }
/** Something spilled on the road. How each one drives is in PATCHES in specs.ts. */
export type PatchKind = 'flour' | 'milk' | 'butter' | 'ice' | 'honey' | 'crumbs' | 'oil';
export interface PatchDef { kind: PatchKind; at: At; /** Sideways centre. */ d: number; /** Half width. */ w: number; /** Length along the road. */ len: number; /** What it is called on screen, if not what its kind is called. */ say?: string }
export interface Patch extends PatchDef { /** Distance along the lap of its middle. */ s: number }
/** Spring pad that throws a car into the air. power 1 clears about 18 units at normal speed. */
export interface HopDef { at: At; d: number; w: number; power?: number }
export interface Hop { s: number; d: number; w: number; power: number }
type Loop = { x: number; z: number; radius: number; shift: number }; type Gap = { from: At; to: At };

export interface PathDef {
  points: [number, number, number][];
  halfWidth: number;
  /** Lean into corners (radians per unit of curvature x 100). */
  bank?: number;
  /** Stretches that lean by their own amount, x, z to x, z: a bend in an old tyre, or flat floor with 0. */ banks?: { from: At; to: At; bank: number }[];
  /** Vertical loop inserted at the path point nearest (x, z). */
  loop?: Loop | Loop[];
  /** Jump: no road between these two points. */
  gap?: Gap | Gap[];
  /** Points where boost pads sit: x, z, lateral offset, then the height where the road crosses over itself. */
  pads?: ([number, number, number] | [number, number, number, number])[];
  surfaces?: SurfaceDef[];
  /** What the road is made of between the surfaces; toy track if left out. */ base?: SurfaceKind;
  /** Narrower places such as bridges. The road eases in and out of them. */ narrows?: { id?: string; from: At; to: At; halfWidth: number }[];
  patches?: PatchDef[]; hops?: HopDef[]; grounds?: Ground[];
}

export interface Frame { pos: THREE.Vector3; tan: THREE.Vector3; up: THREE.Vector3; right: THREE.Vector3; k: number }
export const newFrame = (): Frame => ({ pos: V(), tan: V(), up: V(), right: V(), k: 0 });

/** A closed racing line, resampled to even spacing with an orientation at every sample. */
export class Path {
  pos: THREE.Vector3[] = []; tan: THREE.Vector3[] = []; up: THREE.Vector3[] = []; right: THREE.Vector3[] = [];
  /** Signed sideways curvature: positive bends right. */
  k: Float32Array;
  gap: Uint8Array; loop: Uint8Array;
  /** Half width at every sample; halfWidth is the usual one. */ hw: Float32Array;
  /** 1 where the edge is a lip or rail, 0 where a car can roll off onto solid ground. */ wall: Uint8Array;
  /** Height of solid ground under every sample, NaN where there is none. */ base: Float32Array;
  n: number; ds: number; length: number; halfWidth: number;
  pads: { s: number; d: number }[] = []; patches: Patch[] = []; hops: Hop[] = [];
  /** Surface at every sample, and the objects themselves. */
  surface: SurfaceKind[] = []; surfaces: SurfaceSpan[] = [];
  maxK = 0;

  constructor(public def: PathDef) {
    this.halfWidth = def.halfWidth;
    const curve = new THREE.CatmullRomCurve3(def.points.map(p => V(...p)), true, 'centripetal');
    let raw = curve.getSpacedPoints(Math.max(1600, Math.ceil(curve.getLength() / 1.5))).slice(0, -1);
    let ups = raw.map(() => UP.clone());
    let isLoop = raw.map(() => 0);

    for (const { x, z, radius, shift } of [def.loop ?? []].flat()) {
      const at = nearestXZ(raw, x, z), n = raw.length;
      const fwd = raw[(at + 3) % n].clone().sub(raw[(at - 3 + n) % n]).setY(0).normalize();
      const right = fwd.clone().cross(UP), base = raw[at].clone();
      const step = raw[0].distanceTo(raw[1]), reach = Math.round(40 / step);
      // Ease the road sideways before and after, so the loop's exit clears its entry.
      for (let i = -reach; i <= reach; i++) {
        const side = i <= 0 ? -1 : 1;
        raw[(at + i + n) % n].addScaledVector(right, side * shift * .5 * smooth((1 - Math.abs(i) / reach) * 1.4));
      }
      const pts: THREE.Vector3[] = [], us: THREE.Vector3[] = [], count = Math.round(2 * Math.PI * radius / step);
      for (let i = 1; i < count; i++) {
        const a = i / count * Math.PI * 2;
        pts.push(base.clone().addScaledVector(fwd, Math.sin(a) * radius).addScaledVector(UP, (1 - Math.cos(a)) * radius)
          .addScaledVector(right, shift * (a / (2 * Math.PI) - Math.sin(a) / (2 * Math.PI) - .5)));
        us.push(UP.clone().multiplyScalar(Math.cos(a)).addScaledVector(fwd, -Math.sin(a)));
      }
      raw[at].copy(base).addScaledVector(right, -shift / 2);
      raw = [...raw.slice(0, at + 1), ...pts, ...raw.slice(at + 1)];
      ups = [...ups.slice(0, at + 1), ...us, ...ups.slice(at + 1)];
      isLoop = [...isLoop.slice(0, at + 1), ...pts.map(() => 1), ...isLoop.slice(at + 1)];
    }

    // Even resample.
    const cum = [0], m = raw.length;
    for (let i = 0; i < m; i++) cum.push(cum[i] + raw[i].distanceTo(raw[(i + 1) % m]));
    this.length = cum[m];
    this.n = Math.round(this.length); this.ds = this.length / this.n;
    this.k = new Float32Array(this.n); this.gap = new Uint8Array(this.n); this.loop = new Uint8Array(this.n); this.wall = new Uint8Array(this.n); this.base = new Float32Array(this.n); this.hw = new Float32Array(this.n).fill(def.halfWidth);
    for (let i = 0, j = 0; i < this.n; i++) {
      const s = i * this.ds;
      while (cum[j + 1] < s) j++;
      const t = (s - cum[j]) / (cum[j + 1] - cum[j]), b = (j + 1) % m;
      this.pos.push(raw[j].clone().lerp(raw[b], t));
      this.up.push(ups[j].clone().lerp(ups[b], t));
      this.loop[i] = isLoop[j] | isLoop[b];
    }
    const at = (i: number) => (i + this.n) % this.n;
    // Household objects: level across the object, with a short ramp either side. `far` is the distance to the nearest object.
    this.surface = Array(this.n).fill(def.base ?? 'track'); const far = new Float32Array(this.n).fill(1e3), RAMP = 12;
    for (const d of def.surfaces ?? []) {
      const i0 = this.near(d.from), i1 = this.near(d.to); this.surfaces.push({ ...d, i0, i1 });
      for (let i = i0; ; i = at(i + 1)) { this.surface[i] = d.kind; if (!d.slope) { this.pos[i].y = d.y; far[i] = 0; } if (i === i1) break; }
    }
    const dry = this.pos.map(p => p.y); // heights before any ramps
    for (const d of this.surfaces) if (!d.slope) for (const [from, dir] of [[d.i0, -1], [d.i1, 1]]) for (let o = 1; o < 24 && far[at(from + o * dir)]; o++) {
      const i = at(from + o * dir); far[i] = Math.min(far[i], o); if (o < RAMP) this.pos[i].y = lerp(d.y, dry[i], smooth(o / RAMP));
    }
    for (const d of this.surfaces) if (!d.slope) { // two objects close together share a single ramp
      let gap = 1; while (gap < 2 * RAMP && far[at(d.i1 + gap)]) gap++;
      if (gap < 2 * RAMP) for (let o = 1; o < gap; o++) this.pos[at(d.i1 + o)].y = lerp(d.y, dry[at(d.i1 + gap)], smooth(o / gap));
    }
    for (let i = 0; i < this.n; i++) this.tan.push(this.pos[at(i + 1)].clone().sub(this.pos[at(i - 1)]).normalize());
    for (let i = 0; i < this.n; i++) {
      this.right.push(this.tan[i].clone().cross(this.up[i]).normalize());
      this.k[i] = this.tan[at(i + 2)].clone().sub(this.tan[at(i - 2)]).dot(this.right[i]) / (4 * this.ds);
    }
    this.k = blur(blur(this.k, 3), 3);
    for (const w of def.narrows ?? []) {
      const i0 = this.near(w.from), i1 = this.near(w.to); for (let i = i0; ; i = at(i + 1)) { this.hw[i] = w.halfWidth; if (i === i1) break; }
      for (const [from, dir] of [[i0, -1], [i1, 1]]) for (let o = 1; o < 14; o++) { const i = at(from + o * dir); this.hw[i] = Math.min(this.hw[i], lerp(w.halfWidth, def.halfWidth, smooth(o / 14))); }
    }
    const bank = new Float32Array(this.n), lean = new Float32Array(this.n).fill(def.bank ?? 0);
    for (const b of def.banks ?? []) for (let i = this.near(b.from), i1 = this.near(b.to); ; i = at(i + 1)) { lean[i] = b.bank; if (i === i1) break; }
    for (let i = 0; i < this.n; i++) bank[i] = this.loop[i] ? 0 : clamp(this.k[i] * 100 * lean[i], -.42, .42);
    const soft = blur(blur(bank, 7), 7).map((b, i) => b * smooth((far[i] - 1) / 13));
    for (let i = 0; i < this.n; i++) {
      this.up[i].copy(this.right[i]).cross(this.tan[i]).normalize();
      if (soft[i]) {
        this.up[i].applyAxisAngle(this.tan[i], soft[i]);
        this.right[i].copy(this.tan[i]).cross(this.up[i]).normalize();
        this.pos[i].y += Math.abs(Math.sin(soft[i])) * this.hw[i]; // keep the low edge off the table
      }
      this.maxK = Math.max(this.maxK, Math.abs(this.k[i]));
    }
    // The leaning has moved the middle of the road up and down: point it the way it really goes now, or cars would leave a road that only seems to climb.
    for (let i = 0; i < this.n; i++) if (soft[at(i - 1)] || soft[at(i + 1)]) { this.tan[i].copy(this.pos[at(i + 1)]).sub(this.pos[at(i - 1)]).normalize(); this.right[i].copy(this.tan[i]).cross(this.up[i]).normalize(); this.up[i].copy(this.right[i]).cross(this.tan[i]); }
    for (const g of [def.gap ?? []].flat()) { const a = this.near(g.from), b = this.near(g.to); for (let i = a; i !== b; i = at(i + 1)) this.gap[i] = 1; }
    for (const [x, z, d, y] of def.pads ?? []) this.pads.push({ s: this.near(y === undefined ? [x, z] : [x, z, y]) * this.ds, d });
    for (const p of def.patches ?? []) this.patches.push({ ...p, s: this.near(p.at) * this.ds });
    for (const h of def.hops ?? []) this.hops.push({ s: this.near(h.at) * this.ds, d: h.d, w: h.w, power: h.power ?? 1 });
    for (let i = 0; i < this.n; i++) {
      const p = this.pos[i]; let y = NaN; for (const g of def.grounds ?? []) if (p.x > g.x0 && p.x < g.x1 && p.z > g.z0 && p.z < g.z1 && g.y <= p.y + .3 && !(y > g.y)) y = g.y;
      this.base[i] = y; const s = this.surfaces.find(s => at(i - s.i0) <= at(s.i1 - s.i0));
      this.wall[i] = +(s?.rail ?? (this.surface[i] === 'track' || this.gap[i] === 1 || !(p.y - y <= 2.5)));
    }
  }

  /** Sample at a place on the lap. Only looks at pos, as surfaces are placed before the directions are known. */
  private near(a: At) {
    if (a.length === 2) return this.indexNear(a[0], a[1]);
    let best = 0, bd = Infinity; this.pos.forEach((p, i) => { const d = (p.x - a[0]) ** 2 + (p.y - a[2]) ** 2 + (p.z - a[1]) ** 2; if (d < bd) { bd = d; best = i; } }); return best;
  }
  widthAt(s: number) { return this.hw[this.index(s)]; }
  surfaceAt(s: number) { return this.surface[this.index(s)]; }
  wrap(s: number) { return ((s % this.length) + this.length) % this.length; }
  index(s: number) { return Math.floor(this.wrap(s) / this.ds) % this.n; }
  /** Shortest signed distance along the lap from a to b. */
  delta(a: number, b: number) { const d = this.wrap(b - a); return d > this.length / 2 ? d - this.length : d; }
  indexNear(x: number, z: number) { return nearestXZ(this.pos, x, z); }

  frame(s: number, out: Frame) {
    const f = this.wrap(s) / this.ds, i = Math.floor(f) % this.n, j = (i + 1) % this.n, t = f - Math.floor(f);
    out.pos.copy(this.pos[i]).lerp(this.pos[j], t);
    out.tan.copy(this.tan[i]).lerp(this.tan[j], t).normalize();
    out.up.copy(this.up[i]).lerp(this.up[j], t);
    out.right.copy(out.tan).cross(out.up).normalize();
    out.up.copy(out.right).cross(out.tan);
    out.k = lerp(this.k[i], this.k[j], t);
    return out;
  }

  /** Nearest sample to p. Pass `around` to search only that stretch, so crossing sections don't steal the match. */
  nearest(p: THREE.Vector3, around?: number, span = 60) {
    let best = 0, bd = Infinity;
    const c = around === undefined ? 0 : this.index(around), r = around === undefined ? this.n : Math.round(span / this.ds);
    for (let o = around === undefined ? 0 : -r; o < r; o++) {
      const i = (c + o + this.n * 2) % this.n, d = this.pos[i].distanceToSquared(p);
      if (d < bd) { bd = d; best = i; }
    }
    const along = V().copy(p).sub(this.pos[best]).dot(this.tan[best]);
    return { s: this.wrap(best * this.ds + clamp(along, -this.ds, this.ds)), i: best, dist: Math.sqrt(bd) };
  }
}

function nearestXZ(pts: THREE.Vector3[], x: number, z: number) {
  let best = 0, bd = Infinity;
  pts.forEach((p, i) => { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; best = i; } });
  return best;
}
function blur(a: Float32Array, r: number) {
  const n = a.length, out = new Float32Array(n);
  for (let i = 0; i < n; i++) { let t = 0; for (let o = -r; o <= r; o++) t += a[(i + o + n) % n]; out[i] = t / (2 * r + 1); }
  return out;
}
