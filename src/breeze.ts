import * as THREE from 'three';
import type { Air } from './layout';
import type { Wind } from './racers';

/**
 * The draught in a room while it is looked at: on the first page and in the garage. One wind for everything, coming in gusts. Each piece it moves is cut out of its mesh when the room is loaded and carries
 * how far and where its points go, so the graphics card does all of it. Without wind every point is exactly where it was modelled; in a race there is none, only the dust in the air that carries paper planes (`drafts`), and out of doors smoke and petals (`airs`).
 */
type V3 = [number, number, number]; type Box = [x0: number, y0: number, z0: number, x1: number, y1: number, z1: number];
export interface Part {
  /** 'node/material' and the box in the room that holds all its points. Every triangle that reaches into the box comes along. */ of: [string, Box][];
  /** Stands on `at` and leans over (plants), hangs from it and is blown to one side (curtains), or turns round it (lamps, bells). */ how: 'bend' | 'hang' | 'swing'; at: V3;
  /** Over which height that grows. */ span?: number;
  /** Which way and how far, or the axis of a swing with its angle in radians for a length. */ way: V3; /** Turns per second, about. */ rate: number;
  /** How much later the wind gets to a point, for each unit to the side: ripples in cloth, leaves that go one by one. */ wave?: V3; phase?: number;
}
export interface Breeze { parts?: Part[]; /** The view: treetops, or water below the horizon. */ sky?: 'leaves' | 'sea'; /** Leaf shadow on the sunlit and on the shaded parts. */ leaves?: [sun: number, shade: number]; /** Middle of a hot mug, at its rim. */ steam?: V3 }

const curtain = (of: string, box: Box, way: V3, span: number, phase = 0): Part => ({ of: [[of, box]], how: 'hang', at: [0, box[4] - 2, 0], span, way, rate: .16, wave: [0, .012, .2], phase });
/** A lantern on the balcony, from its cord down. */
const lantern = (z: number, y: number, phase: number): Part => ({ of: (['linen', 'teak', 'rubber'] as const).map(m => [`props/${m}`, m === 'rubber' ? [184.3, y - 3, z - .3, 184.7, y + .05, z + .3] : [178, y - 13, z - 6, 191, y - 1.5, z + 6]]), how: 'swing', at: [184.5, y, z], way: [.085, 0, .035], rate: .21 + (phase % 1) * .05, phase: phase * 2.4 });

