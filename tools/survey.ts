/** The work behind tools/beside.mjs: reads a finished room model and finds what is beside the road. See src/beside.ts for what comes out. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { CELL, type Map2, NONE, NOT, REACH, STEP, UNDER } from '../src/beside';
import type { World } from '../src/racers';

/** Not solid, or painted on: sky, lamplight, dashes, arrows. */
const AIR = /^(sky|beam|dash|pad|art_check|art_chev[LR])$/;
/** Further down than this from the road nothing counts; and this far over it. */
const DEEP = 9, TALL = 3;
/** No tabletop or shelf is thicker. */
const THICK = 6;

export async function solidOf(glb: ArrayBuffer, w: World) {
  const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(glb, ''), out: { name: string; at: Float32Array }[] = []; scene.updateMatrixWorld(true);
  for (const node of scene.children) if (!w.movers.some(m => m.id === node.name.replace(/[._]\d+$/, '') || m.id === node.name)) node.traverse(o => {
    const m = o as THREE.Mesh; if (!m.isMesh) return; const name = (m.material as THREE.Material).name.replace(/\.\d+$/, ''); if (AIR.test(name)) return;
    const a = m.geometry.attributes.position, ix = m.geometry.index, n = ix ? ix.count : a.count, turned = m.matrixWorld.determinant() < 0, at = new Float32Array(n * 3), v = new THREE.Vector3(); for (let i = 0; i < n; i++) v.fromBufferAttribute(a, ix ? ix.getX(i) : i).applyMatrix4(m.matrixWorld).toArray(at, i * 3); if (turned) for (let i = 0; i < at.length; i += 9) for (let c = 3; c < 6; c++) { const q = at[i + c]; at[i + c] = at[i + c + 3]; at[i + c + 3] = q; }
    out.push({ name, at });
  });
  return out;
}
/** Cuts a polygon off at `a` along axis c, keeping what is on the side `s`. */
function cut(p: number[][], c: number, a: number, s: number) { const o: number[][] = []; for (let i = 0; i < p.length; i++) { const u = p[i], v = p[(i + 1) % p.length], x = (u[c] - a) * s, y = (v[c] - a) * s; if (x >= 0) o.push(u); if (x * y < 0) { const t = x / (x - y); o.push([u[0] + (v[0] - u[0]) * t, u[1] + (v[1] - u[1]) * t, u[2] + (v[2] - u[2]) * t]); } } return o; }

