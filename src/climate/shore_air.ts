import * as THREE from 'three';

/** What the places of shore.ts are made from: birds far off, confetti, spray, and the pieces of shader they share. Each is one mesh that the graphics card moves by itself. */
export type V3 = [number, number, number];
/** The same numbers every time. */
export const seeded = (seed: number) => () => (seed = seed * 16807 % 2147483647) / 2147483647;
/** Light things give off: on screen as `hex` where a room is as bright as `by`. */
export const tone = (hex: string, by: number) => ({ value: new THREE.Color(hex).multiplyScalar(by) });

/** Smooth noise from 0 to 1, about one hill to each unit. */
export const NOISE = `
  float airDot(vec2 p) { vec3 q = fract(p.xyx * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float airNoise(vec2 p) { vec2 i = floor(p), f = p - i; f *= f * (3. - 2. * f); return mix(mix(airDot(i), airDot(i + vec2(1., 0.)), f.x), mix(airDot(i + vec2(0., 1.)), airDot(i + 1.), f.x), f.y); }`;
/** How much lit air lies between the lens and a surface: 1 straight into the lamp, less to all sides. Stops at whatever stands in front, and needs no sheets of haze to be drawn. */
export const HALO = `
  float airHalo(vec3 at, vec3 lamp, float soft) { vec3 ray = at - cameraPosition, q = lamp - cameraPosition; float d = length(ray), b = dot(q, ray) / d, h = sqrt(max(0., dot(q, q) - b * b) + soft * soft), k = (atan((d - b) / h) + atan(b / h)) * soft / (h * 3.1416); k = max(k, 0.); return k * k; }`;
const OUT = `
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    `;

function mesh(name: string, data: Record<string, [number, number[]]>, index: number[], m: THREE.ShaderMaterialParameters) {
  const g = new THREE.BufferGeometry(); for (const k in data) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(data[k][1]), data[k][0])); g.setIndex(index);
  const o = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, ...m })); o.name = name; o.frustumCulled = false; if (m.transparent) o.renderOrder = 1; return o;
}

/** One bird: the middle of its round and how wide that is, how long one takes (negative: the other way), where on it, from wing tip to wing tip. */
export interface Bird { at: V3; r: number; time: number; phase: number; wide: number }
/** Where a bird is t seconds on, as the shader below has it. For tests. */
export const birdAt = (b: Bird, t: number): V3 => { const a = b.phase + t * Math.PI * 2 / b.time; return [b.at[0] + Math.cos(a) * b.r, b.at[1] + Math.sin(a * 2 + b.phase) * b.r * .06, b.at[2] + Math.sin(a) * b.r]; };
/** A wedge of birds on the way together round one wide circle. */
export const wedge = (at: V3, r: number, time: number, phase: number, n: number, wide: number, gap: number): Bird[] => Array.from({ length: n }, (_, i) => { const k = Math.ceil(i / 2), s = i % 2 ? 1 : -1; return { at: [at[0], at[1] - k * gap * .12, at[2]], r: r + s * k * gap, time, phase: phase - Math.sign(time) * k * gap * 1.1 / r, wide: wide * (1 - .1 * (i % 3)) }; });

