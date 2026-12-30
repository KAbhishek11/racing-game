import * as THREE from 'three';
import { besideOf } from './beside';
import { Frame, Path, newFrame } from './path';

const V = () => new THREE.Vector3();
/** How far above and below the road's line its real surface is looked for. The high end of a spring pad is the tallest thing cars drive on. */
const ABOVE = 1.2, BELOW = .7, CELL = 2.5;
/** What cars roll over beside the lip of the road is not looked at: they never get there. */ const LIP = .34;
const cell = (x: number, y: number, z: number) => (Math.floor(x / CELL) + 512) * 1048576 + (Math.floor(y / CELL) + 512) * 1024 + Math.floor(z / CELL) + 512;

/**
 * The real shape of the road as it was modelled, with everything flat that lies on it: how high it is over the line that cars follow.
 * Cars are steered along that line, and then stood on this with every wheel.
 */
export class Ground {
  /** What lies under a jump, as heights in the world: five places across the road at every sample of its line, NaN where there is a road or nothing. */ private deep: Float32Array;
  private h: Float32Array; private rows: number; private cols: number; private wide: number; private from: number; private whole: boolean; private f: Frame = newFrame();
  /** `part`: only this stretch, from and to, along the road. `ds`, `dd`: how fine the table is; a cord or a button lying across the road has to show in it. */
  constructor(public path: Path, solid: THREE.Mesh[], part?: [number, number], private ds = .2, private dd = .18) {
    const [from, to] = part ?? [0, path.length]; this.from = from; this.whole = !part; this.wide = Math.max(...path.hw) + .2; this.cols = Math.ceil(this.wide * 2 / dd) + 1; this.rows = Math.ceil((to - from) / ds) + (part ? 1 : 0); if (!part) this.ds = path.length / this.rows;
    const { rows, cols, wide, f } = this, tall = ABOVE + BELOW, h = this.h = new Float32Array(rows * cols).fill(NaN), cells = new Map<number, number[]>(), near: number[][][] = [], cuts = new Float64Array(rows * 9);
    for (let i = 0; i < rows; i++) { const { pos: p, right: r, up: u } = path.frame(from + i * this.ds, f), mine = new Set<number[]>(); p.toArray(cuts, i * 9); r.toArray(cuts, i * 9 + 3); u.toArray(cuts, i * 9 + 6);
      for (let j = 0; j < cols; j++) for (let k = 0; k < 3; k++) { const d = j * dd - wide, y = ABOVE - k * tall / 2, id = cell(p.x + r.x * d + u.x * y, p.y + r.y * d + u.y * y, p.z + r.z * d + u.z * y); let l = cells.get(id); if (!l) cells.set(id, l = []); mine.add(l); }
      near.push([...mine]); }
    // Every face near the road, in the cells it passes through.
    const tris: number[] = [], boxes = [...cells.keys()].map(id => [Math.floor(id / 1048576) - 512, Math.floor(id / 1024) % 1024 - 512, id % 1024 - 512, id]), box = (v: number) => Math.floor(v / CELL);
    for (const m of solid) { const at = m.geometry.attributes.position, ix = m.geometry.index, e = m.matrixWorld.elements, all = new Float32Array(at.count * 3); for (let i = 0; i < at.count; i++) { const x = at.getX(i), y = at.getY(i), z = at.getZ(i); for (let a = 0; a < 3; a++) all[i * 3 + a] = e[a] * x + e[4 + a] * y + e[8 + a] * z + e[12 + a]; }
      for (let i = 0, c = ix ? ix.count : at.count; i < c; i += 3) {
        const A = (ix ? ix.getX(i) : i) * 3, B = (ix ? ix.getX(i + 1) : i + 1) * 3, C = (ix ? ix.getX(i + 2) : i + 2) * 3, t = tris.length; let used = false;
        const x0 = box(Math.min(all[A], all[B], all[C])), x1 = box(Math.max(all[A], all[B], all[C])), y0 = box(Math.min(all[A + 1], all[B + 1], all[C + 1])), y1 = box(Math.max(all[A + 1], all[B + 1], all[C + 1])), z0 = box(Math.min(all[A + 2], all[B + 2], all[C + 2])), z1 = box(Math.max(all[A + 2], all[B + 2], all[C + 2]));
        const put = (l: number[] | undefined) => { if (!l) return; if (!used) { used = true; for (const o of [A, B, C]) tris.push(all[o], all[o + 1], all[o + 2]); } l.push(t); };
        if ((x1 - x0 + 1) * (y1 - y0 + 1) * (z1 - z0 + 1) > boxes.length) { for (const b of boxes) if (b[0] >= x0 && b[0] <= x1 && b[1] >= y0 && b[1] <= y1 && b[2] >= z0 && b[2] <= z1) put(cells.get(b[3])); }
        else for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) put(cells.get((x + 512) * 1048576 + (y + 512) * 1024 + z + 512));
      } }
    // The road is cut across at each row. Every face there shows as a line, `X` to the side and `Y` up, and the highest one under the top counts.
    const seen = new Int32Array(tris.length / 9).fill(-1), E = 1e-5, D = [0, 0, 0], X = [0, 0, 0], Y = [0, 0, 0];
    for (let i = 0; i < rows; i++) { const o = i * 9, px = cuts[o], py = cuts[o + 1], pz = cuts[o + 2], rx = cuts[o + 3], ry = cuts[o + 4], rz = cuts[o + 5], ux = cuts[o + 6], uy = cuts[o + 7], uz = cuts[o + 8], nx = ry * uz - rz * uy, ny = rz * ux - rx * uz, nz = rx * uy - ry * ux;
      for (const l of near[i]) for (let q = 0; q < l.length; q++) { const t = l[q]; if (seen[t / 9] === i) continue; seen[t / 9] = i; let over = 0, under = 0;
        for (let k = 0; k < 3; k++) { const d = D[k] = (tris[t + k * 3] - px) * nx + (tris[t + k * 3 + 1] - py) * ny + (tris[t + k * 3 + 2] - pz) * nz; if (d > E) over++; else if (d < -E) under++; } if (over === 3 || under === 3 || !over && !under) continue;
        for (let k = 0; k < 3; k++) { const x = tris[t + k * 3] - px, y = tris[t + k * 3 + 1] - py, z = tris[t + k * 3 + 2] - pz; X[k] = x * rx + y * ry + z * rz; Y[k] = x * ux + y * uy + z * uz; }
        let xa = 1e9, ya = 0, xb = -1e9, yb = 0; const end = (x: number, y: number) => { if (x < xa) { xa = x; ya = y; } if (x > xb) { xb = x; yb = y; } };
        for (let k = 0; k < 3; k++) { const n = (k + 1) % 3, a = D[k], b = D[n]; if (Math.abs(a) <= E) end(X[k], Y[k]); else if (Math.abs(b) > E && a > 0 !== b > 0) { const v = a / (a - b); end(X[k] + (X[n] - X[k]) * v, Y[k] + (Y[n] - Y[k]) * v); } }
        for (let j = Math.max(0, Math.ceil((xa + wide) / dd - 1e-4)), last = Math.min(cols - 1, Math.floor((xb + wide) / dd + 1e-4)); j <= last; j++) { const y = xb - xa < 1e-6 ? Math.max(ya, yb) : ya + (yb - ya) * Math.max(0, Math.min(1, (j * dd - wide - xa) / (xb - xa))); if (y < ABOVE && y > -BELOW && !(h[i * cols + j] >= y)) h[i * cols + j] = y; }
      } }
    // Whatever stands taller than a wheel on the road, other than a spring pad, is no bump: nobody climbs it, so the road goes on beneath it.
    const beds = new Map<number, number>(), bed = (i: number) => { let b = beds.get(i); if (b === undefined) { const l = [...h.subarray(i * cols, i * cols + cols)].filter(y => y === y).sort((a, b) => a - b); beds.set(i, b = l[l.length >> 1] ?? 0); } return b; }, todo: number[] = [];
    const on = (i: number, j: number) => Math.abs(j * dd - wide) < path.widthAt(from + i * this.ds) - LIP, sprung = (i: number, j: number) => path.hops.some(p => Math.abs(path.delta(from + i * this.ds, p.s)) < 3.5 && Math.abs(j * dd - wide - p.d) < p.w + 1.2);
    for (let k = 0; k < h.length; k++) { const i = Math.floor(k / cols); if (h[k] > .5 && on(i, k % cols) && h[k] > bed(i) + .5 && !sprung(i, k % cols)) todo.push(k); }
    while (todo.length) { const k = todo.pop()!, i = Math.floor(k / cols), j = k % cols; if (!(h[k] > bed(i) + .06) || !on(i, j)) continue; h[k] = bed(i); if (j) todo.push(k - 1); if (j < cols - 1) todo.push(k + 1); for (const n of [i - 1, i + 1]) { const m = this.whole ? (n + rows) % rows : n; if (m >= 0 && m < rows) todo.push(m * cols + j); } }
    this.deep = part ? new Float32Array(path.n * SPAN).fill(NaN) : this.drop(solid);
  }
  /** Straight down from the line of a jump: the highest thing under it that faces up. */
  private drop(solid: THREE.Mesh[]) {
    const { path: p } = this, out = new Float32Array(p.n * SPAN).fill(NaN), spots: [x: number, z: number, top: number, k: number][] = [], grid = new Map<number, number[]>(), id = (x: number, z: number) => (Math.floor(x / 4) + 512) * 1024 + Math.floor(z / 4) + 512; let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < p.n; i++) if (p.gap[i]) for (let j = 0; j < SPAN; j++) { const d = (j / (SPAN - 1) * 2 - 1) * p.hw[i], x = p.pos[i].x + p.right[i].x * d, z = p.pos[i].z + p.right[i].z * d, c = id(x, z); (grid.get(c) ?? grid.set(c, []).get(c)!).push(spots.push([x, z, p.pos[i].y + 1, i * SPAN + j]) - 1); x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    if (!spots.length) return out; const t = [V(), V(), V()];
    for (const m of solid) { const a = m.geometry.attributes.position, ix = m.geometry.index; for (let i = 0, n = ix ? ix.count : a.count; i < n; i += 3) {
      for (let k = 0; k < 3; k++) t[k].fromBufferAttribute(a, ix ? ix.getX(i + k) : i + k).applyMatrix4(m.matrixWorld); const [A, B, C] = t, ax = Math.max(x0, Math.min(A.x, B.x, C.x)), bx = Math.min(x1, Math.max(A.x, B.x, C.x)), az = Math.max(z0, Math.min(A.z, B.z, C.z)), bz = Math.min(z1, Math.max(A.z, B.z, C.z)); if (ax > bx || az > bz) continue;
      const area = (B.z - C.z) * (A.x - C.x) + (C.x - B.x) * (A.z - C.z); if (Math.abs(area) < 1e-9) continue;
      for (let cx = Math.floor(ax / 4); cx <= Math.floor(bx / 4); cx++) for (let cz = Math.floor(az / 4); cz <= Math.floor(bz / 4); cz++) for (const q of grid.get((cx + 512) * 1024 + cz + 512) ?? []) {
        const [x, z, top, k] = spots[q], u = ((B.z - C.z) * (x - C.x) + (C.x - B.x) * (z - C.z)) / area, v = ((C.z - A.z) * (x - C.x) + (A.x - C.x) * (z - C.z)) / area; if (u < 0 || v < 0 || u + v > 1) continue; const y = u * A.y + v * B.y + (1 - u - v) * C.y; if (y < top && !(out[k] >= y)) out[k] = y; }
    } }
    return out;
  }
  /** How high whatever lies under a jump is, at a point near `s`; NaN if nothing is known of it. */
  below(p: THREE.Vector3, s: number) {
    const { path } = this, i = path.index(s), o = path.pos[i], t = path.tan[i], r = path.right[i], on = (i + Math.round(((p.x - o.x) * t.x + (p.z - o.z) * t.z) / path.ds) + path.n) % path.n, q = path.pos[on], d = (p.x - q.x) * r.x + (p.z - q.z) * r.z;
    return this.deep[on * SPAN + Math.round((Math.max(-1, Math.min(1, d / path.hw[on])) + 1) / 2 * (SPAN - 1))];
  }
  /** Height over the road's line at a place along it and `d` to the side of it. NaN where there is nothing, as over a jump. */
  at(s: number, d: number) {
    const { rows, cols, h } = this, a = this.whole ? this.path.wrap(s) : this.path.delta(this.from, s), y = a / this.ds, w = this.path.widthAt(s) - LIP, x = (Math.max(-w, Math.min(w, d)) + this.wide) / this.dd;
    const i = Math.floor(y), j = Math.min(cols - 2, Math.floor(x)), u = y - i, v = x - j; if (!this.whole && (i < 0 || i > rows - 2)) return 0; const p = (i % rows) * cols + j, q = ((i + 1) % rows) * cols + j;
    let sum = 0, all = 0, lo = Infinity, hi = -Infinity; for (let c = 0; c < 4; c++) { const z = h[(c < 2 ? p : q) + (c & 1)]; if (z === z) { const g = (c < 2 ? 1 - u : u) * (c & 1 ? v : 1 - v); sum += z * g; all += g; if (z < lo) lo = z; if (z > hi) hi = z; } } // called hundreds of times a frame, so without making anything
    if (!(all > .3)) return NaN; const y0 = sum / all, tall = hi - lo; return tall < .04 ? y0 : y0 + Math.min(y0 - lo, hi - y0) * Math.min(1, (tall - .04) / .06); // an edge is no slope: a tyre that is nearly there is already on it
  }
  /** The point of the ground under or over `p`, which is near `s` along the road; gives how far p must move along `up` to touch it, or NaN. */
  gap(p: THREE.Vector3, s: number, up: THREE.Vector3) {
    const f = this.f; let q = s; for (let k = 0; k < 2; k++) { this.path.frame(q, f); const x = p.x - f.pos.x, y = p.y - f.pos.y, z = p.z - f.pos.z; q += (x * f.tan.x + y * f.tan.y + z * f.tan.z) / Math.max(.4, 1 - f.k * (x * f.right.x + y * f.right.y + z * f.right.z)); } this.path.frame(q, f);
    const x = p.x - f.pos.x, y = p.y - f.pos.y, z = p.z - f.pos.z, h = this.at(q, x * f.right.x + y * f.right.y + z * f.right.z);
    return (h - (x * f.up.x + y * f.up.y + z * f.up.z)) / Math.max(.5, up.dot(f.up));
  }
}

