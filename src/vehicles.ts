import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { spec } from './specs';
import { Feet, Ground, feet } from './ground';
import { berth } from './berth';
import type { World } from './racers';
import { RIGS as CARS_A } from './rigs/cars_a';
import { RIGS as CARS_B } from './rigs/cars_b';
import { RIGS as PLANES_A } from './rigs/planes_a';
import { RIGS as PLANES_B } from './rigs/planes_b';
import { RIGS as PAPERS } from './rigs/papers';

type Flame = [x: number, y: number, z: number, size: number];
/** flame: exhaust, mirrored in x unless x is 0; more: any others. tip: wingtip where the thin air trail starts, mirrored. In the game's axes, so forward is -z. */
export interface Rig { flame?: Flame; more?: Flame[]; tip?: [number, number, number] }
const RIGS: Record<string, Rig> = { ...CARS_A, ...CARS_B, ...PLANES_A, ...PLANES_B, ...PAPERS };

/** Exhaust positions per model, x mirrored automatically: [x, y, z, size]. */
const FLAMES: Record<string, Flame[]> = {
  tigertail: [[.47, .4, 1.32, .8]], plumcrunch: [[.2, .45, 1.44, .8]], gumbrick: [[.57, .4, 1.34, .8]], bluezipper: [[0, .37, 1.44, .9]],
  wasp: [[0, .22, 1.55, 1.3]], longnose: [[.2, .16, 1.58, 1]], twinfang: [[.62, .14, 1.58, 1.2]], redkite: [[.36, .45, 1.5, 1]],
};
/** Wingtips, where the thin air trails start; x mirrored. */
export const TIPS: Record<string, [number, number, number]> = { dart: [1.04, .25, 1.56], glider: [1.87, .65, .57], looper: [1.74, .35, .25], mapwing: [1.3, .36, 1] };
for (const [id, r] of Object.entries(RIGS)) { if (r.flame) FLAMES[id] = [r.flame, ...r.more ?? []]; if (r.tip) TIPS[id] = r.tip; }
const cache = new Map<string, THREE.Group>(), live = new Set<Model>();
/** Per vehicle: [plain, clearcoated] versions of the baked paint. */
const paint = new Map<string, [THREE.MeshStandardMaterial, THREE.MeshPhysicalMaterial]>();
let coated = true;

const glass = new THREE.MeshStandardMaterial({ color: '#0a1218', roughness: .04, metalness: 0, envMapIntensity: 1.4, transparent: true, opacity: .64, depthWrite: false });

function bodyMaterials(src: THREE.MeshStandardMaterial, paper: boolean): [THREE.MeshStandardMaterial, THREE.MeshPhysicalMaterial] {
  // The packed texture holds clearcoat in red, roughness in green and metalness in blue.
  const pack = src.roughnessMap, maps = { map: src.map, normalMap: src.normalMap, roughnessMap: pack, metalnessMap: pack, roughness: 1, metalness: 1, ...(paper && { emissiveMap: src.map, emissive: new THREE.Color('#fff'), emissiveIntensity: .08 }) }; // paper lets a little light through
  if (src.map) src.map.anisotropy = 4;
  return [new THREE.MeshStandardMaterial(maps), new THREE.MeshPhysicalMaterial({ ...maps, clearcoat: 1, clearcoatMap: pack, clearcoatRoughness: .3, clearcoatRoughnessMap: pack })];
}

function applyPaint(root: THREE.Object3D) {
  root.traverse(o => { const id = o.userData.paint as string | undefined; if (id) (o as THREE.Mesh).material = paint.get(id)![coated ? 1 : 0]; });
}

/** Tier 0 drops the clearcoat layer. Safe to call before loading and mid-race. */
export function setVehicleQuality(tier: number) {
  spare = [2, 3, 6][tier] ?? 6; if (coated === tier > 0) return;
  coated = tier > 0; cache.forEach(applyPaint); live.forEach(m => m.repaint());
}

/** Stand-in for a model that would not load: a plain folded paper plane. */
function plain(color: string) {
  const g = new THREE.BufferGeometry(), nose = [0, .1, -2], w = [1.5, .32, 1.6], c = [.12, .3, 1.6], keel = [0, -.5, 1.6], m = (p: number[]) => [-p[0], p[1], p[2]];
  g.setAttribute('position', new THREE.Float32BufferAttribute([nose, w, c, nose, c, keel, nose, m(c), m(w), nose, keel, m(c)].flat(), 3)); g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: new THREE.Color(color).lerp(new THREE.Color('#fff'), .5), roughness: .8, side: THREE.DoubleSide })); mesh.castShadow = true; return new THREE.Group().add(mesh);
}

