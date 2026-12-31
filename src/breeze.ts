import * as THREE from 'three';
import type { Air } from './layout';
import type { Wind } from './racers';

/**
 * The draught in a room while it is looked at: on the first page and in the garage. One wind for everything, coming in gusts. Each piece it moves is cut out of its mesh when the room is loaded and carries
 * how far and where its points go, so the graphics card does all of it. Without wind every point is exactly where it was modelled; in a race there is none, only the dust in the air that carries paper planes (`drafts`), and out of doors smoke and petals (`airs`). A place in the open can ask for it in the race too (`race`).
 */
type V3 = [number, number, number]; type Box = [x0: number, y0: number, z0: number, x1: number, y1: number, z1: number];
export interface Part {
  /** 'node/material' and the box in the room that holds all its points. Every triangle that reaches into the box comes along. */ of: [string, Box][];
  /** Stands on `at` and leans over (plants), hangs from it and is blown to one side (curtains), or turns round it (lamps, bells), or gives way the more the further out it is (palm fronds). */ how: 'bend' | 'hang' | 'swing' | 'sway'; at: V3;
  /** Over which height that grows. */ span?: number;
  /** Which way and how far, or the axis of a swing with its angle in radians for a length. */ way: V3; /** Turns per second, about. */ rate: number;
  /** How much later the wind gets to a point, for each unit to the side: ripples in cloth, leaves that go one by one. */ wave?: V3; phase?: number;
}
export interface Breeze { parts?: Part[]; /** The view: treetops. */ sky?: 'leaves'; /** Leaf shadow on the sunlit and on the shaded parts. */ leaves?: [sun: number, shade: number]; /** Middle of a hot mug, at its rim. */ steam?: V3;
  /** The wind blows during the race as well. */ race?: boolean; /** Steam and smoke, on the title and in the race. */ plumes?: Plume[]; /** Colours of the petals that show where the air moves, in place of dust. */ petals?: string[]; /** Colour of the soft wisps that show the rising air, in place of dust. */ wisps?: string; }
/** Steam or thin smoke from a round surface: its middle, how wide, how high it gets, how far the wind takes it, how wide a wisp grows, how many, how thick (0..1), colour in the sun and in the shade. */
export interface Plume { at: V3; r: number; high: number; drift: number; wide: number; n: number; much: number; sun: string; shade: string }

const curtain = (of: string, box: Box, way: V3, span: number, phase = 0): Part => ({ of: [[of, box]], how: 'hang', at: [0, box[4] - 2, 0], span, way, rate: .16, wave: [0, .012, .2], phase });
/** The paper lanterns along a cord of the balcony, each from its loop down, hung out as `lanterns` in tools/blender/room_balcony.py does it. */
const lanterns = ([a, b, c]: V3, [d, e, f]: V3, first: number, /** These hang against the parasol and stay still. */ still: number[] = []): Part[] => { const l = Math.hypot(d - a, e - b, f - c), n = Math.floor(l / 27); return Array.from({ length: n }, (_, i): Part => { const t = (i + .5) / n, x = a + (d - a) * t, y = b + (e - b) * t - l * .28 * t * (1 - t), z = c + (f - c) * t, phase = (first + i) * 1.37;
  return { of: (['linen', 'teak', 'rubber'] as const).map(m => [`props/${m}`, m === 'rubber' ? [x - .3, y - 3, z - .3, x + .3, y + .05, z + .3] : [x - 6.5, y - 13, z - 6.5, x + 6.5, y - 1.5, z + 6.5]]), how: 'swing', at: [x, y, z], way: [.02, 0, .1], rate: .21 + (phase % 1) * .05, phase: phase * 2.4 }; }).filter((_, i) => !still.includes(i)); };