/** What `Model.stand` and `drape` want to know of the ground. */
export type Floor = Pick<Ground, 'gap' | 'below'>;
const tables = new WeakMap<Path, Floor>();
/** The same for a car that has left the road: the table, what lies on it, and the edge of the road. */
export function tableOf(w: { path: Path }): Floor {
  let t = tables.get(w.path); if (t) return t; const map = besideOf(w.path), near: number[] = []; let x = NaN, z = NaN;
  const below = (p: THREE.Vector3, _s: number) => { if (!(Math.abs(p.x - x) < 2 && Math.abs(p.z - z) < 2)) map.look(x = p.x, z = p.z, near); const h = map.spot(p.x, p.z, p.y, near); return Number.isFinite(h) ? h : NaN; };
  tables.set(w.path, t = { below, gap: (p, s, up) => { const h = below(p, s) - p.y; return Math.abs(h) < 1.1 ? h / Math.max(.5, up.y) : NaN; } }); return t;
}

const P = V(), UPW = V(), SPAN = 5;
/** A soft shadow for under a car, that can lie on uneven ground. */
export const shadowSheet = (w: number, l: number) => { const g = new THREE.PlaneGeometry(w, l, 4, 6).rotateX(-Math.PI / 2); return g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 4).fill(1), 4)); };
/** How wide the shadow under a vehicle is, as a share of the usual: narrow under one with two wheels, or it seems to float. */
export const shadowWidth = (f: Feet) => Math.min(1, .4 + .64 * Math.max(.2, ...f.wheels.map(q => Math.abs(q.x) + q.w / 2)));
/** How dark the shadow still is under something this high up, and how much wider. */
export const shadowAt = (high: number) => { const h = Math.max(0, high) / 2.6; return [1 / (1 + h * h), 1 + Math.min(1.2, h * .32)]; };
const lies: number[] = [];
/**
 * Lays such a sheet on the ground under where it is. `s`: about where that is along the road. `high`: how far the vehicle is over the sheet, which it then has to lie level for.
 * Over a jump there is no road: the shadow falls on whatever is really down there, softer the further down, and ends at the edge of the road instead of bending over it. For the softness the material needs `vertexColors`.
 */