export function survey(solid: { at: Float32Array }[], w: World): Map2 {
  const p = w.path, far = Math.max(...p.hw) + REACH + 1.5; let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (const q of p.pos) { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); z0 = Math.min(z0, q.z); z1 = Math.max(z1, q.z); }
  x0 = Math.floor(x0 - far); z0 = Math.floor(z0 - far); const W = Math.ceil((x1 + far - x0) / CELL), H = Math.ceil((z1 + far - z0) / CELL), n = W * H, lo = new Float32Array(n).fill(Infinity), hi = new Float32Array(n).fill(-Infinity);
  // Which squares are near enough to a road, and how high and low it runs there.
  for (let i = 0; i < p.n; i++) { const q = p.pos[i], R = p.hw[i] + REACH, a = Math.floor((q.x - x0) / CELL), b = Math.floor((q.z - z0) / CELL), r = Math.ceil(R / CELL); for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) { if (Math.hypot(dx, dz) * CELL > R) continue; const k = (b + dz) * W + a + dx; lo[k] = Math.min(lo[k], q.y); hi[k] = Math.max(hi[k], q.y); } }
  const spans: number[][] = Array.from({ length: n }, () => []);
  const E = .02; // a wall right on the line between two squares belongs to both, or half of it would be missing in each
  for (const { at } of solid) for (let i = 0; i < at.length; i += 9) {
    const t = [0, 3, 6].map(o => [at[i + o], at[i + o + 1], at[i + o + 2]]), ax = Math.max(0, Math.floor((Math.min(t[0][0], t[1][0], t[2][0]) - E - x0) / CELL)), bx = Math.min(W - 1, Math.floor((Math.max(t[0][0], t[1][0], t[2][0]) + E - x0) / CELL)), az = Math.max(0, Math.floor((Math.min(t[0][2], t[1][2], t[2][2]) - E - z0) / CELL)), bz = Math.min(H - 1, Math.floor((Math.max(t[0][2], t[1][2], t[2][2]) + E - z0) / CELL)); if (ax > bx || az > bz) continue;
    const n = [0, 1, 2].map(c => { const a = (c + 1) % 3, b = (c + 2) % 3; return (t[1][a] - t[0][a]) * (t[2][b] - t[0][b]) - (t[1][b] - t[0][b]) * (t[2][a] - t[0][a]); }), up = Math.sign(n[1]) * +(Math.abs(n[1]) > .5 * Math.hypot(...n));
    const y0 = Math.min(t[0][1], t[1][1], t[2][1]), y1 = Math.max(t[0][1], t[1][1], t[2][1]);
    for (let j = az; j <= bz; j++) { const row = az === bz ? t : cut(cut(t, 2, z0 + j * CELL - E, 1), 2, z0 + (j + 1) * CELL + E, -1); if (row.length < 2) continue;
      for (let c = ax; c <= bx; c++) { const k = j * W + c; if (!(lo[k] - DEEP < y1 && hi[k] + TALL > y0)) continue; const q = ax === bx ? row : cut(cut(row, 0, x0 + c * CELL - E, 1), 0, x0 + (c + 1) * CELL + E, -1); if (!q.length) continue; let a = Infinity, b = -Infinity; for (const v of q) { a = Math.min(a, v[1]); b = Math.max(b, v[1]); } if (b > lo[k] - DEEP && a < hi[k] + TALL) spans[k].push(a, b, up); } }
  }
  // Whatever leaves no room for a car between two things is one thing, and so is what has an underside and then a top: nobody drives inside a table.
  const tops: number[][] = spans.map(s => {
    const l: [number, number, number][] = []; for (let i = 0; i < s.length; i += 3) l.push([s[i], s[i + 1], s[i + 2]]); l.sort((a, b) => a[0] - b[0]); const o: number[] = []; let end = NaN, face = 0;
    for (const [a, b, up] of l) { if (a - end >= UNDER && !(face < 0 && up >= 0 && a - end < THICK)) o.push(end); if (!(b < end - .05)) face = up || face; end = end >= b ? end : b; } if (end === end) o.push(end); return o.map(y => Math.round(y * 10));
  });
  // From the edge of the road outwards, but not through the side of a box: over what can be climbed, and down whatever it is. What stands in the way ends it: one does not get to what is under that.
  const seen: Set<number>[] = Array.from({ length: n }, () => new Set()), todo: [number, number][] = [], go = (k: number, y: number) => { if (lo[k] === Infinity) return; let best = NONE; for (const h of tops[k]) if (h <= (y + STEP) * 10 + .5) best = Math.max(best, h); else if (h < (y + UNDER) * 10) return; if (best === NONE || seen[k].has(best)) return; seen[k].add(best); if (y - best / 10 < 3.4) todo.push([k, best / 10]); };
  for (let i = 0; i < p.n; i++) if (!p.loop[i] && !p.gap[i]) for (const s of [-1, 1]) for (let o = -1.5; o < 2.4; o += .25) { const d = s * (p.hw[i] + o), y = p.pos[i].y + p.right[i].y * d, k = Math.floor((p.pos[i].z + p.right[i].z * d - z0) / CELL) * W + Math.floor((p.pos[i].x + p.right[i].x * d - x0) / CELL), l = tops[k]; if (l.length && l[0] > (y + 2.2) * 10) break; if (o >= .9) go(k, y); }
  // What one falls on in a jump.
  for (let i = 0; i < p.n; i++) if (p.gap[i]) for (let d = -p.hw[i]; d <= p.hw[i]; d += .4) go(Math.floor((p.pos[i].z + p.right[i].z * d - z0) / CELL) * W + Math.floor((p.pos[i].x + p.right[i].x * d - x0) / CELL), p.pos[i].y);
  while (todo.length) { const [k, y] = todo.pop()!, c = k % W; if (c) go(k - 1, y); if (c < W - 1) go(k + 1, y); if (k >= W) go(k - W, y); if (k < n - W) go(k + W, y); }
  // The road itself is known better than this from its course: what belongs to it is left out, which also keeps the file small.
  const own = new Map<number, number>(); for (let i = 0; i < p.n; i++) for (let o = 0; o < 1; o += .5) for (let d = -p.hw[i] - .9; d <= p.hw[i] + .9; d += .4) { const j = (i + 1) % p.n, x = p.pos[i].x + p.right[i].x * d, z = p.pos[i].z + p.right[i].z * d, a = Math.floor((x + (p.pos[j].x + p.right[j].x * d - x) * o - x0) / CELL), b = Math.floor((z + (p.pos[j].z + p.right[j].z * d - z) * o - z0) / CELL), y = p.pos[i].y + p.right[i].y * d; if (p.gap[i] || p.loop[i]) continue; const k = b * W + a; for (const h of seen[k]) if (h > (y - .9) * 10 && h < (y + 2.2) * 10) seen[k].delete(h); own.set(k, Math.max(own.get(k) ?? -1e9, y)); }
  // Nor is the outer side of its lip something that stands there.
  for (let i = 0; i < p.n; i++) if (p.wall[i] && !p.gap[i] && !p.loop[i]) for (const s of [-1, 1]) for (let o = .9; o < 1.7; o += .2) for (const e of [0, .5]) { const d = s * (p.hw[i] + o), j = (i + 1) % p.n, x = p.pos[i].x + (p.pos[j].x - p.pos[i].x) * e + p.right[i].x * d, z = p.pos[i].z + (p.pos[j].z - p.pos[i].z) * e + p.right[i].z * d, k = Math.floor((z - z0) / CELL) * W + Math.floor((x - x0) / CELL); own.set(k, Math.max(own.get(k) ?? -1e9, p.pos[i].y + p.right[i].y * d)); }
  const floors: Int16Array[] = [], out = new Uint8Array(n); for (let k = 0; k < n; k++) { const l = [...seen[k]].sort((a, b) => a - b); l.forEach((h, i) => { (floors[i] ??= new Int16Array(n).fill(NONE))[k] = h; }); const t = tops[k][tops[k].length - 1]; if (t !== undefined && t > (l.at(-1) ?? -1e9) && t / 10 > lo[k] - 4 && !(t / 10 < (own.get(k) ?? -1e9) + 2.2)) out[k] = 1; }
  return { x0, z0, w: W, h: H, floors, solid: out, rows: rows(solid, w) };
}

