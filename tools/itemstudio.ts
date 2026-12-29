// The photo studio of tools/itemthumbs.mjs: one paint in the lid of a tin, or one part, in the same light as the small pictures of the vehicles (src/thumb.ts). Not part of the finished game.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { item } from '../src/custom/catalog';
import { dab } from '../src/custom/skin';

const SIZE = 160, OVER = 4;
/** How each part is turned to the lens in degrees, round the upright axis, how far one looks down on it, and how much it is rolled in the picture. Long things that trail behind lie across. */
const VIEW: Record<string, [yaw: number, down: number, roll?: number]> = { top: [150, 16], tail: [150, 14], wheels: [-124, 12] };
const LONG: [number, number, number] = [136, 20, 62], ALSO: Record<string, [yaw: number, down: number, roll?: number]> = { buttons: [-101, 6], bow: [150, 44], windkey: [118, 64, 20], streamers: LONG, cans: LONG, foxtail: LONG, bottlerocket: LONG, ribbon: LONG, paperchain: LONG, buttonstring: LONG, crane: [140, 24], paperclip: [120, 48, 20],
  mohawk: [122, 14], ears: [168, 10], spikes: [112, 14], horns: [150, 10], saddlebags: [140, 24], spoiler: [58, 18], scoop: [160, 26], spare: [24, 10], pipes: [76, 16], teddy: [18, 8], fin: [118, 12], aerial: [118, 12, -12], radar: [160, 10], searchlight: [150, -8], bucket: [150, 16], ladder: [150, 6, 24], crate: [150, 18], magnet: [168, 6], banner: [112, 14, 22], windsock: LONG, kitetail: [48, 20, 40] };
