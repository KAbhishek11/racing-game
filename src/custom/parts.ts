import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { type Slot, kindOf } from './catalog';
import { mountOf } from './mounts';

/** How the vehicle moves, for parts that swing, flutter and spin. */
export interface Motion { dt: number; /** Speed. */ v: number; /** -1 to 1. */ steer: number; boosting: boolean; /** On show in the garage. */ calm: boolean }
export interface Fitted { root: THREE.Object3D; tick?: (m: Motion) => void; free: () => void }

/** The meshes of a part as they came, and how many vehicles wear it. */
interface Part { meshes: THREE.Mesh[]; worn: number }
const loader = new GLTFLoader(), parts = new Map<string, Part>(), asked = new Map<string, Promise<void>>();
/** So many that nobody wears may stay for the next try-on; each takes a few megabytes. */ const SPARE = 8;
/** Loads the model of a part. Never fails. */
export async function loadPart(item: string): Promise<void> {
  let p = asked.get(item); if (p) asked.delete(item); // asked for last goes last
  asked.set(item, p ??= loader.loadAsync(`${import.meta.env.BASE_URL}custom/parts/${item}.glb`).then(({ scene }) => {
    const meshes: THREE.Mesh[] = []; scene.updateMatrixWorld(true); scene.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { meshes.push(m); const t = m.material as THREE.MeshStandardMaterial; t.aoMap = null; if (t.map) t.map.anisotropy = 4; } }); parts.set(item, { meshes, worn: 0 }); // the red of the packed picture says where it is lacquered, as on the vehicles; the file calls that shade, and it would turn the part black
  }, () => { asked.delete(item); }));
  await p; const idle = [...asked.keys()].filter(i => i !== item && parts.get(i)?.worn === 0); for (const i of idle.slice(0, Math.max(0, idle.length - SPARE))) drop(i);
}
function drop(item: string) {
  for (const { geometry, material } of parts.get(item)!.meshes) { const m = material as THREE.MeshStandardMaterial; geometry.dispose(); m.dispose(); for (const t of [m.map, m.normalMap, m.roughnessMap, m.metalnessMap]) if (t) { t.dispose(); (t.source.data as ImageBitmap | null)?.close?.(); } }
  parts.delete(item); asked.delete(item);
}

