import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Sparks } from './fx';
import { V, clamp, damp } from './path';
import { GALE, POWERS, type Pocket, RAM, TURBO, type Shot } from './power';
import type { Racer } from './racers';
import { calm, cushion } from './starlook';
import type { Model } from './vehicles';

const OUT = '#include <tonemapping_fragment>\n#include <colorspace_fragment>';
/** How big a vehicle is, in its own axes, without its flames. */
function boxOf(m: Model) {
  const box = new THREE.Box3(), one = new THREE.Box3(), to = new THREE.Matrix4(), from = new THREE.Matrix4(); m.root.updateMatrixWorld(true); from.copy(m.root.matrixWorld).invert();
  m.root.traverse(o => { const x = o as THREE.Mesh; if (!x.isMesh || x.material instanceof THREE.ShaderMaterial) return; x.geometry.computeBoundingBox(); box.union(one.copy(x.geometry.boundingBox!).applyMatrix4(to.multiplyMatrices(from, x.matrixWorld))); });
  return box.isEmpty() ? box.set(V(-1, 0, -1.6), V(1, 1.2, 1.6)) : box;
}
/** A curled horn that gets thinner towards its tip, for the right side: up, out, down and in again, so that whoever follows sees the whole curl, as on the sign. */
function horn(side: number) {
  const at: THREE.Vector3[] = []; for (let i = 0; i <= 22; i++) { const t = i / 22, a = 2.75 - t * Math.PI * 1.95, r = .5 - .3 * t; at.push(V(side * (.56 + Math.cos(a) * r), Math.sin(a) * r, .1 + .34 * t)); }
  const line = new THREE.CatmullRomCurve3(at), g = new THREE.TubeGeometry(line, 34, 1, 10, false), p = g.attributes.position, c = V(), q = V();
  for (let i = 0; i <= 34; i++) { const t = i / 34; line.getPointAt(t, c); const w = (.2 * (1 - t) ** .75 + .012) * (1 + .1 * Math.sin(t * 58)); for (let j = 0; j <= 10; j++) { const k = i * 11 + j; q.fromBufferAttribute(p, k).sub(c).multiplyScalar(w).add(c); p.setXYZ(k, q.x, q.y, q.z); } } // rings along it, like a real one
  g.computeVertexNormals(); return g;
}
/** A lid of goo that has run down all round in drips. Half width and length 1; its top at 0, hanging to about -1. */
function lid() {
  const N = 48, M = 9, pos: number[] = [0, .06, 0], idx: number[] = []; for (let m = 1; m <= M; m++) for (let n = 0; n < N; n++) {
    const a = n / N * Math.PI * 2, u = m / M, drip = .5 + .5 * (.55 * Math.sin(a * 5 + 1) + .45 * Math.sin(a * 8 + 2.6)), r = Math.min(1, u * 1.35) ** .8, low = Math.max(0, u - .62) / .38, fat = 1 + .07 * Math.sin(low * Math.PI) * drip;
    pos.push(Math.cos(a) * r * fat, .06 - .16 * u ** 3 - low ** .8 * (.12 + .82 * drip ** 1.6), Math.sin(a) * r * fat);
  }
  for (let n = 0; n < N; n++) { const k = (n + 1) % N; idx.push(0, 1 + k, 1 + n); for (let m = 0; m < M - 1; m++) { const a = 1 + m * N + n, b = 1 + m * N + k, c = a + N, d = b + N; idx.push(a, b, c, b, d, c); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** Glue, and how many rivals can wear it at once. How many can be dizzy, with three stars each. */
const STUCK = 3, DIZZY = 6, STARS = 3;

/** All that is seen of a power-up at work, but for the sparks. main.ts moves it once a frame; what goes on is read from the slot and the racers. */
export class PowerFx {
  group = new THREE.Group(); private still = calm(); private box: THREE.Box3[]; private horns: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>; private armed = 0; private fire: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; private burn = 0; private blob: THREE.Mesh; private from = V(); private flew?: Shot;
  private lids: THREE.Mesh[]; private wave: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; private blown = 9; private stars: THREE.InstancedMesh; private o = new THREE.Object3D(); private a = V(); private b = V(); private up = V(); private drip = 0;
  constructor(models: Model[]) {
    this.box = models.map(boxOf); const goo = new THREE.MeshStandardMaterial({ color: '#a855f7', roughness: .12, metalness: 0, emissive: '#6a1fc8', emissiveIntensity: .12, envMapIntensity: 1.2 }), me = this.box[0], wide = me.max.x - me.min.x;
    this.horns = new THREE.Mesh(mergeGeometries([horn(1), horn(-1)]), new THREE.MeshStandardMaterial({ color: '#ffe0ae', roughness: .34, emissive: '#ff4a14', emissiveIntensity: 1, envMapIntensity: 1.2 }));
    const cone = (r: number, len: number, hot: number) => { const g = new THREE.ConeGeometry(r, len, 14, 6, true).translate(0, len / 2, 0).rotateX(Math.PI / 2), p = g.attributes.position, f = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { f[i * 2] = p.getZ(i) / len; f[i * 2 + 1] = hot; } return g.setAttribute('fade', new THREE.BufferAttribute(f, 2)); };
    const x = wide > 1.3 ? wide * .24 : 0, y = me.min.y + (me.max.y - me.min.y) * .42; this.fire = new THREE.Mesh(mergeGeometries((x ? [-x, x] : [0]).flatMap(s => [cone(.3, 3.6, 0), cone(.17, 2.4, 1)].map(g => g.translate(s, y, me.max.z - .12)))), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, k: { value: 0 } },
      vertexShader: `attribute vec2 fade; uniform float t, k; varying vec2 f; varying float e; void main(){ f = fade; vec3 p = position; float w = fade.x * fade.x; p.x += sin(t * 41. + fade.x * 9. + position.x * 3.) * .13 * w; p.y += sin(t * 53. + fade.x * 7.) * .11 * w; p.z -= fade.x * 3.6 * (1. - k) * .8;
        vec4 q = modelViewMatrix * vec4(p, 1.); e = abs(dot(normalize(normalMatrix * normal), normalize(-q.xyz))); gl_Position = projectionMatrix * q; }`,
      fragmentShader: `varying vec2 f; varying float e; uniform float t, k; void main(){ float o = clamp(1. - f.x, 0., 1.), s = smoothstep(.02, .7, e) * smoothstep(0., .16, f.x); vec3 c = f.y < .5 ? mix(vec3(1., .16, .02), vec3(1., .62, .08), o) * pow(o, 1.3) * 1.15 : vec3(1., .93, .7) * pow(o, 1.3) * 1.9; gl_FragColor = vec4(c, s * k * (.86 + .14 * sin(t * 67. + f.x * 12.)));\n${OUT}\n}`,
    }));
    this.blob = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), goo); const cap = lid(); this.lids = Array.from({ length: STUCK }, () => new THREE.Mesh(cap, goo));
    this.wave = new THREE.Mesh(mergeGeometries([new THREE.CylinderGeometry(1, .93, 1, 72, 1, true), new THREE.RingGeometry(.35, 1, 72, 1).rotateX(-Math.PI / 2)]), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { k: { value: 0 } }, vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 p; uniform float k; float h(float x){ return fract(sin(x * 91.7) * 4375.5); }
        void main(){ float r = length(p.xz), a = atan(p.z, p.x) / 6.2832 + .5, wall = step(.001, abs(p.y)), s; if (wall > .5) { float y = p.y + .5, l = floor(y * 5.), x = fract(a * (4. + h(l) * 5.) + h(l + 9.) - k * 1.6); s = smoothstep(0., .12, x) * smoothstep(1., .3, x) * smoothstep(.5, .2, abs(fract(y * 5.) - .5)) * (1. - y * .55); }
          else { float l = floor(r * 9. - a * 3.), x = fract(a * 5. + h(l) - k * .9 + r); s = smoothstep(.42, 1., r) * smoothstep(0., .1, x) * smoothstep(1., .4, x) * .5 + smoothstep(.93, 1., r) * .55; }
          gl_FragColor = vec4(mix(vec3(.62, .88, 1.), vec3(1.), s), s * (1. - k) * .95);\n${OUT}\n}`,
    }));
    this.stars = new THREE.InstancedMesh(cushion(), new THREE.MeshStandardMaterial({ color: '#ffd21f', emissive: '#ffb200', emissiveIntensity: .35, roughness: .3 }), DIZZY * STARS); this.stars.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.group.add(this.horns, this.fire, this.blob, ...this.lids, this.wave, this.stars); for (const o of this.group.children) { o.visible = false; o.frustumCulled = false; } this.fire.renderOrder = this.wave.renderOrder = 4;
  }
  /** The wind goes out from here. */
  gale(p: Racer) { this.blown = 0; this.wave.position.copy(p.pos); this.wave.quaternion.copy(p.quat); }
  /** How strongly the turbo burns now, 0 to 1. */
  get heat() { return this.burn; }
  /** Racers and their models in the same order, the player first. */
  tick(dt: number, now: number, racers: Racer[], models: Model[], pocket: Pocket, sparks: Sparks) {
    const { a, b, up, o } = this, me = racers[0], root = models[0].root, box = this.box[0], rush = me.rush > 0 && !me.finish; up.set(0, 1, 0).applyQuaternion(root.quaternion);
    this.burn += ((rush ? 1 : 0) - this.burn) * damp(rush ? 14 : 7, dt); this.fire.visible = this.burn > .03; if (this.fire.visible) { this.fire.position.copy(root.position); this.fire.quaternion.copy(root.quaternion); const u = this.fire.material.uniforms; u.k.value = this.burn * (me.rush > TURBO - .25 ? 1.15 : 1); u.t.value = this.still ? 0 : now; if (rush && Math.random() < dt * 40) { a.set((Math.random() - .5) * .8, box.min.y + .5, box.max.z + .6).applyQuaternion(root.quaternion).add(root.position); sparks.emit(a, b.set(0, 1, 8).applyQuaternion(root.quaternion), 2.4, '#ff9a2a', 1, .14, .35); } }
    // Horns on the nose for as long as it is armed; they blink before they go.
    const ram = me.ram > 0 && !me.finish, late = ram && me.ram < 1.5 && !this.still ? .5 + .5 * Math.cos(me.ram * 21) : 1; this.armed += ((ram ? 1 : 0) - this.armed) * damp(ram ? 11 : 16, dt); this.horns.visible = this.armed > .04;
    if (this.horns.visible) { const s = clamp((box.max.x - box.min.x) * .46, .75, 1.7) * this.armed * (1 + Math.max(0, me.ram - RAM + .3) * 1.4); this.horns.position.set(0, box.max.y * .6 + box.min.y * .4 + .3 * s, box.min.z + (box.max.z - box.min.z) * .2).applyQuaternion(root.quaternion).add(root.position); this.horns.quaternion.copy(root.quaternion); this.horns.scale.setScalar(s); this.horns.material.emissiveIntensity = .07 + .4 * (1 - late); }
    // A lump of glue on its way, in a low arc, wobbling.
    const s = pocket.shot, src = s?.from && models[racers.indexOf(s.from)]?.root.position || root.position; if (s && this.flew !== s) this.from.copy(src).addScaledVector(up, .9); this.flew = s; this.blob.visible = !!s;
    if (s) {
      const k = Math.min(1, s.at), i = racers.indexOf(s.to), to = models[i]?.root.position ?? s.to.pos, w = this.still ? 0 : Math.sin(now * 38) * .14; this.from.lerp(a.copy(src).addScaledVector(up, .9), damp(4, dt)); this.blob.position.copy(this.from).lerp(b.copy(to).addScaledVector(up, .7), k).addScaledVector(up, Math.sin(k * Math.PI) * Math.min(5, .8 + this.from.distanceTo(to) * .07)); this.blob.lookAt(to); this.blob.scale.set(.62 * (1 - w), .62 * (1 - w), .8 * (1 + w));
      if ((this.drip -= dt) < 0) { this.drip = .022; sparks.emit(this.blob.position, b.set(0, -1, 0), 1.4, POWERS.glue.color, 1, .26, .35); }
    }
    let l = 0, n = 0; racers.forEach((r, i) => {
      if (!r.woe || !i) return; const m = models[i].root, x = this.box[i];
      if (r.woe.kind === 'glue') {
        const g = this.lids[l++]; if (!g) return; const t = r.woe.t, k = clamp(t / .14, 0, 1), go = clamp((2.5 - t) / .3, .01, 1), tall = x.max.y - x.min.y; g.position.set((x.max.x + x.min.x) / 2, x.max.y - tall * .14 + .06, (x.max.z + x.min.z) / 2 + (r.world.kind === 'bike' ? 0 : .15)).applyQuaternion(m.quaternion).add(m.position); g.quaternion.copy(m.quaternion);
        const pop = 1 + (this.still ? 0 : Math.sin(k * Math.PI) * .22); g.scale.set((x.max.x - x.min.x) * .43 * pop * go, tall * .62 * k * go, (x.max.z - x.min.z) * .36 * pop * go); if (Math.random() < dt * 9) sparks.emit(a.copy(g.position).addScaledVector(up, -.5), b.set(0, -1, 0), 1.2, POWERS.glue.color, 1, .16, .4);
      } else if (r.woe.t < 3 && n < DIZZY * STARS) for (let j = 0; j < STARS; j++) {
        const t = r.woe.t, w = (this.still ? 0 : now * 5.2) + j / STARS * Math.PI * 2, k = clamp(t / .2, 0, 1) * clamp((3 - t) / .3, 0, 1), wide = 1.05; o.position.copy(m.position).add(a.set(Math.cos(w) * wide, x.max.y - x.min.y + .75 + Math.sin(w * 2) * .1, Math.sin(w) * wide)); o.rotation.set(0, -w * 1.4, .25); o.scale.setScalar(.36 * k); o.updateMatrix(); this.stars.setMatrixAt(n++, o.matrix);
      }
    });
    for (let i = 0; i < STUCK; i++) this.lids[i].visible = i < l; this.stars.count = n; this.stars.visible = n > 0; if (n) this.stars.instanceMatrix.needsUpdate = true;
    const T = .75; this.blown += dt; this.wave.visible = this.blown < T; if (this.wave.visible) { const k = this.blown / T, r = this.still ? GALE * .5 : 2 + (GALE - 2) * (1 - (1 - k) ** 2.2); this.wave.material.uniforms.k.value = k; this.wave.position.copy(root.position).addScaledVector(up, .6); this.wave.scale.set(r, 3.4 - k * 1.2, r); }
  }
  dispose() { this.group.removeFromParent(); const mats = new Set<THREE.Material>(), geos = new Set<THREE.BufferGeometry>(); for (const o of this.group.children as THREE.Mesh[]) { geos.add(o.geometry); mats.add(o.material as THREE.Material); } geos.forEach(g => g.dispose()); mats.forEach(m => m.dispose()); this.stars.dispose(); }
}