/** What moves in each room, picked by what the two pages show of it. */
export const BREEZE: Record<string, Breeze> = {
  dining: { sky: 'leaves', parts: [curtain('room/linen', [217, -90, -114.5, 225, 124, -86], [-6, 0, .8], 120), curtain('room/linen', [217, -90, -10, 225, 124, 19.5], [-6, 0, -.8], 120, 2)] },
  living: { parts: [
    { of: [['furn/leaf', [9, 20.4, -13, 28, 56, 6]], ['furn/matte', [9, 20.4, -13, 28, 56, 6]]], how: 'bend', at: [18, 33, -4], span: 20, way: [.9, 0, 4], rate: .3, wave: [.16, .05, .13] },
    curtain('room/linen', [122, 0, -27, 127, 97.5, 0], [-2.2, 0, .3], 90), curtain('room/linen', [122, 0, 53, 127, 97.5, 80], [-2.2, 0, -.3], 90, 2)] },
  bedroom: { parts: [curtain('soft/linen', [-137, 1, 38, -130, 96, 63], [4.5, 0, -.8], 90, 1), curtain('soft/linen', [-137, 1, -72, -130, 96, -48], [4.5, 0, .8], 90, 3)] },
  garage: { leaves: [.7, .45] },
  kitchen: { steam: [195.5, 9, -110] },
  sewing: { leaves: [.7, .42], parts: [curtain('room/fabric', [-168, -71, 88, -162, 111, 116], [2.4, 0, 0], 120)] },
  attic: { parts: [{ of: [['room/satin', [-15, 50, -3, 3, 57, 15]], ['room/rubber', [-7, 55.5, 5, -1.5, 119.5, 13.5]], ['room/glow', [-8.5, 46, 3.5, -3.5, 53, 8.5]]], how: 'swing', at: [-4, 119, 9], way: [.012, 0, .02], rate: .11 }] },
  stairs: { leaves: [.7, .5] },
  tower: { parts: [{ of: [['works/bronze', [28, 150, -19, 48, 168, 1]], ['works/metal', [36, 150, -11, 40, 164, -7]]], how: 'swing', at: [38, 168.6, -9], way: [.02, 0, 0], rate: .16 }] },
  garden: { sky: 'leaves', parts: [
    { of: [['plants/leaf', [50, 18.1, -64, 107, 62, -7]]], how: 'bend', at: [80, 18.1, -34], span: 24, way: [.6, -.25, 2], rate: .24, wave: [.12, .08, .14] },
    { of: [['plants/leaf', [122, 17.6, -17, 143, 46, 1.5]]], how: 'bend', at: [134, 20, -8], span: 14, way: [.2, 0, .9], rate: .38, wave: [.2, .1, .3], phase: 2 },
    { of: [['plants/leaf', [122, 20.2, 2, 143, 50, 28]]], how: 'bend', at: [134, 20.2, 14], span: 14, way: [.2, 0, .9], rate: .36, wave: [.25, .1, .2], phase: 4 }] },
  pool: {},
  balcony: { sky: 'sea', parts: [lantern(-117.4, 113, 0), lantern(-88, 106.6, 1.3), lantern(-58.6, 102.1, 2.7), lantern(-29.3, 99.3, 4.2), lantern(0, 98.4, 5.6), lantern(29.3, 99.3, 6.9), lantern(58.6, 102.1, 8.1), lantern(88, 106.6, 9.4), lantern(117.4, 113, 10.8)] },
  games: { parts: [{ of: [['room/rubber', [-126, 90, -19, 126, 95.5, 11]], ['room/glow', [-126, 90, -19, 126, 95.5, 11]]], how: 'hang', at: [0, 95.4, 0], span: 4.6, way: [.2, 0, 1], rate: .19, wave: [.03, 0, 0] }] },
  final: {},
};
const TAU = Math.PI * 2, LEAVES: [number, number] = [.62, .32];

const holds = ([a, b, c, d, e, f]: Box, p: THREE.Vector3) => p.x >= a && p.x <= d && p.y >= b && p.y <= e && p.z >= c && p.z <= f;
const RIPPLE: V3 = [0, 0, 0], ALONG = { bend: .55, hang: 1, swing: 0 };
/** Where the wind can take a point of the room, or nothing if it is not part of anything that moves. `out` gets the way there, `beat` when it goes: phase, speed, and from 0 for to and fro to 1 for only one way. */
export function blown(b: Breeze, name: string, p: THREE.Vector3, out: THREE.Vector3, beat: THREE.Vector3) {
  for (const q of b.parts ?? []) {
    if (!q.of.some(([n, box]) => n === name && holds(box, p))) continue; const { at, way, span = 1, wave: w = RIPPLE } = q; out.set(...way);
    if (q.how === 'swing') out.cross(OFF.set(p.x - at[0], p.y - at[1], p.z - at[2])); else out.multiplyScalar(Math.min(1, Math.max(0, (q.how === 'bend' ? p.y - at[1] : at[1] - p.y) / span)) ** 1.5);
    beat.set((q.phase ?? 0) + w[0] * p.x + w[1] * p.y + w[2] * p.z, q.rate * TAU, ALONG[q.how]); return true;
  }
  return false;
}
const OFF = new THREE.Vector3();