type Pair = [start: number, end: number];
/** How a soft thing hangs. Angles in radians: how steeply it leaves its knot, and how much further it has turned by its end. rest, run: standing, and at speed. side: how far a bend swings it out. sway, hop: how far its end waves aside and up, at speed. waves: how many along it. up: it stands up from its foot instead of trailing. down: it hangs, and turns backwards from there. rope: lies on the ground when it can. */
interface Soft { rest: Pair; run: Pair; side: number; sway?: number; hop?: number; waves?: number; up?: true; down?: true; flap?: true; rope?: true; /** Only this share of it bends; the rest goes on straight. */ bends?: number }
const SOFT: Record<string, Soft> = {
  flag: { up: true, flap: true, rest: [0, .02], run: [0, .3], side: .16, sway: .09, waves: 1.3 },
  banner: { flap: true, rest: [.3, .25], run: [.03, .03], side: .4, sway: .1, waves: 1.5 }, windsock: { rest: [.5, .5], run: [.03, .07], side: .45, sway: .05, hop: .05, waves: 1.1 }, kitetail: { rest: [.5, .8], run: [.03, .08], side: .55, sway: .12, hop: .09, waves: 1.7 }, ladder: { down: true, rest: [0, 0], run: [.1, .35], side: .3, sway: .05, waves: 1 },
  streamers: { rest: [.55, .75], run: [.04, .06], side: .5, sway: .1, hop: .06, waves: 1.6 }, foxtail: { rest: [.45, .75], run: [.12, .1], side: .55, sway: .07, hop: .04, waves: .8 }, cans: { rest: [.5, .7], run: [.25, -.2], side: .6, sway: .03, hop: .06, waves: 1.7, rope: true },
  ribbon: { rest: [.4, .8], run: [.03, .06], side: .55, sway: .1, hop: .08, waves: 1.5 }, paperchain: { rest: [.5, .8], run: [.08, .06], side: .5, sway: .06, hop: .06, waves: 1.2 }, buttonstring: { rest: [.6, .8], run: [.12, .08], side: .6, sway: .05, hop: .05, waves: 1.3 },
};
/** What hangs from a helicopter on a rope and swings as a whole: how fast, and how far the wind blows it back. A heavy one swings slower and stays further down. */
const HANGS: Record<string, [rate: number, back: number]> = { bucket: [5, .5], crate: [4.4, .36], magnet: [4.8, .3], ladder: [6, .34] };
/** Bends a long thing that was modelled straight. Its middle line becomes an arc, down and to the side; every ring goes along with it as a whole, so nothing gets thinner. */
const BEND = `uniform vec4 uArc, uWave; uniform vec3 uLong;
  void arc(float s, float from, float by, float len, out vec2 at, out float a) { float q = abs(by) < .02 ? .02 : by; a = from + q * s / len; at = len / q * vec2(sin(a) - sin(from), cos(from) - cos(a)); }
  void bend(inout vec3 p, inout vec3 n) {
    #ifdef FLAP
      float f = max(0., p.z - .03), w = f / uLong.x * uWave.x, h = uWave.z * f - uWave.w; p.x += w * sin(h); n = normalize(n - vec3(0., 0., 1.) * n.x * (uWave.x / uLong.x * sin(h) + w * uWave.z * cos(h)));
    #endif
    #ifdef UP
      p = vec3(p.x, -p.z, p.y); n = vec3(n.x, -n.z, n.y);
    #endif
    #ifdef DOWN
      p = -p.xzy; n = -n.xzy;
    #endif
    float s = max(p.z, 0.), t = min(s, uLong.y), past = p.z - t, k = s / uLong.y, a, b; vec2 c, d; arc(t, uArc.x, uArc.y, uLong.y, c, a); arc(max(c.x, 0.), 0., uArc.z, uLong.y, d, b); // c: how far back and down, d: how far back and aside
    float y = -c.y - past * sin(a); vec2 r = vec2(p.y * sin(a) + past * cos(a), p.y * cos(a));
    #ifndef FLAP
      y += uWave.y * k * sin(uWave.z * k * 1.3 - uWave.w * 1.27 + 1.); d.y += uWave.x * k * sin(uWave.z * k - uWave.w);
    #endif
    y = max(y, uArc.w + uLong.z);
    p = vec3(d.y + p.x * cos(b) + r.x * sin(b), y + r.y, d.x - p.x * sin(b) + r.x * cos(b));
    float m = n.y * sin(a) + n.z * cos(a); n = vec3(n.x * cos(b) + m * sin(b), n.y * cos(a) - n.z * sin(a), m * cos(b) - n.x * sin(b));
    #ifdef UP
      p = vec3(p.x, p.z, -p.y); n = vec3(n.x, n.z, -n.y);
    #endif
    #ifdef DOWN
      p = -p.xzy; n = -n.xzy;
    #endif
  }
`;
/** A material that draws the bent thing, or its shadow. */
function bending<M extends THREE.Material>(m: M, how: Soft, own: Record<string, THREE.IUniform>, shade = false): M {
  const def = (how.up ? '#define UP\n' : how.down ? '#define DOWN\n' : '') + (how.flap ? '#define FLAP\n' : '');
  m.onBeforeCompile = s => { Object.assign(s.uniforms, own); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + def + BEND);
    s.vertexShader = shade ? s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position, turned = vec3(0., 0., 1.); bend(transformed, turned);') : s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvec3 bent = position; bend(bent, objectNormal);').replace('#include <begin_vertex>', 'vec3 transformed = bent;'); };
  m.customProgramCacheKey = () => `bend${shade}${def}`; return m;
}
/** The lamp under blue or red glass goes round. */
function beacon(m: THREE.MeshStandardMaterial, turn: THREE.IUniform<number>, red: boolean) {
  m.onBeforeCompile = s => { s.uniforms.uTurn = turn; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt; uniform float uTurn;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\nfloat pane = smoothstep(${red ? '.12, .4, diffuseColor.r - diffuseColor.b' : '.08, .3, diffuseColor.b - diffuseColor.r'}), beam = pow(.5 + .5 * cos(atan(vAt.x, vAt.z) - uTurn), 5.); totalEmissiveRadiance += pane * vec3(${red ? '1., .06, .03' : '.05, .25, 1.'}) * (.25 + 2.6 * beam);`); };
  m.customProgramCacheKey = () => `beacon${red}`;
}

const box = new THREE.Box3(), one = new THREE.Box3(), pt = new THREE.Vector3(), RAD = Math.PI / 180, clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
/** The size of the wheel in this node, in the node's own axes: its radius, and the width of its tyre from `lo` to `hi`. A hub may stand out further, but there a bike has its fork. */
export function tyre(node: THREE.Object3D) {
  node.updateMatrixWorld(true); const back = node.matrixWorld.clone().invert(), m = new THREE.Matrix4(); let r = 0, lo = Infinity, hi = -Infinity;
  for (const pass of [0, 1]) node.traverse(o => { const g = (o as THREE.Mesh).geometry; if (!g || o.userData.part) return; m.multiplyMatrices(back, o.matrixWorld); const a = g.attributes.position; for (let i = 0; i < a.count; i++) { pt.fromBufferAttribute(a, i).applyMatrix4(m); const d = Math.hypot(pt.y, pt.z); if (!pass) r = Math.max(r, d); else if (d > r * .8) { lo = Math.min(lo, pt.x); hi = Math.max(hi, pt.x); } } });
  return { r, lo, hi };
}
/** A part on its place on this vehicle, in the axes of the vehicle's model. For `wheels`, one for the wheel node `wheel`, made to its size. Undefined when its model is not here. */
export function fit(id: string, slot: Slot, item: string, wheel?: THREE.Object3D): Fitted | undefined {
  const part = parts.get(item); if (!part) return; const root = new THREE.Group(), ticks: ((m: Motion) => void)[] = [], mats: THREE.Material[] = []; root.name = `part_${item}`; root.userData.part = item;
  const put = (from: THREE.Mesh) => { const o = new THREE.Mesh(from.geometry, (from.material as THREE.MeshStandardMaterial).clone()); from.matrixWorld.decompose(o.position, o.quaternion, o.scale); o.castShadow = o.receiveShadow = true; o.userData.part = item; mats.push(o.material); root.add(o); return o; };
  if (slot === 'wheels') {
    if (!wheel) return; const { r, lo, hi } = tyre(wheel), flip = Math.sign(wheel.scale.x) || 1, left = wheel.position.x < -.05; // a wheel made as the mirror picture of another turns the right way round again
    part.meshes.forEach(put); root.position.x = (lo + hi) / 2; root.rotation.y = left ? Math.PI : 0; root.scale.set((hi - lo) * flip, r, r);
  } else {
    const place = mountOf(id, item); if (!place) return; const [x, y, z, size = 1, pitch = 0, roll = 0, yaw = 0] = place, how = SOFT[item], rolls = /car|bike/.test(kindOf(id));
    root.position.set(x, y, z); root.rotation.set(pitch * RAD, yaw * RAD, roll * RAD, 'YXZ'); root.scale.setScalar(size);
    for (const from of part.meshes) { const o = put(from);
      if (item === 'radar' && /^spin/.test(from.name)) ticks.push(({ dt, calm }) => { o.rotation.y -= dt * (calm ? .9 : 1.8); });
      else if (/^spin_y/.test(from.name)) { let at = 0; ticks.push(({ dt, v, boosting, calm }) => { at += ((calm ? 1.1 : 2 + Math.min(40, v) * (boosting ? .55 : .4)) - at) * Math.min(1, dt * 3); o.rotation.y -= at * dt; }); }
      else if (/^spin_z/.test(from.name)) ticks.push(({ dt, v, calm }) => { o.rotation.z += dt * (calm ? .5 : .9 + Math.min(40, v) * .03); });
      else if (how) ticks.push(soft(o, how, rolls && !how.up ? -y / size : -99)); if (HANGS[item]) ticks.push(hang(o, root, HANGS[item])); }
    if (item === 'siren' || item === 'beacon') { const turn = { value: 0 }; ticks.push(({ dt, calm }) => { turn.value = (turn.value + dt * (calm ? 2.2 : 4.2)) % (Math.PI * 2); }); mats.forEach(m => beacon(m as THREE.MeshStandardMaterial, turn, item === 'beacon')); }
  }
  part.worn++; return { root, tick: ticks.length ? m => ticks.forEach(t => t(m)) : undefined, free: () => { part.worn--; mats.forEach(m => m.dispose()); root.traverse(o => (o as THREE.Mesh).customDepthMaterial?.dispose()); } };
}
const DOWN = new THREE.Vector3(0, -1, 0), way = new THREE.Vector3(), turned = new THREE.Quaternion(), level = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
/** Swings a load on its rope. It hangs plumb whatever the helicopter above it does, trails behind it at speed and when it gathers any, and swings out of a bend; never so far that it would knock against belly or skids. */
function hang(o: THREE.Object3D, root: THREE.Object3D, [rate, back]: [number, number]) {
  let a = back * .1, b = 0, da = 0, db = 0, was = NaN, pull = 0, t = Math.random() * 6;
  return ({ dt, v, steer, calm }: Motion) => {
    if (dt <= 0) return; t += dt; const k = calm ? 0 : clamp(v / 32, 0, 1.2), n = Math.ceil(dt / .01), h = dt / n; pull += (clamp((was === was && !calm ? (v - was) / dt : 0) / 40, -.45, .45) - pull) * Math.min(1, dt * 8); was = v;
    const ta = back * k * k + pull + .035 * Math.sin(t * 1.3), tb = -steer * .5 * k + .03 * Math.sin(t * 1.7); // small airs move it even when it hangs still
    for (let i = 0; i < n; i++) { da += ((ta - a) * rate * rate - .5 * rate * da) * h; db += ((tb - b) * rate * rate - .5 * rate * db) * h; a = clamp(a + da * h, -1, 1); b = clamp(b + db * h, -1, 1); }
    root.getWorldQuaternion(turned); way.set(0, 0, -1).applyQuaternion(turned); level.setFromAxisAngle(UP, Math.atan2(-way.x, -way.z)); // over ground, back in the axes of the helicopter
    way.set(Math.tan(b), -1, Math.tan(a)).applyQuaternion(level).applyQuaternion(turned.invert()); const y = Math.max(.2, -way.y); way.set(clamp(way.x / y, -.55, .55), -1, clamp(way.z / y, -.7, .8)).normalize(); o.quaternion.setFromUnitVectors(DOWN, way);
  };
}
/** Lets a mesh hang, stream and swing. `floor`: where the ground is, in its own measure. */
function soft(o: THREE.Mesh, how: Soft, floor: number) {
  o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox!, long = how.up ? b.max.y : how.down ? -b.min.y : b.max.z, thick = how.up || how.down ? 0 : Math.max(.005, -b.min.y), wave = (how.waves ?? 1) * Math.PI * 2, bends = long * (how.bends ?? 1);
  const own = { uArc: { value: new THREE.Vector4(how.rest[0], how.rest[1], 0, floor) }, uWave: { value: new THREE.Vector4(0, 0, how.flap ? wave / b.max.z : wave, 0) }, uLong: { value: new THREE.Vector3(how.flap ? b.max.z : bends, bends, thick) } };
  o.material = bending(o.material as THREE.MeshStandardMaterial, how, own); o.customDepthMaterial = bending(new THREE.MeshDepthMaterial(), how, own, true); o.frustumCulled = false;
  // A rope runs down to the ground and lies flat there; one that is too short, or has no ground, just hangs.
  const rest: Pair = how.rope && floor > -9 ? (a => [a, -a] as Pair)(clamp(2 * (-floor - thick) / long, .1, 1.1)) : how.rest, arc = own.uArc.value, w = own.uWave.value; arc.x = rest[0]; arc.y = rest[1]; w.w = Math.random() * 6; let aim = 0, fast = 0, turn = 0;
  return ({ dt, v, steer, calm }: Motion) => {
    if (dt <= 0) return; const go = calm ? 0 : clamp(v / 32, 0, 1.15), ease = 1 - Math.exp(-3.5 * dt); aim += (go - aim) * ease;
    const n = Math.ceil(dt / .01), h = dt / n, to = (how.down ? steer : -steer) * how.side * (.25 + .75 * Math.min(1, go)); for (let i = 0; i < n; i++) { fast += ((to - turn) * 70 - 6 * fast) * h; turn += fast * h; } // swings past, and back once
    const k = Math.min(1, aim); arc.x = rest[0] + (how.run[0] - rest[0]) * k; arc.y = rest[1] + (how.run[1] - rest[1]) * k; arc.z = clamp(turn, -1, 1);
    w.x = (how.sway ?? 0) * (how.flap ? .3 + .7 * k : .12 + .88 * k); w.y = (how.hop ?? 0) * (.08 + .92 * k); w.w += dt * (calm ? 1.3 : 2 + 11 * aim);
  };
}
/** How big a part is on this vehicle, standing still, in the axes of the model; for tests. */
export const sizeOf = (f: Fitted) => { box.makeEmpty(); f.root.updateMatrixWorld(true); f.root.traverse(o => { const g = (o as THREE.Mesh).geometry; if (!g) return; g.computeBoundingBox(); box.union(one.copy(g.boundingBox!).applyMatrix4(o.matrixWorld)); }); return box.clone(); };
