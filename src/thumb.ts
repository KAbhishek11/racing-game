import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { type Look, fetchLook, lookOf } from './custom';
import { type Spec, flies, spec } from './specs';
import { read, store } from './store';
import { Model, ahead, here, need } from './vehicles';

const shots = new Map<string, HTMLImageElement>(), W = 320, H = 200, YAW = 2.18;
/** A small picture of a vehicle, made beforehand with `npm run thumbs`, so that nobody has to load thirty models to choose one. One the player has changed is shown as it looks now; the element takes on its new picture by itself. */
export function thumb(s: Spec) {
  let i = shots.get(s.id); const src = source(s); if (i) { if (i.dataset.src !== src) show(i, src); return i; }
  shots.set(s.id, i = new Image(W, H)); i.className = 'thumb'; i.alt = ''; i.decoding = 'async'; i.draggable = false; i.dataset.of = s.id; i.onerror = () => shots.delete(s.id); // asked for again next time
  show(i, src); return i;
}
/** The same for a page written as text: a vehicle as the player has made it, or as it left the box. It takes on a new picture by itself as well. */
export function picture(s: Spec, own: boolean) {
  return `<img class="thumb"${own ? ` data-of="${s.id}"` : ''} src="${own ? source(s) : boxed(s)}" width="${W}" height="${H}" alt="" decoding="async" draggable="false">`;
}
/** What stands in for a vehicle until its model is here: a small picture, and the same one large. What flies looks the other way there than in the row, so it has a small one of its own (fetched on the first page already, see `standBy`); the others use the one of the row. One the player has changed has only the one of the row. */
export const standIns = (s: Spec): [small: string, large?: string] => { const own = source(s); return own === boxed(s) ? [flies(s.kind) ? tiny(s) : own, `${import.meta.env.BASE_URL}stands/${s.id}.webp`] : [own]; };
const tiny = (s: Spec) => `${import.meta.env.BASE_URL}stands/small/${s.id}.webp`, ready = new Map<string, HTMLImageElement>();
/** Fetches the small pictures of those that fly ahead, a few KB each, so that they are there when one is chosen. */
export function standBy(list: Spec[]) { for (const s of list) if (flies(s.kind) && !ready.has(s.id)) { const i = new Image(); i.fetchPriority = 'high'; i.onerror = () => ready.delete(s.id); i.src = tiny(s); ready.set(s.id, i); } }
const boxed = (s: Spec) => `${import.meta.env.BASE_URL}thumbs/${s.id}.webp`;
const show = (i: HTMLImageElement, src: string) => { i.dataset.src = src; i.src = src; };

// ---------------------------------------------------------------- as the player has made it
/** A picture of a vehicle in its own paint and parts, taken here in the game, and which look it shows. */
type Shot = [look: string, url: string];
/** Letters all of them together may take in the browser's memory, which has room for a few million; the ones not taken for longest go first. */
const ROOM = 700_000, MARK = '3', /** How much smaller parts may make the vehicle; what still finds no room, a long banner say, runs out of the picture. */ SPARE = 1.15, /** What hangs under a helicopter shall be seen whole. */ LOADED = 1.5;
let own: Map<string, Shot> | undefined; const wanting = new Set<string>(), failed = new Set<string>();
const mine = () => own ??= new Map(Object.entries(read<Record<string, Shot> | null>('pics', {}) ?? {}).filter(([id, s]) => spec(id) && Array.isArray(s) && typeof s[0] === 'string' && String(s[1]).startsWith('data:image/')));
const named = (l: Look) => Object.entries(l).sort().map(e => e.join('=')).join(';');
/** The address of its picture. While the one of a new look is still to be taken, the last one serves, or the one from the box. */
function source(s: Spec) {
  const look = named(lookOf(s)), stock = boxed(s); if (!look) { wanting.delete(s.id); return stock; }
  const p = mine().get(s.id); if (p?.[0] === MARK + look) wanting.delete(s.id); else if (!failed.has(s.id + look)) wanting.add(s.id); return p?.[1] ?? stock;
}
/** The look of a vehicle has been changed: its picture has to be taken again. */
export const stale = (s: Spec) => void source(s);
/** The pictures worth keeping, newest last, within the room there is. */
export function fitting(all: [string, Shot][], room = ROOM) { let n = 0; const out: [string, Shot][] = []; for (const e of [...all].reverse()) { n += e[1][1].length + 60; if (n > room) break; out.unshift(e); } return out; }
let busy = false, rest = 0;
/**
 * Takes the pictures that are wanted, one after the other and each in small steps between frames, so that nothing on the page waits. Called with every frame of a menu, and of a race whose results are up.
 * Vehicles that are here already come first; for the others the model is fetched once it has been quiet for a while.
 */