/** How far out from the edge of the road a row of things still counts as its barrier; the widest gap in one that is closed, and the same where it stands along the outside of a bend; finer squares to find where the things begin; how high a lip is, so that what reaches over it, such as the arrow boards, is something else; and no thing need be higher than this. */
const FAR = 4.5, CLOSE = 7, WIDER = 14, FINE = .25, LIP = 1.15, HIGH = 6;
/** The line a row of things beside the road makes, on the left and on the right at every sample: how far past the edge its road side is, in tenths, or NOT; and how high the lowest of them is there, which is what one has to fly over. Where the edge is a lip or a rail it is only there if something hangs in over that. */
export function rows(solid: { at: Float32Array }[], w: World): Map2['rows'] {
  const p = w.path, n = p.n, key = (x: number, z: number) => Math.floor((x + 2000) / FINE) * 16384 + Math.floor((z + 2000) / FINE), cells = new Map<number, number[]>(), E = [0, .25, .5, .75], plain = (i: number) => !p.gap[i] && !p.loop[i];
  // Outwards from every place on the edge, but never as far as another stretch of the road: what stands there is that one's affair.
  const rays = [-1, 1].map(s => Array.from({ length: n * E.length }, (_, q) => {
    const i = Math.floor(q / E.length), e = E[q % E.length], j = (i + 1) % n, ray: { k: number; y: number; o: number }[] = []; if (!plain(i)) return ray; const at = (a: 'x' | 'y' | 'z', o: number) => (p.pos[i][a] + p.right[i][a] * s * (p.hw[i] + o)) * (1 - e) + (p.pos[j][a] + p.right[j][a] * s * (p.hw[j] + o)) * e;
    const others: number[] = []; for (let c = 0; c < n; c++) if (plain(c) && Math.abs(p.delta(i * p.ds, c * p.ds)) > 25 && Math.hypot(p.pos[c].x - p.pos[i].x, p.pos[c].z - p.pos[i].z) < p.hw[i] + p.hw[c] + FAR + 3 && Math.abs(p.pos[c].y - p.pos[i].y) < 9) others.push(c);
    for (let o = -.4; o < (p.wall[i] ? .25 : FAR); o += .1) { const x = at('x', o), z = at('z', o); if (others.some(c => Math.hypot(p.pos[c].x - x, p.pos[c].z - z) < p.hw[c] + 1)) break; const k = key(x, z); if (!cells.has(k)) cells.set(k, []); ray.push({ k, y: at('y', o), o }); } return ray;
  }));
  const cols = new Map<number, number[]>(); for (const k of cells.keys()) { const a = Math.floor(k / 16384); if (!cols.has(a)) cols.set(a, []); cols.get(a)!.push(k % 16384); }
  for (const { at } of solid) for (let i = 0; i < at.length; i += 9) {
    const t = [0, 3, 6].map(o => [at[i + o], at[i + o + 1], at[i + o + 2]]), lo = (c: number) => Math.floor((Math.min(t[0][c], t[1][c], t[2][c]) + 2000) / FINE), hi = (c: number) => Math.floor((Math.max(t[0][c], t[1][c], t[2][c]) + 2000) / FINE), a0 = lo(0), a1 = hi(0), b0 = lo(2), b1 = hi(2);
    if (t[0][1] === t[1][1] && t[1][1] === t[2][1] && (a1 - a0) * (b1 - b0) > 400) continue; // a floor or a ceiling
    for (let a = a0; a <= a1; a++) { let col: number[][] | undefined; for (const b of cols.get(a) ?? []) { if (b < b0 || b > b1) continue; const c = cells.get(a * 16384 + b)!; col ??= cut(cut(t, 0, a * FINE - 2000, 1), 0, (a + 1) * FINE - 2000, -1); const q = cut(cut(col, 2, b * FINE - 2000, 1), 2, (b + 1) * FINE - 2000, -1); if (!q.length) continue; let u = Infinity, v = -Infinity; for (const o of q) { u = Math.min(u, o[1]); v = Math.max(v, o[1]); } c.push(u, v); } }
  }
  /** How high something is that a car runs into there: it reaches higher than wheels climb, or than the lip, and lower than the car is high. */
  const thing = (k: number, y: number, over: number) => { const c = cells.get(k)!; let h = 0; for (let i = 0; i < c.length; i += 2) if (c[i + 1] > y + over && c[i] < y + 1.3) h = Math.max(h, c[i + 1] - y); return Math.min(h, HIGH); };
  const all = rays.map((side, which) => {
    const s = which ? 1 : -1, raw = new Float32Array(n).fill(Infinity), tall = new Float32Array(n), out = new Int16Array(n).fill(NOT), top = new Int16Array(n);
    side.forEach((ray, q) => { const i = Math.floor(q / E.length); for (const { k, y, o } of ray) { const h = thing(k, y, p.wall[i] ? LIP : .35); if (!h) continue; if (o < raw[i]) raw[i] = o; tall[i] = Math.max(tall[i], h); break; } }); for (let i = 0; i < n; i++) if (p.wall[i] && plain(i) && raw[i] === Infinity) { raw[i] = .25; tall[i] = LIP; }
    const line = raw.slice(), high = tall.slice();
    // Between any two things of the row that are close enough it runs straight, whatever stands further out.
    for (let a = 0; a < n; a++) if (raw[a] < Infinity) { let bend = 0; for (let c = 1; c < 3 * WIDER; c++) {
      const b = (a + c) % n; if (!plain(b)) break; bend += p.k[b]; if (raw[b] === Infinity) continue; const k = bend / c, wide = c * p.ds * Math.max(.3, 1 - k * s * (p.halfWidth + (raw[a] + raw[b]) / 2)); if (wide > (k * s < -.012 ? WIDER : CLOSE)) continue;
      if (Math.abs(raw[a] - raw[b]) < Math.min(2.5, Math.max(1.2, wide * .8))) for (let o = 1; o < c; o++) { const i = (a + o) % n, l = raw[a] + (raw[b] - raw[a]) * o / c; if (l < line[i]) { line[i] = l; high[i] = Math.min(tall[a], tall[b], 1.6); } }
    } }
    // It never jumps in and out: a car that slides along it is led round every corner.
    for (let i = 0; i < n; i++) if (plain(i) && line[i] < Infinity) { let v = line[i]; for (const g of [-1, 1]) for (let o = 1; o < 9; o++) { const l = line[(i + g * o + n) % n]; if (l === Infinity) break; v = Math.min(v, l + o); } if (p.wall[i] && v > .15) continue; out[i] = Math.round(Math.max(-.2, v - .05) * 10); top[i] = Math.round(high[i] * 10); }
    return [out, top];
  });
  return [all[0][0], all[1][0], all[0][1], all[1][1]];
}