/** Cuts what the wind moves out of a mesh of the room, as a mesh of its own beside it. */
export function loosen(b: Breeze, name: string, mesh: THREE.Mesh, material: () => THREE.Material): THREE.Mesh | undefined {
  if (!b.parts?.some(q => q.of.some(([n]) => n === name))) return;
  const g = mesh.geometry, { position, ...rest } = g.attributes, n = position.count, tris = g.index?.count ?? n, at = (i: number) => g.index ? g.index.getX(i) : i;
  const p = new THREE.Vector3(), way = new THREE.Vector3(), beat = new THREE.Vector3(), air = new Float32Array(n * 6), hit = new Uint8Array(n), back = new THREE.Matrix3().setFromMatrix4(mesh.matrixWorld).invert(); let most = 0;
  for (let i = 0; i < n; i++) if (blown(b, name, p.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld), way, beat)) { hit[i] = 1; way.applyMatrix3(back); most = Math.max(most, way.length()); air.set([way.x, way.y, way.z, beat.x, beat.y, beat.z], i * 6); }
  const stay: number[] = [], go: number[] = [], to = new Map<number, number>(), from: number[] = [];
  for (let i = 0; i < tris; i += 3) { const t = [at(i), at(i + 1), at(i + 2)]; if (!t.some(k => hit[k])) { stay.push(...t); continue; } for (const k of t) { let m = to.get(k); if (m === undefined) { to.set(k, m = from.length); from.push(k); } go.push(m); } }
  if (!go.length) return;
  const cut = new THREE.BufferGeometry(), copy = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) => { const s = a.itemSize, d = new Float32Array(from.length * s); from.forEach((k, i) => { for (let c = 0; c < s; c++) d[i * s + c] = a.getComponent(k, c); }); return new THREE.BufferAttribute(d, s); };
  cut.setAttribute('position', copy(position)); for (const k in rest) cut.setAttribute(k, copy(rest[k]));
  const all = new THREE.InterleavedBuffer(new Float32Array(from.length * 6), 6); from.forEach((k, i) => all.set(air.subarray(k * 6, k * 6 + 6), i * 6)); cut.setAttribute('air', new THREE.InterleavedBufferAttribute(all, 3, 0)); cut.setAttribute('beat', new THREE.InterleavedBufferAttribute(all, 3, 3));
  cut.setIndex(go); cut.computeBoundingSphere(); cut.boundingSphere!.radius += most; g.setIndex(stay);
  const o = new THREE.Mesh(cut, material()); o.name = mesh.name; o.position.copy(mesh.position); o.quaternion.copy(mesh.quaternion); o.scale.copy(mesh.scale); o.receiveShadow = mesh.receiveShadow; mesh.parent!.add(o); o.updateMatrixWorld(true); return o;
}

/** Shared by all shaders of a room. `uAir`: seconds, and how much of the wind is there, from 0 to 1. */
export function wind(b: Breeze, sun: THREE.Vector3) {
  const u = new THREE.Vector3(sun.z, 0, -sun.x).normalize(), v = u.clone().cross(sun).normalize(), k = 1 / 46;
  return { uAir: { value: new THREE.Vector2() }, uLeafU: { value: u.multiplyScalar(k) }, uLeafV: { value: v.multiplyScalar(k) }, uLeaf: { value: foliage() }, uDapple: { value: new THREE.Vector2(...b.leaves ?? LEAVES) } };
}
const GUST = 'float gust(float at) { return .5 + .29 * sin(uAir.x * .43 - at) + .21 * sin(uAir.x * 1.07 + 1.3 - at * 1.7); }';
/** For the start of a vertex shader, and after its <begin_vertex>. */
export const VERTEX = {
  head: `uniform vec2 uAir; uniform vec3 uLeafU, uLeafV; varying vec2 vLeaf;
    #ifdef AIR
      attribute vec3 air, beat; ${GUST}
    #endif`,
  body: `
    #ifdef AIR
      { float a = uAir.x * beat.y + beat.x, g = gust(beat.x * .12); transformed += air * uAir.y * mix(sin(a) * (.4 + .6 * g), g * (.68 + .32 * sin(a) * (.7 + .3 * sin(a * 1.63 + 1.))), beat.z); }
    #endif
    { vec3 w = (modelMatrix * vec4(transformed, 1.)).xyz; vLeaf = vec2(dot(w, uLeafU), dot(w, uLeafV)); }`,
};
/** The shadow of leaves on a tree outside, softly on everything the sun reaches and a trace of it elsewhere. Brighter and darker by the same, so that the room stays as bright as it was. */
export const FRAGMENT = {
  head: 'uniform vec2 uAir, uDapple; uniform sampler2D uLeaf; varying vec2 vLeaf;',
  dapple: `if (uAir.y > 0.) { float t = uAir.x; vec2 sway = vec2(sin(t * .47) + .5 * sin(t * 1.13 + 2.), .6 * sin(t * .39 + 1.)) * .05;
      float leaf = texture2D(uLeaf, vLeaf + sway).r + texture2D(uLeaf, vLeaf.yx * .61 + .37 - sway.yx * 1.4).r - 1.; bakedE *= 1. + uAir.y * leaf * (uDapple.x * sunlit * smoothstep(.03, .34, nl) + uDapple.y); }`,
};
/** The view outside. Treetops go about a little, on the water light runs below the horizon. */
export function outside(m: THREE.MeshBasicMaterial, kind: 'leaves' | 'sea', u: ReturnType<typeof wind>) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec2 uAir;').replace('#include <map_fragment>', kind === 'leaves'
      ? `vec2 q = vMapUv; float t = uAir.x; q += uAir.y * vec2(sin(t * .71 + q.x * 90. + q.y * 17.) + .6 * sin(t * 1.31 + q.x * 210.), .8 * sin(t * .57 + q.x * 70. + 2.)) * vec2(.006, .012); diffuseColor *= texture2D(map, q);`
      : `vec2 q = vMapUv; float t = uAir.x, low = smoothstep(.642, .66, q.y), far = 1. / (.02 + max(0., q.y - .64));
          float w = sin(q.x * 130. + t * .5 + sin(far * .9 + t * .33) * 2.) * sin(far * 1.7 - t * .9 + q.x * 24.); diffuseColor *= texture2D(map, q) * (1. + uAir.y * low * .2 * w);`);
  };
  m.customProgramCacheKey = () => kind;
}

