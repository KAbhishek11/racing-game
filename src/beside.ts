import type * as THREE from 'three';
import { type Path, V } from './path';
import type { Collider, World } from './racers';

/**
 * What is beside the road of the car and bike races, seen from above in squares: how high one can stand there, and where something is in the way.
 * Read once from the finished room models by tools/beside.mjs and kept in src/beside/<race>.ts, which the race itself brings along, because most things in a room have no collider. What moves is not in it.
 * A square can have several heights, one over the other: the table, the book on it, the shelf above. Only those are kept that can be reached from the road, by driving or by falling off it.
 */
export interface Map2 { x0: number; z0: number; w: number; h: number; /** Heights in tenths, from the lowest up, one sheet for each storey. NONE: no more of them. */ floors: Int16Array[]; /** 1 where something stands that is higher than all of them. */ solid: Uint8Array; /** Left and right at every sample of the road: how far past its edge a row of things begins, in tenths, or NOT; then left and right how high that is. */ rows: [Int16Array, Int16Array, Int16Array, Int16Array] }
/** Side of a square; how high a step wheels climb; how low a thing can hang and still be driven under; how far out it goes from the edge of the road. */
export const CELL = .5, STEP = .5, UNDER = 1.7, REACH = 30;
export const NONE = -32768, NOT = -99, VOID = -Infinity, WALL = Infinity;
/** Changes with the course, so that old data never stands for a new one. */
export const keyOf = (p: Path) => { let a = 7; for (let i = 0; i < p.n; i += 5) for (const v of [p.pos[i].x, p.pos[i].y, p.pos[i].z, p.hw[i]]) a = (Math.imul(a, 31) + Math.round(v * 20)) | 0; return (a >>> 0).toString(36); };

/** The road from beside it: a step this high is climbed, and one that hangs this much higher is driven under. How far its lip reaches past its edge, and how far past it the squares know nothing; how high that lip is, and a rail or the rim of a tipped road. A drop deeper than HOP leaves the wheels in the air. */
const CLIMB = 1.2, OVERHEAD = 2.2, RIM = .72, BLIND = 1.8, LIP = 1.1, RAIL = 2; export const HOP = .35;

/** Small letters first, as they are the most used, and a SKIP in long runs of capitals and digits: those look like somebody's secret key to the programs that search for such. */
const ABC = 'abcdefghijklmnopqrstuvwxyz0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ+/', SKIP = '_';
/** Numbers in six bits a letter, the lowest first; the top bit says that more follow. */
function* read(s: string) { for (let i = 0, v = 0, b = 0; i < s.length; i++) { if (s[i] === SKIP) continue; const c = CODE[s.charCodeAt(i)]; v |= (c & 31) << b; b += 5; if (!(c & 32)) { yield v; v = b = 0; } } }
const CODE = new Uint8Array(128); for (let i = 0; i < 64; i++) CODE[ABC.charCodeAt(i)] = i;
const put = (v: number) => { let s = ''; do { const c = v & 31; v >>>= 5; s += ABC[v ? c | 32 : c]; } while (v); return s; };
/** Each sheet in runs: so many squares like the row above, then so many of one value. */
export function pack(m: Map2) {
  const sheet = (a: ArrayLike<number>, low: number) => {
    let s = '', i = 0, was = 0; const n = a.length, up = (k: number) => a[k] === (k < m.w ? low : a[k - m.w]);
    while (i < n) { let c = 0; while (i + c < n && up(i + c)) c++; i += c; s += put(c); if (i >= n) break; let r = 1; while (i + r < n && a[i + r] === a[i] && !(up(i + r) && up(i + r + 1) && up(i + r + 2))) r++; const v = a[i] === low ? 0 : a[i] - was; if (a[i] !== low) was = a[i]; s += put(r) + put(a[i] === low ? 0 : (v < 0 ? -v * 2 : v * 2 + 1)); i += r; }
    return s;
  };
  return [m.x0, m.z0, m.w, m.h, ...m.rows.map(a => { let s = ''; for (let i = 0, was = 0; i < a.length;) { let c = 1; while (a[i + c] === a[i]) c++; const v = a[i] - was; was = a[i]; s += put(c) + put(v < 0 ? -v * 2 + 1 : v * 2); i += c; } return s; }), sheet(m.solid, 0), ...m.floors.map(f => sheet(f, NONE))].join(' ').replace(/[A-Z0-9]{12}(?=[A-Z0-9])/g, `$&${SKIP}`);
}
export function unpack(s: string): Map2 {
  const [x0, z0, w, h, left, right, high, tall, solid, ...floors] = s.split(' '), W = +w, n = W * +h;
  const sheet = <T extends Int16Array | Uint8Array>(s: string, a: T, low: number) => { a.fill(low); const it = read(s); let i = 0, was = 0; while (i < n) { const c = it.next().value ?? n; for (let k = 0; k < c && i < n; k++, i++) a[i] = i < W ? low : a[i - W]; if (i >= n) break; const r = it.next().value ?? n, v = it.next().value ?? 0, x = v ? was += v & 1 ? (v - 1) / 2 : -v / 2 : low; for (let k = 0; k < r; k++) a[i++] = x; } return a; };
  const row = (s: string) => { const o: number[] = []; let was = 0, c = 0; for (const v of read(s)) if (!c) c = v; else { was += v & 1 ? -(v - 1) / 2 : v / 2; while (c) { o.push(was); c--; } } return Int16Array.from(o); };
  return { rows: [row(left), row(right), row(high), row(tall)], x0: +x0, z0: +z0, w: W, h: +h, solid: sheet(solid, new Uint8Array(n), 0), floors: floors.map(f => sheet(f, new Int16Array(n), NONE)) };
}

