import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { spec } from './specs';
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
  coated = tier > 0; cache.forEach(applyPaint); live.forEach(m => applyPaint(m.root));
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

export class Model {
  root = new THREE.Group(); private wheels: { o: THREE.Object3D; front: boolean; r: number }[] = [];
  private props: THREE.Object3D[] = []; private flames: THREE.Mesh[] = []; private spin = 0; private power = 0;
  constructor(public id: string, color: string) {
    const body = (cache.get(id) ?? plain(color)).clone(true); this.root.add(body); live.add(this);
    body.traverse(o => { const m = /^wheel_(f|r)/.exec(o.name); if (o.name.startsWith('prop')) this.props.push(o); if (m) { o.rotation.order = 'YXZ'; this.wheels.push({ o, front: m[1] === 'f', r: Math.max(.25, o.position.y) }); } });
    for (const [x, y, z, s] of FLAMES[id] ?? []) for (const sx of x ? [-1, 1] : [1]) {
      const f = new THREE.Mesh(plume, plumeMaterial(color)); f.position.set(x * sx, y, z); f.userData.s = s; f.visible = false; f.renderOrder = 2;
      this.flames.push(f); this.root.add(f);
    }
  }
  tick(dt: number, v: number, steer: number, boosting: boolean, idle = .28) {
    this.spin -= v * dt;
    for (const w of this.wheels) w.o.rotation.set(this.spin / w.r, w.front ? -steer * .42 : 0, 0);
    for (const p of this.props) p.rotation.z -= dt * (boosting ? 46 : 14 + v * .4); // propellers, in nodes called prop…
    this.power += ((boosting ? 1.5 : idle * Math.min(1, v / 20)) - this.power) * Math.min(1, dt * 12);
    const p = this.power * (.86 + Math.random() * .28);
    for (const f of this.flames) { f.visible = p > .03; const s = f.userData.s as number; f.scale.set(s * (.65 + p * .45), s * (.65 + p * .45), s * p); }
  }
  dispose() { live.delete(this); this.root.removeFromParent(); setTimeout(tidy); }
}
