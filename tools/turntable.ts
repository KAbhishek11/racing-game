// Looks at vehicles from all sides, as the game draws them. Only for the eye while modelling; not part of the finished game. With the dev server running:
//   node tools/screen.mjs out.jpg "screen=street&q=2" 1800 1000 "js:import('/tools/turntable.ts').then(t => t.show(['bumble'], 'fast'))" wait:500
// looks: what each wears, as in the address of the game: show(['bumble'], 'idle', ['front'], 3, false, ['body=gold;top=duck']). One look for several vehicles: it goes round.
// how: rest (as it stands), idle (as in the garage), fast, turn (fast in a bend to the right), boost, ghost (half faded, as the pace ghost). views: any of the names below.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { type Look, fetchLook } from '../src/custom';
import { spec } from '../src/specs';
import { Model, need, setVehicleQuality } from '../src/vehicles';

const VIEWS: Record<string, [x: number, y: number, z: number, fov?: number]> = { front: [3.2, 1.7, -5.2], side: [7.4, .7, .5], back: [0, 2.1, 6.2], above: [.01, 7.6, 1.6], left: [-3.6, 1.3, -4.6], rear: [-3.4, 2.4, 5], nose: [.9, .9, -3.2], chase: [0, 2.5, 6.6, 62] };
/** Without perspective, on squared paper: a square is .5, red is x = 0 or z = 0, blue is the ground. */
const PLANS: Record<string, [x: number, y: number, z: number]> = { plan_side: [1, 0, 0], plan_top: [0, 1, 0], plan_back: [0, 0, 1] };
function paper(s: THREE.Scene, v: string, a: number) {
  const d = new THREE.Vector3(...PLANS[v]), c = new THREE.OrthographicCamera(-2 * a, 2 * a, 2, -2, 0, 100), at = v === 'plan_top' ? new THREE.Vector3(0, 0, .1) : new THREE.Vector3(0, .9, v === 'plan_side' ? .1 : 0); c.position.copy(at).addScaledVector(d, 50); if (v === 'plan_top') c.up.set(0, 0, -1); c.lookAt(at);
  const g = new THREE.GridHelper(12, 24, '#d02020', '#6b757e'); if (v === 'plan_side') g.rotation.z = Math.PI / 2; if (v === 'plan_back') g.rotation.x = Math.PI / 2; g.position.copy(d).multiplyScalar(-8); const l = new THREE.GridHelper(12, 1, '#2040ff', '#2040ff'); l.position.copy(g.position); l.scale.setScalar(1e-9); if (v !== 'plan_top') { l.scale.set(1, 1, 1); l.position.y = 0; l.scale[v === 'plan_side' ? 'x' : 'z'] = 1e-4; } s.add(g, l); return { c, off: () => s.remove(g, l) };
}
export async function show(ids: string[], how = 'rest', views = ['front', 'side', 'back', 'above', 'left', 'rear'], cols = 3, floor = false, looks: (string | Look)[] = []) {
  const worn = ids.map((_, i) => { const l = looks[i % looks.length] ?? {}; return typeof l === 'string' ? Object.fromEntries(l.split(';').filter(Boolean).map(p => p.split('='))) as Look : l; });
  await Promise.all([need(...ids), ...ids.map((id, i) => fetchLook(id, worn[i]))]); setVehicleQuality(2); const W = innerWidth, H = innerHeight, r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(W, H); r.domElement.style.cssText = 'position:fixed;inset:0;z-index:2147483647'; document.documentElement.append(r.domElement);
  r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true; r.setScissorTest(true); r.info.autoReset = false;
  const s = new THREE.Scene(); s.background = new THREE.Color('#8f9aa3'); s.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), .03).texture; s.environmentIntensity = .75;
  const sun = new THREE.DirectionalLight('#fff0dc', 3); sun.position.set(-4, 8, -3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3 }); sun.shadow.normalBias = .02; const rim = new THREE.DirectionalLight('#ffe0b8', 1.6); rim.position.set(5, 4, 7); s.add(sun, rim);
  if (floor) { const f = new THREE.Mesh(new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#a59c8e', roughness: .8 })); f.position.y = -.46; f.receiveShadow = true; s.add(f); }
  const n = ids.length * views.length, rows = Math.ceil(n / cols), w = W / cols, h = H / rows, out: string[] = []; let k = 0;
  for (const [i, id] of ids.entries()) { const m = new Model(id, spec(id).color, worn[i]); s.add(m.root); m.calm = how === 'idle'; if (how !== 'rest') for (let i = 0; i < 200; i++) m.tick(1 / 60, how === 'idle' ? 0 : 40, how === 'turn' ? 1 : 0, how === 'boost'); if (how === 'ghost') { m.fades(); m.fade(.45); } r.info.reset();
    for (const v of views) { const plan = PLANS[v] && paper(s, v, w / h), [x, y, z, fov] = VIEWS[v] ?? [0, 0, 1], c = plan ? plan.c : new THREE.PerspectiveCamera(fov ?? 34, w / h, .1, 100); if (!plan) { c.position.set(x, y + .3, z); c.lookAt(0, .3, v === 'side' || v === 'above' ? .5 : .25); } const at = [k % cols * w, H - (Math.floor(k / cols) + 1) * h, w, h] as const; r.setViewport(...at); r.setScissor(...at); r.render(s, c); plan && plan.off(); k++; }
    const b = new THREE.Box3().setFromObject(m.root, true); out.push(`${id}: ${b.min.toArray().map(q => q.toFixed(2))} to ${b.max.toArray().map(q => q.toFixed(2))}, ${r.info.render.calls / views.length | 0} calls, ${r.info.render.triangles / views.length | 0} triangles with shadows`); s.remove(m.root); }
  return out.join('\n');
}