/** Birds that glide and beat their wings in turns. `back`, `belly`, `tip`: their colours. They go into the haze like all else out of doors. */
export function flock(birds: Bird[], t: THREE.IUniform, by: number, [back, belly, tip]: [string, string, string], air?: { haze: string; clear: number; far: number }) {
  // Half a bird, x out along the wing, z to the front: nose, shoulder, wrist, tip, the back edge of the wing, tail
  const half: [number, number, number][] = [[0, 0, .42], [.09, .02, .16], [.48, 0, .24], [1, 0, -.12], [.46, 0, -.08], [.08, 0, -.16], [0, .05, -.4], [.1, 0, -.46]], faces = [0, 1, 5, 0, 5, 6, 5, 7, 6, 1, 2, 4, 1, 4, 5, 2, 3, 4];
  const at: number[] = [], ring: number[] = [], fly: number[] = [], index: number[] = [];
  birds.forEach((b, i) => { for (const s of [-1, 1]) { const k = at.length / 3; for (const [x, y, z] of half) { at.push(x * s, y, z); ring.push(...b.at, b.r); fly.push(Math.PI * 2 / b.time, b.phase, b.wide / 2, i); } index.push(...faces.map(f => f + k)); } });
  return mesh('birds', { position: [3, at], ring: [4, ring], fly: [4, fly] }, index, {
    uniforms: { t, back: tone(back, by), belly: tone(belly, by), tip: tone(tip, by), haze: tone(air?.haze ?? '#ffffff', by), see: { value: new THREE.Vector2(air?.clear ?? 1e5, air?.far ?? 2e5) } },
    vertexShader: `uniform float t; uniform vec2 see; attribute vec4 ring, fly; varying float out_, far; varying vec3 place;
      void main() { float a = fly.y + t * fly.x, s = abs(position.x), way = sign(fly.x), beat = smoothstep(-.2, .5, sin(t * .7 + fly.w * 2.4)), w = sin(t * (6.2 + fract(fly.w * .37) * 1.6) + fly.w * 1.9 - s * .9) * beat;
        vec3 on = vec3(cos(a), 0., sin(a)), ahead = vec3(-on.z, 0., on.x) * way, side = -on * way, up = normalize(vec3(0., 1., 0.) - on * .22);
        vec3 p = ring.xyz + on * ring.w + vec3(0., sin(a * 2. + fly.y) * ring.w * .06, 0.); float lift = position.y + s * (.16 + .5 * w) - max(0., s - .46) * (.34 + .3 * w);
        p += (side * position.x * (1. - .12 * abs(w)) + up * lift + ahead * position.z) * fly.z; out_ = s; vec4 c = viewMatrix * vec4(p, 1.); place = c.xyz; far = smoothstep(see.x, see.y, -c.z); gl_Position = projectionMatrix * c; }`,
    fragmentShader: `uniform vec3 back, belly, tip, haze; varying float out_, far; varying vec3 place;
      void main() { vec3 n = cross(dFdx(place), dFdy(place)); float up = dot(n, (viewMatrix * vec4(0., 1., 0., 0.)).xyz) / max(length(n), 1e-9); gl_FragColor = vec4(mix(mix(mix(belly, back, smoothstep(-.3, .3, up)), tip, smoothstep(.72, .86, out_)), haze, far), 1.); ${OUT} }` });
}

/**
 * Gulls close enough to be looked at: a rounded body, long bent wings with dark tips, seen from below against the sky with the sun coming through the feathers. They glide most of the time, lean into the turn, and beat their wings now and then. They fly as `birdAt` says.
 */