export function drape(sheet: THREE.Mesh, g: Floor, s: number, high = 0) {
  const a = sheet.geometry.attributes.position, c = sheet.geometry.attributes.color, { x: sx, z: sz } = sheet.scale; UPW.set(0, 1, 0).applyQuaternion(sheet.quaternion); let near = Infinity, mid = NaN;
  for (let i = 0; i < a.count; i++) { const x = a.getX(i), z = a.getZ(i); P.set(x * sx, 0, z * sz).applyQuaternion(sheet.quaternion).add(sheet.position); let h = g.gap(P, s, UPW); if (h !== h) h = (g.below(P, s) - P.y) / Math.max(.5, UPW.y); lies[i] = h; if (h === h && x * x + z * z < near) { near = x * x + z * z; mid = h; } }
  for (let i = 0; i < a.count; i++) { const h = lies[i], on = h === h && Math.abs(h - mid) < 1; a.setY(i, (on ? h : mid === mid ? mid : 0) + .03); c?.setW(i, on ? shadowAt(high - h)[0] : 0); }
  a.needsUpdate = true; if (c) c.needsUpdate = true;
}

/** What touches the ground: each wheel as a cylinder, and the lowest points of the body, all in the vehicle's own axes. */
export interface Feet { wheels: { x: number; z: number; r: number; w: number; /** Its lowest point. */ y: number }[]; belly: [x: number, y: number, z: number][];
  /** Two wheels only. low: for each wheel, how far its lowest point is over the ground line when the bike leans over by 0, 5, 10 ... degrees; most: how far it can lean, in radians, before something other than a tyre touches. */ low?: number[][]; most?: number }