/** Only the upper part of what stands on a long stick, or with a minus the lower part of what hangs on a rope; the rest runs out of the picture. */ const TOP: Record<string, number> = { flag: .5, bucket: -.66, crate: -.66, magnet: -.66 };
/** Bare metal shows only what is round it, so it stands in a tent of white cloth with bright lamps and a few dark strips, as a jeweller's photographer has it. The numbers are how bright. */ const SHINY: Record<string, number> = { crown: 1.25, windkey: 1.15, goldspokes: 1.25, cans: .9, pipes: 1.5, scoop: 1.15, spoiler: 2.6 };
/** Black things also get a strong lamp from behind, which draws their edges on the dark tile. */ const EDGE: Record<string, number> = { spoiler: 5, pipes: 5, scoop: 4 };
let r: THREE.WebGLRenderer, env: THREE.Texture, tent: THREE.Texture;
function cloth() {
  const s = new THREE.Scene(), put = (g: THREE.BufferGeometry, v: number, at?: [number, number, number]) => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(v, v * .97, v * .91), side: THREE.DoubleSide })); if (at) { m.position.set(...at); m.lookAt(0, 0, 0); } s.add(m); };
  put(new THREE.SphereGeometry(20, 32, 16), .42); put(new THREE.PlaneGeometry(12, 8), 9, [-7, 9, 8]); put(new THREE.PlaneGeometry(5, 14), 7, [11, 3, 7]); put(new THREE.PlaneGeometry(14, 6), 5, [0, 12, -6]);
  for (const x of [-2, 5, -12]) put(new THREE.PlaneGeometry(1.6, 16), .06, [x, 0, 13]); put(new THREE.CircleGeometry(9, 32), .12, [0, -9, 0]); return s;
}
function lid() {
  const p = (...c: [number, number][]) => c.map(([x, y]) => new THREE.Vector2(x, y)), g = new THREE.LatheGeometry(p([0, -.03], [.5, -.03], [.545, .0], [.555, .1], [.575, .135], [.61, .14], [.635, .11], [.64, -.06], [.6, -.09], [0, -.09]), 96);
  return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#c9cbd0', metalness: 1, roughness: .26, side: THREE.DoubleSide }));
}
const part = async (id: string) => (await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`/custom/parts/${id}.glb?${Date.now()}`)).scene;
export async function take(id: string) {
  const i = item(id)!, w = SIZE * OVER; if (!r) { r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setSize(w, w, false); r.toneMapping = THREE.NeutralToneMapping; const g = new THREE.PMREMGenerator(r); env = g.fromScene(new RoomEnvironment(), .03).texture; tent = g.fromScene(cloth(), .02).texture; }
  const s = new THREE.Scene(), key = new THREE.DirectionalLight('#fff3df', 3.1), rim = new THREE.DirectionalLight('#ffd9a8', 2.4); s.environment = env; s.environmentIntensity = .8; key.position.set(-5, 9, 6); rim.position.set(7, 5, -7); s.add(key, rim);
  const hold = new THREE.Group(); s.add(hold); let free = () => {}, view: [number, number, number?];
  if (i.sort === 'paint') { const d = dab(id); free = d.free; d.mesh.scale.set(1.13, 1, 1.13); hold.add(lid(), d.mesh); view = [0, 60]; key.intensity = 1.5; rim.intensity = 1; s.environmentIntensity = .62;
    if (i.finish === 'candy') { key.intensity = 2.4; s.environmentIntensity = .34; } /* deep, with sharp lights */ if (i.finish === 'glow') { key.intensity = 1.5; rim.intensity = .5; s.environmentIntensity = .5; for (let k = 0; k < 24; k++) { const a = k * Math.PI / 12, lamp = new THREE.PointLight(i.color, .042, 0, 2); lamp.position.set(Math.cos(a) * .66, .24, Math.sin(a) * .66); hold.add(lamp); } } /* half dark: the pale plastic is seen, and its own light gathers along the edge */ } else { hold.add(await part(id)); if (SHINY[id]) s.environment = tent; hold.traverse(o => { const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (m) m.aoMap = null; }); /* as src/custom/parts.ts does: its red channel is no shade */ s.environmentIntensity = SHINY[id] ?? .6; key.intensity = 2.6; const fill = new THREE.DirectionalLight('#fff', 1.5); fill.position.set(3, 2, 8); s.add(fill); if (EDGE[id]) { const back = new THREE.DirectionalLight('#fff', EDGE[id]); back.position.set(-2, 7, -8); s.add(back); } view = ALSO[id] ?? VIEW[i.slots[0]]; }
  const c = new THREE.PerspectiveCamera(18, 1, .1, 200), down = view[1] * Math.PI / 180, dir = new THREE.Vector3(0, Math.sin(down), Math.cos(down));
  hold.rotation.y = view[0] * Math.PI / 180;
  // the lens goes as near as it can with everything in the picture
  const box = new THREE.Box3().setFromObject(hold, true), mid = box.getCenter(new THREE.Vector3()), q = new THREE.Vector3(), far = box.getSize(new THREE.Vector3()).length(); let d = far * 3;
  for (let n = 0; n < 5; n++) {
    c.position.copy(mid).addScaledVector(dir, d); c.up.set(0, 1, 0); c.lookAt(mid); if (view[2]) c.rotateZ(view[2] * Math.PI / 180); c.updateMatrixWorld(); const lo = [9, 9], hi = [-9, -9], tall = box.max.y - box.min.y, floor = TOP[id] > 0 ? box.max.y - tall * TOP[id] : -Infinity, roof = TOP[id] < 0 ? box.min.y - tall * TOP[id] : Infinity;
    s.updateMatrixWorld(true); hold.traverse(o => { const p = (o as THREE.Mesh).geometry?.attributes.position; if (p) for (let k = 0; k < p.count; k++) { q.fromBufferAttribute(p as THREE.BufferAttribute, k).applyMatrix4(o.matrixWorld); if (q.y < floor || q.y > roof) continue; q.project(c); lo[0] = Math.min(lo[0], q.x); hi[0] = Math.max(hi[0], q.x); lo[1] = Math.min(lo[1], q.y); hi[1] = Math.max(hi[1], q.y); } });
    const half = Math.tan(9 * Math.PI / 180) * d, x = new THREE.Vector3().setFromMatrixColumn(c.matrixWorld, 0), y = new THREE.Vector3().setFromMatrixColumn(c.matrixWorld, 1); mid.addScaledVector(x, (lo[0] + hi[0]) / 2 * half).addScaledVector(y, (lo[1] + hi[1]) / 2 * half); d *= Math.max(hi[0] - lo[0], hi[1] - lo[1]) / (i.finish === 'glow' ? 1.7 : 1.94);
  }
  r.setClearColor(0, 0); r.render(s, c); free(); let from: CanvasImageSource = r.domElement;
  for (let k = w / 2; k >= SIZE; k /= 2) { const e = document.createElement('canvas'); e.width = e.height = k; const g = e.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(from, 0, 0, k, k); from = e; }
  if (i.finish === 'glow') { const g = (from as HTMLCanvasElement).getContext('2d')!, h = SIZE / 2, l = g.createRadialGradient(h, h, h * .55, h, h, h); l.addColorStop(0, i.color + 'ff'); l.addColorStop(.45, i.color + '70'); l.addColorStop(1, i.color + '00'); g.globalCompositeOperation = 'destination-over'; g.fillStyle = l; g.fillRect(0, 0, SIZE, SIZE); } // its light on what is round it
  return (from as HTMLCanvasElement).toDataURL('image/webp', .88);
}