let shade: THREE.DataTexture | undefined;
/** Leaves seen against the light, far out of focus: a tile that can be repeated, one half on average. */
function foliage() {
  if (shade) return shade; const N = 128, d = new Float32Array(N * N); let seed = 7; const r = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 46; i++) {
    const x = r() * N, y = r() * N, a = r() * Math.PI, l = 9 + r() * 13, w = l * (.42 + r() * .2), k = .5 + r() * .5, c = Math.cos(a), s = Math.sin(a), R = Math.ceil(l * 1.5);
    for (let j = -R; j <= R; j++) for (let h = -R; h <= R; h++) { const e = Math.hypot((h * c + j * s) / l, (j * c - h * s) / w), f = Math.max(0, Math.min(1, (1.35 - e) / .8)); if (f) { const o = ((Math.floor(y) + j + N) % N) * N + (Math.floor(x) + h + N) % N; d[o] = Math.max(d[o], k * f * f * (3 - 2 * f)); } }
  }
  const mean = d.reduce((a, b) => a + b) / d.length, px = new Uint8Array(N * N * 4); d.forEach((v, i) => { px.fill(Math.max(0, Math.min(255, 127.5 - (v - mean) * 230)), i * 4, i * 4 + 4); });
  shade = new THREE.DataTexture(px, N, N); shade.wrapS = shade.wrapT = THREE.RepeatWrapping; shade.magFilter = THREE.LinearFilter; shade.minFilter = THREE.LinearMipmapLinearFilter; shade.generateMipmaps = true; shade.needsUpdate = true; return shade;
}

