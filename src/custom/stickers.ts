import * as THREE from 'three';
import type { Slot } from './catalog';
import { type Print, SPOTS, type Spot } from './spots';

/** Pictures drawn with their front to the left. They point to the nose on both flanks, for which the right one is mirrored, and lie along the vehicle on top. All others read the same way round everywhere. */
export const POINTS = new Set(['bolt', 'stripes', 'flames', 'shark', 'fishbone', 'checks', 'ladybird']);
/** Width over height of what is drawn in each picture. */
const shapes = new Map<string, number>(), pictures = new Map<string, THREE.Texture>(), asked = new Map<string, Promise<void>>(), vinyls = new Map<string, THREE.MeshStandardMaterial>();

/** Loads the picture of a sticker. Never fails. */
export function loadSticker(item: string): Promise<void> {
  let p = asked.get(item); if (!p) asked.set(item, p = new THREE.TextureLoader().loadAsync(`${import.meta.env.BASE_URL}custom/stickers/${item}.webp`).then(t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; shapes.set(item, trim(t)); pictures.set(item, t); }, () => { asked.delete(item); }));
  return p;
}
/** Pictures are square with clear room around what is drawn. Lets the texture show only the drawn part, and returns its width over height. */
function trim(t: THREE.Texture) {
  const { width: w, height: h } = t.image as HTMLImageElement, g = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d', { willReadFrequently: true })!; g.drawImage(t.image as HTMLImageElement, 0, 0);
  const { data } = g.getImageData(0, 0, w, h); let l = w, r = 0, a = h, b = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] > 8) { l = Math.min(l, x); r = Math.max(r, x + 1); a = Math.min(a, y); b = Math.max(b, y + 1); }
  if (r <= l) return 1; l = Math.max(0, l - 1); a = Math.max(0, a - 1); r = Math.min(w, r + 1); b = Math.min(h, b + 1); t.repeat.set((r - l) / w, (b - a) / h); t.offset.set(l / w, 1 - b / h); return (r - l) / (b - a);
}
/** Mixed over the paint by its clear edges, but drawn among the solid things, right after them: so dust, smoke and glass in front of it stay in front. */
const ON_TOP = { blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 } as const;
/** Slightly glossy vinyl. */
export const vinyl = (map: THREE.Texture) => new THREE.MeshStandardMaterial({ map, roughness: .5, metalness: 0, ...ON_TOP });
const soft = new WeakMap<THREE.Material, THREE.Material>();
/** The paint of a vehicle once more, but fading out where the corners of a mesh say so in the alpha of their colour: for painting over what is printed under a sticker. Kept with its original, and thrown away with it. */
export function softened<M extends THREE.Material>(paint: M): M {
  let m = soft.get(paint) as M | undefined; if (m) return m;
  soft.set(paint, m = paint.clone()); m.onBeforeCompile = paint.onBeforeCompile; m.customProgramCacheKey = paint.customProgramCacheKey; m.setValues({ ...ON_TOP, vertexColors: true });
  const gone = () => { paint.removeEventListener('dispose', gone); soft.delete(paint); m!.dispose(); }; paint.addEventListener('dispose', gone); return m;
}

/** Cells along the longer side of a place, in which its outermost surface is looked for; how far it stands off the paint; the steepest skin it holds on to; the widest seam it bridges, in cells. */
const CELLS = 72, HAIR = .003, STEEP = .3, SEAM = 4;
const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), UP = new THREE.Vector3(), into = new THREE.Matrix4(), back = new THREE.Matrix4();
type Out = { pos: number[]; nor: number[]; uv: number[]; /** For a patch of paint: how solid it is at each corner. */ solid?: number[]; /** Cells of the place with skin in them, and all cells. */ full: number; all: number };
/** Things that turn never carry a sticker; panes and lamps only stand in front of one. */
const LOOSE = /^(wheel|prop|rotor|gear|glow_wheel)/, PANE = /^(glass|clear|glow)/;

/** Cuts off what lies past `edge` on one side of an axis. */
function clip(poly: number[][], axis: number, side: number, edge: number) {
  const cut: number[][] = []; for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length], a = edge - side * p[axis], b = edge - side * q[axis]; if (a >= 0) cut.push(p); if ((a >= 0) !== (b >= 0)) { const f = a / (a - b); cut.push(p.map((x, k) => x + (q[k] - x) * f)); } } return cut;
}
/**
 * Presses a sheet of w by h onto the body and adds what it covers to `out`: every triangle under it that faces it and belongs to the outermost skin, cut off at its edges.
 * A patch of paint instead takes all its colour from the one texel `clean`, and fades out along its edges over the width `fade`.
 * The skin is followed from the middle outwards and ends where it drops away, so a sheet never lands on something behind a gap. A thin ridge or seam it bridges like vinyl.
 */
