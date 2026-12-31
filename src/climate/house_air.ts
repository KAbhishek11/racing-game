import * as THREE from 'three';
import type { Climate, Setting } from './index';

/** What the rooms of both houses share: steam, things adrift, cobwebs, the glow in the air round a lamp, and small things strewn over a surface. Rooms in house.ts pick from it. */
export type V3 = [number, number, number];
export type Shade = NonNullable<Climate['shade']>;

/** The same numbers every time, from 0 to 1. */
export const dice = (seed: number) => () => (seed = seed * 16807 % 2147483647) / 2147483647;

let tile: THREE.DataTexture | undefined;
/** Soft clouds that repeat: a broad lot in red, another in green, fine ones in blue. */
function clouds() {
  if (tile) return tile; const N = 128, px = new Uint8Array(N * N * 4).fill(255), smooth = (v: number) => v * v * (3 - 2 * v);
  [[4, 21], [4, 57], [16, 93]].forEach(([first, seed], c) => {
    const r = dice(seed), sum = new Float32Array(N * N); let low = 9, high = -9;
    for (let cells = first, k = 1; cells <= 64; cells *= 2, k *= .5) { const g = Float32Array.from({ length: cells * cells }, r), at = (i: number, j: number) => g[j % cells * cells + i % cells];
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = i / N * cells, y = j / N * cells, a = Math.floor(x), b = Math.floor(y), u = smooth(x - a), v = smooth(y - b); sum[j * N + i] += k * ((at(a, b) * (1 - u) + at(a + 1, b) * u) * (1 - v) + (at(a, b + 1) * (1 - u) + at(a + 1, b + 1) * u) * v); } }
    for (const v of sum) { low = Math.min(low, v); high = Math.max(high, v); } sum.forEach((v, i) => { px[i * 4 + c] = (v - low) / (high - low) * 255; });
  });
  tile = new THREE.DataTexture(px, N, N); tile.wrapS = tile.wrapT = THREE.RepeatWrapping; tile.magFilter = THREE.LinearFilter; tile.minFilter = THREE.LinearMipmapLinearFilter; tile.generateMipmaps = true; tile.needsUpdate = true; return tile;
}

/** Shared by all that is made for one room: seconds, 1 in a race and 0 in the menus, and the clouds. */
export const pulse = () => ({ uClock: { value: 40 }, uRacing: { value: 1 }, uClouds: { value: clouds() } });
export type Pulse = ReturnType<typeof pulse>;

