import * as THREE from 'three';
import type { Path } from '../path';
import type { Collider } from '../racers';
import { CHEST } from '../races/_van';

/** What the three races of the van share: a frost pattern, soft drifting puffs with ice crystals or dust among them, and frost on things. */
export type V3 = [number, number, number];
/** The same numbers every time. */
export const dice = (seed: number) => () => (seed = seed * 16807 % 2147483647) / 2147483647;
/** Middle of the chest's opening and half its size, on x and z. */
export const HOLE = { x: (CHEST.inner.x0 + CHEST.inner.x1) / 2, z: (CHEST.inner.z0 + CHEST.inner.z1) / 2, w: (CHEST.inner.x1 - CHEST.inner.x0) / 2, d: (CHEST.inner.z1 - CHEST.inner.z0) / 2 };
/** How far a spot is outside the opening; negative inside it. The shaders have the same. */
export const outside = (x: number, z: number) => { const a = Math.abs(x - HOLE.x) - HOLE.w, b = Math.abs(z - HOLE.z) - HOLE.d; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0); };
const f = (n: number) => n.toFixed(3);
export const OPENING = `float opening(vec3 p) { vec2 d = abs(p.xz - vec2(${f(HOLE.x)}, ${f(HOLE.z)})) - vec2(${f(HOLE.w)}, ${f(HOLE.d)}); return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }`;

let sheet: THREE.DataTexture | undefined;
/** One tile for all of it. Red: clouds. Green: needles of ice that branch. Blue: single crystals, which smaller mipmaps even out, so they fade with distance instead of flickering. */
export function pattern() {
  if (sheet) return sheet; const N = 256, r = dice(23), cloud = new Float32Array(N * N), fern = new Float32Array(N * N), px = new Uint8Array(N * N * 4), at = (x: number, y: number) => ((y % N + N) % N) * N + (x % N + N) % N;
  let sum = 0; for (const [cells, k] of [[4, .5], [8, .27], [16, .15], [32, .08]]) { const g = Array.from({ length: cells * cells }, r), s = N / cells; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / s, v = y / s, i = Math.floor(u), j = Math.floor(v), a = (u - i) ** 2 * (3 - 2 * (u - i)), b = (v - j) ** 2 * (3 - 2 * (v - j)), q = (m: number, n: number) => g[(n % cells) * cells + m % cells];
    cloud[y * N + x] += k * ((q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b); } sum += k; }
  const needle = (x: number, y: number, a: number, l: number, deep: number) => { const c = Math.cos(a), s = Math.sin(a); for (let i = 0; i < l; i++) { const u = x + c * i, v = y + s * i, m = Math.floor(u), n = Math.floor(v), k = (1 - i / l * .6) * (deep ? .75 : 1);
    for (const [p, q] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const o = at(m + p, n + q); fern[o] = Math.max(fern[o], k * (1 - Math.abs(u - m - p)) * (1 - Math.abs(v - n - q)) * 1.4); }
    if (deep < 2 && i % 5 === 3) for (const w of [-1, 1]) if (r() < .8) needle(u, v, a + w * 1.05, (l - i) * .42, deep + 1); } };
  for (let i = 0; i < 34; i++) { const x = r() * N, y = r() * N, a = r() * 6.3, n = 2 + Math.floor(r() * 3); for (let k = 0; k < n; k++) needle(x, y, a + k * 1.05, 24 + r() * 34, 0); }
  for (let i = 0; i < N * N; i++) { px[i * 4] = Math.max(0, Math.min(255, ((cloud[i] / sum - .5) * 1.75 + .5) * 255)); px[i * 4 + 1] = Math.min(255, fern[i] * 255); px[i * 4 + 3] = 255; }
  for (let i = 0; i < 900; i++) px[at(Math.floor(r() * N), Math.floor(r() * N)) * 4 + 2] = 90 + r() * 165;
  sheet = new THREE.DataTexture(px, N, N); sheet.wrapS = sheet.wrapT = THREE.RepeatWrapping; sheet.magFilter = THREE.LinearFilter; sheet.minFilter = THREE.LinearMipmapLinearFilter; sheet.generateMipmaps = true; sheet.anisotropy = 4; sheet.needsUpdate = true; return sheet;
}