/** Steam from a mug: a few soft puffs that rise, widen and thin out. */
export function steam(at: V3, level: number, u: ReturnType<typeof wind>) {
  const n = 12, g = new THREE.BufferGeometry(), c = new Float32Array(n * 12), index: number[] = []; for (let i = 0; i < n; i++) { [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([x, y], k) => c.set([x, y, i / n], (i * 4 + k) * 3)); index.push(...[0, 1, 2, 0, 2, 3].map(k => i * 4 + k)); }
  g.setAttribute('position', new THREE.BufferAttribute(c, 3)); g.setIndex(index);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...u, col: { value: new THREE.Color('#fff1de').multiplyScalar(level * 4) } },
    vertexShader: `uniform vec2 uAir; varying vec2 q; varying float v; ${GUST}
      void main() { q = position.xy; float k = fract(uAir.x * .16 + position.z), s = position.z * 37.; v = uAir.y * smoothstep(0., .12, k) * (1. - k) * (1. - k);
        vec3 p = vec3((3. + 5. * gust(0.)) * k * k + sin(k * 5. - uAir.x * 1.1) * k * 1.7 + sin(s) * k, k * 19., cos(k * 4. - uAir.x * .8) * k * 1.4); gl_Position = projectionMatrix * (modelViewMatrix * vec4(p, 1.) + vec4(q * (1.3 + 3.6 * k), 0., 0.)); }`,
    fragmentShader: `uniform vec3 col; varying vec2 q; varying float v; void main() { float a = max(0., 1. - dot(q, q)); gl_FragColor = vec4(col, a * a * v * .45);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }));
  m.position.set(...at); m.frustumCulled = false; m.renderOrder = 1; m.visible = false; m.name = 'steam'; return m;
}

/** Smoke over chimneys, steam, and petals on the wind (Layout.airs), all in one mesh that the race clock moves. `lite`: half as much of it. */
export function airs(list: Air[], level: number, lite = false) {
  const at: number[] = [], from: number[] = [], size: number[] = [], drift: number[] = [], tint: number[] = [], index: number[] = [], q = new THREE.Color(); let seed = 5, k = 0; const r = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (const { kind, at: a, size: [w, h, d = w], drift: go, color, much } of list) { const smoke = kind === 'smoke', n = Math.round((smoke ? 26 : Math.min(150, 40 + w * h * d / 12000)) * (lite ? .5 : 1)); q.set(color);
    for (let i = 0; i < n; i++, k += 4) { const p = smoke ? [i / n, r(), r()] : [r(), r(), r()]; for (const c of [0, 1, 2, 3]) { at.push(...p); from.push(...a, c); size.push(w, h, d, smoke ? 0 : 1); drift.push(...go); tint.push(q.r, q.g, q.b, much * (smoke && lite ? 2 : 1)); } index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
  const g = new THREE.BufferGeometry(), put = (name: string, a: number[], n: number) => g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(a), n)); put('position', at, 3); put('from', from, 4); put('size', size, 4); put('drift', drift, 3); put('tint', tint, 4); g.setIndex(index);
  const t = { value: 0 }, m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t, lit: { value: level * 4 } },
    vertexShader: `uniform float t; attribute vec4 from, size, tint; attribute vec3 drift; varying vec2 q; varying vec4 tone; varying float petal;
      void main() { q = vec2(mod(from.w, 2.), floor(from.w / 2.)) * 2. - 1.; petal = size.w; float s = dot(position, vec3(37., 61., 83.)), big, v, turn; vec3 p;
        if (petal < .5) { float k = fract(position.x + t * drift.y / size.y), on = k * k * size.y / drift.y; p = from.xyz + vec3(drift.x * on, size.y * k, drift.z * on) + vec3(sin(s + k * 6.), 0., cos(s * 1.7 + k * 5.)) * size.x * .15 * k; big = size.x * (.08 + .42 * sqrt(k)); v = smoothstep(0., .06, k) * (1. - k) * (1. - k); turn = s + t * .12; }
        else { vec3 k = fract(position + drift * (.75 + .5 * fract(s)) * t / size.xyz), e = min(k, 1. - k) * size.xyz; p = from.xyz + (k - .5) * size.xyz + vec3(sin(t * 1.3 + s), .5 * sin(t * 1.9 + s), cos(t * 1.1 + s)) * 2.4; big = .55; v = smoothstep(0., 9., min(e.x, min(e.y, e.z))); q.y *= .35 + .65 * abs(sin(t * 2.7 + s)); turn = s + t * 1.7; }
        vec4 mid = modelViewMatrix * vec4(p, 1.); float far = -mid.z; big = max(big, far * .0012); v *= smoothstep(petal > .5 ? 9. : 6., petal > .5 ? 26. : 36., far) * (petal > .5 ? 1. - smoothstep(420., 700., far) : 1.); tone = vec4(tint.rgb * (petal > .5 ? 1. : .45 + .85 * fract(s * .37)), tint.a * v);
        float c = cos(turn), n = sin(turn); mid.xy += vec2(c * q.x - n * q.y, n * q.x + c * q.y) * big; gl_Position = projectionMatrix * mid; }`,
    fragmentShader: `uniform float lit; varying vec2 q; varying vec4 tone; varying float petal; void main() { float d = max(0., 1. - dot(q, q)), puff = .72 + .28 * sin(q.x * 4.3 + tone.a * 40.) * sin(q.y * 5.1 + 1.7); gl_FragColor = vec4(tone.rgb * lit * (petal > .5 ? 1. : 2.2 + .3 * q.y), tone.a * (petal > .5 ? smoothstep(0., .3, d) : d * d * puff));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }));
  m.frustumCulled = false; m.renderOrder = 1; m.name = 'airs'; return { mesh: m, tick(clock: number) { t.value = clock; } };
}