const TAIL = `
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;
function sheet(name: string, data: Record<string, [number[], number]>, corners: number, uniforms: Record<string, THREE.IUniform>, vertexShader: string, fragmentShader: string) {
  const g = new THREE.BufferGeometry(), index: number[] = []; for (const k in data) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(data[k][0]), data[k][1]));
  for (let i = 0; i < data.position[0].length / 3; i += corners) index.push(...corners === 3 ? [i, i + 1, i + 2] : [i, i + 1, i + 2, i, i + 2, i + 3]); g.setIndex(index);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms, vertexShader, fragmentShader: fragmentShader + TAIL }));
  m.frustumCulled = false; m.renderOrder = 1; m.name = name; return m;
}
const CORNERS = [[-1, 0], [1, 0], [1, 1], [-1, 1]];

export interface Hot { /** Middle of what is hot, at its rim. */ at: V3; /** Half as wide as the steam gets, and how high it goes. */ size: [number, number]; much: number; /** Not in the menus, where breeze.ts has steam there already. */ race?: boolean }
/** Steam: for each hot thing one upright sheet that turns to the lens, with wisps running up it. */
export function steaming(list: Hot[], s: Setting, u: Pulse) {
  const position: number[] = [], q: number[] = [], how: number[] = [];
  list.forEach((h, i) => CORNERS.forEach(c => { position.push(...h.at); q.push(...c); how.push(...h.size, h.much, h.race ? -1 - i : i + 1); }));
  return sheet('steaming', { position: [position, 3], q: [q, 2], how: [how, 4] }, 4, { ...u, col: { value: new THREE.Color('#fff6ea').multiplyScalar(s.level * 3.2) } },
    `attribute vec2 q; attribute vec4 how; uniform float uRacing; varying vec2 at; varying float v, own;
    void main() { at = q; own = abs(how.w) * .37; vec3 to = cameraPosition - position; vec2 side = normalize(vec2(to.z, -to.x) + 1e-4);
      vec3 p = position + vec3(side.x * q.x * how.x, q.y * how.y, side.y * q.x * how.x); vec4 c = viewMatrix * vec4(p, 1.);
      v = how.z * smoothstep(7., 26., length(to)) * (how.w < 0. ? uRacing : 1.); gl_Position = projectionMatrix * c; }`,
    `uniform vec3 col; uniform sampler2D uClouds; uniform float uClock; varying vec2 at; varying float v, own;
    void main() { float y = at.y, t = uClock; vec2 lean = texture2D(uClouds, vec2(own, y * .3 - t * .05)).rg - .5;
      float x = at.x + lean.x * 1.1 * y, wide = .2 + .62 * sqrt(y), n = texture2D(uClouds, vec2(x * .15 + own + lean.y * .3 * y, y * .42 - t * .085)).r, f = texture2D(uClouds, vec2(x * .24 - own, y * .5 - t * .13)).g;
      float body = max(0., 1. - x * x / (wide * wide)), wisp = pow(1. - abs(n * 2. - 1.), 3.) * .75 + .25 * smoothstep(.35, .8, f), a = body * wisp * smoothstep(0., .07, y) * pow(1. - y, 1.3) * smoothstep(1., .8, abs(at.x));
      gl_FragColor = vec4(col, min(.5, a * v * .75));`);
}

export interface Loose { min: V3; max: V3; n: number; /** Colours to pick from. */ colors: string[]; /** Half as long as each is. */ size: number; /** A curled bit of thread and not a speck. */ thread?: boolean; much: number }
/** Lint, thread ends and specks of dust that hang in the air of a room and sink ever so slowly. They stay in their box, faded out at its edges, near the lens and far off. */
export function adrift(list: Loose[], s: Setting, u: Pulse, seed = 31) {
  const r = dice(seed), position: number[] = [], min: number[] = [], size: number[] = [], q: number[] = [], tint: number[] = [], c = new THREE.Color();
  for (const l of list) for (let i = 0; i < l.n; i++) { const p = [r(), r(), r()], big = l.size * (.6 + .8 * r()); c.set(l.colors[Math.floor(r() * l.colors.length)]); for (const k of CORNERS) { position.push(...p); min.push(...l.min, big); size.push(...l.max.map((x, j) => x - l.min[j])); q.push(k[0], k[1] * 2 - 1, l.thread ? 1 : 0); tint.push(c.r, c.g, c.b, l.much); } }
  return sheet('adrift', { position: [position, 3], low: [min, 4], size: [size, 3], q: [q, 3], tint: [tint, 4] }, 4, { ...u, lit: { value: s.level * 3.4 } },
    `attribute vec4 low, tint; attribute vec3 size, q; uniform float uClock; varying vec3 at; varying vec4 tone; varying float curl;
    void main() { at = q; float s = dot(position, vec3(37., 61., 83.)), t = uClock; curl = sin(s * 3.1); vec3 k = fract(position + vec3(.31, -.62 - .4 * fract(s), .23) * t / size), e = min(k, 1. - k) * size;
      vec3 p = low.xyz + k * size + vec3(sin(t * .31 + s), .5 * sin(t * .43 + s * 1.7), cos(t * .27 + s)) * 1.6; vec4 c = viewMatrix * vec4(p, 1.); float far = -c.z, big = max(low.w, far * .0011), a = s + t * .23 * (fract(s * 3.7) - .3);
      tone = vec4(tint.rgb, tint.a * smoothstep(0., 9., min(e.x, min(e.y, e.z))) * smoothstep(8., 22., far) * (1. - smoothstep(130., 210., far)) * low.w / big);
      vec2 o = q.z > .5 ? vec2(q.x, q.y * .55) : q.xy; c.xy += vec2(cos(a) * o.x - sin(a) * o.y, sin(a) * o.x + cos(a) * o.y) * big; gl_Position = projectionMatrix * c; }`,
    `uniform float lit; varying vec3 at; varying vec4 tone; varying float curl;
    void main() { float a; if (at.z > .5) { float x = at.x, y = at.y - curl * .75 * (x * x - .4) - .3 * sin(x * 4. + curl * 5.), w = .11 + fwidth(at.y); a = (1. - smoothstep(w * .4, w, abs(y))) * smoothstep(1., .85, abs(x)) * min(1., .16 / w + .2); } else { a = max(0., 1. - dot(at.xy, at.xy)); a *= a; }
      gl_FragColor = vec4(tone.rgb * lit, tone.a * a);`);
}

/** Cobwebs, each in the corner at `at` between two directions, which reach as far as the web does. Old ones, with holes. */
export function cobwebs(list: { at: V3; a: V3; b: V3 }[], s: Setting, u: Pulse) {
  const position: number[] = [], q: number[] = [];
  list.forEach(({ at, a, b }, i) => { for (const [k, m] of [[0, 0], [1, 0], [0, 1]]) { position.push(...at.map((x, j) => x + a[j] * k + b[j] * m)); q.push(k, m, i * .29); } });
  return sheet('cobwebs', { position: [position, 3], q: [q, 3] }, 3, { ...u, col: { value: new THREE.Color('#f6efe2').multiplyScalar(s.level * 2.4) } },
    'attribute vec3 q; varying vec3 at; varying float far; void main() { at = q; vec4 c = viewMatrix * vec4(position, 1.); far = -c.z; gl_Position = projectionMatrix * c; }',
    `uniform vec3 col; uniform sampler2D uClouds; varying vec3 at; varying float far;
    float line(float x, float w) { float d = abs(fract(x - .5) - .5), f = fwidth(x); return (1. - smoothstep(w, w + f * 1.4, d)) * min(1., w / f * 1.6 + .25); }
    void main() { float sum = at.x + at.y, way = at.y / max(sum, 1e-3) * 6., sag = 1. - pow(abs(fract(way) - .5) * 2., 2.), hole = texture2D(uClouds, at.xy * .5 + at.z).r, r = sum + sag * .055 * sum;
      float a = max(line(way, .035) * smoothstep(.02, .1, sum), line(r * 9. + hole * .5, .06) * smoothstep(.1, .2, r) * smoothstep(.34, .42, hole)); float felt = smoothstep(.45, .8, hole) * .16;
      gl_FragColor = vec4(col, (a * .62 + felt) * smoothstep(1., .9, r) * smoothstep(6., 22., far) * (1. - smoothstep(150., 230., far)));`);
}

/** For the start of every room's fragment shader. `strewn`: which cell of a grid a place falls in, how far it is from the thing in that cell (0 to about 1), and a number of its own; nothing in most cells. */
const HEAD = `uniform sampler2D uClouds; uniform float uClock, uRacing;
  float chance(vec2 p) { p = fract(p * vec2(.1031, .1137)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
  vec4 strewn(vec2 p, float cell) { vec2 c = floor(p / cell); float h = chance(c), k = chance(c + 71.3); return vec4(fract(p / cell) - .5 - .5 * (vec2(h, k) - .5), k, chance(c + 19.7)); }`;

export interface Lamp { at: V3; color: string; much: number; /** Not nearer to it than this: about as big as the lamp. */ r?: number; /** Restless, like a fire. */ fire?: boolean }
/** The air round a lamp, lit by it and soon dark again further out: what is between the lens and each surface, worked out in one go and without anything drawn in the room. Nothing hides the vehicles and nothing has an edge. */
export function shades(u: Pulse, s: Setting, lamps: Lamp[], more: { uniforms?: Shade['uniforms']; head?: string; cover?: string; haze?: string } = {}): Shade {
  const n = lamps.length;
  return { uniforms: { ...u, ...more.uniforms, ...n && { uLamps: { value: lamps.map(l => new THREE.Vector4(...l.at, l.r ?? 7)) }, uLampLight: { value: lamps.map(l => { const c = new THREE.Color(l.color).multiplyScalar(l.much * s.level); return new THREE.Vector4(c.r, c.g, c.b, l.fire ? 1 : 0); }) } } },
    head: `${HEAD} ${n ? `uniform vec4 uLamps[${n}], uLampLight[${n}];` : ''} ${more.head ?? ''}`, cover: more.cover,
    haze: `${more.haze ?? ''} ${n ? `{ vec3 way = climateAt - cameraPosition; float far = length(way); way /= far;
      for (int i = 0; i < ${n}; i++) { vec3 to = uLamps[i].xyz - cameraPosition; float b = dot(to, way), off_ = smoothstep(8., 60., length(to)), h = sqrt(max(dot(to, to) - b * b, 0.) + uLamps[i].w * uLamps[i].w);
        outgoingLight += uLampLight[i].rgb * off_ * ((atan((far - b) / h) + atan(b / h)) / h * uLamps[i].w / h * (1. + uLampLight[i].w * (.16 * sin(uClock * 7.1) * sin(uClock * 3.3) + .1 * sin(uClock * 1.9)))); } }` : ''}` };
}

/** Puts a room's climate together, and keeps its clock: it stops where it is for people who asked for less motion. */
export function weather(u: Pulse, shade: Shade | undefined, ...add: THREE.Mesh[]): Climate {
  let last: number | undefined;
  return { add, shade, tick(t, moving, race) { if (moving && last !== undefined) u.uClock.value += Math.min(.1, Math.max(0, t - last)); last = t; u.uRacing.value = race ? 1 : 0; }, release() { for (const m of add) m.geometry.dispose(); } };
}