function press(body: THREE.Object3D, s: Spot, w: number, h: number, mirror: boolean, along: boolean, out: Out, clean?: [number, number], fade = 0) {
  const [front, deep] = s.deep ?? [.12, .3]; Z.set(...s.from).normalize(); UP.set(0, 1, 0); if (Math.abs(Z.y) > .8) UP.set(0, 0, -1);
  X.crossVectors(UP, Z).normalize(); Y.crossVectors(Z, X); if (s.turn) { X.applyAxisAngle(Z, s.turn); Y.applyAxisAngle(Z, s.turn); }
  back.makeBasis(X, Y, Z).setPosition(...s.at); into.copy(back).invert();
  body.updateWorldMatrix(false, true); const home = new THREE.Matrix4().copy(body.matrixWorld).invert(), m = new THREE.Matrix4(), hw = w / 2, hh = h / 2, step = Math.max(w, h) / CELLS, nx = Math.max(1, Math.round(w / step)), ny = Math.max(1, Math.round(h / step)), cw = w / nx, ch = h / ny;
  // x, y, z and normal of the corners of all triangles under the sheet, in its own axes.
  const tris: number[] = [], pane: boolean[] = [], v = new THREE.Vector3(), nm = new THREE.Matrix3();
  body.traverse(o => {
    const mesh = o as THREE.Mesh; if (!mesh.isMesh || LOOSE.test(o.name)) return; const g = mesh.geometry, p = g.attributes.position, n = g.attributes.normal, ix = g.index, glass = PANE.test(o.name);
    m.multiplyMatrices(into, home).multiply(mesh.matrixWorld); nm.getNormalMatrix(m); const q = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); q[i * 3] = v.x; q[i * 3 + 1] = v.y; q[i * 3 + 2] = v.z; }
    for (let i = 0, c = ix ? ix.count : p.count; i < c; i += 3) {
      const a = ix ? ix.getX(i) : i, b = ix ? ix.getX(i + 1) : i + 1, d = ix ? ix.getX(i + 2) : i + 2, A = a * 3, B = b * 3, D = d * 3;
      if (Math.min(q[A], q[B], q[D]) > hw || Math.max(q[A], q[B], q[D]) < -hw || Math.min(q[A + 1], q[B + 1], q[D + 1]) > hh || Math.max(q[A + 1], q[B + 1], q[D + 1]) < -hh || Math.min(q[A + 2], q[B + 2], q[D + 2]) > front || Math.max(q[A + 2], q[B + 2], q[D + 2]) < -deep) continue;
      for (const k of [a, b, d]) { v.fromBufferAttribute(n, k).applyMatrix3(nm).normalize(); tris.push(q[k * 3], q[k * 3 + 1], q[k * 3 + 2], v.x, v.y, v.z); } pane.push(glass);
    }
  });
  // The outermost surface in every cell, and which triangle it is.
  const top = new Float32Array(nx * ny).fill(-Infinity), who = new Int32Array(nx * ny).fill(-1), met = new Uint8Array(pane.length), face = new Float32Array(pane.length);
  for (let t = 0; t < pane.length; t++) {
    const o = t * 18, ax = tris[o], ay = tris[o + 1], az = tris[o + 2], bx = tris[o + 6] - ax, by = tris[o + 7] - ay, bz = tris[o + 8] - az, dx = tris[o + 12] - ax, dy = tris[o + 13] - ay, dz = tris[o + 14] - az;
    const area = bx * dy - by * dx, X_ = by * dz - bz * dy, Y_ = bz * dx - bx * dz, len = Math.hypot(X_, Y_, area); face[t] = len ? area / len : 0; if (Math.abs(area) < 1e-10) continue;
    const i0 = Math.max(0, Math.floor((Math.min(ax, ax + bx, ax + dx) + hw) / cw - .5)), i1 = Math.min(nx - 1, Math.ceil((Math.max(ax, ax + bx, ax + dx) + hw) / cw)), j0 = Math.max(0, Math.floor((Math.min(ay, ay + by, ay + dy) + hh) / ch - .5)), j1 = Math.min(ny - 1, Math.ceil((Math.max(ay, ay + by, ay + dy) + hh) / ch));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = (i + .5) * cw - hw - ax, y = (j + .5) * ch - hh - ay, b = (x * dy - y * dx) / area, d = (bx * y - by * x) / area; if (b < -1e-4 || d < -1e-4 || b + d > 1.0002) continue;
      const z = az + b * bz + d * dz, k = j * nx + i; met[t] = 1; if (z > top[k] && z < front && z > -deep) { top[k] = z; who[k] = t; }
    }
  }
  // From the middle outwards over the skin.
  const on = new Uint8Array(nx * ny), good = (k: number) => who[k] >= 0 && !pane[who[k]] && Math.abs(face[who[k]]) > STEEP; let from = -1, near = Infinity;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i, d = Math.hypot(i - nx / 2, j - ny / 2); if (d < near && good(k)) { near = d; from = k; } }
  out.all += nx * ny; if (from < 0) return; const queue = [from]; on[from] = 1; const drop = Math.max(.05, step * 3.4);
  for (let k = queue.pop(); k !== undefined; k = queue.pop()) { out.full++; const i = k % nx, j = (k - i) / nx; for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) for (let n = 1; n <= SEAM; n++) {
    const a = i + dx * n, b = j + dy * n, q = b * nx + a; if (a < 0 || b < 0 || a >= nx || b >= ny || who[q] < 0 || pane[who[q]] || Math.abs(top[q] - top[k]) >= drop) break; if (!good(q)) continue;
    if (!on[q]) { on[q] = 1; queue.push(q); } for (let c = 1; c < n; c++) on[k + (q - k) / n * c] = 1; break;
  } }
  const flip = new THREE.Vector3(), put = (c: number[]) => {
    v.set(c[0], c[1], c[2] + HAIR).applyMatrix4(back); out.pos.push(v.x, v.y, v.z); flip.set(c[3], c[4], c[5]).transformDirection(back); out.nor.push(flip.x, flip.y, flip.z);
    if (clean) { out.uv.push(...clean); out.solid!.push(Math.max(0, Math.min(1, (hw - Math.abs(c[0])) / fade) * Math.min(1, (hh - Math.abs(c[1])) / fade))); return; } let a = c[0] / w + .5, b = c[1] / h + .5; if (along) [a, b] = [1 - b, mirror ? 1 - a : a]; else if (mirror) a = 1 - a; out.uv.push(a, b);
  };
  if (s.taut && !clean) { stretch(top, on, nx, ny, cw, ch, put); return; }
  for (let t = 0; t < pane.length; t++) {
    if (pane[t]) continue; const wall = Math.abs(face[t]) < STEEP, o = t * 18, at = (k: number) => tris.slice(o + k * 6, o + k * 6 + 6); let poly = [at(0), at(1), at(2)];
    // Cut off at the four edges of the sheet.
    for (const [axis, side, edge] of [[0, 1, hw], [0, -1, hw], [1, 1, hh], [1, -1, hh]]) { poly = clip(poly, axis, side, edge); if (poly.length < 3) break; }
    if (poly.length < 3) continue;
    // Kept if it is the skin in any cell under it; one too small to be met in a cell goes with the cell it lies in.
    let seen = false; const xs = poly.map(p => p[0]), ys = poly.map(p => p[1]), i0 = Math.max(0, Math.floor((Math.min(...xs) + hw) / cw)), i1 = Math.min(nx - 1, Math.floor((Math.max(...xs) + hw) / cw)), j0 = Math.max(0, Math.floor((Math.min(...ys) + hh) / ch)), j1 = Math.min(ny - 1, Math.floor((Math.max(...ys) + hh) / ch));
    for (let j = j0; j <= j1 && !seen; j++) for (let i = i0; i <= i1 && !seen; i++) { const k = j * nx + i; seen = !!on[k] && who[k] === t; }
    if (!seen && !met[t]) {
      const c = [0, 1, 2].map(a => poly.reduce((n, p) => n + p[a], 0) / poly.length), i = Math.min(nx - 1, Math.max(0, Math.floor((c[0] + hw) / cw))), j = Math.min(ny - 1, Math.max(0, Math.floor((c[1] + hh) / ch))), k = j * nx + i;
      if (!wall) seen = !!on[k] && Math.abs(c[2] - top[k]) < Math.min(.004 + Math.sqrt(1 - face[t] ** 2) / Math.abs(face[t]) * step, .02);
      else { // the side of something raised a little, with the sheet running on above and below it
        let low = Infinity, high = -Infinity, bare = 0; for (let b = Math.max(0, j - 1); b <= Math.min(ny - 1, j + 1); b++) for (let a = Math.max(0, i - 1); a <= Math.min(nx - 1, i + 1); a++) { const q = b * nx + a; if (!on[q]) bare++; else { low = Math.min(low, top[q]); high = Math.max(high, top[q]); } } seen = bare < 2 && high - low < drop && c[2] > low - .002 && c[2] < high + .002;
      }
    }
    if (!seen) continue;
    const turned = face[t] < -STEEP / 2; if (turned) { poly.reverse(); if (poly[0][5] < 0) poly = poly.map(p => [p[0], p[1], p[2], -p[3], -p[4], -p[5]]); } // the far side of a sheet of paper
    let parts = [poly]; if (clean) for (const [axis, half] of [[0, hw], [1, hh]]) parts = parts.flatMap(p => [clip(clip(p, axis, 1, fade - half), axis, 1, half), clip(clip(p, axis, -1, half - fade), axis, 1, half - fade), clip(p, axis, -1, fade - half)]); // apart where its edges begin to fade
    for (const p of parts) for (let i = 2; i < p.length; i++) { put(p[0]); put(p[i - 1]); put(p[i]); }
  }
}