/** Flowers in a box or a pot, from the soil up. */
const flowers = (box: Box, soil: number, phase: number): Part => ({ of: [['props/leaf', box], ['props/matte', box]], how: 'bend', at: [0, soil, 0], span: 16, way: [-1.3, 0, .2], rate: .4, wave: [.2, .1, .24], phase });
const socks = (x: number, z: number, phase: number): Part => ({ of: [['props/canvas', [x - .5, 73.9, z - .1, x + .6, 82.05, z + 10.1]]], how: 'hang', at: [0, 82, 0], span: 8, way: [-3, .5, .3], rate: .34, wave: [0, .12, .16], phase });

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
  stairs: { leaves: [.7, .5], wisps: '#ffdda4' },
  tower: { parts: [{ of: [['works/bronze', [28, 150, -19, 48, 168, 1]], ['works/metal', [36, 150, -11, 40, 164, -7]]], how: 'swing', at: [38, 168.6, -9], way: [.02, 0, 0], rate: .16 }] },
  garden: { sky: 'leaves', parts: [
    { of: [['plants/leaf', [50, 18.1, -64, 107, 62, -7]]], how: 'bend', at: [80, 18.1, -34], span: 24, way: [.6, -.25, 2], rate: .24, wave: [.12, .08, .14] },
    { of: [['plants/leaf', [122, 17.6, -17, 143, 46, 1.5]]], how: 'bend', at: [134, 20, -8], span: 14, way: [.2, 0, .9], rate: .38, wave: [.2, .1, .3], phase: 2 },
    { of: [['plants/leaf', [122, 20.2, 2, 143, 50, 28]]], how: 'bend', at: [134, 20.2, 14], span: 14, way: [.2, 0, .9], rate: .36, wave: [.25, .1, .2], phase: 4 }] },
  pool: {},
  // The wind comes in from the sea, to the house (-x): all that moves goes that way.
  balcony: { leaves: [0, 0], race: true, petals: ['#d64a8c', '#e67bab', '#f6d3dc', '#fff3e4'], plumes: [
    { at: [32, 23.6, 58], r: 12, high: 30, drift: 15, wide: 8, n: 18, much: .6, sun: '#fff4e2', shade: '#d3e0ea' }, { at: [152, 31, -23], r: 6, high: 50, drift: 22, wide: 8, n: 14, much: .42, sun: '#e9e2da', shade: '#a9b2bf' }], parts: [
    ...lanterns([-185, 150, 131], [-36.5, 117, 132], 0, [2, 3, 4]), ...lanterns([-36.5, 117, 132], [184.5, 117, 132], 5), ...lanterns([184.5, 117, 132], [184.5, 117, -132], 13),
    { of: [['props/leaf', [14, 60, -24, 73, 96, 35]], ['props/matte', [14, 60, -24, 73, 96, 35]]], how: 'sway', at: [43, 83, 6], span: 34, way: [-3.2, -.9, .5], rate: .24, wave: [.05, .06, .1] },
    { of: [['props/linen', [-114.4, 103.8, -81.2, -112.7, 112.45, 53.2]]], how: 'hang', at: [0, 112.4, 0], span: 8, way: [-1.7, .1, .1], rate: .42, wave: [0, .1, .13] },
    curtain('room/linen', [-193, 36.5, -15, -179, 108.2, 17.5], [-3.4, 0, .5], 70), socks(42, -95.4, 0), socks(102, -77.4, 2), flowers([-36, 5, 117, 12, 40, 135], 13, 0), flowers([113, 5, 117, 162, 40, 135], 13, 3), flowers([-64, 45, -58, -40, 68, -34], 49, 5)] },
  games: { parts: [{ of: [['room/rubber', [-126, 90, -19, 126, 95.5, 11]], ['room/glow', [-126, 90, -19, 126, 95.5, 11]]], how: 'hang', at: [0, 95.4, 0], span: 4.6, way: [.2, 0, 1], rate: .19, wave: [.03, 0, 0] }] },
  final: {},
};
const TAU = Math.PI * 2, LEAVES: [number, number] = [.62, .32];