/**
 * One soft puff, crystal or speck. `at`: its middle, or where it starts if it goes somewhere. `r`: half its width; `tall`: its height for a width of 1.
 * `go`: the way it takes before it has thinned out and starts again; none for those that only sway where they are. It falls along the way as cold air does: slowly, then faster.
 * `low`: height of what lies under it outside the chest, where it fades out softly instead of being cut off.
 */
export interface Puff { kind: 'mist' | 'spill' | 'glint' | 'mote'; at: V3; r: number; tall?: number; go?: V3; time?: number; low?: number; much: number }
const KIND = { mist: 0, spill: 1, glint: 2, mote: 3 };
/** Where a puff is and how wide, k of the way along. The vertex shader has the same. */
export const along = ({ at, go = [0, 0, 0], r }: Puff, k: number) => ({ x: at[0] + go[0] * k, y: at[1] + go[1] * k * k, z: at[2] + go[2] * k, r: r * (go[0] || go[1] || go[2] ? .55 + .75 * k : 1) });

/** All puffs of a room in one mesh, drawn in one go. `floor`: height of what fills the opening of the chest, snow or a lid. */
export function puffs(list: Puff[], level: number, colour: THREE.ColorRepresentation, floor: number, rim: number) {
  const g = new THREE.InstancedBufferGeometry(), n = list.length, r = dice(41), put = (name: string, size: number, of: (p: Puff) => number[]) => g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(of)), size));
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), 3)); g.setIndex([0, 1, 2, 1, 3, 2]); g.instanceCount = n;
  put('at', 4, p => [...p.at, p.r]); put('go', 4, p => [...p.go ?? [0, 0, 0], 1 / (p.time ?? 14)]); put('look', 4, p => [p.tall ?? 1, p.much, r(), KIND[p.kind]]); put('low', 1, p => [p.low ?? -999]);
  const t = { value: 20 }, m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t, tile: { value: pattern() }, col: { value: new THREE.Color(colour).multiplyScalar(level * 4) } },
    vertexShader: `uniform float t; attribute vec4 at, go, look; attribute float low; varying vec2 q; varying vec3 w; varying vec4 v; varying float under;
      void main() { q = position.xy; float s = look.z * 97., kind = look.w, r = at.w, k = 0., a = look.y; vec3 p = at.xyz;
        if (dot(go.xyz, go.xyz) > 0.) { k = fract(look.z + t * go.w); p += vec3(go.x * k, go.y * k * k, go.z * k); r *= .55 + .75 * k; a *= smoothstep(0., .22, k) * (1. - smoothstep(.45, 1., k)); }
        else p += (kind > 1.5 ? vec3(2.4, 1.6, 2.4) : vec3(3., .5, 3.)) * vec3(sin(t * .17 + s), sin(t * .23 + s * 1.7), cos(t * .13 + s * 2.3));
        vec4 mid = viewMatrix * vec4(p, 1.); float far = -mid.z;
        if (kind > 1.5) { float least = far * .0013; a *= min(1., r / least + .25) * smoothstep(3., 9., far) * (1. - smoothstep(110., 190., far)); r = max(r, least); if (kind < 2.5) { float b = .5 + .5 * sin(t * (.7 + fract(s) * .8) + s); a *= .12 + .88 * b * b * b * b; r *= .7 + .6 * b; } }
        else a *= smoothstep(r * .7 + 3., r * 2. + 14., far); // gone before the lens gets into it
        mid.xy += q * r * vec2(1., look.x); w = (vec4(mid.xyz - viewMatrix[3].xyz, 0.) * viewMatrix).xyz; v = vec4(a, s, kind, r * look.x); under = low; gl_Position = projectionMatrix * mid;
        if (a < .004) gl_Position = vec4(2., 2., 2., 1.); }`,
    // Mist goes by the solid things it lies on, whose places are known here: snow, rim, worktops, floor. So it thins out towards them, and there is no line where a flat picture runs into them.
    fragmentShader: `uniform float t; uniform sampler2D tile; uniform vec3 col; varying vec2 q; varying vec3 w; varying vec4 v; varying float under; ${OPENING}
      void main() { float d = max(0., 1. - dot(q, q)), a = v.x; vec3 c = col;
        if (v.z > 2.5) a *= d * d;
        else if (v.z > 1.5) { vec2 e = abs(q); a *= max(d * d * d * d, smoothstep(.16, 0., min(e.x, e.y)) * d * d); c *= 1.5; }
        else { vec2 u = q * vec2(.2, .13) + v.y; float cloud = texture2D(tile, u + t * vec2(.004, .0015)).r + texture2D(tile, u * 1.9 - t * vec2(.003, -.004)).r;
          float o = opening(w), ground = mix(mix(${f(floor)}, ${f(rim)}, smoothstep(-5., -.5, o)), under, smoothstep(6., 11., o));
          a *= d * smoothstep(.5, 1.25, cloud + d * .5) * smoothstep(0., v.w * .7 + .8, w.y - ground); c *= .84 + .16 * smoothstep(-.7, .6, q.y) + .1 * (cloud - 1.); }
        gl_FragColor = vec4(c, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
  m.frustumCulled = false; m.renderOrder = 1; m.name = 'cold'; return { mesh: m, tick(now: number) { t.value = now; }, release() { g.dispose(); (m.material as THREE.Material).dispose(); } };
}

/** Whether a puff leaves the road free all along its way: nowhere over it lower than a rider and the camera behind are high. */
export const clear = (p: Puff, path: Path) => [0, .25, .5, .75, 1].every(k => { const c = along(p, k); return path.pos.every((q, i) => { const dy = c.y - q.y; return dy < -4 - c.r * (p.tall ?? 1) || dy > 11 + c.r * (p.tall ?? 1) || Math.hypot(c.x - q.x, c.z - q.z) > path.hw[i] + c.r * .62; }); });
/** Whether a spot has room for something that wide between the things standing about. */
export const free = (x: number, y: number, z: number, r: number, solid: Collider[]) => solid.every(c => c.t === 'cyl' ? y > c.y1 || y < c.y0 || Math.hypot(x - c.x, z - c.z) > c.r + r : y > c.max.y || y < c.min.y || Math.hypot(Math.max(c.min.x - x, 0, x - c.max.x), Math.max(c.min.z - z, 0, z - c.max.z)) > r);

/** Things so cold that the damp of the air freezes round them: middle x and z, radius, and how far the frost reaches. */
export type Cold = [x: number, z: number, r: number, reach: number];
/** For the shader: `coldNear(p)` is 1 right at something cold and falls to 0 where its frost ends. */
export const coldNear = (spots: Cold[], more = '') => `float coldNear(vec3 p) { float c = 0.; ${spots.map(([x, z, r, reach]) => `c = max(c, 1. - (length(p.xz - vec2(${f(x)}, ${f(z)})) - ${f(r)}) / ${f(reach)});`).join(' ')} ${more} return clamp(c, 0., 1.); }`;
/** Frost by how cold it is, eaten into at its edge by the pattern. Leaves `rime`, how white it got, and `iceAt`, where to look for crystals. Steel hardly takes any light of its own, so `haze` adds what it needs. */
export const FROST = {
  head: 'uniform sampler2D uTile; float rime = 0.; vec2 iceAt;',
  on: (cold: string, most: number) => `{ vec3 n = abs(climateUp), p = climateAt; iceAt = n.y > .55 ? p.xz : n.x > n.z ? p.zy : p.xy; vec3 e = texture2D(uTile, iceAt * .031).rgb; float needle = texture2D(uTile, iceAt * .083).g, c = ${cold};
    rime = smoothstep(.42, .92, c + (e.r - .5) * .75 + needle * .34 * smoothstep(0., .3, c)) * smoothstep(0., .12, c) * ${f(most)}; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.87, .94, 1.), rime * (.74 + .26 * needle)); }`,
  shine: `if (rime > .02) { outgoingLight += vec3(.8, .92, 1.05) * uLevel * .55 * rime * metalnessFactor;
      vec3 ice = texture2D(uTile, iceAt * .14).rgb; float turn = .5 + .5 * sin(dot(normalize(vViewPosition), vec3(31., 23., 17.)) + ice.r * 40.); // each crystal catches the light from its own side
      outgoingLight += vec3(.9, .97, 1.1) * uLevel * .7 * rime * smoothstep(.04, .5, diffuseColor.g) * ice.b * turn * smoothstep(60., 12., vViewPosition.z); }`,
};
