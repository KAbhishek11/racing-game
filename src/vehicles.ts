import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { spec } from './specs';
import { Feet, type Floor, feet, lowest } from './ground';
import { berth } from './berth';
import { type Bands, Rotor, forget } from './rotors';
import { type Look, type Slot, item } from './custom/catalog';
import { type Fitted, fit } from './custom/parts';
import { type Paint, rebands, skinned } from './custom/skin';
import { softened, stick } from './custom/stickers';
import type { World } from './racers';
import { RIGS as CARS_A } from './rigs/cars_a';
import { RIGS as CARS_B } from './rigs/cars_b';
import { RIGS as PLANES_A } from './rigs/planes_a';
import { RIGS as PLANES_B } from './rigs/planes_b';
import { RIGS as BIKES } from './rigs/bikes';
import { RIGS as COPTERS } from './rigs/copters';
import { RIGS as PAPERS } from './rigs/papers';

type Flame = [x: number, y: number, z: number, size: number];
/** flame: exhaust, mirrored in x unless x is 0; more: any others. tip: wingtip where the thin air trail starts, mirrored. blades: colours along those of a helicopter's rotors, the level ones and the tail's, for their blur. In the game's axes, so forward is -z. */
export interface Rig { flame?: Flame; more?: Flame[]; tip?: [number, number, number]; blades?: [main: Bands, tail: Bands] }
const RIGS: Record<string, Rig> = { ...CARS_A, ...CARS_B, ...PLANES_A, ...PLANES_B, ...PAPERS, ...BIKES, ...COPTERS };

/** Exhaust positions per model, x mirrored automatically: [x, y, z, size]. */
const FLAMES: Record<string, Flame[]> = {
  tigertail: [[.47, .4, 1.32, .8]], plumcrunch: [[.2, .45, 1.44, .8]], gumbrick: [[.57, .4, 1.34, .8]], bluezipper: [[0, .37, 1.44, .9]],
  wasp: [[0, .22, 1.55, 1.3]], longnose: [[.2, .16, 1.58, 1]], twinfang: [[.62, .14, 1.58, 1.2]], redkite: [[.36, .45, 1.5, 1]],
};
/** Wingtips, where the thin air trails start; x mirrored. */
export const TIPS: Record<string, [number, number, number]> = { dart: [1.04, .25, 1.56], glider: [1.87, .65, .57], looper: [1.74, .35, .25], mapwing: [1.3, .36, 1] };
for (const [id, r] of Object.entries(RIGS)) { if (r.flame) FLAMES[id] = [r.flame, ...r.more ?? []]; if (r.tip) TIPS[id] = r.tip; }
const bandsOf = (id: string, main: boolean): Bands => RIGS[id]?.blades?.[main ? 0 : 1] ?? [[1, '#2b2d33']];
const cache = new Map<string, THREE.Group>(), live = new Set<Model>();
/** Per vehicle: [plain, clearcoated] versions of the baked paint. */
const paint = new Map<string, Paint>();
let coated = true;

const glass = new THREE.MeshStandardMaterial({ color: '#0a1218', roughness: .04, metalness: 0, envMapIntensity: 1.4, transparent: true, opacity: .64, depthWrite: false });

/** Perspex, tinted by the model: hardly there straight on, bright at its edges and where a light shines in it. */
const panes = new Map<string, THREE.MeshStandardMaterial>();
function perspex(color: THREE.Color) {
  const key = color.getHexString(); let m = panes.get(key); if (m) return m;
  panes.set(key, m = new THREE.MeshStandardMaterial({ color, roughness: .05, metalness: 0, envMapIntensity: 1.3, transparent: true, opacity: .16, depthWrite: false }));
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'diffuseColor.a *= clamp(1. + 3.4 * pow(1. - saturate(dot(normal, normalize(vViewPosition))), 2.5) + 5. * dot(totalSpecular, vec3(.33)), 0., 1. / .16);\n#include <opaque_fragment>'); };
  m.customProgramCacheKey = () => 'perspex'; return m;
}