const LEAN = Math.PI / 36, LEANS = 13;
/** `low` at any lean. */
export const lowest = (low: number[], lean: number) => { const x = Math.min(LEANS - 1.001, Math.abs(lean) / LEAN), i = Math.floor(x); return low[i] + (low[i + 1] - low[i]) * (x - i); };
export function feet(root: THREE.Object3D): Feet {
  const wheels: Feet['wheels'] = [], low = new Map<string, [number, number, number]>(), p = V(), box = new THREE.Box3(); root.updateMatrixWorld(true); const back = root.matrixWorld.clone().invert(), m = new THREE.Matrix4();
  root.traverse(o => { if (/^wheel_/.test(o.name)) { box.makeEmpty(); o.traverse(x => { const g = (x as THREE.Mesh).geometry; if (g) { m.multiplyMatrices(back, x.matrixWorld); const a = g.attributes.position; for (let i = 0; i < a.count; i++) box.expandByPoint(p.fromBufferAttribute(a, i).applyMatrix4(m)); } }); wheels.push({ x: (box.min.x + box.max.x) / 2, z: (box.min.z + box.max.z) / 2, r: (box.max.y - box.min.y) / 2, w: box.max.x - box.min.x, y: box.min.y }); } });
  root.traverse(o => { let q: THREE.Object3D | null = o; while (q) { if (/^wheel_/.test(q.name)) return; q = q.parent; } const g = (o as THREE.Mesh).geometry; if (!g) return; m.multiplyMatrices(back, o.matrixWorld); const a = g.attributes.position;
    for (let i = 0; i < a.count; i++) { p.fromBufferAttribute(a, i).applyMatrix4(m); if (p.y > .4) continue; const k = Math.round(p.x / .55) + ',' + Math.round(p.z / .45), l = low.get(k); if (!l || p.y < l[1]) low.set(k, [p.x, p.y, p.z]); } });
  const out: Feet = { wheels, belly: [...low.values()] }; if (!wheels.length || wheels.length > 2) return out;
  const under = Array.from({ length: LEANS }, () => Infinity), each: number[][] = [], drop = (o: THREE.Object3D, into: number[]) => { const g = (o as THREE.Mesh).geometry; if (!g) return; m.multiplyMatrices(back, o.matrixWorld); const a = g.attributes.position; for (let i = 0; i < a.count; i++) { p.fromBufferAttribute(a, i).applyMatrix4(m); for (let k = 0; k < LEANS; k++) { const y = p.y * Math.cos(k * LEAN) - Math.abs(p.x) * Math.sin(k * LEAN); if (y < into[k]) into[k] = y; } } };
  const walk = (o: THREE.Object3D) => { if (/^wheel_/.test(o.name)) { const l = Array.from({ length: LEANS }, () => Infinity); o.traverse(x => drop(x, l)); each.push(l); return; } drop(o, under); o.children.forEach(walk); }; walk(root);
  let k = 1; while (k < LEANS && under[k] > Math.max(...each.map(l => l[k])) + .03) k++; out.low = each; out.most = (k - 1) * LEAN; return out;
}