const holds = ([a, b, c, d, e, f]: Box, p: THREE.Vector3) => p.x >= a && p.x <= d && p.y >= b && p.y <= e && p.z >= c && p.z <= f;
const RIPPLE: V3 = [0, 0, 0], ALONG = { bend: .55, hang: 1, swing: 0, sway: .6 };
/** Where the wind can take a point of the room, or nothing if it is not part of anything that moves. `out` gets the way there, `beat` when it goes: phase, speed, and from 0 for to and fro to 1 for only one way. */
export function blown(b: Breeze, name: string, p: THREE.Vector3, out: THREE.Vector3, beat: THREE.Vector3) {
  for (const q of b.parts ?? []) {
    if (!q.of.some(([n, box]) => n === name && holds(box, p))) continue; const { at, way, span = 1, wave: w = RIPPLE } = q; out.set(...way);
    if (q.how === 'swing') out.cross(OFF.set(p.x - at[0], p.y - at[1], p.z - at[2])); else out.multiplyScalar(Math.min(1, Math.max(0, (q.how === 'bend' ? p.y - at[1] : q.how === 'sway' ? p.distanceTo(OFF.set(...at)) : at[1] - p.y) / span)) ** 1.5);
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
  dapple: `if (uAir.y * uDapple.x > 0.) { float t = uAir.x; vec2 sway = vec2(sin(t * .47) + .5 * sin(t * 1.13 + 2.), .6 * sin(t * .39 + 1.)) * .05;
      float leaf = texture2D(uLeaf, vLeaf + sway).r + texture2D(uLeaf, vLeaf.yx * .61 + .37 - sway.yx * 1.4).r - 1.; bakedE *= 1. + uAir.y * leaf * (uDapple.x * sunlit * smoothstep(.03, .34, nl) + uDapple.y); }`,
};
/** The view outside. Treetops go about a little. */
export function outside(m: THREE.MeshBasicMaterial, kind: 'leaves', u: ReturnType<typeof wind>) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec2 uAir;').replace('#include <map_fragment>',
      `vec2 q = vMapUv; float t = uAir.x; q += uAir.y * vec2(sin(t * .71 + q.x * 90. + q.y * 17.) + .6 * sin(t * 1.31 + q.x * 210.), .8 * sin(t * .57 + q.x * 70. + 2.)) * vec2(.006, .012); diffuseColor *= texture2D(map, q);`);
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