const loader = new GLTFLoader(), asked = new Map<string, Promise<void>>();
/** The vehicles of the race or picture that was asked for last; these always stay. */
let held = new Set<string>();
/** All vehicles that were wanted, the longest ago first, and how many of those not in use may stay for next time. */
const wanted = new Set<string>(); let spare = 6;
/** Loads the vehicles with these ids, if they are not here yet, and keeps them until others are needed. One that will not load is a plain paper plane until somebody asks again, so this never fails. */
export async function need(...ids: string[]) { held = new Set(ids); await ahead(...ids); }
/** Loads vehicles that may be wanted soon. They can go again if others are asked for after them. */
export async function ahead(...ids: string[]) {
  await Promise.all(ids.map(id => { wanted.delete(id); wanted.add(id); let p = asked.get(id); if (!p) asked.set(id, p = fetchOne(id)); return p; })); tidy();
}
export const here = (id: string) => cache.has(id);
/** Throws away the models that have gone unused the longest. On a phone every one of them takes tens of megabytes. */
function tidy() {
  const used = new Set([...live].map(m => m.id)), idle = [...wanted].filter(id => cache.has(id) && !used.has(id) && !held.has(id));
  for (const id of idle.slice(0, Math.max(0, idle.length - spare))) {
    cache.get(id)!.traverse(o => { const m = o as THREE.Mesh; if (!m.isMesh) return; m.geometry.dispose(); if (m.material !== glass) (m.material as THREE.Material).dispose(); });
    for (const m of paint.get(id) ?? []) { m.dispose(); for (const t of [m.map, m.normalMap, m.roughnessMap]) if (t) { t.dispose(); (t.source.data as ImageBitmap | null)?.close?.(); } }
    cache.delete(id); paint.delete(id); asked.delete(id); wanted.delete(id);
  }
}
async function fetchOne(id: string) {
  const s = spec(id), scene = await loader.loadAsync(`${import.meta.env.BASE_URL}models/${id}.glb`).then(g => g.scene, () => { asked.delete(id); return plain(s.color); });
  scene.traverse(o => {
    const m = o as THREE.Mesh; if (!m.isMesh) return;
    const src = m.material as THREE.MeshStandardMaterial;
    if (m.name.startsWith('glow')) m.material = new THREE.MeshBasicMaterial({ color: src.color.clone().multiplyScalar(2.2) });
    else if (m.name.startsWith('glass')) { m.material = glass; m.renderOrder = 1; }
    else { if (!paint.has(id)) paint.set(id, bodyMaterials(src, s.kind === 'paper')); m.userData.paint = id; m.castShadow = m.receiveShadow = true; }
  });
  applyPaint(scene); cache.set(id, scene);
}

