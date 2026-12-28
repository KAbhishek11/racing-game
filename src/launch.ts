import * as THREE from 'three';
import { limits } from './car';
import { type Path, V, clamp, newFrame } from './path';
import type { Racer, World } from './racers';

/**
 * The working parts of a road, built from the course when a room is loaded, so that they are always where the physics has them:
 * - launchers: ribbed belts set into the road before each jump and loop, see `launchers` in car.ts. They run at the speed that is needed at the end, and that is what pulls up whoever is too slow;
 * - the lip and the landing edge of each jump: a kicker with a thick rounded edge, deeper towards the gap;
 * - spring pads: the sprung plate of the room's model is taken out of it, gives way under a car and throws it.
 * They have no light of their own: every face borrows the baked light of the road under it.
 */

/** How long one belt of a launcher is, and how far apart its ribs are. */
const DRUM = 6.5, PITCH = 1.5;
/** The pattern on belts and discs starts again after this many seconds, so speeds are rounded to whole turns in it. */
const ROUND = 60;
/** A spring pad as tools/blender/road.py models it: half its length, height of the plate at both ends, thickness. In radians from there: how far it gives way, and how far it may shoot up. */
const HALF = 2.6, LOW = .16, HIGH = 1.01, PRESSED = -.115, THROWN = .21;

type Make = (name: string, page: string) => THREE.Material;
interface Hit { tri: number; h: number; u: number; v: number }
interface Batch { pos: number[]; nor: number[]; col: number[]; uv: number[]; run: number[] }
const f = newFrame(), A = V(), B = V(), C = V(), N = V(), tint = new THREE.Color();

/** Faces of the road close to the working parts, with the place of each in the light map. */
class Bed {
  private at: number[] = []; private page: string[] = []; private cells = new Map<string, number[]>();
  constructor(solid: THREE.Mesh[], spots: THREE.Vector3[]) {
    const near = new Set<string>(), key = (x: number, y: number, z: number) => `${Math.floor(x / 4)},${Math.floor(y / 4)},${Math.floor(z / 4)}`, all = new THREE.Box3().setFromPoints(spots).expandByScalar(10);
    for (const p of spots) for (let x = -8; x <= 8; x += 4) for (let y = -4; y <= 4; y += 4) for (let z = -8; z <= 8; z += 4) near.add(key(p.x + x, p.y + y, p.z + z));
    for (const m of solid) {
      const mat = m.material as THREE.MeshStandardMaterial, uv = m.geometry.attributes.uv1; if (!mat.lightMap || !uv || /^(dash|pad|art_check)$/.test(mat.name)) continue; // thin things on the road
      m.geometry.boundingBox ?? m.geometry.computeBoundingBox(); if (!B3.copy(m.geometry.boundingBox!).applyMatrix4(m.matrixWorld).intersectsBox(all)) continue;
      const p = m.geometry.attributes.position, ix = m.geometry.index, n = ix ? ix.count : p.count, pg = /** its node, see rooms.ts */ (m.userData.page as string | undefined) ?? '', q = [A, B, C];
      for (let i = 0; i < n; i += 3) {
        const id = [0, 1, 2].map(k => ix ? ix.getX(i + k) : i + k); q.forEach((v, k) => v.fromBufferAttribute(p, id[k]).applyMatrix4(m.matrixWorld)); const x0 = Math.floor(Math.min(A.x, B.x, C.x) / 4), x1 = Math.floor(Math.max(A.x, B.x, C.x) / 4), y0 = Math.floor(Math.min(A.y, B.y, C.y) / 4), y1 = Math.floor(Math.max(A.y, B.y, C.y) / 4), z0 = Math.floor(Math.min(A.z, B.z, C.z) / 4), z1 = Math.floor(Math.max(A.z, B.z, C.z) / 4);
        if ((x1 - x0 + 1) * (y1 - y0 + 1) * (z1 - z0 + 1) > 4000) continue; let t = -1;
        for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) { const k = `${x},${y},${z}`; if (!near.has(k)) continue; if (t < 0) { t = this.page.length; this.page.push(pg); q.forEach((v, j) => this.at.push(v.x, v.y, v.z, uv.getX(id[j]), uv.getY(id[j]))); } const l = this.cells.get(k); if (l) l.push(t); else this.cells.set(k, [t]); }
      }
    }
  }
  pageOf(t: number) { return this.page[t]; }
  /** The highest face under or over p along `up`, no more than `top` above it and `deep` below. */
  find(p: THREE.Vector3, up: THREE.Vector3, top = .16, deep = .5): Hit | undefined {
    let best: Hit | undefined; const seen = new Set<number>();
    for (const y of [-deep, top]) for (const t of this.cells.get(`${Math.floor((p.x + up.x * y) / 4)},${Math.floor((p.y + up.y * y) / 4)},${Math.floor((p.z + up.z * y) / 4)}`) ?? []) {
      if (seen.has(t)) continue; seen.add(t); const h = this.on(t, p, up, 1e-3); if (h && h.h < top && h.h > -deep && h.h > (best?.h ?? -9)) best = h;
    }
    return best;
  }
  /** Where the line through p along `up` goes through the plane of face t; undefined if that is more than `over` outside it. */
  on(t: number, p: THREE.Vector3, up: THREE.Vector3, over: number): Hit | undefined {
    const a = this.at, o = t * 15; A.set(a[o + 5] - a[o], a[o + 6] - a[o + 1], a[o + 7] - a[o + 2]); B.set(a[o + 10] - a[o], a[o + 11] - a[o + 1], a[o + 12] - a[o + 2]); C.set(p.x - a[o], p.y - a[o + 1], p.z - a[o + 2]);
    N.crossVectors(A, B); const area = N.lengthSq(), lean = N.dot(up); if (area < 1e-9 || lean < .5 * Math.sqrt(area)) return; const h = -N.dot(C) / lean; C.addScaledVector(up, h);
    const v = N.dot(A.clone().cross(C)) / area, u = N.dot(C.clone().cross(B)) / area; if (u < -over || v < -over || u + v > 1 + over) return;
    const w = 1 - u - v; return { tri: t, h, u: a[o + 3] * w + a[o + 8] * u + a[o + 13] * v, v: a[o + 4] * w + a[o + 9] * u + a[o + 14] * v };
  }
}
const B3 = new THREE.Box3();

