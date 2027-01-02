import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Sparks } from './fx';
import { V, clamp, damp } from './path';
import { GALE, GLUE, POWERS, type Pocket, type PowerId, RAM, TURBO, type Shot } from './power';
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
/** How many friends' gales and glue shots can be seen at once; from how close behind an armed ram is worth a warning, and how far off it is over again. */
const GALES = 2, SHOTS = 3, CLOSE = 25, CLEAR = 32;
type Fire = THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
/** What one racer wears: horns and flames, and how far either is out, 0 to 1. */
interface Kit { horns: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>; fire: Fire; burn: number; armed: number }
/** Wind going out from a racer; a friend's glue on its way. */
interface Wind { mesh: Fire; of?: Racer; t: number } interface Lump { mesh: THREE.Mesh; from: THREE.Vector3; to?: Racer; by?: Racer; at: number; time: number }
/** A friend who has left, or is on the other leg of a race of two, is not here. */
export const gone = (r: Racer, leg?: number) => { const f = r as Racer & { left?: number; leg?: number }; return (f.left ?? 1) < 1 || leg !== undefined && f.leg !== undefined && f.leg !== leg; };

/** All that is seen of a power-up at work, but for the sparks. main.ts moves it once a frame; what goes on is read from the slot and the racers. */
export class PowerFx {
  group = new THREE.Group(); private still = calm(); private box: THREE.Box3[]; private kits: Kit[]; private blob: THREE.Mesh; private from = V(); private flew?: Shot; private lumps: Lump[] = []; private warned = false;
  private lids: THREE.Mesh[]; private winds: Wind[]; private stars: THREE.InstancedMesh; private o = new THREE.Object3D(); private a = V(); private b = V(); private up = V(); private drip = 0;
  /** What a friend is about to do to the player, for the warning on the page. */ danger?: PowerId;
  /** `everybody`: in a race with friends, where anyone can use one on anyone. Alone only the player has them, and only the rivals suffer. */
  constructor(models: Model[], everybody = false) {
    this.box = models.map(boxOf); const goo = new THREE.MeshStandardMaterial({ color: '#a855f7', roughness: .12, metalness: 0, emissive: '#6a1fc8', emissiveIntensity: .12, envMapIntensity: 1.2 }), users = everybody ? this.box : this.box.slice(0, 1);
    const curls = new THREE.Mesh(mergeGeometries([horn(1), horn(-1)]), new THREE.MeshStandardMaterial({ color: '#ffe0ae', roughness: .34, emissive: '#ff4a14', emissiveIntensity: 1, envMapIntensity: 1.2 }));
    const cone = (r: number, len: number, hot: number) => { const g = new THREE.ConeGeometry(r, len, 14, 6, true).translate(0, len / 2, 0).rotateX(Math.PI / 2), p = g.attributes.position, f = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { f[i * 2] = p.getZ(i) / len; f[i * 2 + 1] = hot; } return g.setAttribute('fade', new THREE.BufferAttribute(f, 2)); };
    const flame = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, k: { value: 0 } },
      vertexShader: `attribute vec2 fade; uniform float t, k; varying vec2 f; varying float e; void main(){ f = fade; vec3 p = position; float w = fade.x * fade.x; p.x += sin(t * 41. + fade.x * 9. + position.x * 3.) * .13 * w; p.y += sin(t * 53. + fade.x * 7.) * .11 * w; p.z -= fade.x * 3.6 * (1. - k) * .8;
        vec4 q = modelViewMatrix * vec4(p, 1.); e = abs(dot(normalize(normalMatrix * normal), normalize(-q.xyz))); gl_Position = projectionMatrix * q; }`,
      fragmentShader: `varying vec2 f; varying float e; uniform float t, k; void main(){ float o = clamp(1. - f.x, 0., 1.), s = smoothstep(.02, .7, e) * smoothstep(0., .16, f.x); vec3 c = f.y < .5 ? mix(vec3(1., .16, .02), vec3(1., .62, .08), o) * pow(o, 1.3) * 1.15 : vec3(1., .93, .7) * pow(o, 1.3) * 1.9; gl_FragColor = vec4(c, s * k * (.86 + .14 * sin(t * 67. + f.x * 12.)));\n${OUT}\n}`,
    });
    this.kits = users.map(me => { const wide = me.max.x - me.min.x, x = wide > 1.3 ? wide * .24 : 0, y = me.min.y + (me.max.y - me.min.y) * .42; return { horns: new THREE.Mesh(curls.geometry, curls.material.clone()), fire: new THREE.Mesh(mergeGeometries((x ? [-x, x] : [0]).flatMap(s => [cone(.3, 3.6, 0), cone(.17, 2.4, 1)].map(g => g.translate(s, y, me.max.z - .12)))), flame.clone()), burn: 0, armed: 0 }; });
    this.blob = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), goo); const cap = lid(); this.lids = Array.from({ length: everybody ? models.length : STUCK }, () => new THREE.Mesh(cap, goo)); if (everybody) this.lumps = Array.from({ length: SHOTS }, () => ({ mesh: new THREE.Mesh(this.blob.geometry, goo), from: V(), at: 0, time: 1 }));
    const wave = new THREE.Mesh(mergeGeometries([new THREE.CylinderGeometry(1, .93, 1, 72, 1, true), new THREE.RingGeometry(.35, 1, 72, 1).rotateX(-Math.PI / 2)]), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { k: { value: 0 } }, vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 p; uniform float k; float h(float x){ return fract(sin(x * 91.7) * 4375.5); }
        void main(){ float r = length(p.xz), a = atan(p.z, p.x) / 6.2832 + .5, wall = step(.001, abs(p.y)), s; if (wall > .5) { float y = p.y + .5, l = floor(y * 5.), x = fract(a * (4. + h(l) * 5.) + h(l + 9.) - k * 1.6); s = smoothstep(0., .12, x) * smoothstep(1., .3, x) * smoothstep(.5, .2, abs(fract(y * 5.) - .5)) * (1. - y * .55); }
          else { float l = floor(r * 9. - a * 3.), x = fract(a * 5. + h(l) - k * .9 + r); s = smoothstep(.42, 1., r) * smoothstep(0., .1, x) * smoothstep(1., .4, x) * .5 + smoothstep(.93, 1., r) * .55; }
          gl_FragColor = vec4(mix(vec3(.62, .88, 1.), vec3(1.), s), s * (1. - k) * .95);\n${OUT}\n}`,
    })); this.winds = Array.from({ length: everybody ? GALES : 1 }, () => ({ mesh: new THREE.Mesh(wave.geometry, wave.material.clone()), t: 9 }));
    this.stars = new THREE.InstancedMesh(cushion(), new THREE.MeshStandardMaterial({ color: '#ffd21f', emissive: '#ffb200', emissiveIntensity: .35, roughness: .3 }), DIZZY * STARS); this.stars.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const fires = this.kits.map(k => k.fire), winds = this.winds.map(w => w.mesh); this.group.add(...this.kits.map(k => k.horns), ...fires, this.blob, ...this.lumps.map(l => l.mesh), ...this.lids, ...winds, this.stars); for (const o of this.group.children) { o.visible = false; o.frustumCulled = false; } for (const o of [...fires, ...winds]) o.renderOrder = 4;
  }
  /** The wind goes out from here. With more of them than can be shown, the oldest gives way. */
  gale(p: Racer) { const w = this.winds.reduce((a, b) => b.t > a.t ? b : a); w.t = 0; w.of = p; w.mesh.position.copy(p.pos); w.mesh.quaternion.copy(p.quat); }
  /** A friend has shot glue at somebody. It only flies here: whether it sticks is for the one who is hit to say. */
  fling(by: Racer, to: Racer) { const l = this.lumps.find(l => !l.to) ?? this.lumps.reduce((a, b) => b.at > a.at ? b : a, this.lumps[0]); if (!l || by === to) return; l.by = by; l.to = to; l.at = 0; l.time = Math.max(.18, by.pos.distanceTo(to.pos) / GLUE.speed); l.from.copy(by.pos).y += .9; }
  /** How strongly the player's turbo burns now, 0 to 1. */
  get heat() { return this.kits[0].burn; }
  /** Racers and their models in the same order, the player first. `leg`: which of two legs this is, where friends may be on the other one. */
  tick(dt: number, now: number, racers: Racer[], models: Model[], pocket: Pocket, sparks: Sparks, leg?: number) {
    const { a, b, up, o } = this, me = racers[0], away = racers.map((r, i) => i > 0 && gone(r, leg)), hid = (i: number) => i > 0 && (!models[i].root.visible || (models[i]['seen'] ?? 1) < .6), rootOf = (r?: Racer) => r && models[racers.indexOf(r)]?.root.position; up.set(0, 1, 0).applyQuaternion(models[0].root.quaternion);
    // A friend's model is taken out of the picture, or fades, right before the lens, and what it wears goes with it.
    this.kits.forEach((k, i) => { const r = racers[i]; if (r) this.wear(k, r, i, !away[i] && !hid(i), models[i].root, dt, now, sparks); });
    // A lump of glue on its way, in a low arc, wobbling.
    const s = pocket.shot, src = s && rootOf(s.from) || models[0].root.position; if (s && this.flew !== s) this.from.copy(src).addScaledVector(up, .9); this.flew = s; this.blob.visible = !!s; let drips = false; if (s || this.lumps.some(l => l.to)) { drips = (this.drip -= dt) < 0; if (drips) this.drip = .022; }
    if (s) this.fly(this.blob, this.from, src, rootOf(s.to) ?? s.to.pos, Math.min(1, s.at), dt, now, drips, sparks);
    for (const l of this.lumps) { if (l.to && ((l.at += dt / l.time) >= 1 || gone(l.to, leg))) l.to = l.by = undefined; l.mesh.visible = !!l.to; if (l.to) this.fly(l.mesh, l.from, rootOf(l.by) ?? l.by!.pos, rootOf(l.to) ?? l.to.pos, l.at, dt, now, drips, sparks); }
    const near = this.warned ? CLEAR : CLOSE; this.warned = this.lumps.length > 0 && !me.finish && racers.some((r, i) => i > 0 && !away[i] && r.ram > 0 && !r.finish && me.progress - r.progress > -2 && me.progress - r.progress < near && r.pos.distanceTo(me.pos) < near * 1.4);
    this.danger = me.finish ? undefined : this.lumps.some(l => l.to === me) ? 'glue' : this.warned ? 'ram' : undefined;
    let l = 0, n = 0; racers.forEach((r, i) => {
      if (!r.woe || away[i] || this.lumps.length && hid(i)) return; const m = models[i].root, x = this.box[i], tall = x.max.y - x.min.y, mine = !i; up.set(0, 1, 0).applyQuaternion(m.quaternion);
      if (r.woe.kind === 'glue') {
        const g = this.lids[l++]; if (!g) return; const t = r.woe.t, k = clamp(t / .14, 0, 1), go = clamp((2.5 - t) / .3, .01, 1), fit = mine ? .85 : 1; g.position.set((x.max.x + x.min.x) / 2, x.max.y - tall * (mine ? .2 : .14) + .06, (x.max.z + x.min.z) / 2 + (r.world.kind === 'bike' ? 0 : .15)).applyQuaternion(m.quaternion).add(m.position); g.quaternion.copy(m.quaternion);
        const pop = 1 + (this.still ? 0 : Math.sin(k * Math.PI) * .22); g.scale.set((x.max.x - x.min.x) * .43 * pop * go * fit, tall * .62 * k * go * fit, (x.max.z - x.min.z) * .36 * pop * go * fit); if (Math.random() < dt * 9) sparks.emit(a.copy(g.position).addScaledVector(up, -.5), b.set(0, -1, 0), 1.2, POWERS.glue.color, 1, .16, .4);
      } else if (r.woe.t < 3 && n < DIZZY * STARS) for (let j = 0; j < STARS; j++) { // the player's own are smaller and lower, or they would dance before the road
        const t = r.woe.t, w = (this.still ? 0 : now * 5.2) + j / STARS * Math.PI * 2, k = clamp(t / .2, 0, 1) * clamp((3 - t) / .3, 0, 1), wide = mine ? .85 : 1.05; o.position.copy(m.position).add(a.set(Math.cos(w) * wide, tall + (mine ? .3 : .75) + Math.sin(w * 2) * .1, Math.sin(w) * wide)); o.rotation.set(0, -w * 1.4, .25); o.scale.setScalar((mine ? .24 : .36) * k); o.updateMatrix(); this.stars.setMatrixAt(n++, o.matrix);
      }
    });
    this.lids.forEach((g, i) => g.visible = i < l); this.stars.count = n; this.stars.visible = n > 0; if (n) this.stars.instanceMatrix.needsUpdate = true;
    const T = .75; for (const w of this.winds) { w.t += dt; w.mesh.visible = w.t < T; if (!w.mesh.visible) continue; const k = w.t / T, r = this.still ? GALE * .5 : 2 + (GALE - 2) * (1 - (1 - k) ** 2.2), at = rootOf(w.of); w.mesh.material.uniforms.k.value = k; if (at) w.mesh.position.copy(at).addScaledVector(b.set(0, 1, 0).applyQuaternion(w.mesh.quaternion), .6); w.mesh.scale.set(r, 3.4 - k * 1.2, r); }
  }
  /** Flames behind and horns on the nose of one racer. What is told of a friend is only whether they are on, so only the player's own blink before they go. */
  private wear(k: Kit, r: Racer, i: number, here: boolean, root: THREE.Object3D, dt: number, now: number, sparks: Sparks) {
    const { a, b } = this, { fire, horns } = k, box = this.box[i], rush = here && r.rush > 0 && !r.finish, mine = !i;
    k.burn += ((rush ? 1 : 0) - k.burn) * damp(rush ? 14 : 7, dt); fire.visible = here && k.burn > .03; if (fire.visible) { fire.position.copy(root.position); fire.quaternion.copy(root.quaternion); const u = fire.material.uniforms; u.k.value = k.burn * (mine && r.rush > TURBO - .25 ? 1.15 : 1); u.t.value = this.still ? 0 : now + i * 1.7; if (rush && Math.random() < dt * (mine ? 40 : 22)) { a.set((Math.random() - .5) * .8, box.min.y + .5, box.max.z + .6).applyQuaternion(root.quaternion).add(root.position); sparks.emit(a, b.set(0, 1, 8).applyQuaternion(root.quaternion), 2.4, '#ff9a2a', 1, .14, .35); } }
    const ram = here && r.ram > 0 && !r.finish, late = ram && mine && r.ram < 1.5 && !this.still ? .5 + .5 * Math.cos(r.ram * 21) : 1; k.armed += ((ram ? 1 : 0) - k.armed) * damp(ram ? 11 : 16, dt); horns.visible = here && k.armed > .04;
    if (horns.visible) { const s = clamp((box.max.x - box.min.x) * .46, .75, 1.7) * k.armed * (1 + (mine ? Math.max(0, r.ram - RAM + .3) * 1.4 : 0)); horns.position.set(0, box.max.y * .6 + box.min.y * .4 + .3 * s, box.min.z + (box.max.z - box.min.z) * .2).applyQuaternion(root.quaternion).add(root.position); horns.quaternion.copy(root.quaternion); horns.scale.setScalar(s); horns.material.emissiveIntensity = .07 + .4 * (1 - late); }
  }
  /** `from` is where it set off, drawn along with whoever shot it. */
  private fly(m: THREE.Mesh, from: THREE.Vector3, src: THREE.Vector3, to: THREE.Vector3, k: number, dt: number, now: number, drips: boolean, sparks: Sparks) {
    const { a, b, up } = this, w = this.still ? 0 : Math.sin(now * 38) * .14; from.lerp(a.copy(src).addScaledVector(up, .9), damp(4, dt)); m.position.copy(from).lerp(b.copy(to).addScaledVector(up, .7), k).addScaledVector(up, Math.sin(k * Math.PI) * Math.min(5, .8 + from.distanceTo(to) * .07)); m.lookAt(to); m.scale.set(.62 * (1 - w), .62 * (1 - w), .8 * (1 + w));
    if (drips) sparks.emit(m.position, b.set(0, -1, 0), 1.4, POWERS.glue.color, 1, .26, .35);
  }
  dispose() { this.group.removeFromParent(); const mats = new Set<THREE.Material>(), geos = new Set<THREE.BufferGeometry>(); for (const o of this.group.children as THREE.Mesh[]) { geos.add(o.geometry); mats.add(o.material as THREE.Material); } geos.forEach(g => g.dispose()); mats.forEach(m => m.dispose()); this.stars.dispose(); }
}