/** One mesh per exhaust: soft outer plume, hot core and a halo disc that reads from straight behind. */
const plume = (() => {
  const tag = (g: THREE.BufferGeometry, layer: number, len: number) => {
    const p = g.attributes.position, a = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) { a[i * 2] = layer === 2 ? Math.min(1, Math.hypot(p.getX(i), p.getY(i)) / len) : p.getZ(i) / len; a[i * 2 + 1] = layer; }
    return g.setAttribute('fade', new THREE.BufferAttribute(a, 2));
  };
  const cone = (r: number, len: number, seg: number) => new THREE.ConeGeometry(r, len, seg, 3, true).translate(0, len / 2, 0).rotateX(Math.PI / 2);
  return mergeGeometries([tag(cone(.16, 1.5, 14), 0, 1.5), tag(cone(.085, .85, 10), 1, .85), tag(new THREE.CircleGeometry(.34, 18).translate(0, 0, .03), 2, .34)]).translate(0, 0, -.08);
})();
const plumes = new Map<string, THREE.ShaderMaterial>();
function plumeMaterial(color: string) {
  let m = plumes.get(color);
  if (!m) plumes.set(color, m = new THREE.ShaderMaterial({
    uniforms: { tint: { value: new THREE.Color(color) } }, transparent: true, premultipliedAlpha: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `attribute vec2 fade; varying vec2 vFade; varying float vFace;
      void main() { vec4 p = modelViewMatrix * vec4(position, 1.); vFade = fade; vFace = abs(dot(normalize(normalMatrix * normal), normalize(-p.xyz))); gl_Position = projectionMatrix * p; }`,
    // Alpha stays 0 so the plume only ever adds light, also over the transparent menu canvas.
    fragmentShader: `uniform vec3 tint; varying vec2 vFade; varying float vFace;
      void main() {
        float out_ = clamp(1. - vFade.x, 0., 1.), edge = smoothstep(.02, .75, clamp(vFace, 0., 1.)); vec3 c; // edge samples can overshoot, and pow() of a negative is NaN
        if (vFade.y < .5) c = tint * pow(out_, 2.) * edge * .5;
        else if (vFade.y < 1.5) c = mix(tint, vec3(1.), .72) * pow(out_, 1.8) * edge * .95;
        else c = tint * pow(out_, 2.6) * .55;
        gl_FragColor = vec4(max(c, 0.), 0.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  return m;
}

const spans = new Map<string, { half: THREE.Vector3; mid: number }>(), stance = new Map<string, Feet>(), up = new THREE.Vector3(), pt = new THREE.Vector3(), tip = new THREE.Quaternion(), tilt = new THREE.Euler();
const damp = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);
export class Model {
  root = new THREE.Group(); private wheels: { o: THREE.Object3D; front: boolean; r: number; y: number }[] = [];
  private props: THREE.Object3D[] = []; private flames: THREE.Mesh[] = []; private spin = 0; private power = 0;
  private body: THREE.Object3D; private own: THREE.Material[] = []; private seen = 1;
  constructor(public id: string, color: string) {
    const body = (cache.get(id) ?? plain(color)).clone(true); this.root.add(body); this.body = body; live.add(this);
    body.traverse(o => { const m = /^wheel_(f|r)/.exec(o.name); if (o.name.startsWith('prop')) this.props.push(o); if (m) { o.rotation.order = 'YXZ'; this.wheels.push({ o, front: m[1] === 'f', r: Math.max(.25, o.position.y), y: o.position.y }); } });
    for (const [x, y, z, s] of FLAMES[id] ?? []) for (const sx of x ? [-1, 1] : [1]) {
      const f = new THREE.Mesh(plume, plumeMaterial(color)); f.position.set(x * sx, y, z); f.userData.s = s; f.visible = false; f.renderOrder = 2;
      this.flames.push(f); this.root.add(f);
    }
  }
  repaint() { applyPaint(this.body); if (this.own.length) this.fades(); }
  /** Gives this one paint of its own, so that it can fade while others of its kind stay solid. Call it before the race is compiled. */
  fades() {
    const old = this.own, mine = new Map<THREE.Material, THREE.Material>();
    this.body.traverse(o => { const m = o as THREE.Mesh; if (!m.isMesh) return; const from = m.material as THREE.Material; let to = mine.get(from);
      if (!to) { mine.set(from, to = from.clone()); to.userData.full = from.userData.full ?? from.opacity; if (!to.transparent) { to.transparent = to.forceSinglePass = true; to.depthWrite = true; } } // depth is still written, so it hides its own far side
      m.material = to; });
    this.own = [...mine.values()]; old.forEach(m => m.dispose()); this.fade(this.seen);
  }
  /** 1 is solid, 0 not there. Its shadow stays. Only after fades(). */
  fade(k: number) { this.seen = k; for (const m of this.own) m.opacity = m.userData.full * k; }
  private rest = [0, 0, 0]; private h: number[] = []; get feet() { let f = stance.get(this.id); if (!f) stance.set(this.id, f = feet(cache.get(this.id) ?? this.body)); return f; }
  /**
   * Stands a car on the ground with all its wheels. First put `root` on the road's line at `s`, at its height in a jump; this then moves and tips it a little.
   * `lean`: how far it is already rolled on purpose, which stays. `loose`: off the road or in the air, where it is only kept from sinking in. `dt`: time for its springs to follow, or 0 for at once.
   */
  stand(g: Ground, s: number, lean = 0, loose = false, dt = 0) {
    const { wheels, belly } = this.feet, { position: at, quaternion: q } = this.root, h = this.h; if (!wheels.length) return; up.set(0, 1, 0).applyQuaternion(q);
    const reach = (x: number, z: number) => g.gap(pt.set(x, 0, z).applyQuaternion(q).add(at), s, up);
    // Under its middle, and a little before and behind, where a tyre is .2 of its radius higher; .13 as an edge may also lie between.
    let n = 0, mean = 0, mz = 0, high = 0; wheels.forEach((w, i) => { let t = NaN; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const y = reach(w.x + a * .42 * w.w, w.z + b * .6 * w.r) - (b ? w.r * .13 : 0) - w.y; if (y === y && !(t > y)) t = y; } h[i] = t; if (t === t) { n++; mean += t; mz += w.z; high = Math.max(high, t); } });
    let to = [0, 0, 0]; if (loose) to[0] = high; else if (n) {
      mean /= n; mz /= n; let zz = 0, zh = 0, xx = 0, xh = 0; wheels.forEach((w, i) => { if (h[i] !== h[i]) return; const z = w.z - mz, y = h[i] - mean; zz += z * z; zh += z * y; xx += w.x * w.x; xh += w.x * y; });
      const b = zz > .1 ? zh / zz : 0; to = [mean - b * mz, b, xx > .1 ? xh / xx - lean : 0];
    }
    const r = this.rest, k = dt ? damp(26, dt) : 1; for (let i = 0; i < 3; i++) r[i] += (to[i] - r[i]) * k;
    // The springs give this much; past it the whole car goes up. So does it if its underside would touch.
    let lift = 0; const flat = (x: number, z: number) => r[0] + r[1] * z + r[2] * x; wheels.forEach((w, i) => { if (h[i] === h[i]) lift = Math.max(lift, h[i] - flat(w.x, w.z) - .1); });
    for (let i = 0; i < belly.length; i++) { const b = belly[i], t = reach(b[0], b[2]); if (t === t) lift = Math.max(lift, t + .015 - b[1] - flat(b[0], b[2])); }
    r[0] += Math.min(lift, 1.2);
    this.wheels.forEach((w, i) => { const f = wheels[i], t = h[i] - flat(f.x, f.z); w.o.position.y = w.y + (loose ? Math.min(.1, Math.max(0, t)) || 0 : t === t ? Math.max(-.16, Math.min(.1, t)) : 0); });
    at.addScaledVector(up, r[0]); q.multiply(tip.setFromEuler(tilt.set(-Math.atan(r[1]), 0, Math.atan(r[2]))));
  }
  private away = new THREE.Vector3(); private span?: { half: THREE.Vector3; mid: number };
  /** Keeps the wings of a plane, once `root` is where it flies, out of walls and furniture. */
  clear(w: World, time: number, dt: number) {
    const { root } = this; if (!this.span) { let h = spans.get(this.id); if (!h) { const b = new THREE.Box3().setFromObject(cache.get(this.id) ?? this.body, true); spans.set(this.id, h = { half: new THREE.Vector3(Math.max(b.max.x, -b.min.x), (b.max.y - b.min.y) / 2, Math.max(b.max.z, -b.min.z) * .85), mid: (b.max.y + b.min.y) / 2 }); } this.span = h; }
    // Measured from the middle of its height: fins and pilots stand up far more than anything hangs down, and it may still fly low.
    this.away.lerp(berth(w, pt.set(0, this.span.mid, 0).applyQuaternion(root.quaternion).add(root.position), root.quaternion, this.span.half, time, up), damp(16, dt)); root.position.add(this.away);
  }
  tick(dt: number, v: number, steer: number, boosting: boolean, idle = .28) {
    this.spin -= v * dt;
    for (const w of this.wheels) w.o.rotation.set(this.spin / w.r, w.front ? -steer * (this.wheels.length < 3 ? .16 : .36) : 0, 0);
    for (const p of this.props) p.rotation.z -= dt * (boosting ? 46 : 14 + v * .4); // propellers, in nodes called prop…
    this.power += ((boosting ? 1.5 : idle * Math.min(1, v / 20)) - this.power) * Math.min(1, dt * 12);
    const p = this.power * (.86 + Math.random() * .28) * this.seen;
    for (const f of this.flames) { f.visible = p > .03; const s = f.userData.s as number; f.scale.set(s * (.65 + p * .45), s * (.65 + p * .45), s * p); }
  }
  dispose() { live.delete(this); this.own.forEach(m => m.dispose()); this.root.removeFromParent(); setTimeout(tidy); }
}