/** Where something stands up from the skin right under a sticker the sheet does not fold round it, but is stretched across: held down along its edges, and free in between but for what lifts it. */
function stretch(top: Float32Array, on: Uint8Array, nx: number, ny: number, cw: number, ch: number, put: (c: number[]) => void) {
  const N = 24, M = N + 1, dx = nx * cw / N, dy = ny * ch / N, z = new Float32Array(M * M).fill(-Infinity), there = new Uint8Array(M * M);
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const a = i * nx / N, b = j * ny / N, r = nx / N, t = ny / N; for (let y = Math.max(0, Math.floor(b - t)); y < Math.min(ny, b + t); y++) for (let x = Math.max(0, Math.floor(a - r)); x < Math.min(nx, a + r); x++) if (on[y * nx + x]) { z[j * M + i] = Math.max(z[j * M + i], top[y * nx + x]); there[j * M + i] = 1; } }
  const low = z.slice(); for (let n = 0; n < 60; n++) for (let j = 1; j < N; j++) for (let i = 1; i < N; i++) { const k = j * M + i; if (there[k] && there[k - 1] && there[k + 1] && there[k - M] && there[k + M]) { const mean = (z[k - 1] + z[k + 1] + z[k - M] + z[k + M]) / 4; z[k] = Math.max(low[k], z[k] + 1.6 * (mean - z[k])); } }
  const at = (i: number, j: number) => { const k = j * M + i, h = (a: number, b: number) => { const q = Math.min(N, Math.max(0, b)) * M + Math.min(N, Math.max(0, a)); return there[q] ? z[q] : z[k]; }, sx = (h(i - 1, j) - h(i + 1, j)) / dx / (i % N ? 2 : 1), sy = (h(i, j - 1) - h(i, j + 1)) / dy / (j % N ? 2 : 1), l = Math.hypot(sx, sy, 1); return [(i - N / 2) * dx, (j - N / 2) * dy, z[k], sx / l, sy / l, 1 / l]; };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (there[j * M + i] && there[j * M + i + 1] && there[j * M + M + i] && there[j * M + M + i + 1]) { const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1); for (const p of [a, b, c, a, c, d]) put(p); }
}
const mirrored = (s: Spot): Spot => ({ ...s, over: s.over?.map(([x, y, w, h, u, v, turn = 0]) => [-x, y, w, h, u, v, -turn]), at: [-s.at[0], s.at[1], s.at[2]], from: [-s.from[0], s.from[1], s.from[2]], turn: -(s.turn ?? 0) });
/** The places of a slot on a vehicle, all of them that carry the sticker. */
export function placesOf(id: string, slot: Slot): Spot[] {
  const p = SPOTS[id]; if (!p) return []; if (slot === 'side') return [p.side, p.left ?? mirrored(p.side)]; return slot === 'deck' ? p.deck.flatMap(s => Math.abs(s.at[0]) > .05 && !s.once ? [s, mirrored(s)] : [s]) : [];
}
const cut = new Map<string, THREE.BufferGeometry | undefined>();
/** Kept once made. */
function kept(key: string, make: () => THREE.BufferGeometry | undefined) {
  let g = cut.get(key); const old = cut.delete(key); if (!old) g = make(); cut.set(key, g);
  for (const k of cut.keys()) { if (cut.size <= 60) break; cut.get(k)?.dispose(); cut.delete(k); } return g; // one still worn is only sent to the graphics card again
}
function mesh(out: Out) {
  if (!out.pos.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(out.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(out.nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(out.uv, 2));
  if (out.solid) g.setAttribute('color', new THREE.Float32BufferAttribute(out.solid.flatMap(a => [1, 1, 1, a]), 4)); g.computeBoundingSphere(); g.userData.cover = out.full / out.all; return g;
}
/** The largest sheet of these proportions that fits a place, and whether it lies along the vehicle: what points does so where it is seen from above. */
function sheet(s: Spot, slot: Slot, points: boolean, ratio: number) {
  const along = points && slot === 'deck' && s.from[1] > .8 * Math.hypot(...s.from), [W, H] = along ? [s.size[1], s.size[0]] : s.size, w = Math.min(W, H * ratio), h = w / ratio; return { along, w: along ? h : w, h: along ? w : h };
}
/** The sheet of a sticker with this width over height, laid on the skin of a vehicle. Made once and kept. `userData.cover`: the share of it that has skin under it. */
export function lay(id: string, body: THREE.Object3D, slot: Slot, item: string, ratio: number): THREE.BufferGeometry | undefined {
  const points = POINTS.has(item); return kept([id, slot, points, ratio.toFixed(2)].join(), () => {
    const out: Out = { pos: [], nor: [], uv: [], full: 0, all: 0 }; for (const s of placesOf(id, slot)) { const { along, w, h } = sheet(s, slot, points, ratio); press(body, s, w, h, points && (slot === 'side' ? s.at[0] > 0 : s.at[0] < 0), along, out); } return mesh(out);
  });
}
/** Width of the fading edge of a patch. */
const FADE = .02, DISC = /^n\d$/;
/** The print of a place that would look out from under this sticker. Numbers stand on a round plate, which hides what is wholly under it. */
export const bared = (s: Spot, item: string): Print[] => (s.over ?? []).filter(([x, y, w, h]) => !DISC.test(item) || (s.taut ? Math.hypot(x, y) + Math.max(w, h) / 2 : Math.hypot(Math.abs(x) + w / 2, Math.abs(y) + h / 2)) > Math.min(...s.size) * .49);
/** Patches of paint over the print round a sticker, for the paint of the vehicle itself. */
export function patch(id: string, body: THREE.Object3D, slot: Slot, item: string): THREE.BufferGeometry | undefined {
  return kept([id, slot, 'patch', DISC.test(item)].join(), () => {
    const out: Out = { pos: [], nor: [], uv: [], solid: [], full: 0, all: 0 }; for (const s of placesOf(id, slot)) for (const [x, y, w, h, u, v, turn = 0] of bared(s, item)) {
      Z.set(...s.from).normalize(); UP.set(0, 1, 0); if (Math.abs(Z.y) > .8) UP.set(0, 0, -1); X.crossVectors(UP, Z).normalize(); Y.crossVectors(Z, X); const at = new THREE.Vector3(...s.at).addScaledVector(X, x).addScaledVector(Y, y);
      press(body, { ...s, at: at.toArray(), turn }, w + FADE * 2, h + FADE * 2, false, false, out, [u, v], FADE);
    } return mesh(out);
  });
}
/** A sticker on the skin of a vehicle, in the axes of its model (forward is -z), to be hung in with its body. `body` is the unchanged model from the file. Undefined when its picture is not here. The caller calls `free` when it comes off. */
export function stick(id: string, body: THREE.Object3D, slot: Slot, item: string): { root: THREE.Object3D; free: () => void } | undefined {
  const map = pictures.get(item); if (!map) return; const g = lay(id, body, slot, item, shapes.get(item)!); if (!g) return;
  let m = vinyls.get(item); if (!m) vinyls.set(item, m = vinyl(map));
  const root = new THREE.Group(), top = new THREE.Mesh(g, m); top.name = 'sticker'; top.receiveShadow = true; top.renderOrder = .5; root.add(top);
  // It wears whatever paint the vehicle has: see applyPaint in vehicles.ts, which gives it its material.
  let painted = false; body.traverse(o => { painted ||= o.userData.paint === id; }); const p = painted && patch(id, body, slot, item); if (p) { const o = new THREE.Mesh(p, m); o.name = 'patch'; o.receiveShadow = true; o.renderOrder = .4; o.userData.paint = id; o.userData.soft = true; root.add(o); }
  return { root, free: () => { root.removeFromParent(); } };
}