export function develop(r: THREE.WebGLRenderer) {
  if (busy || !wanting.size) { rest = 0; return; } rest++; if (rest < 20) return; const ids = [...wanting], id = ids.find(here) ?? (rest > 150 ? ids[0] : undefined); if (!id) return;
  busy = true; const s = spec(id), look = lookOf(s), name = named(look);
  void (async () => {
    await Promise.all([ahead(id), fetchLook(id, look)]); const url = await photograph(r, id, look, () => new Promise(f => requestAnimationFrame(() => f())));
    if (named(lookOf(s)) !== name) return; const all = mine(); all.delete(id); all.set(id, [MARK + name, url]); wanting.delete(id); store.set('pics', JSON.stringify(Object.fromEntries(fitting([...all]))));
    for (const i of [shots.get(id), ...document.querySelectorAll<HTMLImageElement>(`img[data-of="${id}"]`)]) if (i) show(i, url);
  })().catch(e => { console.warn('No picture of', id, e); failed.add(id + name); wanting.delete(id); }).finally(() => { busy = false; rest = 0; });
}

/** A small photo studio: soft reflections from all round, a warm lamp and one from behind. */
function studio(r: THREE.WebGLRenderer) {
  const s = new THREE.Scene(), g = new THREE.PMREMGenerator(r), room = new RoomEnvironment(), key = new THREE.DirectionalLight('#fff3df', 3.1), rim = new THREE.DirectionalLight('#ffd9a8', 3);
  s.environment = g.fromScene(room, .03).texture; s.environmentIntensity = .8; room.dispose(); g.dispose(); key.position.set(-5, 9, 6); rim.position.set(7, 5, -7); s.add(key, rim); return s;
}
let scene: THREE.Scene | undefined;
/** Takes such a picture, at twice the size and then made smaller, of a vehicle that is here. `pause` is called between the steps, for a page that has to go on moving meanwhile. */
async function photograph(r: THREE.WebGLRenderer, id: string, look: Look = {}, pause = async () => {}, /** Times the usual size. */ k = 1, /** Which way it faces. */ yaw = YAW) {
  if (!here(id)) throw new Error(id + ' is not here'); if (!scene) { scene = studio(r); await pause(); } const w = W * 2 * k, h = H * 2 * k;
  const to = new THREE.WebGLRenderTarget(w, h, { samples: 4, colorSpace: THREE.SRGBColorSpace }), m = new Model(id, spec(id).color, look), plain = new Model(id, spec(id).color), box = new THREE.Box3().setFromObject(plain.root), far = box.getSize(new THREE.Vector3());
  const pivot = new THREE.Group().add(plain.root); plain.root.position.copy(box.getCenter(new THREE.Vector3())).negate(); m.root.position.copy(plain.root.position); pivot.rotation.y = yaw; pivot.scale.setScalar(1 / Math.hypot(far.x * .62, far.z * .8) * 2.35);
  const c = new THREE.PerspectiveCamera(20, w / h, .1, 50); c.position.set(0, 2.1, 5); c.lookAt(0, 0, 0);
  c.updateMatrixWorld(); const q = new THREE.Vector3(), up = new THREE.Vector3().setFromMatrixColumn(c.matrixWorld, 1), was = r.getRenderTarget();
  const tall = Math.tan(10 * Math.PI / 180) * c.position.length(), move = (x: number, y: number) => { pivot.position.x += x * tall * w / h; pivot.position.addScaledVector(up, y * tall); };
  const edges = (o: THREE.Object3D) => { const lo = [9, 9], hi = [-9, -9]; pivot.updateMatrixWorld(true); o.traverseVisible(o => { const p = (o as THREE.Mesh).geometry?.attributes.position; if (p) for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p as THREE.BufferAttribute, i).applyMatrix4(o.matrixWorld).project(c); lo[0] = Math.min(lo[0], q.x); hi[0] = Math.max(hi[0], q.x); lo[1] = Math.min(lo[1], q.y); hi[1] = Math.max(hi[1], q.y); } }); return { lo, hi, wide: Math.max(hi[0] - lo[0], hi[1] - lo[1]) }; };
  try {
    for (let n = 0; n < 3; n++) { await pause(); const { lo, hi, wide } = edges(plain.root); move(-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2); pivot.scale.multiplyScalar(Math.min(1.12, 1.88 / wide)); } // the vehicle itself touches no edge and sits in the middle
    await pause(); pivot.add(m.root); let over = 1; const spare = spec(id).kind === 'copter' && look.top ? LOADED : SPARE, fit = { ...look }, odd = (['top', 'tail'] as const).filter(k => look[k]);
    for (const k of odd) { m.wear({ ...look, top: undefined, tail: undefined, [k]: look[k] }); if (edges(m.root).wide / 1.88 > spare) delete fit[k]; await pause(); } // one that finds no room even so shall not cost any
    if (odd.length) { m.wear(fit); over = edges(m.root).wide / 1.88; }
    if (over > 1) { pivot.scale.divideScalar(Math.min(spare, over)); await pause(); const a = edges(plain.root), b = edges(m.root), by = [0, 1].map(k => Math.max(-.94 - a.lo[k], Math.min(.94 - a.hi[k], -(b.lo[k] + b.hi[k]) / 2))); move(by[0], by[1]); } // aside for the parts, as far as the vehicle stays in
    m.wear(look); plain.root.removeFromParent();
    await pause(); r.setRenderTarget(to); const shaders = r.compileAsync(pivot, c, scene); r.setRenderTarget(was); await shaders; await pause(); // the lamps here are not those of the room, so the paint needs shaders of its own
    scene.add(pivot); r.setRenderTarget(to); r.setClearColor(0, 0); r.clear(); r.render(scene, c); r.setRenderTarget(was); pivot.removeFromParent();
    const px = new Uint8Array(w * h * 4); await r.readRenderTargetPixelsAsync(to, 0, 0, w, h, px); await pause();
    const [big, small] = [2, 1].map(n => { const e = document.createElement('canvas'); e.width = W * n * k; e.height = H * n * k; return e; }), g = big.getContext('2d')!, im = g.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = ((h - 1 - y) * w + x) * 4, j = (y * w + x) * 4, k = px[i + 3] / 255; for (let n = 0; n < 3; n++) im.data[j + n] = k ? px[i + n] / k : 0; im.data[j + 3] = px[i + 3]; }
    g.putImageData(im, 0, 0); const s = small.getContext('2d')!; s.imageSmoothingQuality = 'high'; s.drawImage(big, 0, 0, small.width, small.height); await pause(); return small.toDataURL('image/webp', .86);
  } finally { pivot.removeFromParent(); m.dispose(); plain.dispose(); to.dispose(); }
}
if (import.meta.env.DEV) Object.assign(window, { __photograph: async (r: THREE.WebGLRenderer, id: string, k?: number) => { await need(id); return photograph(r, id, undefined, undefined, k, k && k !== 1 && flies(spec(id).kind) ? -YAW : YAW); } }); // what flies looks to the right in the garage // for tools/thumbs.mjs
