import * as THREE from 'three';
import type { Room } from '../rooms';

/** Longest hair and the finest hair pattern, as parts of her length. */
const HAIR = .042, PATTERN = .135;
/** Half the side of the square of ground round her that her shadow can reach, in her lengths. */
const REACH = .95;
const val = <T>(value: T) => ({ value });

// ---------------------------------------------------------------- hair
let strands: THREE.DataTexture | undefined;
/** Four slices through a patch of fur, from the roots (red) to the tips (alpha). Each holds how much of a spot is hair, so the smaller copies used far away stay true and nothing shimmers. */
function hairs() {
  if (strands) return strands; const N = 256, a = new Uint8Array(N * N * 4); let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 3900; i++) {
    const x = rnd() * N, y = rnd() * N, tall = .5 + .55 * Math.sqrt(rnd()), wide = 2.5 + rnd() * 1.3;
    for (let v = -4; v <= 4; v++) for (let u = -4; u <= 4; u++) {
      const px = Math.floor(x) + u, py = Math.floor(y) + v, d = Math.hypot(px + .5 - x, py + .5 - y), o = ((py & 255) * N + (px & 255)) * 4;
      for (let k = 0; k < 4; k++) { const r = wide * Math.max(0, 1 - k / 3 / tall) ** .55, c = Math.min(1, Math.max(0, r - d + .5)) * 255; if (c > a[o + k]) a[o + k] = c; }
    }
  }
  strands = new THREE.DataTexture(a, N, N); strands.wrapS = strands.wrapT = THREE.RepeatWrapping; strands.generateMipmaps = true; strands.minFilter = THREE.LinearMipmapLinearFilter; strands.magFilter = THREE.LinearFilter; strands.anisotropy = 4; strands.needsUpdate = true; return strands;
}

// ---------------------------------------------------------------- light
/** What the light at her place is like; shared by all her materials. */
export interface Light { uEnv: THREE.IUniform; uLod: THREE.IUniform; uLevel: THREE.IUniform; /** Light on the ground beside her without the sun; red below 0 while unknown. */ uHere: THREE.IUniform<THREE.Vector3>; uGain: THREE.IUniform<number>; uSun: THREE.IUniform; uDir: THREE.IUniform; /** Direct sun on her left, middle and right. */ uLit: THREE.IUniform<THREE.Vector3>; uInv: THREE.IUniform<THREE.Matrix4>; uSize: THREE.IUniform<number>; /** Her own height seen from above, for the shade she throws on herself. */ uBlot: THREE.IUniform; uShow: THREE.IUniform<number> }
export const lightOf = (room: Room): Light => ({
  uEnv: val(room.env), uLod: val(Math.max(0, (room.env.mipmaps?.length ?? 1) - 1)), uLevel: val(room.level), uHere: val(new THREE.Vector3(-1, 0, 0)), uGain: val(1), uSun: val(new THREE.Vector3(room.sunColor.r, room.sunColor.g, room.sunColor.b).divideScalar(Math.PI)), uDir: val(room.sun),
  uLit: val(new THREE.Vector3()), uInv: val(new THREE.Matrix4()), uSize: val(1), uBlot: val(null), uShow: val(0),
});
/** The same sums as the walls and floor use (`baked` in src/rooms.ts), but the light comes from the room's panorama, brought to the brightness and colour of the ground she lies on. */
const LIT = `uniform samplerCube uEnv; uniform float uLod, uLevel, uGain, uSize; uniform vec3 uHere, uSun, uDir, uLit; uniform mat4 uInv;
  vec3 around(vec3 n, float lod){ vec3 c = textureLod(uEnv, n, lod).rgb; if (uHere.x >= 0.) { vec3 up = textureLod(uEnv, vec3(0., 1., 0.), uLod).rgb; c *= clamp(uHere / max(up, vec3(1e-4)), .12, 5.); }
    return mix(c, vec3(dot(c, vec3(.333))), .4) * uGain; } // eyes, and cameras, allow for the colour of the light: white fur under a blue lamp is seen as nearly white
  float sunHere(vec3 p){ float x = clamp((uInv * vec4(p, 1.)).x * 2.5, -1., 1.); return mix(uLit.y, x < 0. ? uLit.x : uLit.z, abs(x)); }
  vec3 tame(vec3 c){ return c / (1. + max(0., dot(c, vec3(.333)) / uLevel - 1.2) * .6); }`; // held back a little more than the room, or her white parts lose their shape in the sun