/** What a belt or a disc shows: where it is drawn does not change, only the ribs run over it. run: for a belt how far along it, 0, its speed, 0; for a disc x and y from its middle, how fast it turns, 1. */
function running(from: THREE.Material, clock: THREE.IUniform) {
  const m = from.clone() as THREE.MeshStandardMaterial, first = from.onBeforeCompile, key = from.customProgramCacheKey();
  m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -4; // in front of the dashes painted on the road, which lie nearly as high
  m.onBeforeCompile = (s, r) => {
    first.call(from, s, r); s.uniforms.uRun = clock;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 run; varying vec4 vRun;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRun = run;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        uniform float uRun; varying vec4 vRun; float ribSide = 0.;
        float ribs(float x, float w) { float a = smoothstep(.16 - w, .16 + w, abs(fract(x) - .5)); return mix(a, .66, smoothstep(.3, .75, w)); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        if (vRun.w < .5) { float x = (vRun.x - vRun.z * uRun) / ${PITCH.toFixed(2)}, w = fwidth(vRun.x) / ${PITCH.toFixed(2)} + vRun.z / ${(PITCH * 240).toFixed(1)}; /* a quarter of a frame of blur */
          float low = ribs(x, w); diffuseColor.rgb *= mix(2.3, .8, low); ribSide = (ribs(x + .06, w) - ribs(x - .06, w)); }
        else { float a = atan(vRun.y, vRun.x) - vRun.z * uRun, d = length(vRun.xy), e = fwidth(d) + .01; float arm = smoothstep(.1, .3, cos(a * 2.)) * smoothstep(.24 - e, .24 + e, d) * (1. - smoothstep(.5 - e, .5 + e, d));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.02), arm); }`)
      .replace('#include <opaque_fragment>', 'outgoingLight *= 1. + ribSide * .5;\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => key + 'run'; m.name = 'belt'; return m;
}

interface Pad { p: World['path']['hops'][number]; plate: THREE.Object3D; coils: THREE.Object3D; hinge: THREE.Vector3; across: THREE.Vector3; up: THREE.Vector3; angle: number; vel: number; over: Set<Racer> }

export class Works {
  group = new THREE.Group(); /** What wheels stand on: goes to the room's solid things. */ solid: THREE.Mesh[] = [];
  private clock = { value: 0 }; private pads: Pad[] = []; private bed!: Bed; private batches = new Map<string, Batch>(); private p: Path;

  /** `solid`: all that stands still in the room, each mesh with the name of its light page in userData.page. Spring plates are cut out of it. */
  constructor(w: World, solid: THREE.Mesh[], make: Make) {
    const p = this.p = w.path, lim = limits(w), spots: THREE.Vector3[] = [], n = p.n;
    for (const l of lim.launchers) for (let o = 0; o <= (l.b - l.a + n) % n; o += 3) spots.push(p.pos[(l.a + o) % n]); for (const j of lim.jumps) for (let o = 0; o < 14; o += 3) spots.push(p.pos[(j.b + o) % n]);
    this.bed = new Bed(solid, spots);
    for (const l of lim.launchers) this.launcher(l.a, l.b, l.v);
    for (const j of lim.jumps) { this.edge(j.a, -1); this.edge(j.b, 1); }
    for (const [key, b] of this.batches) { const [name, page] = key.split('|'), g = new THREE.BufferGeometry(); for (const [a, l, k] of [['position', b.pos, 3], ['normal', b.nor, 3], ['color', b.col, 3], ['uv1', b.uv, 2], ['uv', b.uv, 2]] as const) g.setAttribute(a, new THREE.BufferAttribute(new Float32Array(l), k)); const belt = name === 'belt'; if (belt) g.setAttribute('run', new THREE.BufferAttribute(new Float32Array(b.run), 4));
      const m = new THREE.Mesh(g, belt ? running(make('rubber', page), this.clock) : make(name, page)); m.receiveShadow = true; m.castShadow = !belt; m.name = 'works'; this.group.add(m); this.solid.push(m); }
    this.batches.clear(); for (const h of p.hops) this.pad(h, solid);
  }

  // ------------------------------------------------------------ building
  /** Point on the road `h` over its real surface, which between two samples is flat however the line bends. */
  private at(i: number, d: number, h: number) { const { p } = this, k = (i % p.n + p.n) % p.n, o = p.pos[k].clone().addScaledVector(p.right[k], d), on = this.bed.find(o, p.up[k]); return o.addScaledVector(p.up[k], h + (on?.h ?? 0)); }
  /** Flat face, corners listed anticlockwise. `i`, `d`: the spots of road whose light each corner has; `shade`: how much of it gets there. */
  private face(name: string, colour: string, q: THREE.Vector3[], light: [number, number][], shade = 1, run?: number[][]) {
    const { p, bed } = this, c = tint.set(colour).multiplyScalar(shade), spot = (l: [number, number], k: number) => { const f1 = p.frame(l[0] * p.ds, f), o = f1.pos.clone().addScaledVector(f1.right, l[1]); up[k].copy(f1.up); return o; };
    const o = light.map(spot), mid = o.reduce((a, b) => a.add(b), V()).divideScalar(o.length), on = bed.find(mid, up[0]); if (!on) return;
    const same = o.map((x, k) => bed.on(on.tri, x, up[k], .02) ?? bed.find(x, up[k])), one = same.every((h, k) => { const e = h && bed.on(on.tri, o[k], up[k], 40); return e && Math.abs(e.u - h.u) + Math.abs(e.v - h.v) < .004; }); // corners on another sheet of the light map would smear the light: then the face has that of its middle
    const page = bed.pageOf(on.tri), key = name + '|' + page; let b = this.batches.get(key); if (!b) this.batches.set(key, b = { pos: [], nor: [], col: [], uv: [], run: [] });
    A.subVectors(q[1], q[0]); B.subVectors(q[2], q[0]); const nor = A.cross(B).normalize().clone();
    for (let k = 2; k < q.length; k++) for (const j of [0, k - 1, k]) { b.pos.push(q[j].x, q[j].y, q[j].z); b.nor.push(nor.x, nor.y, nor.z); b.col.push(c.r, c.g, c.b); const h = one ? same[j]! : on; b.uv.push(h.u, h.v); b.run.push(...run?.[j] ?? [0, 0, 0, 1]); }
  }
  /** Bar along the road from sample a to b: `cut(i)` lists (sideways, height) round it, left to right over the top. */
  private bar(name: string, colour: string, a: number, b: number, cut: (i: number) => [number, number][], shade: (k: number) => number = () => 1, caps = true, step = 1) {
    let last: THREE.Vector3[] | undefined, ld: [number, number][] = []; const lamp = (i: number, d: number): [number, number] => { const m = this.p.hw[(i % this.p.n + this.p.n) % this.p.n] - .45; return [i, clamp(d, -m, m)]; };
    for (let i = a; ; i = Math.min(b, i + step)) {
      const c = cut(i), v = c.map(([d, h]) => { const k = (i % this.p.n + this.p.n) % this.p.n; return this.at(i, 0, 0).addScaledVector(this.p.right[k], d).addScaledVector(this.p.up[k], h); });
      if (last) for (let k = 0; k + 1 < v.length; k++) this.face(name, colour, [last[k], last[k + 1], v[k + 1], v[k]], [lamp(i - step, ld[k][0]), lamp(i - step, ld[k + 1][0]), lamp(i, c[k + 1][0]), lamp(i, c[k][0])], shade(k));
      if (caps && (i === a || i === b)) this.face(name, colour, i === a ? [...v].reverse() : v, c.map(([d]) => lamp(i, d)), .7);
      last = v; ld = c; if (i === b) break;
    }
  }
  private launcher(from: number, to: number, v: number) {
    const { p } = this, n = p.n, w = (i: number) => (i % n + n) % n, end = to < from ? to + n : to;
    const taken = (i: number) => { const s = w(i) * p.ds; return p.hops.some(h => Math.abs(p.delta(h.s, s)) < 3.6) || p.pads.some(h => Math.abs(p.delta(h.s, s)) < 3.8) || p.patches.some(q => Math.abs(p.delta(q.s, s)) < q.len / 2 + 1) || Math.abs(p.delta(1, s)) < 2.5; };
    for (let i = from; i < end - 1;) { if (taken(i)) { i++; continue; } let e = i; while (e < end - 2 && !taken(e + 1)) e++; if (e - i >= 3) this.belts(i, e, Math.round(v * ROUND / PITCH) * PITCH / ROUND, e === end - 2 ? end - 1 : e); i = e + 1; }
  }
  private belts(a: number, b: number, v: number, cover: number) {
    const { p } = this, n = p.n, w = (i: number) => (i % n + n) % n, hw = Math.min(...Array.from({ length: b - a + 1 }, (_, k) => p.hw[w(a + k)])), e = hw - .62, parts = Math.max(1, Math.round((b - a) / DRUM)), DARK = '#1b1d23';
    this.bar('satin', DARK, a, b, () => [[-e - .22, 0], [-e - .14, .075], [e + .14, .075], [e + .22, 0]], () => 1, false); // the frame it lies in
    for (let k = 0; k < parts; k++) {
      const s0 = a + Math.round((b - a) * k / parts), s1 = a + Math.round((b - a) * (k + 1) / parts); let was: { q: THREE.Vector3[]; i: number; x: number } | undefined;
      // One belt, going down round a drum at either end.
      for (const [i, on, y, x] of [[s0, s0, -.02, .1], [s0, s0, .085, .32], ...Array.from({ length: s1 - s0 - 1 }, (_, j) => [s0 + j + 1, s0 + j + 1, .11, 0]), [s1, s1, .085, -.32], [s1, s1, -.02, -.1]]) {
        const lanes = [-e, -e / 2, 0, e / 2, e], q = lanes.map(d => this.at(on, d, y).addScaledVector(p.tan[w(on)], x)), now = { q, i: i + x / p.ds, x: i * p.ds + x };
        if (was) for (let j = 0; j < 4; j++) { const l0 = lanes[j] || .45, l1 = lanes[j + 1] || .45; /* beside the dashes: under them the road is baked black */ this.face('belt', '#3a3b40', [was.q[j], was.q[j + 1], q[j + 1], q[j]], [[was.i, l0], [was.i, l1], [now.i, l1], [now.i, l0]], 1, [[was.x, 0, v, 0], [was.x, 0, v, 0], [now.x, 0, v, 0], [now.x, 0, v, 0]]); }
        was = now;
      }
      if (p.wall[w(s0)] && p.wall[w(s1)]) for (const side of [-1, 1]) this.motor((s0 + s1) >> 1, side, v);
    }
    if (p.wall[w(a)] && p.wall[w(b)]) for (const side of [-1, 1]) { // a cover over the edge of the road, which holds the belt
      const cut = (i: number): [number, number][] => { const h = p.hw[w(i)], top = this.rim(i, side) + .07, c: [number, number][] = [[h - .06, .06], [h + .06, top - .1], [h + .16, top], [h + .72, top], [h + .82, top - .1], [h + .82, -.5]]; return side > 0 ? c : c.map(([d, y]): [number, number] => [-d, y]).reverse(); };
      this.bar('satin', '#f2b51f', a, cover, cut, k => (side > 0 ? k : 4 - k) === 4 ? .75 : 1);
    }
  }
  /** Height of whatever edges the road on that side. */
  private rim(i: number, side: number) { const { p } = this, k = (i % p.n + p.n) % p.n; let top = .5; for (const o of [.3, .45]) { const h = this.bed.find(A3.copy(p.pos[k]).addScaledVector(p.right[k], side * (p.hw[k] + o)), p.up[k], 2, .3); if (h) top = Math.max(top, h.h); } return top; }
  /** The motor of one drum, outside the road, with a disc on top that turns with it. */
  private motor(i: number, side: number, v: number) {
    const { p } = this, k = (i % p.n + p.n) % p.n, r = .62, h = p.hw[k] + .95, top = this.rim(i, side) + .3, P = p.pos[k], R = p.right[k], U = p.up[k], T = p.tan[k], at = (d: number, s: number, y: number) => P.clone().addScaledVector(R, side * d).addScaledVector(U, y).addScaledVector(T, s), lit = (): [number, number] => [i, side * (p.hw[k] - .5)];
    const put = (name: string, c: string, q: THREE.Vector3[], shade = 1, run?: number[][]) => this.face(name, c, side > 0 ? q : [...q].reverse(), q.map(lit), shade, side > 0 ? run : run && [...run].reverse());
    const M = 20, turn = Math.round(v / r * ROUND / (2 * Math.PI)) * 2 * Math.PI / ROUND, dot = (j: number, q: number, y: number) => at(h + Math.cos(j / M * 2 * Math.PI) * q, Math.sin(j / M * 2 * Math.PI) * q, top + y), run = (j: number, q: number) => [Math.cos(j / M * 2 * Math.PI) * q, Math.sin(j / M * 2 * Math.PI) * q, turn * side, 1];
    for (let j = 0; j < M; j++) for (const [q0, y0, q1, y1, m] of [[.82, -top - .5, .82, -.1, .7], [.82, -.1, .74, 0, .9], [.74, 0, r - .1, 0, 1]]) put('satin', '#2a63b8', [dot(j, q0, y0), dot(j + 1, q0, y0), dot(j + 1, q1, y1), dot(j, q1, y1)], m);
    for (let j = 0; j < M; j++) { put('belt', '#f2b51f', [dot(0, 0, .16), dot(j, r - .06, .16), dot(j + 1, r - .06, .16)], 1, [[0, 0, turn * side, 1], run(j, r - .06), run(j + 1, r - .06)]); put('satin', '#f2b51f', [dot(j, r, 0), dot(j + 1, r, 0), dot(j + 1, r - .06, .16), dot(j, r - .06, .16)], .8); }
  }
  /** The end of the road at a jump: dir -1 is the lip, sample i the first one of the gap; dir 1 the far edge, sample i the first one of the road. */
  private edge(i: number, dir: number) {
    const { p } = this, n = p.n, w = (k: number) => (k % n + n) % n, last = w(dir < 0 ? i - 1 : i), hw = p.hw[last], toy = p.surface[last] === 'track', T = p.tan[last], U = p.up[last], R = p.right[last], deep = toy ? 1.5 : .55, out = toy ? hw + .82 : hw, lamp = last - dir * -.6;
    // Rounded nose over the whole width. On the lip it carries the line of the road on to where the wheels leave it; on the far side it dips, so that they can climb it.
    const nose = dir < 0 ? [[-.5, .02], [-.42, .05], [.72, .05], [.86, 0], [.92, -.14], [.92, -deep]] : [[-.5, .02], [-.42, .05], [0, .04], [.6, -.1], [.82, -.26], [.9, -.45], [.9, -deep]], lanes = [-out, -hw * .5, 0, hw * .5, out];
    const at = (d: number, x: number, y: number) => this.at(last, 0, 0).addScaledVector(R, d).addScaledVector(T, -dir * x).addScaledVector(U, y);
    for (let k = 0; k + 1 < nose.length; k++) for (let j = 0; j < 4; j++) { const [x0, y0] = nose[k], [x1, y1] = nose[k + 1], q = [at(lanes[j], x0, y0), at(lanes[j + 1], x0, y0), at(lanes[j + 1], x1, y1), at(lanes[j], x1, y1)], l = [0, 1, 1, 0].map((o): [number, number] => [lamp, clamp(lanes[j + o], .5 - hw, hw - .5)]); this.face('satin', '#f2b51f', dir < 0 ? q : q.reverse(), l, k > nose.length - 3 ? .6 : 1); }
    if (!toy) return;
    // Cheeks under both sides, deeper towards the gap: the wedge that makes a ramp of it.
    const long = 9; for (const side of [-1, 1]) for (let o = 0; o < long; o++) {
      const s0 = last + dir * o, s1 = last + dir * (o + 1), y = (k: number) => -.4 - (deep - .4) * (1 - k / long) ** 1.6, pt = (s: number, d: number, h: number) => { const k = w(s); return this.at(s, 0, 0).addScaledVector(p.right[k], side * d).addScaledVector(p.up[k], h); };
      if (p.surface[w(s1)] !== 'track' || p.gap[w(s1)]) break; const x = o ? 0 : .92, move = (v: THREE.Vector3) => o ? v : v.addScaledVector(T, -dir * x), l: [number, number][] = Array.from({ length: 4 }, () => [Math.min(s0, s1) + .5, side * (hw - .5)]);
      const h = hw + .8, q = [move(pt(s0, h, y(o))), pt(s1, h, y(o + 1)), pt(s1, h, -.05), move(pt(s0, h, -.05))], inner = [move(pt(s0, h - .3, y(o))), pt(s1, h - .3, y(o + 1)), pt(s1, h, y(o + 1)), move(pt(s0, h, y(o)))]; const flip = side * dir < 0;
      this.face('satin', '#f2b51f', flip ? q.reverse() : q, l, .72); this.face('satin', '#f2b51f', flip ? inner.reverse() : inner, l, .4);
    }
  }

  /** Takes the sprung plate and its coils out of the model of the room. */
  private pad(h: World['path']['hops'][number], solid: THREE.Mesh[]) {
    const { p } = this, a = p.frame(h.s - HALF, newFrame()), b = p.frame(h.s + HALF, newFrame()), hinge = a.pos.clone().addScaledVector(a.right, h.d), end = b.pos.clone().addScaledVector(b.right, h.d), along = end.clone().sub(hinge).divideScalar(2 * HALF), X = p.right[p.index(h.s)], Y = p.up[p.index(h.s)], v = V();
    const pad: Pad = { p: h, plate: new THREE.Group(), coils: new THREE.Group(), hinge, across: X.clone().normalize(), up: Y.clone().normalize(), angle: 0, vel: 0, over: new Set() };
    // Where a point is on the pad: along it from the hinge, to the side, up.
    const place = new THREE.Matrix4().makeBasis(X, Y, along).setPosition(hinge), back = place.clone().invert();
    for (const m of solid) {
      const mat = m.material as THREE.Material; if (!/^(gloss|metal|pad)$/.test(mat.name)) continue; const g = m.geometry, pos = g.attributes.position, ix = g.index; if (!ix) continue;
      if (B3.setFromBufferAttribute(pos as THREE.BufferAttribute).applyMatrix4(m.matrixWorld).distanceToPoint(hinge) > 8) continue;
      const all = V(), to = back.clone().multiply(m.matrixWorld), keep: number[] = [], cut: number[] = [], on = new Int8Array(pos.count).fill(-1);
      const inside = (k: number) => { if (on[k] < 0) { all.fromBufferAttribute(pos, k).applyMatrix4(to); on[k] = all.z > -.15 && all.z < 2 * HALF + .15 && Math.abs(all.x) < h.w + .12 && all.y > -.12 && all.y < 1.3 ? all.y > .095 ? 2 : 1 : 0; } return on[k]; };
      for (let i = 0; i < ix.count; i += 3) { const t = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)], k = t.map(inside); (Math.min(...k) > 0 && (Math.max(...k) > 1 || mat.name === 'metal') ? cut : keep).push(...t); }
      if (!cut.length) continue; const part = new THREE.BufferGeometry(), old = new Map<number, number>(), ids: number[] = [], list = cut.map(k => { let q = old.get(k); if (q === undefined) { old.set(k, q = ids.length); ids.push(k); } return q; });
      for (const [name, at] of Object.entries(g.attributes)) { const out = new Float32Array(ids.length * at.itemSize); ids.forEach((k, q) => { for (let c = 0; c < at.itemSize; c++) out[q * at.itemSize + c] = at.getComponent(k, c); }); part.setAttribute(name, new THREE.BufferAttribute(out, at.itemSize)); }
      part.applyMatrix4(m.matrixWorld); part.setIndex(list); g.setIndex(keep); const o = new THREE.Mesh(part, mat); o.receiveShadow = true; o.castShadow = true; o.userData.page = m.userData.page; (mat.name === 'metal' ? pad.coils : pad.plate).add(o);
    }
    if (!pad.plate.children.length) return; this.pads.push(pad); this.group.add(pad.plate, pad.coils);
    // Cars drive over it pressed down, so that is what their wheels are stood on.
    const flat = new THREE.BufferGeometry(), q: THREE.Vector3[] = [[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([x, z]) => v.set(x * h.w, this.rise(z * 2 * HALF, PRESSED), z * 2 * HALF).applyMatrix4(place).clone()); flat.setFromPoints(q); flat.setIndex([0, 2, 1, 0, 3, 2]); this.solid.push(new THREE.Mesh(flat, new THREE.MeshBasicMaterial()));
  }
  /** Height of the plate `z` from its hinge when it stands `angle` higher than at rest. */
  private rise(z: number, angle: number) { return LOW + z * ((HIGH - LOW) / (2 * HALF) + angle); }

  /** Frees GPU memory. Everything uploads again if it is used later. */
  release() { this.group.traverse(o => (o as THREE.Mesh).geometry?.dispose()); }

  // ------------------------------------------------------------ running
  tick(dt: number, racers: Racer[]) {
    this.clock.value = (this.clock.value + dt) % ROUND;
    for (const d of this.pads) {
      const { p } = this; let load = 0, most = THROWN;
      for (const r of racers) {
        const z = p.delta(d.p.s, p.wrap(r.progress)) + HALF, car = r as Racer & { flying?: boolean; alt?: number }; if (z < -2 || z > 2 * HALF + 2.2 || Math.abs(r.lateral - d.p.d) > d.p.w + .9) { d.over.delete(r); continue; }
        if (!car.flying) { d.over.add(r); load = Math.max(load, clamp((z + 1.7) / 2.4, 0, 1)); continue; }
        if (d.over.delete(r)) d.vel = 9; // it lets go of the spring
        for (const e of [z - 1.5, z + 1.5]) if (e > .5) { const q = Math.min(e, 2 * HALF); most = Math.min(most, Math.max(PRESSED, ((car.alt ?? 0) - LOW) / q - (HIGH - LOW) / (2 * HALF))); } // never through whoever it throws
      }
      if (!load && !d.vel && !d.angle) continue; const was = d.angle;
      if (load) { d.angle += (PRESSED * load - d.angle) * (1 - Math.exp(-60 * dt)); d.vel = 0; }
      else for (let k = 0, h = dt / 4; k < 4; k++) { d.vel += (-900 * d.angle - 8 * d.vel) * h; d.angle += d.vel * h; if (d.angle > most) { d.angle = most; if (most >= THROWN) d.vel = Math.min(0, d.vel); } if (d.angle < PRESSED) { d.angle = PRESSED; d.vel = Math.max(0, -d.vel * .3); } }
      if (!load && Math.abs(d.angle) < 5e-4 && Math.abs(d.vel) < .02) d.angle = d.vel = 0; if (d.angle === was) continue;
      d.plate.quaternion.setFromAxisAngle(d.across, d.angle); d.plate.position.copy(d.hinge).sub(A.copy(d.hinge).applyQuaternion(d.plate.quaternion));
      const s = Math.max(.2, 1 + d.angle * (HALF * 2 - .6) / .65); d.coils.matrixAutoUpdate = false; const { x, y, z } = d.up, k = s - 1; d.coils.matrix.set(1 + k * x * x, k * x * y, k * x * z, 0, k * x * y, 1 + k * y * y, k * y * z, 0, k * x * z, k * y * z, 1 + k * z * z, 0, 0, 0, 0, 1); d.coils.matrix.setPosition(A.copy(d.up).multiplyScalar(-k * d.up.dot(d.hinge))); d.coils.matrixWorldNeedsUpdate = true;
    }
  }
}
const A3 = V(), up = [V(), V(), V(), V(), V(), V(), V(), V(), V()];