function bodyMaterials(src: THREE.MeshStandardMaterial, paper: boolean): Paint {
  // The packed texture holds clearcoat in red, roughness in green and metalness in blue.
  const pack = src.roughnessMap, maps = { map: src.map, normalMap: src.normalMap, roughnessMap: pack, metalnessMap: pack, roughness: 1, metalness: 1, ...(paper && { emissiveMap: src.map, emissive: new THREE.Color('#fff'), emissiveIntensity: .08 }) }; // paper lets a little light through
  if (src.map) src.map.anisotropy = 4;
  return [new THREE.MeshStandardMaterial(maps), new THREE.MeshPhysicalMaterial({ ...maps, clearcoat: 1, clearcoatMap: pack, clearcoatRoughness: .3, clearcoatRoughnessMap: pack })];
}

/** `skin`: instead of the paint it came in. */
function applyPaint(root: THREE.Object3D, skin?: Paint) {
  root.traverse(o => { const id = o.userData.paint as string | undefined; if (id) { const p = (skin ?? paint.get(id)!)[coated ? 1 : 0]; (o as THREE.Mesh).material = o.userData.soft ? softened(p) : p; } });
}

/** Tier 0 drops the clearcoat layer. Safe to call before loading and mid-race. */
export function setVehicleQuality(tier: number) {
  spare = [2, 3, 6][tier] ?? 6; if (coated === tier > 0) return;
  coated = tier > 0; cache.forEach(m => applyPaint(m)); live.forEach(m => m.repaint());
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
    cache.get(id)!.traverse(o => { const m = o as THREE.Mesh; if (!m.isMesh) return; forget(m.geometry); m.geometry.dispose(); if (!/^(glass|clear)/.test(m.name)) (m.material as THREE.Material).dispose(); });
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
    else if (m.name.startsWith('clear')) { m.material = perspex(src.color); m.renderOrder = 1; }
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

/** Black light does not show, so a dark paint keeps the flame the vehicle came with. */
const lit = (color?: string) => { if (!color) return; const { r, g, b } = new THREE.Color(color); return Math.max(r, g, b) > .15 ? color : undefined; };

const spans = new Map<string, { half: THREE.Vector3; mid: number }>(), stance = new Map<string, Feet>(), up = new THREE.Vector3(), pt = new THREE.Vector3(), tip = new THREE.Quaternion(), tilt = new THREE.Euler();
const damp = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);
/** How far a wheel can be pushed in, and how far it hangs down in the air. */
const IN = .1, HANG = .1;
/** The springs of the body: how quick they are, how fast they come to rest (1 is without any rebound), how hard the hardest landing sets them off, the furthest they go in, and the landing they do not feel. */
const STIFF = 24, EASY = .34, SQUASH = 5.2, DEEP = .15, SOFT = 3;
export class Model {
  root = new THREE.Group(); private wheels: { o: THREE.Object3D; front: boolean; r: number; y: number }[] = [];
  private props: THREE.Object3D[] = []; private rotors: Rotor[] = []; private gears: { o: THREE.Object3D; axis: 'x' | 'y' | 'z'; rate: number }[] = []; /** On show: its rotors only idle. */ calm = false; private flames: THREE.Mesh[] = []; private spin = 0; private power = 0;
  private body: THREE.Object3D; private own: THREE.Material[] = []; private seen = 1;
  /** All that rides on the springs: everything but the wheels. */ private shell?: THREE.Group;
  /** Parts and stickers, on the springs with the rest. */ private gear = new THREE.Group(); private worn = new Map<Slot, { item: string; things: Fitted[]; off?: () => void }>(); private skin?: Paint; private coat = ',';
  /** `look`: what it wears, as far as it is loaded: see `wear`. */
  constructor(public id: string, private color: string, look?: Look) {
    const body = (cache.get(id) ?? plain(color)).clone(true); this.root.add(body); this.body = body; live.add(this);
    body.traverse(o => { const m = /^wheel_(f|r)/.exec(o.name); if (o.name.startsWith('prop')) this.props.push(o); const g = /^gear_(x|y|z)(_back)?_(\d+)/.exec(o.name); if (g) this.gears.push({ o, axis: g[1] as 'x', rate: (g[2] ? -1 : 1) * Number(g[3]) / 10 }); if (m) { o.rotation.order = 'YXZ'; this.wheels.push({ o, front: m[1] === 'f', r: Math.max(.25, o.position.y), y: o.position.y }); } });
    const spun: THREE.Mesh[] = []; body.traverse(o => { if ((o as THREE.Mesh).isMesh && Rotor.is(o.name)) spun.push(o as THREE.Mesh); });
    this.rotors = spun.map(o => new Rotor(o, bandsOf(id, /^rotor_main/.test(o.name)))); this.dress();
    if (this.wheels.length) { const rest = body.children.filter(o => !/^wheel_/.test(o.name)); this.shell = new THREE.Group(); this.shell.add(...rest); body.add(this.shell); }
    for (const [x, y, z, s] of FLAMES[id] ?? []) for (const sx of x ? [-1, 1] : [1]) {
      const f = new THREE.Mesh(plume, plumeMaterial(color)); f.position.set(x * sx, y, z); f.userData.s = s; f.visible = false; f.renderOrder = 2;
      this.flames.push(f); (this.shell ?? this.root).add(f);
    }
    (this.shell ?? body).add(this.gear); if (look) this.wear(look);
  }
  /**
   * Puts on this look and takes off what is not in it; only what is different is touched. What is not loaded yet stays off: load it with fetchLook() and call this again.
   * Only for the eye. How it stands, how wide it is and how it drives come from the plain model.
   */
  wear(look: Look) {
    if (!live.has(this)) return; const base = paint.get(this.id), coat = `${look.body ?? ''},${look.trim ?? ''}`, old = this.skin; let fresh = false;
    if (base && (coat !== this.coat || coat !== ',' && !old)) { this.skin = coat === ',' ? undefined : skinned(this.id, base, look); this.coat = coat; fresh = old !== this.skin;
      if (fresh) for (const r of this.rotors) { const b = bandsOf(this.id, r.level); r.band(this.skin ? rebands(this.id, look, b) : b); } }
    for (const slot of ['top', 'tail', 'wheels', 'side', 'deck'] as const) {
      const id = look[slot], was = this.worn.get(slot); if (was?.item === id) continue; if (was) this.strip(slot); if (!id) continue;
      if (slot === 'wheels') { const things = this.wheels.map(w => fit(this.id, slot, id, w.o)); if (!things.length || !things.every(t => !!t)) { things.forEach(t => t?.free()); continue; }
        // The node stays, as it steers, turns and is sprung; only what was drawn there goes.
        const shed: THREE.Object3D[] = []; this.wheels.forEach(w => w.o.traverse(o => { shed.push(o); o.layers.disable(0); })); this.wheels.forEach((w, i) => w.o.add(things[i].root)); this.worn.set(slot, { item: id, things, off: () => shed.forEach(o => o.layers.enable(0)) }); }
      else { const t: Fitted | undefined = slot === 'top' || slot === 'tail' ? fit(this.id, slot, id) : stick(this.id, cache.get(this.id) ?? this.body, slot, id); if (!t) continue; this.gear.add(t.root); this.worn.set(slot, { item: id, things: [t] }); }
      fresh = true;
    }
    const flame = plumeMaterial(lit(item(look.body)?.color) ?? this.color); for (const f of this.flames) f.material = flame;
    if (fresh) this.repaint(); if (old && old !== this.skin) old.forEach(m => m.dispose());
  }
  private strip(slot: Slot) { const w = this.worn.get(slot); if (!w) return; for (const t of w.things) { t.root.removeFromParent(); t.free(); } w.off?.(); this.worn.delete(slot); }
  private dress() { const p = this.skin ?? paint.get(this.id); if (p) this.rotors.forEach(r => r.wear(p[coated ? 1 : 0])); }
  repaint() { applyPaint(this.body, this.skin); this.dress(); if (this.own.length) this.fades(); }
  /** Gives this one paint of its own, so that it can fade while others of its kind stay solid. Call it before the race is compiled. */
  fades() {
    const old = this.own, mine = new Map<THREE.Material, THREE.Material>();
    this.body.traverse(o => { const m = o as THREE.Mesh; if (!m.isMesh || m.userData.own) return; const from = m.material as THREE.Material; let to = mine.get(from);
      if (!to) { mine.set(from, to = from.clone()); to.onBeforeCompile = from.onBeforeCompile; to.customProgramCacheKey = from.customProgramCacheKey; to.userData.full = from.userData.full ?? from.opacity; if (!to.transparent) { to.transparent = to.forceSinglePass = true; to.depthWrite = true; } } // depth is still written, so it hides its own far side
      m.material = to; });
    this.own = [...mine.values()]; old.forEach(m => m.dispose()); this.fade(this.seen);
  }
  /** 1 is solid, 0 not there. Its shadow stays. Only after fades(). */
  fade(k: number) { this.seen = k; for (const m of this.own) m.opacity = m.userData.full * k; for (const r of this.rotors) r.fade(k); }
  private rest = [0, 0, 0]; private h: number[] = []; /** How far each wheel is pushed in; below 0 it hangs down. */ private give: number[] = []; /** How far each low point of the body is off the ground. */ private under: number[] = []; get feet() { let f = stance.get(this.id); if (!f) stance.set(this.id, f = feet(cache.get(this.id) ?? this.body)); return f; }
  /**
   * Stands a car on the ground with all its wheels. First put `root` on the road's line at `s`, at its height in a jump; this then moves and tips it a little.
   * `lean`: how far it is already rolled on purpose, which stays. `loose`: off the road or in the air, where it is only kept from sinking in. `dt`: time for its springs to follow, or 0 for at once. `rear`: nose up in a wheelie, on the back wheel.
   */
  stand(g: Floor, s: number, lean = 0, loose = false, dt = 0, rear = 0) {
    const { wheels, belly, low, most = 0 } = this.feet, { position: at, quaternion: q } = this.root, h = this.h; if (!wheels.length) return;
    // A bike goes over as far as it can without scraping, and rolls on the round of its tyres.
    let skew = 0, cos = 1; if (low) { const top = Math.max(.05, most), x = Math.abs(lean) / top, to = Math.sign(lean) * top * (x < .75 ? x : .75 + .25 * (1 - Math.exp((.75 - x) / .25))); q.multiply(tip.setFromEuler(tilt.set(0, 0, lean - to))); lean = to; skew = Math.tan(to); cos = Math.cos(to); }
    up.set(0, 1, 0).applyQuaternion(q);
    const reach = (x: number, z: number) => g.gap(pt.set(x, 0, z).applyQuaternion(q).add(at), s, up);
    // Under its middle, and a little before and behind, where a tyre is .2 of its radius higher; .13 as an edge may also lie between.
    let n = 0, mean = 0, mz = 0, high = 0; wheels.forEach((w, i) => { let t = NaN; const foot = low ? lowest(low[i], lean) / cos : w.y; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const y = reach(w.x + a * .42 * w.w, w.z + b * .6 * w.r) - (b ? w.r * .13 : 0) - foot - a * .42 * w.w * skew; if (y === y && !(t > y)) t = y; } h[i] = t; if (t === t) { n++; mean += t; mz += w.z; high = Math.max(high, t); } });
    let to = [0, 0, 0]; if (loose) to[0] = Math.max(0, high - IN); /* its springs go in first */ else if (n) {
      mean /= n; mz /= n; let zz = 0, zh = 0, xx = 0, xh = 0; wheels.forEach((w, i) => { if (h[i] !== h[i]) return; const z = w.z - mz, y = h[i] - mean; zz += z * z; zh += z * y; xx += w.x * w.x; xh += w.x * y; });
      const b = zz > .1 ? zh / zz : 0; to = [mean - b * mz, b, xx > .1 ? xh / xx - lean : 0];
    }
    const r = this.rest, k = dt ? damp(26, dt) : 1; for (let i = 0; i < 3; i++) r[i] += (to[i] - r[i]) * k;
    // The springs give this much; past it the whole car goes up. So does it if its underside would touch.
    let lift = 0; const flat = (x: number, z: number) => r[0] + r[1] * z + r[2] * x; wheels.forEach((w, i) => { if (h[i] === h[i]) lift = Math.max(lift, h[i] - flat(w.x, w.z) - IN); });
    for (let i = 0; i < belly.length; i++) { const b = belly[i], t = this.under[i] = reach(b[0], b[2]); if (t === t) lift = Math.max(lift, t + .015 - b[1] - flat(b[0], b[2])); }
    r[0] += Math.min(lift, 1.2); for (let i = 0; i < belly.length; i++) { const b = belly[i], t = this.under[i]; this.under[i] = t === t ? b[1] + flat(b[0], b[2]) - t : 9; }
    // A wheel is pushed in at once, and comes down again as fast as its spring lets it. With no road under it, it hangs.
    this.wheels.forEach((w, i) => { const f = wheels[i], t = h[i] - flat(f.x, f.z), to = t === t ? Math.max(loose ? -HANG : -.16, Math.min(IN, t)) : -HANG, was = this.give[i] ?? 0; w.o.position.y = w.y + (this.give[i] = to > was ? to : was + (to - was) * k); });
    at.addScaledVector(up, r[0]); q.multiply(tip.setFromEuler(tilt.set(-Math.atan(r[1]), 0, Math.atan(r[2]))));
    if (rear) { const b = wheels.reduce((a, w) => w.z > a.z ? w : a); at.add(pt.set(0, b.y + b.r, b.z).applyQuaternion(q)); q.multiply(tip.setFromEuler(tilt.set(rear, 0, 0))); at.sub(pt.set(0, b.y + b.r, b.z).applyQuaternion(q)); } // about the back axle, so that tyre stays where it is
  }
  /** On a flat top next to the road, where there is nothing to feel for: all wheels at rest. */
  level(dt: number) { const { wheels, belly } = this.feet, k = damp(26, dt); this.wheels.forEach((w, i) => { const g = this.give[i] ?? 0; w.o.position.y = w.y + (this.give[i] = g - g * k); }); wheels.length && belly.forEach((b, i) => { this.under[i] = b[1]; }); }
  /** How far the body is off its rest on the springs: up, nose up, and over to its left; and how fast each changes. */
  private bob = [0, 0, 0]; private bobs = [0, 0, 0];
  /**
   * The body on its springs, after `stand`: it goes down in a landing and comes back once, dips its nose under the brakes and leans out of a bend.
   * `hit`: how hard it came down just now, 0 when it did not. `pull`: speed gained in a second. `turn`: how far it leans to its left, in radians. Returns how hard it landed just now, 0 to 1.
   */
  ride(dt: number, air: boolean, hit: number, pull = 0, turn = 0) {
    const { bob: x, bobs: v, shell } = this, down = hit > SOFT ? Math.min(1, (hit - SOFT) / 18) : 0; if (!shell || dt <= 0) return down;
    if (down) v[0] -= SQUASH * (.25 + .75 * down); const to = [0, air ? 0 : Math.max(-.04, Math.min(.028, pull * .0009)), air ? 0 : turn], n = Math.ceil(dt / .005), h = dt / n;
    for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) { v[a] += ((to[a] - x[a]) * STIFF * STIFF - 2 * EASY * STIFF * v[a]) * h; x[a] += v[a] * h; }
    x[0] = Math.max(-DEEP, Math.min(.07, x[0])); let y = x[0]; const { belly } = this.feet; for (let i = 0; i < belly.length; i++) y = Math.max(y, Math.min(.12, .015 - (this.under[i] ?? 9)) + belly[i][2] * x[1] - belly[i][0] * x[2]); // stops short of the road
    shell.position.y = y; shell.rotation.set(x[1], 0, x[2]); return down;
  }
  private away = new THREE.Vector3(); private span?: { half: THREE.Vector3; mid: number };
  /** Keeps the wings of a plane, once `root` is where it flies, out of walls and furniture. */
  clear(w: World, time: number, dt: number) {
    const { root } = this; if (!this.span) { let h = spans.get(this.id); if (!h) { const b = new THREE.Box3().setFromObject(cache.get(this.id) ?? this.body, true); for (const { level, r, mesh: { position: o } } of this.rotors) if (level) b.expandByPoint(pt.set(o.x - r, o.y, o.z - r)).expandByPoint(pt.set(o.x + r, o.y, o.z + r)); /* the whole circle, not where the blades stand */ spans.set(this.id, h = { half: new THREE.Vector3(Math.max(b.max.x, -b.min.x), (b.max.y - b.min.y) / 2, Math.max(b.max.z, -b.min.z) * .85), mid: (b.max.y + b.min.y) / 2 }); } this.span = h; }
    // Measured from the middle of its height: fins and pilots stand up far more than anything hangs down, and it may still fly low.
    this.away.lerp(berth(w, pt.set(0, this.span.mid, 0).applyQuaternion(root.quaternion).add(root.position), root.quaternion, this.span.half, time, up), damp(16, dt)); root.position.add(this.away);
  }
  private sprung?: { o: THREE.Object3D; y: number }[];
  /** Standing with its engine running, seen close by: all but its wheels trembles a little. `k`: how much, 0 is at rest. A bike also shifts slowly from side to side; call it after `stand`. */
  hum(t: number, k: number) {
    this.sprung ??= this.body.children.filter(o => !/^wheel_/.test(o.name)).map(o => ({ o, y: o.position.y }));
    const y = k * (.0055 * Math.sin(t * 57) + .0035 * Math.sin(t * 83 + 1)) * (.75 + .25 * Math.sin(t * .9)); for (const { o, y: rest } of this.sprung) o.position.y = rest + y;
    if (this.wheels.length < 3) this.root.quaternion.multiply(tip.setFromEuler(tilt.set(0, 0, k * (.011 * Math.sin(t * .53) + .005 * Math.sin(t * 1.21 + 2)))));
  }
  private roll = 0;
  /** `air`: its wheels are off the ground and run on as they were. `work`: how fast its rotors have to turn, 1 is to hang still. */
  tick(dt: number, v: number, steer: number, boosting: boolean, idle = .28, air = false, work = 1) {
    this.roll = air ? this.roll * Math.exp(-.3 * dt) : this.roll + (v - this.roll) * Math.min(1, dt * 40); this.spin -= this.roll * dt;
    for (const w of this.wheels) w.o.rotation.set(this.spin / w.r, w.front ? -steer * (this.wheels.length < 3 ? .16 : .36) : 0, 0);
    for (const p of this.props) p.rotation.z -= dt * (boosting ? 46 : 14 + v * .4); // propellers, in nodes called prop…
    for (const r of this.rotors) r.tick(dt, this.calm ? 2.4 : (boosting ? 26 : 21) * work, this.calm ? 1.5 : 5);
    for (const g of this.gears) g.o.rotation[g.axis] += g.rate * dt * (this.calm ? .5 : boosting ? 2.6 : 1);
    for (const w of this.worn.values()) for (const t of w.things) t.tick?.({ dt, v, steer, boosting, calm: this.calm });
    this.power += ((boosting ? 1.5 : idle * Math.min(1, v / 20)) - this.power) * Math.min(1, dt * 12);
    const p = this.power * (.86 + Math.random() * .28) * this.seen;
    for (const f of this.flames) { f.visible = p > .03; const s = f.userData.s as number; f.scale.set(s * (.65 + p * .45), s * (.65 + p * .45), s * p); }
  }
  dispose() { live.delete(this); [...this.worn.keys()].forEach(s => this.strip(s)); this.skin?.forEach(m => m.dispose()); this.rotors.forEach(r => r.dispose()); this.own.forEach(m => m.dispose()); this.root.removeFromParent(); setTimeout(tidy); }
}