/** Steam off warm water and thin smoke: soft torn wisps that rise, curl, and go with the wind of the room. Warm on the side of the sun. `by`: how bright white is, for as it looks on screen. All in one mesh. `lite`: half as much. */
export function plumes(list: Plume[], by: number, sun: THREE.Vector3, u: ReturnType<typeof wind>, lite = false) {
  const at: number[] = [], from: number[] = [], own: number[] = [], look: number[] = [], day: number[] = [], dim: number[] = [], index: number[] = [], a = new THREE.Color(), b = new THREE.Color(); let k = 0;
  for (const { at: o, r, high, drift, wide, n: all, much, sun: c, shade: d } of list) { const n = Math.ceil(all * (lite ? .5 : 1)); a.set(c); b.set(d);
    for (let i = 0; i < n; i++, k += 4) { const w = i * 2.39996, q = r * Math.sqrt((i * .618 + .2) % 1); for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { at.push(x, y, i / n); from.push(o[0] + Math.cos(w) * q, o[1], o[2] + Math.sin(w) * q); own.push(high, drift, wide, i * .37 + k * .011); look.push(much * (lite ? 1.5 : 1)); day.push(a.r, a.g, a.b); dim.push(b.r, b.g, b.b); } index.push(...[0, 1, 2, 0, 2, 3].map(j => k + j)); } }
  const g = new THREE.BufferGeometry(), put = (name: string, d: number[], n: number) => g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(d), n)); put('position', at, 3); put('from', from, 3); put('own', own, 4); put('look', look, 1); put('day', day, 3); put('dim', dim, 3); g.setIndex(index);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...u, by: { value: by }, sun: { value: sun } },
    vertexShader: `uniform vec2 uAir; uniform vec3 sun; attribute vec3 from, day, dim; attribute vec4 own; attribute float look; varying vec2 q, on; varying float vSeed; varying vec4 warm; varying vec3 cool; ${GUST}
      void main() { float t = uAir.y > 0. ? uAir.x : 20., s = own.w * 6.2832, k = fract(position.z + t * 6.5 / own.x * (.85 + .3 * fract(own.w * 3.1))), big = own.z * (.3 + .7 * sqrt(k)); /* 6.5: cm a second */ q = position.xy;
        vec3 p = from + vec3(-own.y * k * k * (.7 + .6 * gust(k)), own.x * k, own.y * .14 * k * k) + vec3(sin(s + k * 7. - t * .5), 0., cos(s * 1.7 + k * 6. - t * .4)) * (.4 + 3. * k);
        vec4 c = modelViewMatrix * vec4(p, 1.); float turn = .5 * sin(s + t * .13), far = -c.z; mat2 r = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)); vec2 e = r * (q * vec2(.8, 1.35)) * big; c.xy += e;
        float v = look * smoothstep(0., .16, k) * (1. - k) * sqrt(1. - k) * smoothstep(7., 34., far); vec3 l = (viewMatrix * vec4(sun, 0.)).xyz; warm = vec4(day, v); cool = dim; on = vec2(p.y + e.y - from.y, dot(e / big, l.xy)); vSeed = s; gl_Position = projectionMatrix * c; }`,
    fragmentShader: `uniform float by; uniform vec2 uAir; varying vec2 q, on; varying float vSeed; varying vec4 warm; varying vec3 cool;
      float dot2(vec2 p) { vec3 a = fract(p.xyx * .1031); a += dot(a, a.yzx + 33.33); return fract((a.x + a.y) * a.z); }
      float hill(vec2 p) { vec2 i = floor(p), f = p - i; f *= f * (3. - 2. * f); return mix(mix(dot2(i), dot2(i + vec2(1., 0.)), f.x), mix(dot2(i + vec2(0., 1.)), dot2(i + 1.), f.x), f.y); }
      void main() { float d = 1. - dot(q, q); if (d <= 0. || warm.a < .002) discard; float t = uAir.y > 0. ? uAir.x : 20.; vec2 p = q * vec2(1.5, 1.) + vSeed * 7.; p += (hill(p * 1.1 + vec2(t * .12, -t * .2)) - .5) * 1.5; float torn = hill(p * 1.4 - vec2(0., t * .22)) * .65 + hill(p * 3.1 - vec2(0., t * .34)) * .35;
        gl_FragColor = vec4(mix(cool, warm.rgb, smoothstep(-.7, .8, on.y)) * by, warm.a * d * d * smoothstep(.22, .78, torn) * smoothstep(0., 5., on.x));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
  m.frustumCulled = false; m.renderOrder = 1; m.name = 'plumes'; return m;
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

/**
 * The winds of a course in the open, seen by what they carry: a few petals that tumble, and small soft motes in the sun. They rise where the air lifts a plane and go with the gusts, and all of them drift to the house with the wind.
 * Same pace and the same rounds as `drafts`. `moving`: false holds them still.
 */
export function petals(winds: Wind[], colours: string[], by: number, lite = false) {
  if (!winds.length) return; const at: number[] = [], low: number[] = [], size: number[] = [], push: number[] = [], tint: number[] = [], index: number[] = [], q = new THREE.Color(); let seed = 29, k = 0; const r = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  winds.forEach((w, id) => { const d = w.max.map((x, i) => x - w.min[i]), n = Math.round(Math.min(22, Math.max(12, d[0] * d[1] * d[2] / 9000)) * (lite ? .5 : 1)); for (let i = 0; i < n; i++, k += 4) { const p = [r(), r(), r()], leaf = i % 3 === 0; q.set(leaf ? colours[Math.floor(r() * colours.length)] : '#fff0d2'); for (const c of [0, 1, 2, 3]) { at.push(...p); low.push(...w.min, c + id * 4); size.push(...d, leaf ? .5 + .25 * p[0] : 0); push.push(...w.push); tint.push(q.r, q.g, q.b); } index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } });
  const g = new THREE.BufferGeometry(), put = (name: string, a: number[], n: number) => g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(a), n)); put('position', at, 3); put('low', low, 4); put('size', size, 4); put('push', push, 3); put('tint', tint, 3); g.setIndex(index);
  const gone = { value: new Float32Array(winds.length) }, blow = { value: new Float32Array(winds.length) }, t = { value: 0 }, m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { gone, blow, t, by: { value: by } },
    vertexShader: `uniform float t, gone[${winds.length}], blow[${winds.length}]; attribute vec4 low, size; attribute vec3 push, tint; varying vec2 q; varying vec4 tone; varying float leaf;
      void main() { int id = int(low.w / 4. + .01); float c = mod(low.w, 4.), s = dot(position, vec3(37., 61., 83.)), own = .7 + .6 * fract(s); leaf = step(.1, size.w); q = vec2(mod(c, 2.), floor(c / 2.)) * 2. - 1.;
        vec3 k = fract(position + (push * gone[id] + vec3(-3.4, leaf * -.8, .5) * t) * own / size.xyz), e = min(k, 1. - k) * size.xyz, p = low.xyz + k * size.xyz + vec3(sin(t * .9 + s), .6 * sin(t * 1.3 + s * 1.3), cos(t * .8 + s * 1.7)) * (1. + leaf);
        vec4 mid = viewMatrix * vec4(p, 1.); float far = -mid.z, v = (.25 + .75 * blow[id]) * smoothstep(0., 10., min(e.x, min(e.y, e.z))) * smoothstep(9., 26., far) * (1. - smoothstep(190., 320., far));
        if (leaf > .5) { /* it turns about two axes at once */ float a = t * (1.1 + fract(s * 3.)) + s, b = t * (.8 + fract(s * 7.)) + s * 2.; vec3 x = vec3(cos(b), 0., sin(b)), y = vec3(-x.z * sin(a), cos(a), x.x * sin(a)); mid = viewMatrix * vec4(p + (x * q.x * .72 + y * q.y) * size.w, 1.); tone = vec4(tint * (.55 + .45 * abs(cross(x, y).y) + .12 * q.y), v); }
        else { float wide = .13 + .1 * fract(s * 5.), least = max(wide, far * .0016); tone = vec4(tint, v * .5 * wide / least * (.7 + .3 * sin(t * 1.7 + s))); mid.xy += q * least * 1.4; }
        gl_Position = projectionMatrix * mid; }`,
    fragmentShader: `uniform float by; varying vec2 q; varying vec4 tone; varying float leaf; void main() { float d = max(0., 1. - dot(q, q)), x = q.x / (.25 + .75 * smoothstep(-1., .3, q.y)), petal = 1. - max(x * x + q.y * q.y, 0.);
      gl_FragColor = vec4(tone.rgb * by, tone.a * mix(d * d, .92 * smoothstep(0., .16, petal), leaf));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }));
  m.frustumCulled = false; m.renderOrder = 1; m.name = 'petals'; return { mesh: m, tick(clock: number, moving = true) { if (!moving) clock = 20; t.value = clock; winds.forEach((w, i) => { gone.value[i] = carried(clock, w.time); blow.value[i] = w.time ? .5 - .5 * Math.cos(clock / w.time * TAU) : 1; }); } };
}