export class Beside {
  constructor(readonly m: Map2 | undefined, private path: Path) {}
  /** The highest place at x, z that one at height y can roll on to, or drop to: its height. WALL: something is in the way. VOID: nothing there, it goes down. */
  at(x: number, z: number, y: number) {
    const m = this.m; if (!m) return this.flat(x, z, y); const i = Math.floor((x - m.x0) / CELL), j = Math.floor((z - m.z0) / CELL); if (i < 0 || j < 0 || i >= m.w || j >= m.h) return VOID;
    const k = j * m.w + i, top = (y + STEP) * 10; let best = VOID, over = m.solid[k] === 1; for (const f of m.floors) { const h = f[k]; if (h === NONE) break; if (h <= top) best = h / 10; else { over = true; if (h < (y + UNDER) * 10 && best < y - HOP) return WALL; } }
    return best === VOID && over ? WALL : best;
  }
  /** The road counts too. Keeps the samples of it that can matter to one at x, z in `near`. */
  look(x: number, z: number, near: number[]) { const p = this.path; near.length = 0; for (let i = 0; i < p.n; i++) { const q = p.pos[i], dx = q.x - x, dz = q.z - z, far = p.hw[i] + 5; if (!p.gap[i] && dx * dx + dz * dz < far * far) near.push(i); } }
  /** The sample of the road that spot() has found it to stand on, or -1, and how far to the right of its middle. */ road = -1; d = 0;
  /** The same as at(), with the road: it can be climbed where it is low, stands in the way where it is higher, and can be driven under where it is higher still. */
  spot(x: number, z: number, y: number, near: number[]) {
    const p = this.path; let h = this.at(x, z, y), over = false, rim = -1, rimD = 0, rimY = 0, best = 1.3; this.road = -1;
    for (const i of near) {
      const q = p.pos[i], T = p.tan[i], l = Math.hypot(T.x, T.z), dx = x - q.x, dz = z - q.z; if (p.loop[i] && (q.y > y + OVERHEAD || l < .3)) continue; const tx = T.x / l, tz = T.z / l, a = Math.abs(dx * tx + dz * tz); if (a > 1.3) continue;
      const d = dz * tx - dx * tz, o = Math.abs(d) - p.hw[i]; if (o > BLIND) continue; const R = p.right[i], Y = q.y + d * R.y / Math.max(.3, Math.hypot(R.x, R.z)), up = Y - y; if (up >= OVERHEAD) { over = true; continue; }
      if (o > RIM) { if (up > -CLIMB - .5 && up <= CLIMB) { rim = i; rimY = Y + (p.wall[i] || Math.abs(R.y) > .1 ? RAIL : LIP); rimD = Math.sign(d) * (p.hw[i] + BLIND); } continue; }
      if (up > CLIMB || p.loop[i]) return WALL; if (this.road >= 0 ? Y > h + .8 || a < best && Y > h - .8 : h === WALL || Y > h - .8) { h = this.road >= 0 || h === WALL ? Y : Math.max(h, Y); best = a; this.road = i; this.d = d; }
    }
    // Close to the road the squares hold nothing, or what is under the table, or its lip, which wheels go over: it is as high there as a little further out.
    if (rim >= 0 && this.road < 0 && (h < y - HOP || h === WALL && this.lip(x, z, y, rimY))) {
      const q = p.pos[rim], R = p.right[rim]; let out = WALL; for (let e = .3; e < 1.8 && out === WALL; e += .5) { const d = rimD + Math.sign(rimD) * e; out = this.at(q.x + R.x * d, q.z + R.z * d, y); } h = h === WALL ? out : Math.max(h, out);
    }
    return h === VOID && over ? WALL : h;
  }
  /** Is what is in the way there no higher than `most`? */
  private lip(x: number, z: number, y: number, most: number) {
    const m = this.m; if (!m) return false; const k = Math.floor((z - m.z0) / CELL) * m.w + Math.floor((x - m.x0) / CELL); if (m.solid[k]) return false; for (const f of m.floors) { const h = f[k]; if (h === NONE) return false; if (h > (y + STEP) * 10) return h <= most * 10; } return false;
  }
  /** What stands beside the road as boxes, for whoever only wants to keep clear of it: from the ground up, taller than any car. */
  boxes() {
    const m = this.m, out: { min: THREE.Vector3; max: THREE.Vector3 }[] = []; if (!m) return out; const { w, h } = m, left = m.solid.slice(); for (let k = 0; k < left.length; k++) for (const f of m.floors) if (f[k] !== NONE) { left[k] = 0; break; }
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      if (!left[j * w + i]) continue; let a = 1, b = 1; while (i + a < w && left[j * w + i + a]) a++; const full = (r: number) => { for (let c = 0; c < a; c++) if (!left[r * w + i + c]) return false; return true; }; while (j + b < h && full(j + b)) b++;
      for (let r = 0; r < b; r++) left.fill(0, (j + r) * w + i, (j + r) * w + i + a); if (a * b < 3) continue; const x = m.x0 + i * CELL, z = m.z0 + j * CELL; let y = Infinity; for (const q of this.path.pos) if (Math.hypot(q.x - x, q.z - z) < REACH + 12) y = Math.min(y, q.y); out.push({ min: V(x, y - 1, z), max: V(x + a * CELL, y + 6, z + b * CELL) });
    }
    return out;
  }
  /** Course without data, such as a made-up one in a test: its flat tops, with nothing on them. */
  private flat(x: number, z: number, y: number) { let h = VOID; for (const g of this.path.def.grounds ?? []) if (x > g.x0 && x < g.x1 && z > g.z0 && z < g.z1 && g.y <= y + STEP && g.y > h) h = g.y; return h; }
}
/** What the races loaded so far have brought along, by the key of their course. */
export const DATA: Record<string, string> = {};
const known = new WeakMap<Path, Beside>();
export function besideOf(p: Path) { let b = known.get(p); if (!b) { const s = DATA[keyOf(p)]; known.set(p, b = new Beside(s ? unpack(s) : undefined, p)); } return b; }
const boxed = new WeakMap<World, Collider[]>();
export function besideSolids(w: World) { let b = boxed.get(w); if (!b) boxed.set(w, b = besideOf(w.path).boxes().map(q => ({ t: 'box' as const, ...q }))); return b; }