export function gulls(birds: Bird[], t: THREE.IUniform, by: number, sun: THREE.Vector3) {
  const at: number[] = [], way: number[] = [], ring: number[] = [], fly: number[] = [], index: number[] = []; // at: x out along the wing, y up, z to the front; way: how it faces, and what it is: 0 body, 1 wing, 2 bill
  const body: [number, number, number][] = [[.5, 0, .005], [.45, .005, .012], [.42, .015, .038], [.35, .02, .05], [.28, .005, .056], [.12, -.01, .088], [-.06, -.005, .078], [-.22, .008, .042], [-.3, .012, .02]], S = 7;
  // Across the wing from the shoulder: how far out, front edge, back edge, how thick
  const wing: [number, number, number, number][] = [[.05, .19, -.13, .03], [.2, .235, -.09, .024], [.42, .25, -.055, .018], [.62, .19, -.06, .012], [.82, .07, -.1, .008], [1, -.1, -.14, .002]];
  birds.forEach((b, i) => { const add = (x: number, y: number, z: number, nx: number, ny: number, nz: number, kind: number) => { at.push(x, y, z); way.push(nx, ny, nz, kind); ring.push(...b.at, b.r); fly.push(Math.PI * 2 / b.time, b.phase, b.wide / 2, i); return at.length / 3 - 1; };
    const o = at.length / 3; body.forEach(([z, y, r], j) => { for (let k = 0; k <= S; k++) { const a = k / S * Math.PI * 2; add(Math.cos(a) * r, y + Math.sin(a) * r * .9, z, Math.cos(a), Math.sin(a), 0, j < 2 ? 2 : 0); if (j && k) { const q = o + j * (S + 1) + k; index.push(q, q - 1, q - S - 2, q, q - S - 2, q - S - 1); } } });
    const tail = [add(-.03, .012, -.22, 0, 1, 0, 0), add(.03, .012, -.22, 0, 1, 0, 0), add(.075, .012, -.42, 0, 1, 0, 0), add(-.075, .012, -.42, 0, 1, 0, 0)]; index.push(tail[0], tail[1], tail[2], tail[0], tail[2], tail[3]);
    for (const s of [-1, 1]) for (const up of [1, -1]) { const w = at.length / 3; wing.forEach(([x, f, r, d], j) => { for (const [z, y] of [[f, 0], [f + (r - f) * .3, up > 0 ? d : d * .2], [r, 0]]) add(x * s, y, z, 0, up, z === f ? .5 : 0, 1); if (j) for (const c of [0, 1]) { const q = w + j * 3 + c; index.push(q, q - 3, q - 2, q, q - 2, q + 1); } }); } });
  return mesh('birds', { position: [3, at], way: [4, way], ring: [4, ring], fly: [4, fly] }, index, {
    uniforms: { t, by: { value: by }, sun: { value: sun } },
    vertexShader: `uniform float t; uniform vec3 sun; attribute vec4 way, ring, fly; varying vec3 look; varying vec2 lit; varying float kind;
      void main() { float a = fly.y + t * fly.x, s = abs(position.x), turn = sign(fly.x), beat = smoothstep(.25, .7, sin(t * .55 + fly.w * 2.4)), w = sin(t * (12. + fract(fly.w * .37) * 2.) - s * 1.1) * beat;
        vec3 on = vec3(cos(a), 0., sin(a)), ahead = vec3(-on.z, 0., on.x) * turn, side = -on * turn, up = vec3(0., 1., 0.); float bank = -.38 * turn; vec3 out_ = side * cos(bank) + up * sin(bank), top = up * cos(bank) - side * sin(bank);
        float arm = min(s, .44), hand = max(0., s - .44), wing_ = step(.5, way.w) * step(way.w, 1.5), lift = wing_ * (arm * (.26 + .62 * w) - hand * (.2 - .55 * sin(t * (12. + fract(fly.w * .37) * 2.) - 1.9) * beat)), slope = wing_ * (s < .44 ? .26 + .62 * w : -.2 + .5 * w) * sign(position.x);
        vec3 p = ring.xyz + on * ring.w + vec3(0., sin(a * 2. + fly.y) * ring.w * .06, 0.) + (out_ * position.x * (1. - .1 * abs(w) * s) + top * (position.y + lift) + ahead * position.z) * fly.z;
        vec3 n = normalize(out_ * (way.x - slope * way.y) + top * way.y + ahead * way.z); look = vec3(s, way.y, position.z); kind = way.w; lit = vec2(dot(n, sun), n.y); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    fragmentShader: `uniform float by; varying vec3 look; varying vec2 lit; varying float kind;
      void main() { float wing = step(.5, kind) * step(kind, 1.5), upper = smoothstep(-.1, .1, look.y); vec3 c = vec3(.86, .85, .82); c = mix(c, mix(c, vec3(.36, .41, .48), upper), max(wing, smoothstep(.02, .06, look.x) * step(look.z, .15) * step(-.24, look.z) * step(.3, look.y))); c = mix(c, vec3(.05, .05, .06), wing * smoothstep(.8, .86, look.x - look.z * .25)); if (kind > 1.5) c = vec3(.8, .48, .1);
        float thin = wing * max(0., -lit.x) * .4; vec3 light = vec3(.42, .52, .66) * (.75 + .25 * lit.y) + vec3(1., .82, .6) * (.75 * max(0., lit.x) + thin); gl_FragColor = vec4(c * light * by, 1.); ${OUT} }` });
}

/** A flake falls from `top` to `low`, over x and z, and starts again. */
export interface Flake { x: number; z: number; top: number; low: number }
/** How far a flake gets to the side as it flutters. */ export const FLUTTER = 2.2;
/** Paper confetti still coming down. */
export function confetti(flakes: Flake[], t: THREE.IUniform, by: number, colours: string[]) {
  const at: number[] = [], from: number[] = [], own: number[] = [], tint: number[] = [], index: number[] = [], r = seeded(31), q = new THREE.Color();
  flakes.forEach((f, i) => { const s = r(), v = 4.5 + r() * 3.5, big = .42 + r() * .3; q.set(colours[i % colours.length]); for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { at.push(x * big, y * big * (i % 3 ? .6 : 1), 0); from.push(f.x, f.top, f.z, f.low); own.push(s, v); tint.push(q.r, q.g, q.b); } index.push(...[0, 1, 2, 0, 2, 3].map(k => i * 4 + k)); });
  return mesh('confetti', { position: [3, at], from: [4, from], own: [2, own], tint: [3, tint] }, index, {
    uniforms: { t, by: { value: by } },
    vertexShader: `uniform float t; attribute vec4 from; attribute vec2 own; attribute vec3 tint; varying vec3 tone; varying float gleam;
      void main() { float tall = from.y - from.w, k = fract(own.x + t * own.y / tall), s = own.x * 61., a = t * (1.6 + own.y * .3) + s, b = t * 1.1 + s * 2.; vec3 u = vec3(cos(b), 0., sin(b)), v = vec3(-u.z * sin(a), cos(a), u.x * sin(a));
        vec3 p = vec3(from.x, from.y - k * tall, from.z) + vec3(sin(t * .9 + s), 0., cos(t * .7 + s * 1.7)) * ${(FLUTTER * .7).toFixed(2)}; float far = -(viewMatrix * vec4(p, 1.)).z;
        gleam = .62 + .5 * abs(cross(u, v).y) + .5 * pow(abs(sin(a + .6)), 12.); tone = tint; gl_Position = projectionMatrix * viewMatrix * vec4(p + (u * position.x + v * position.y) * smoothstep(0., .03, k) * smoothstep(1., .985, k) * smoothstep(9., 24., far), 1.); }`,
    fragmentShader: `uniform float by; varying vec3 tone; varying float gleam; void main() { gl_FragColor = vec4(tone * by * gleam, 1.); ${OUT} }` });
}

/** Where a wave breaks on a rock, which way the water flies off (x, z), and how high. */
export interface Splash { at: V3; out: [number, number]; high: number }
const PUFFS = 12;
/** Spray where waves break: every few seconds a burst of soft white puffs, up and over and back down. */
export function spray(list: Splash[], t: THREE.IUniform, by: number, colour: string) {
  const at: number[] = [], from: number[] = [], go: number[] = [], own: number[] = [], index: number[] = [], r = seeded(17); let k = 0;
  // A crown: every tuft leaves the rock at its own spot along the wave, highest in the middle.
  list.forEach((s, i) => { for (let j = 0; j < PUFFS; j++, k += 4) { const side = (j + .5) / PUFFS * 2 - 1 + (r() - .5) * .3, o = 2 + r() * 5, h = s.high * (1 - .6 * side * side) * (.55 + .45 * r()), big = 4.5 + r() * 4, turn = r(), w = side * 13, [ox, oz] = s.out;
    for (const c of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { at.push(c[0], c[1], big); from.push(s.at[0] - oz * w, s.at[1], s.at[2] + ox * w, i * 1.37); go.push(ox * o - oz * side * 6, h, oz * o + ox * side * 6); own.push(turn); } index.push(k, k + 1, k + 2, k, k + 2, k + 3); } });
  return mesh('spray', { position: [3, at], from: [4, from], go: [3, go], own: [1, own] }, index, {
    transparent: true, depthWrite: false, uniforms: { t, col: tone(colour, by) },
    vertexShader: `uniform float t; attribute vec4 from; attribute vec3 go; attribute float own; varying vec3 q; varying float v, on;
      void main() { on = fract(t / (4.1 + fract(from.w * .73) * 2.3) + from.w) * 2.4 - own * .18; q = vec3(position.xy, own); vec3 p = from.xyz + vec3(go.x * on, go.y * 4. * on * (1. - on), go.z * on);
        vec4 c = viewMatrix * vec4(p, 1.); v = step(0., on) * step(on, 1.) * smoothstep(0., .1, on) * smoothstep(1., .45, on) * smoothstep(12., 50., -c.z); c.xy += position.xy * vec2(.8, 1.25) * position.z * (.5 + .8 * on) * step(0., on) * step(on, 1.); gl_Position = projectionMatrix * c; }`,
    fragmentShader: `uniform vec3 col; varying vec3 q; varying float v, on; ${NOISE}
      void main() { float d = max(0., 1. - dot(q.xy, q.xy)); vec2 p = q.xy * vec2(3.4, 2.6) + q.z * 91. + vec2(0., on * 1.5); float torn = airNoise(p) * .55 + airNoise(p * 2.9) * .45; gl_FragColor = vec4(col, d * v * .7 * smoothstep(.36 + .22 * on, .8, torn + d * .22)); ${OUT} }` });
}

let damp: THREE.DataTexture | undefined;
/** Breath on glass, a tile: red where it is thick, green where drops have run down and left it clear, blue the drops themselves. */
function dampGlass() {
  if (damp) return damp; const N = 256, px = new Uint8Array(N * N * 4), r = seeded(41), at = (x: number, y: number) => (((y % N) + N) % N * N + ((x % N) + N) % N) * 4;
  const hills = (n: number) => { const g = Array.from({ length: n * n }, r), s = (v: number) => v * v * (3 - 2 * v); return (x: number, y: number) => { const u = x * n / N, v = y * n / N, i = Math.floor(u), j = Math.floor(v), a = s(u - i), b = s(v - j), q = (k: number, l: number) => g[(j + l) % n * n + (i + k) % n]; return (q(0, 0) * (1 - a) + q(1, 0) * a) * (1 - b) + (q(0, 1) * (1 - a) + q(1, 1) * a) * b; }; }, big = hills(6), mid = hills(17), fine = hills(64);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const o = at(x, y); px[o] = 255 * (.5 * big(x, y) + .32 * mid(x, y) + .18 * fine(x, y)); px[o + 3] = 255; }
  const drop = (x: number, y: number, rad: number) => { for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const d = Math.max(0, 1 - Math.hypot(i, j * .8) / rad), o = at(Math.round(x) + i, Math.round(y) + j) + 2; px[o] = Math.max(px[o], 255 * Math.min(1, d * 1.6)); } };
  for (let i = 0; i < 26; i++) { let x = r() * N; const y0 = r() * N, l = 50 + r() * 130, w = 1.1 + r() * 1.5; for (let j = 0; j < l; j++) { x += (r() - .5) * .7; for (let h = -3; h <= 3; h++) { const o = at(Math.round(x) + h, Math.round(y0 - j)) + 1; px[o] = Math.max(px[o], 255 * Math.max(0, 1 - Math.abs(h) / (w + 1)) * Math.min(1, (l - j) / 12)); } } drop(x, y0 - l, w + 1.2); }
  for (let i = 0; i < 420; i++) drop(r() * N, r() * N, .9 + r() * r() * 1.8);
  damp = new THREE.DataTexture(px, N, N); damp.wrapS = damp.wrapT = THREE.RepeatWrapping; damp.magFilter = THREE.LinearFilter; damp.minFilter = THREE.LinearMipmapLinearFilter; damp.anisotropy = 4; damp.generateMipmaps = true; damp.needsUpdate = true; return damp;
}
/** Panes with damp on them, thickest at the foot and in the corners. Each wall from one point to another (x, z), between two heights, in panes `pane` wide. */
export function mistedGlass(walls: [number, number, number, number][], [y0, y1]: [number, number], pane: number, by: number, colour: string) {
  const at: number[] = [], on: number[] = [], index: number[] = [];
  walls.forEach(([a, b, c, d], i) => { const l = Math.hypot(c - a, d - b); at.push(a, y0, b, c, y0, d, c, y1, d, a, y1, b); on.push(0, 0, l, 0, l, y1 - y0, 0, y1 - y0); index.push(...[0, 1, 2, 0, 2, 3].map(k => i * 4 + k)); });
  return mesh('damp', { position: [3, at], on: [2, on] }, index, {
    transparent: true, depthWrite: false, uniforms: { map: { value: dampGlass() }, col: tone(colour, by), pane: { value: pane }, tall: { value: y1 - y0 } },
    vertexShader: 'attribute vec2 on; varying vec2 q; varying float far; void main() { q = on; vec4 c = viewMatrix * vec4(position, 1.); far = -c.z; gl_Position = projectionMatrix * c; }',
    fragmentShader: `uniform sampler2D map; uniform vec3 col; uniform float pane, tall; varying vec2 q; varying float far;
      void main() { vec3 m = texture2D(map, q / 46.).rgb; float v = q.y / tall, e = abs(fract(q.x / pane) - .5) * 2., corner = e * e * e, thick = 1.15 * smoothstep(.62, .0, v) + .34 * corner * smoothstep(1., .2, v) + .18 * smoothstep(.86, 1., v);
        float fog = smoothstep(.42, 1.15, thick + (m.r - .5) * .9), a = fog * (1. - .72 * m.g) * .5; float bead = m.b * smoothstep(.1, .45, fog) * smoothstep(110., 30., far);
        gl_FragColor = vec4(col * (1. + .7 * bead), min(.75, a + bead * .3)); ${OUT} }` });
}