/**
 * The winds of a course in an old house, seen as the warm air itself: a few soft, tall wisps that rise together from a grate or a radiator, wider and thinner the higher they get. The harder the air pushes the clearer they are.
 * Same pace as `drafts`. `moving`: false holds them still.
 */
export function wisps(winds: Wind[], color: string, by: number, lite = false) {
  if (!winds.length) return; const at: number[] = [], low: number[] = [], size: number[] = [], push: number[] = [], index: number[] = []; let seed = 17, k = 0; const r = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  winds.forEach((w, id) => { const d = w.max.map((x, i) => x - w.min[i]), n = Math.round(Math.min(16, Math.max(9, d[0] * d[2] / 260)) * (lite ? .6 : 1)); for (let i = 0; i < n; i++, k += 4) { const p = [(i * .618 + .3) % 1, (i * .7549 + r() * .2) % 1, (i * .5698 + .1) % 1]; for (const c of [0, 1, 2, 3]) { at.push(...p); low.push(...w.min, c + id * 4); size.push(...d); push.push(...w.push); } index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } });
  const g = new THREE.BufferGeometry(), put = (name: string, a: number[], n: number) => g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(a), n)); put('position', at, 3); put('low', low, 4); put('size', size, 3); put('push', push, 3); g.setIndex(index);
  const gone = { value: new Float32Array(winds.length) }, blow = { value: new Float32Array(winds.length) }, t = { value: 0 }, m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { gone, blow, t, col: { value: new THREE.Color(color).multiplyScalar(by) } },
    vertexShader: `uniform float t, gone[${winds.length}], blow[${winds.length}]; attribute vec4 low; attribute vec3 size, push; varying vec2 q; varying vec3 own;
      void main() { int id = int(low.w / 4. + .01); float c = mod(low.w, 4.), s = dot(position, vec3(37., 61., 83.)), hard = length(push); vec3 to = push / hard, along = abs(to); q = vec2(mod(c, 2.), floor(c / 2.)) * 2. - 1.;
        float room = dot(size, along), k = fract(dot(position, along) + hard * gone[id] * (.85 + .3 * fract(s)) / room), on = dot(to, vec3(1.)) < 0. ? 1. - k : k; vec3 p = low.xyz + mix(.12 + .76 * position, vec3(on), along) * size + (1. - along) * vec3(sin(t * .5 + s), 0., cos(t * .43 + s * 1.7)) * 1.5;
        vec4 mid = modelViewMatrix * vec4(p, 1.); vec3 way = (modelViewMatrix * vec4(to, 0.)).xyz, side = normalize(cross(way, normalize(mid.xyz)) + 1e-4); float far = -mid.z;
        own = vec3(s, t * .5, blow[id] * min(1., hard / 9.) * smoothstep(0., .2, k) * (1. - smoothstep(.55, 1., k)) * smoothstep(12., 34., far) * (1. - smoothstep(150., 230., far)));
        mid.xyz += side * q.x * (3.2 + 3.4 * k) + way * q.y * min(15., room * .3); gl_Position = projectionMatrix * mid; }`,
    fragmentShader: `uniform vec3 col; varying vec2 q; varying vec3 own; void main() { float y = q.y * 2.6 - own.y, bend = .3 * sin(y + own.x) + .12 * sin(y * 2.3 + own.x * 1.7), end = 1. - q.y * q.y, x = (q.x - bend) / (.26 + .2 * sin(y * 1.3 + own.x * 2.1) * .5 + .1 * q.y), z = (q.x - bend * .6) / .5; /* a soft core in a wider haze */
      float a = (.6 * exp(-x * x * 1.6) + .5 * exp(-z * z * 1.8)) * end * end * smoothstep(1., .7, abs(q.x)); gl_FragColor = vec4(col, a * own.z * .4);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }));
  m.frustumCulled = false; m.renderOrder = 1; m.name = 'wisps'; return { mesh: m, tick(clock: number, moving = true) { if (!moving) clock = 20; t.value = clock; winds.forEach((w, i) => { gone.value[i] = carried(clock, w.time); blow.value[i] = w.time ? .5 - .5 * Math.cos(clock / w.time * TAU) : 1; }); } };
}

/** Lamps, neon and screens are never quite even. `i` tells one from the next. */
export const flicker = (t: number, i: number) => .6 * Math.sin(t * 1.3 + i * 2.1) + .4 * Math.sin(t * 3.7 + i * 4.3) * Math.sin(t * .61 + i);