// ---------------------------------------------------------------- empty places
/** What is pressed into the plastic of an empty place: the most typical part of that kind and place, seen from where its outline says most. */
const MOULDS: Record<string, [part: string, yaw: number, down: number, roll?: number, /** The share of its height that counts, from below: the rope may run out of the picture. */ keep?: number]> = {
  car_top: ['lamps', 180, 6], car_tail: ['spoiler', 200, 16], wheels: ['goldspokes', -90, 0], bike_top: ['ears', 180, 8], bike_tail: ['saddlebags', 40, 14], plane_top: ['fin', 90, 0], plane_tail: ['banner', 90, 0, -14],
  copter_top: ['bucket', 0, 8, 0, .72], copter_tail: ['windsock', 136, 20, 62], paper_top: ['paperclip', 90, 90, 30], paper_tail: ['paperchain', 90, 0, -30], nightowl_top: ['duck', 130, 8],
};
const BIG = SIZE * OVER;
/** Three quick passes of a box are as good as a soft lens. */
function soften(a: Float32Array, r: number) {
  const n = BIG, w = 2 * r + 1; let from = a;
  for (let pass = 0; pass < 6; pass++) { const to = new Float32Array(a.length), [step, line] = pass % 2 ? [n, 1] : [1, n]; for (let l = 0; l < n; l++) { const at = (k: number) => from[l * line + Math.min(n - 1, Math.max(0, k)) * step]; let sum = 0; for (let k = -r; k <= r; k++) sum += at(k); for (let k = 0; k < n; k++) { to[l * line + k * step] = sum / w; sum += at(k + r + 1) - at(k - r); } } from = to; }
  return from;
}
/** Light from above and a little from the left on a surface of this height, in pixels: 1 is what a flat one gets. `deep`: how dark it is down in a hollow. */
function lit(h: Float32Array, deep: number, gloss: number) {
  const n = BIG, out = new Float32Array(h.length), shine = new Float32Array(h.length), wide = soften(h, 26), [lx, ly, lz] = [-.34, .66, .67], [hx, hy, hz] = [-.2, .38, .9];
  for (let y = 1; y < n - 1; y++) for (let x = 1; x < n - 1; x++) {
    const i = y * n + x, dx = (h[i + 1] - h[i - 1]) / 2, dy = (h[i - n] - h[i + n]) / 2, l = Math.hypot(dx, dy, 1); let v = (-dx * lx - dy * ly + lz) / l / lz, block = 0; // y runs down the picture, the light comes from the top
    for (let k = 3; k < 40; k += 4) { const u = y - k, s = x - (k >> 1); if (u < 0 || s < 0) break; block = Math.max(block, h[u * n + s] - h[i] - k * .95); } // the wall towards the lamp throws a shadow
    v = Math.max(0, v) * (1 - Math.min(.5, block * .05)) * (1 - deep * Math.min(1, Math.max(0, wide[i] - h[i]) / 16)); out[i] = v; shine[i] = Math.max(0, (-dx * hx - dy * hy + hz) / l) ** 60 * gloss * (block > 2 ? .2 : 1);
  } return { out, shine };
}
const flat = 60; // half the size of what the straight-on lens sees is worked out from the part
async function press(name: string) {
  const [id, yaw, down, roll = 0, keep = 1] = MOULDS[name], s = new THREE.Scene(), hold = new THREE.Group().add(await part(id)); s.add(hold); hold.rotation.y = yaw * Math.PI / 180; hold.updateMatrixWorld(true);
  const c = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, flat), a = down * Math.PI / 180, q = new THREE.Vector3(); c.position.set(0, Math.sin(a), Math.cos(a)).multiplyScalar(flat / 2); c.up.set(0, 1, down > 80 ? -1 : 0); c.lookAt(0, 0, 0); c.rotateZ(roll * Math.PI / 180); c.updateMatrixWorld();
  const lo = [9, 9, 9], hi = [-9, -9, -9]; hold.traverse(o => { const p = (o as THREE.Mesh).geometry?.attributes.position; if (p) for (let k = 0; k < p.count; k++) { q.fromBufferAttribute(p as THREE.BufferAttribute, k).applyMatrix4(o.matrixWorld).applyMatrix4(c.matrixWorldInverse); [q.x, q.y, q.z + flat / 2].forEach((v, i) => { lo[i] = Math.min(lo[i], v); hi[i] = Math.max(hi[i], v); }); } });
  hi[1] = lo[1] + (hi[1] - lo[1]) * keep; const half = Math.max(hi[0] - lo[0], hi[1] - lo[1]) / 2 / .84, mx = (lo[0] + hi[0]) / 2, my = (lo[1] + hi[1]) / 2; Object.assign(c, { left: mx - half, right: mx + half, bottom: my - half, top: my + half }); c.updateProjectionMatrix();
  const to = new THREE.WebGLRenderTarget(BIG, BIG, { type: THREE.FloatType }), near = lo[2] - flat / 2, thick = hi[2] - lo[2]; // how far each point stands towards the lens, 0 to 1
  s.overrideMaterial = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { at: { value: new THREE.Vector2(near, thick) } }, vertexShader: 'varying float z; void main() { vec4 p = modelViewMatrix * vec4(position, 1.); z = p.z; gl_Position = projectionMatrix * p; }', fragmentShader: 'uniform vec2 at; varying float z; void main() { gl_FragColor = vec4((z - at.x) / at.y, 0., 0., 1.); }' });
  r.setRenderTarget(to); r.setClearColor(0, 0); r.clear(); r.render(s, c); const px = new Float32Array(BIG * BIG * 4); r.readRenderTargetPixels(to, 0, 0, BIG, BIG, px); r.setRenderTarget(null); to.dispose();
  const h = new Float32Array(BIG * BIG), in_ = new Float32Array(BIG * BIG), up_ = new Float32Array(BIG * BIG); for (let y = 0; y < BIG; y++) for (let x = 0; x < BIG; x++) { const i = ((BIG - 1 - y) * BIG + x) * 4, j = y * BIG + x; in_[j] = px[i + 3] ? 1 : 0; up_[j] = px[i] * in_[j]; }
  const some = soften(in_, 22), mean = soften(up_, 22); for (let j = 0; j < h.length; j++) if (in_[j]) h[j] = -(24 + 30 * up_[j] + Math.max(-20, Math.min(20, (up_[j] - mean[j] / Math.max(.05, some[j])) * 150))); // small things on it stand out more than they do
  const { out, shine } = lit(soften(h, 5), .5, .9), floor = soften(h, 4), edge = soften(in_, 3), e = document.createElement('canvas'); e.width = e.height = BIG; const g = e.getContext('2d')!, im = g.createImageData(BIG, BIG);
  for (let i = 0; i < out.length; i++) { const v = (out[i] || 1) * (1 - .2 * Math.min(1, -floor[i] / 24)), dark = Math.max(0, 1 - v), lip = Math.max(0, (edge[i - LIP] ?? 0) - edge[i]) * 1.25, light = Math.max(0, (out[i] || 1) - 1.04) * 1.5 + Math.max(0, shine[i] - SHEEN) + lip, j = i * 4, up = light > dark; im.data.set(up ? [236, 220, 255, Math.min(.92, light) * 255] : [18, 8, 26, Math.min(.9, dark) * 255], j); } // only shade and light, so that it is of the same plastic as the tray under it
  g.putImageData(im, 0, 0); return e;
}
/** The lower rim of a hollow catches the light, this many pixels wide: at 44 pixels it is what gives the shape away. */ const LIP = 12 * BIG + 5;
/** What a flat surface shines at. */ const SHEEN = .9 ** 60;
/** The waxed paper that is left when the stickers are gone: their cut outlines, smoother and cooler than the sheet round them, and a corner that has come up. */
const SHEETS: Record<string, [sticker: string, x: number, y: number, size: number, turn: number][]> = { side: [['star', .41, .42, .7, -8], ['bolt', .93, .16, .4, 14], ['n1', .1, .95, .36, 0]], deck: [['n1', .52, .45, .66, 0], ['stripes', .14, .95, .5, -18], ['star', .95, .06, .32, 12], ['star', .06, .08, .3, -8]] };
async function sheet(name: string) {
  const canvas = () => { const e = document.createElement('canvas'); e.width = e.height = BIG; return e; }, m = canvas(), g = m.getContext('2d')!;
  for (const [id, x, y, size, turn] of SHEETS[name]) { const i = new Image(); i.src = `/custom/stickers/${id}.webp`; await i.decode(); g.save(); g.translate(x * BIG, y * BIG); g.rotate(turn * Math.PI / 180); g.drawImage(i, -size * BIG / 2, -size * BIG / 2, size * BIG, size * BIG); g.restore(); }
  const a = g.getImageData(0, 0, BIG, BIG).data, h = new Float32Array(BIG * BIG); for (let i = 0; i < h.length; i++) h[i] = a[i * 4 + 3] > 110 ? -7 : 0; const cut = soften(h, 1), { out } = lit(cut, .55, 0), e = canvas(), c = e.getContext('2d')!, im = c.createImageData(BIG, BIG);
  for (let y = 0; y < BIG; y++) for (let x = 0; x < BIG; x++) { const i = y * BIG + x, k = -cut[i] / 7, v = out[i] || 1, u = (x + y * .55) / BIG, gleam = .16 * Math.exp(-(((u - .62) / .1) ** 2)) + .1 * Math.exp(-(((u - .86) / .035) ** 2)); im.data.set([[241, 201], [234, 212], [217, 214]].map(([p, w]) => Math.min(255, (p + (w - p) * k) * v + 255 * gleam * k)).concat(255), i * 4); }
  c.putImageData(im, 0, 0);
  // the corner at the bottom right: gone from where it lay, and rolled back over the sheet
  const f = BIG * .3, z = BIG; c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.moveTo(z, z - f); c.lineTo(z - f, z); c.lineTo(z, z); c.fill(); c.globalCompositeOperation = 'source-atop'; c.save(); c.shadowColor = '#3a2a18b0'; c.shadowBlur = 34; c.shadowOffsetX = -7; c.shadowOffsetY = -3; c.fillStyle = '#cfc4aa'; const flap = () => { c.beginPath(); c.moveTo(z, z - f); c.quadraticCurveTo(z - f * .62, z - f * .98, z - f * .86, z - f * .86); c.quadraticCurveTo(z - f * .98, z - f * .62, z - f, z); c.closePath(); }; flap(); c.fill(); c.restore();
  const l = c.createLinearGradient(z - f * .5, z - f * .5, z - f * .9, z - f * .9); l.addColorStop(0, '#a8997b'); l.addColorStop(.3, '#fffaf0'); l.addColorStop(.62, '#e4dac3'); l.addColorStop(1, '#f7f0df'); c.fillStyle = l; flap(); c.fill(); return e;
}
/** The pictures of empty places. */
export async function blank(name: string) {
  if (!r) await take('cherry'); let from = SHEETS[name] ? await sheet(name) : await press(name); for (let k = BIG / 2; k >= SIZE; k /= 2) { const e = document.createElement('canvas'); e.width = e.height = k; const g = e.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(from, 0, 0, k, k); from = e; } return from.toDataURL('image/webp', .86);
}