/** How fast the specks go for each unit of push: about as fast as the air carries a paper plane. */ const CARRY = .55;
/** How far a wind has carried its specks by race time t: steadily, or in gusts, as `windAt` in plane.ts has it. */
export const carried = (t: number, time?: number) => CARRY * (time ? t / 2 - Math.sin(t / time * TAU) * time / TAU / 2 : t);
/**
 * Moving air, seen by the dust it carries: faint specks that go with the push in every wind of a course for paper planes, each drawn out a little along its way. So one sees where the air rises before it lifts anything.
 * They leave a wind at one end and come back in at the other, faded out at the edges.
 */
export function drafts(winds: Wind[], level: number, /** Seen from this many times as far: out of doors. */ wide = 1) {
  if (!winds.length) return; const at: number[] = [], low: number[] = [], size: number[] = [], push: number[] = [], index: number[] = []; let seed = 11, k = 0; const r = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  winds.forEach((w, id) => { const d = w.max.map((x, i) => x - w.min[i]), n = Math.round(Math.min(120, Math.max(30, d[0] * d[1] * d[2] / 2000))); for (let i = 0; i < n; i++, k += 4) { const p = [r(), r(), r()]; for (const c of [0, 1, 2, 3]) { at.push(...p, c + id * 4); low.push(...w.min); size.push(...d); push.push(...w.push); } index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } });
  const g = new THREE.BufferGeometry(), put = (name: string, a: number[], n: number) => g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(a), n)); put('position', at.filter((_, i) => i % 4 < 3), 3); put('of', at.filter((_, i) => i % 4 === 3), 1); put('low', low, 3); put('size', size, 3); put('push', push, 3); g.setIndex(index);
  const gone = { value: new Float32Array(winds.length) }, blow = { value: new Float32Array(winds.length) }, m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { gone, blow, col: { value: new THREE.Color('#fff3df').multiplyScalar(level * 4) } },
    vertexShader: `uniform float gone[${winds.length}], blow[${winds.length}]; attribute float of; attribute vec3 low, size, push; varying vec2 q; varying float v;
      void main() { int id = int(of / 4. + .01); float c = mod(of, 4.), far = gone[id], s = dot(position, vec3(37., 61., 83.));
        vec3 k = fract(position + push * far * (.75 + .5 * fract(s)) / size), e = min(k, 1. - k) * size; vec3 p = low + k * size + vec3(sin(far * .9 + s), 0., cos(far * .8 + s * 1.7)) * 1.2;
        vec4 mid = modelViewMatrix * vec4(p, 1.); vec3 way = normalize((modelViewMatrix * vec4(push, 0.)).xyz), side = normalize(cross(way, normalize(mid.xyz)) + 1e-4);
        q = vec2(mod(c, 2.), floor(c / 2.)) * 2. - 1.; float wide = max(.1, -mid.z * .0015); v = blow[id] * smoothstep(0., 7., min(e.x, min(e.y, e.z))) * smoothstep(4., 14., -mid.z) * (1. - smoothstep(${(110 * wide).toFixed(1)}, ${(190 * wide).toFixed(1)}, -mid.z)) * min(1., .1 / wide + .3);
        mid.xyz += side * q.x * wide + way * q.y * wide * (1.5 + length(push) * .22); gl_Position = projectionMatrix * mid; }`,
    fragmentShader: `uniform vec3 col; varying vec2 q; varying float v; void main() { float a = max(0., 1. - dot(q, q)); gl_FragColor = vec4(col, a * v * .42);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }));
  m.frustumCulled = false; m.renderOrder = 1; m.name = 'drafts'; return { mesh: m, tick(clock: number) { winds.forEach((w, i) => { gone.value[i] = carried(clock, w.time); blow.value[i] = w.time ? .5 - .5 * Math.cos(clock / w.time * TAU) : 1; }); } };
}

/** Lamps, neon and screens are never quite even. `i` tells one from the next. */
export const flicker = (t: number, i: number) => .6 * Math.sin(t * 1.3 + i * 2.1) + .4 * Math.sin(t * 3.7 + i * 4.3) * Math.sin(t * .61 + i);