/** How much of her stands between a point `q` in her own space and the sun: a few steps towards it over the map of her heights. */
const SHADE = `uniform sampler2D uBlot;
  vec3 over(vec2 q, float lod){ q = q / ${REACH} * .5 + .5; return q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1. ? vec3(0.) : textureLod(uBlot, q, lod).rgb; }
  float behind(vec3 q, vec3 D, float near){ float s = 0.; for (int i = 0; i < 12; i++) { vec3 k = q + D * (near + float(i) * .07); s = max(s, smoothstep(.0, .13, over(k.xz, float(i) * .42).b - max(k.y, 0.))); } return s; }`;

// ---------------------------------------------------------------- her materials
export type Part = 'skin' | 'fur' | 'eyes' | 'whiskers';
/** `count`: shells of fur over the skin; `dense`: repeats of the hair pattern over her texture. */
export function material(part: Part, src: THREE.MeshStandardMaterial, light: Light, count: number, dense: number) {
  const fur = part === 'fur', furry = fur || part === 'skin', m = new THREE.ShaderMaterial({
    name: 'cat_' + part, transparent: true, side: part === 'whiskers' ? THREE.DoubleSide : THREE.FrontSide, defines: { [part.toUpperCase()]: 1, ...furry && { COAT: 1 } },
    uniforms: { ...light, map: val(src.map ?? white()), tint: val(src.color), uCount: val(count), uDense: val(dense), hair: val(hairs()) },
    vertexShader: `${LIT}
      ${SHADE}
      uniform float uCount; varying vec2 vUv; varying vec3 vN, vP, vL, vEdge; varying float vH, vLong;
      #ifdef COAT
        attribute vec4 comb; // which way the hair lies, and how long it is
      #endif
      #include <common>
      #include <morphtarget_pars_vertex>
      #include <skinning_pars_vertex>
      void main(){
        #include <beginnormal_vertex>
        #include <morphnormal_vertex>
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <begin_vertex>
        #include <morphtarget_vertex>
        #include <skinning_vertex>
        vec3 p = (modelMatrix * vec4(transformed, 1.)).xyz, n = normalize(mat3(modelMatrix) * objectNormal); vUv = uv; vH = 0.; vLong = 0.;
        #ifdef COAT
          vLong = comb.w; vec3 lie = comb.xyz;
          #ifdef USE_SKINNING
            lie = (skinMatrix * vec4(lie, 0.)).xyz;
          #endif
          lie = mat3(modelMatrix) * lie; lie = dot(lie, lie) > 1e-8 ? normalize(lie) : vec3(0.);
          #ifdef FUR
            vH = (float(gl_InstanceID) + 1.) / uCount; p += normalize(n + (lie * .72 + vec3(0., -.35, 0.)) * vH) * vH * vLong * ${HAIR} * uSize;
          #endif
          n = normalize(n + lie * .22 * vLong);
        #endif
        vec3 local = (uInv * vec4(p, 1.)).xyz, V = normalize(cameraPosition - p); float nl = dot(n, uDir), sun = sunHere(p); if (sun > 0.) sun *= 1. - .85 * behind(local + mat3(uInv) * n * uSize * .05, normalize(mat3(uInv) * uDir), .05);
        // Close to the ground little light gets under her; hair lets some light through, so the turn into shade is soft.
        float open = mix(smoothstep(-.1, .34, local.y), 1., .25 + .75 * max(0., n.y));
        vL = around(n, uLod) * mix(.35, 1., open);
        #ifdef COAT
          vL += uSun * sun * max(0., nl * .92 + .08) * .74; // hairs shade each other
        #else
          vL += uSun * sun * max(0., nl);
        #endif
        vL = tame(vL); vEdge = tame(around(normalize(n - V * .8), uLod) + uSun * sun * pow(max(0., dot(-V, uDir)), 2.) * 1.5);
        vN = n; vP = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
      }`,
    fragmentShader: `${LIT}
      uniform sampler2D map, hair; uniform vec3 tint; uniform float uCount, uDense, uShow; varying vec2 vUv; varying vec3 vN, vP, vL, vEdge; varying float vH, vLong;
      #include <common>
      void main(){
        vec4 c = texture2D(map, vUv) * vec4(tint, 1.); float solid = smoothstep(0., .6, uShow), coat = smoothstep(.45, 1., uShow), a = solid; vec3 n = normalize(vN), V = normalize(cameraPosition - vP); float grazing = 1. - abs(dot(n, V));
        #ifdef FUR
          a = coat; if (vLong < .03 || a <= 0.) discard; // she fades in as one smooth body first; her fur grows on that, or every hair would show as a dot
          vec4 s = texture2D(hair, vUv * uDense), tuft = texture2D(hair, vUv * uDense * .137 + .31); float h = clamp(vH * (1.22 - .4 * tuft.g), 0., 1.) * 3.;
          float here = h < 1. ? mix(s.r, s.g, h) : h < 2. ? mix(s.g, s.b, h - 1.) : mix(s.b, s.a, h - 2.); a *= here * smoothstep(0., .3, 1. - grazing + .12 * (1. - vH)); if (a < .02) discard; // seen from the side the shells would show as lines
          vec3 o = c.rgb * vL * mix(.62, 1.1, pow(vH, .8)) * (.93 + .14 * tuft.r) + (c.rgb * .5 + .12) * vEdge * pow(grazing, 3.) * vH * .5;
        #elif defined(SKIN)
          vec3 o = c.rgb * vL * mix(1., .66, min(1., vLong * 3.) * coat); // the roots are darker than the tips
          if (vLong < .05) o += around(reflect(-V, n), uLod * .55) * .03;
        #elif defined(EYES)
          vec3 o = c.rgb * vL + around(reflect(-V, n), uLod * .55) * (.02 + .2 * pow(grazing, 4.)); // the glint is in her picture; a sharper one makes her stare
        #else
          vec3 o = c.rgb * mix(vL, vEdge, .4); a *= .75;
        #endif
        gl_FragColor = vec4(o, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  if (fur) m.depthWrite = true; return m;
}
let blank: THREE.DataTexture | undefined;
const white = () => { if (!blank) { blank = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); blank.needsUpdate = true; } return blank; };

// ---------------------------------------------------------------- shape of her, for the hair and the shadow
export interface Shape { /** Skin points and normals of the sleeping cat, in her own lengths. */ at: Float32Array; n: Float32Array; box: THREE.Box3; /** Tight shadow, wide shadow, height. */ blot: THREE.DataTexture }
/** Reads the skin as it lies asleep. The file may hold it packed and moved by bones, so this puts it together once. */
export function shapeOf(mesh: THREE.SkinnedMesh): Omit<Shape, 'blot'> {
  const { position: p, normal: q, skinIndex: si, skinWeight: sw } = mesh.geometry.attributes, c = p.count, at = new Float32Array(c * 3), n = new Float32Array(c * 3), box = new THREE.Box3(), v = new THREE.Vector3(), w = new THREE.Vector3();
  const mats = mesh.skeleton.bones.map((b, i) => new THREE.Matrix4().multiplyMatrices(b.matrixWorld, mesh.skeleton.boneInverses[i]).multiply(mesh.bindMatrix).elements);
  for (let i = 0; i < c; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = q.getX(i), b = q.getY(i), d = q.getZ(i); v.set(0, 0, 0); w.set(0, 0, 0);
    for (let k = 0; k < 4; k++) { const f = sw.getComponent(i, k); if (!f) continue; const e = mats[si.getComponent(i, k)]; v.x += f * (e[0] * x + e[4] * y + e[8] * z + e[12]); v.y += f * (e[1] * x + e[5] * y + e[9] * z + e[13]); v.z += f * (e[2] * x + e[6] * y + e[10] * z + e[14]); w.x += f * (e[0] * a + e[4] * b + e[8] * d); w.y += f * (e[1] * a + e[5] * b + e[9] * d); w.z += f * (e[2] * a + e[6] * b + e[10] * d); }
    w.normalize(); v.toArray(at, i * 3); w.toArray(n, i * 3); box.expandByPoint(v);
  }
  return { at, n, box };
}
/** Combs her as the file says (`_comb`), or else from the nose back over the head, round the curled back to the hips, and down the tail. */
export function comb(mesh: THREE.SkinnedMesh, { at, n }: Omit<Shape, 'blot'>) {
  const g = mesh.geometry, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, col = g.attributes.color, own = g.attributes._comb, bones = mesh.skeleton.bones, c = si.count, out = new Int8Array(c * 4);
  const spot = (name: string) => { const b = bones.find(b => b.name === name); return b && new THREE.Vector3().setFromMatrixPosition(b.matrixWorld); }, neck = spot('neck'), head = spot('head') ?? new THREE.Vector3(0, .2, .3), nose = head.clone(), v = new THREE.Vector3(), d = new THREE.Vector3(), m = new THREE.Vector3();
  const main = (i: number) => { let b = 0; for (let k = 1; k < 4; k++) if (sw.getComponent(i, k) > sw.getComponent(i, b)) b = k; return si.getComponent(i, b); }, headly = bones.map(b => /^(head|ear|eye|jaw)/.test(b.name));
  let far = -1e9; for (let i = 0; i < c; i++) if (headly[main(i)] && at[i * 3 + 2] > far) { far = at[i * 3 + 2]; nose.fromArray(at, i * 3); }
  const tails = bones.map(b => { const k = /^tail_(\d)/.exec(b.name); if (!k) return; const a = spot('tail_' + k[1])!, z = spot('tail_' + (+k[1] + 1)) ?? spot('tail_' + (+k[1] - 1)); return z && (spot('tail_' + (+k[1] + 1)) ? z.sub(a) : a.clone().sub(z)).normalize(); });
  const from = neck ?? head, round = new THREE.Vector3(from.z, 0, -from.x), way = Math.sign(round.dot(from.clone().sub(head))) || 1; // which way round the curl leads away from her head
  for (let i = 0; i < c; i++) {
    const b = main(i); v.fromArray(at, i * 3); m.fromArray(n, i * 3);
    if (own) d.fromBufferAttribute(own, i); else if (headly[b] || /^neck/.test(bones[b].name)) d.copy(v).sub(nose); else if (tails[b]) d.copy(tails[b]!); else d.set(v.z, 0, -v.x).multiplyScalar(way).normalize().add(m.y < .3 ? DOWN : ZERO);
    d.addScaledVector(m, -d.dot(m)).normalize(); const long = col ? col.getX(i) : 1; // still in the pose of the file, so it can be moved by the bones with the rest
    for (let k = 0; k < 3; k++) out[i * 4 + k] = Math.round(d.getComponent(k) * 127); out[i * 4 + 3] = Math.round(Math.min(1, Math.max(0, long)) * 127);
  }
  g.setAttribute('comb', new THREE.BufferAttribute(out, 4, true)); g.deleteAttribute('_comb'); g.deleteAttribute('color');
  // How large her skin is in the texture, to give the hair one thickness.
  const ix = g.index!, uv = g.attributes.uv, a = new THREE.Vector3(), e = new THREE.Vector3(); let skin = 0, page = 0;
  for (let t = 0; t < ix.count; t += 3) { const [i, j, k] = [0, 1, 2].map(o => ix.getX(t + o)); v.fromArray(at, i * 3); a.fromArray(at, j * 3).sub(v); e.fromArray(at, k * 3).sub(v); skin += a.cross(e).length(); page += Math.abs((uv.getX(j) - uv.getX(i)) * (uv.getY(k) - uv.getY(i)) - (uv.getX(k) - uv.getX(i)) * (uv.getY(j) - uv.getY(i))); }
  return Math.sqrt(skin / Math.max(page, 1e-6)) / PATTERN;
}
const DOWN = new THREE.Vector3(0, -.8, 0), ZERO = new THREE.Vector3();

const SIDE = 96;
/** Looks at her from above: where she touches the ground, where she only covers it, and how high she is. */
export function blot({ at }: Omit<Shape, 'blot'>, index: THREE.BufferAttribute) {
  const top = new Float32Array(SIDE * SIDE), low = new Float32Array(SIDE * SIDE).fill(9), px = (x: number) => (x / REACH * .5 + .5) * SIDE;
  for (let t = 0; t < index.count; t += 3) {
    const [a, b, c] = [0, 1, 2].map(k => index.getX(t + k) * 3), ax = px(at[a]), ay = px(at[a + 2]), bx = px(at[b]), by = px(at[b + 2]), cx = px(at[c]), cy = px(at[c + 2]), area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (Math.abs(area) < 1e-6) continue;
    for (let y = Math.max(0, Math.floor(Math.min(ay, by, cy))); y <= Math.min(SIDE - 1, Math.max(ay, by, cy)); y++) for (let x = Math.max(0, Math.floor(Math.min(ax, bx, cx))); x <= Math.min(SIDE - 1, Math.max(ax, bx, cx)); x++) {
      const u = ((bx - x - .5) * (cy - y - .5) - (cx - x - .5) * (by - y - .5)) / area, v = ((cx - x - .5) * (ay - y - .5) - (ax - x - .5) * (cy - y - .5)) / area, w = 1 - u - v; if (u < -.3 || v < -.3 || w < -.3) continue;
      const h = u * at[a + 1] + v * at[b + 1] + w * at[c + 1], o = y * SIDE + x; if (h > top[o]) top[o] = h; if (h < low[o]) low[o] = h;
    }
  }
  const soft = (f: Float32Array, r: number) => { for (let pass = 0; pass < 3; pass++) for (const [s, l] of [[1, SIDE], [SIDE, 1]]) for (let j = 0; j < SIDE; j++) { const line = Float32Array.from({ length: SIDE }, (_, i) => f[j * l + i * s]); for (let i = 0; i < SIDE; i++) { let q = 0; for (let k = -r; k <= r; k++) q += line[Math.min(SIDE - 1, Math.max(0, i + k))]; f[j * l + i * s] = q / (2 * r + 1); } } return f; };
  const tight = soft(low.map(h => Math.max(0, 1 - Math.max(0, h) / .07)), 1), wide = soft(low.map(h => h < 1 ? Math.max(0, 1 - h / .45) : 0), 5), high = soft(top, 1), data = new Uint8Array(SIDE * SIDE * 4);
  for (let i = 0; i < SIDE * SIDE; i++) { data[i * 4] = Math.min(1, tight[i]) * 255; data[i * 4 + 1] = Math.min(1, wide[i]) * 255; data[i * 4 + 2] = Math.min(1, high[i]) * 255; data[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(data, SIDE, SIDE); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

// ---------------------------------------------------------------- the ground under her
type Page = { map: THREE.Texture; power: number };
export interface Ground { shadow: THREE.Mesh[]; /** Light on the ground round her without the sun, and how much of that ground the sun reaches. */ light: Promise<{ here: THREE.Vector3; lit: number } | undefined>; dispose(): void }
/** Cuts the piece of the room round her out of its meshes. Her shadow is drawn on exactly that piece, so it follows cushions, folds and edges, and the baked light there tells how light it is. */
export function ground(room: Room, root: THREE.Object3D, look: Light): Ground {
  root.updateMatrixWorld(true); const back = root.matrixWorld.clone().invert(), pages = new Map<THREE.Texture, { page: Page; at: number[]; n: number[]; uv: number[] }>(), m = new THREE.Matrix4(), v = new THREE.Vector3(), box = new THREE.Box3(), near = new THREE.Box3(new THREE.Vector3(-REACH, -.7, -REACH), new THREE.Vector3(REACH, .45, REACH)), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), f = new THREE.Vector3();
  room.group.traverse(o => {
    const mesh = o as THREE.Mesh, mat = mesh.material as THREE.MeshStandardMaterial; if (!mesh.isMesh || mesh.matrixAutoUpdate || !mat?.lightMap || mat.transparent) return; const g = mesh.geometry, p = g.attributes.position, uv = g.attributes.uv1, round = g.attributes.normal; if (!uv) return;
    m.multiplyMatrices(back, mesh.matrixWorld); if (!g.boundingBox) g.computeBoundingBox(); if (!box.copy(g.boundingBox!).applyMatrix4(m).intersectsBox(near)) return;
    const pos = new Float32Array(p.count * 3), code = new Uint8Array(p.count);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m).toArray(pos, i * 3); code[i] = +(v.x < near.min.x) | +(v.x > near.max.x) << 1 | +(v.y < near.min.y) << 2 | +(v.y > near.max.y) << 3 | +(v.z < near.min.z) << 4 | +(v.z > near.max.z) << 5; }
    const ix = g.index, count = ix ? ix.count : p.count; let to = pages.get(mat.lightMap); if (!to) pages.set(mat.lightMap, to = { page: { map: mat.lightMap, power: mat.lightMapIntensity }, at: [], n: [], uv: [] });
    for (let t = 0; t < count; t += 3) {
      const i = ix ? ix.getX(t) : t, j = ix ? ix.getX(t + 1) : t + 1, k = ix ? ix.getX(t + 2) : t + 2; if (code[i] & code[j] & code[k]) continue;
      a.fromArray(pos, i * 3); b.fromArray(pos, j * 3); c.fromArray(pos, k * 3); f.copy(b).sub(a).cross(v.copy(c).sub(a)).normalize(); if (f.y < -.4) continue;
      for (const [q, w] of [[a, i], [b, j], [c, k]] as const) { to.at.push(q.x, q.y, q.z); if (round) v.fromBufferAttribute(round, w).transformDirection(m); else v.copy(f); to.n.push(v.x, v.y, v.z); to.uv.push(uv.getX(w), uv.getY(w)); }
    }
  });
  const shadow: THREE.Mesh[] = []; for (const { page, at, n, uv } of pages.values()) {
    if (!at.length) continue; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    const s = new THREE.Mesh(g, dark(page, look)); s.renderOrder = -3; shadow.push(s);
  }
  return { shadow, light: measure([...pages.values()], root, room).catch(() => undefined), dispose() { for (const s of shadow) { s.removeFromParent(); s.geometry.dispose(); (s.material as THREE.Material).dispose(); } } };
}
/** Takes light away from the ground: a little where she shuts the room out, and the sun where she stands in its way. */
const dark = (page: Page, look: Light) => new THREE.ShaderMaterial({
  name: 'cat_shadow', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  uniforms: { uLevel: look.uLevel, uSun: look.uSun, uLit: look.uLit, uHere: look.uHere, uDir: look.uDir, uInv: look.uInv, uShow: look.uShow, page: val(page.map), power: val(page.power / Math.PI), uBlot: look.uBlot },
  vertexShader: 'varying vec3 p, n; varying vec2 l; void main(){ p = position; n = normalize(mat3(modelMatrix) * normal); l = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `uniform sampler2D page; ${SHADE} uniform float power, uLevel, uShow; uniform vec3 uSun, uDir, uLit, uHere; uniform mat4 uInv; varying vec3 p, n; varying vec2 l;
    vec3 tame(vec3 c){ return c / (1. + max(0., dot(c, vec3(.333)) / uLevel - 1.4) * .34); }
    void main(){
      vec2 e = abs(p.xz) / ${REACH}; float rim = smoothstep(1., .8, max(e.x, e.y)); if (rim <= 0. || p.y > .45 || p.y < -.7) discard;
      vec3 o = over(p.xz, 0.), E = max(texture2D(page, l).rgb * power, vec3(1e-5)); float nl = max(0., dot(n, uDir)), dy = abs(p.y);
      vec3 S = uSun * nl; float sunlit = smoothstep(0., .2, max(uLit.x, max(uLit.y, uLit.z))) * smoothstep(.4, .95, dot(E - max(uHere, 0.) * .6, vec3(.333)) / max(dot(S, vec3(.333)), 1e-5)) * smoothstep(.02, .2, nl), shade = 0.;
      if (sunlit > 0.) shade = behind(p, normalize(mat3(uInv) * uDir), .06);
      vec3 left = E - min(E * .94, S) * sunlit * shade * rim, k = tame(left) / tame(E); k = mix(k, vec3(dot(k, vec3(.333))), .75);
      k *= 1. - rim * (1. - (1. - .72 * o.r * exp(-dy * 14.)) * (1. - .75 * o.g * exp(-dy * 4.))); k = mix(vec3(1.), k, smoothstep(0., .6, uShow));
      #ifdef TONE_MAPPING
        k = pow(k, vec3(.4545)); // drawn straight on the page, in its own scale of brightness
      #endif
      gl_FragColor = vec4(k, 1.);
    }`,
});
const SRGB = (c: number) => c < 10.31 ? c / 3294.6 : ((c / 255 + .055) / 1.055) ** 2.4;
/** Reads the baked light at a few points under her. The browser cuts the piece out of the picture on its own time. */
async function measure(list: { page: Page; at: number[]; n: number[]; uv: number[] }[], root: THREE.Object3D, room: Room) {
  const spots: { page: Page; u: number; v: number; nl: number }[] = [], up = new THREE.Vector3();
  for (let gx = -2; gx <= 2; gx++) for (let gz = -2; gz <= 2; gz++) {
    const x = gx * .24, z = gz * .24; let best = .3, hit: typeof spots[0] | undefined;
    for (const { page, at, n, uv } of list) for (let t = 0; t < at.length / 9; t++) {
      if (n[t * 9 + 1] < .6) continue; const o = t * 9, ax = at[o], az = at[o + 2], bx = at[o + 3] - ax, bz = at[o + 5] - az, cx = at[o + 6] - ax, cz = at[o + 8] - az, area = bx * cz - cx * bz; if (Math.abs(area) < 1e-9) continue;
      const b = ((x - ax) * cz - cx * (z - az)) / area, c = (bx * (z - az) - (x - ax) * bz) / area; if (b < 0 || c < 0 || b + c > 1) continue; const y = Math.abs(at[o + 1] * (1 - b - c) + at[o + 4] * b + at[o + 7] * c); if (y >= best) continue;
      best = y; const q = t * 6; hit = { page, u: uv[q] * (1 - b - c) + uv[q + 2] * b + uv[q + 4] * c, v: uv[q + 1] * (1 - b - c) + uv[q + 3] * b + uv[q + 5] * c, nl: up.fromArray(n, o).transformDirection(root.matrixWorld).dot(room.sun) };
    }
    if (hit) spots.push(hit);
  }
  if (!spots.length) return; const lum = (c: number[]) => (c[0] + c[1] + c[2]) / 3, sun = room.sunColor.toArray().map(c => c / Math.PI), found: { c: number[]; lit: number }[] = [];
  for (const page of new Set(spots.map(s => s.page))) {
    const im = page.map.image as HTMLImageElement, own = spots.filter(s => s.page === page).map(s => ({ x: Math.floor(s.u * im.width), y: Math.floor(s.v * im.height), nl: Math.max(0, s.nl) })), x0 = Math.min(...own.map(o => o.x)), y0 = Math.min(...own.map(o => o.y)), w = Math.max(...own.map(o => o.x)) - x0 + 1, h = Math.max(...own.map(o => o.y)) - y0 + 1;
    const bit = await createImageBitmap(im, x0, y0, w, h), c = document.createElement('canvas'); c.width = own.length; c.height = 1; const g = c.getContext('2d', { willReadFrequently: true })!; own.forEach((o, i) => g.drawImage(bit, o.x - x0, o.y - y0, 1, 1, i, 0, 1, 1)); bit.close(); const d = g.getImageData(0, 0, own.length, 1).data;
    own.forEach((o, i) => { const e = [0, 1, 2].map(k => SRGB(d[i * 4 + k]) * page.power / Math.PI), s = sun.map(v => v * o.nl), r = lum(e) / Math.max(1e-5, lum(s)), lit = o.nl > .03 ? THREE.MathUtils.smoothstep(r, .4, .95) : 0; found.push({ lit, c: e.map((v, k) => v - Math.min(v * .94, s[k]) * lit) }); });
  }
  // Under a cushion's edge or in a seam it is darker than on her back, so the lighter ones count.
  found.sort((a, b) => lum(a.c) - lum(b.c)); const some = found.slice(Math.floor(found.length * .5)), mean = [0, 1, 2].map(k => some.reduce((a, s) => a + s.c[k], 0) / some.length);
  return { here: new THREE.Vector3(...mean), lit: found.reduce((a, s) => a + s.lit, 0) / found.length };
}
