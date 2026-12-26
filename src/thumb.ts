import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { type Spec, spec } from './specs';
import { Model, here, need } from './vehicles';

const shots = new Map<string, HTMLImageElement>(), W = 320, H = 200, YAW = 2.18;
/** A small picture of a vehicle, made beforehand with `npm run thumbs`, so that nobody has to load thirty models to choose one. */
export function thumb(s: Spec) {
  let i = shots.get(s.id); if (i) return i;
  shots.set(s.id, i = new Image(W, H)); i.className = 'thumb'; i.alt = ''; i.decoding = 'async'; i.draggable = false; i.onerror = () => shots.delete(s.id); // asked for again next time
  i.src = `${import.meta.env.BASE_URL}thumbs/${s.id}.webp`; return i;
}

/** A small photo studio: soft reflections from all round, a warm lamp and one from behind. */
function studio(r: THREE.WebGLRenderer) {
  const s = new THREE.Scene(), g = new THREE.PMREMGenerator(r), room = new RoomEnvironment(), key = new THREE.DirectionalLight('#fff3df', 3.1), rim = new THREE.DirectionalLight('#ffd9a8', 3);
  s.environment = g.fromScene(room, .03).texture; s.environmentIntensity = .8; room.dispose(); g.dispose(); key.position.set(-5, 9, 6); rim.position.set(7, 5, -7); s.add(key, rim); return s;
}
let scene: THREE.Scene | undefined;
/** Takes such a picture, at twice the size and then made smaller. Only for tools/thumbs.mjs; not part of the finished game. */
async function photograph(r: THREE.WebGLRenderer, id: string) {
  await need(id); if (!here(id)) throw new Error(id + ' is not here'); scene ??= studio(r); const w = W * 2, h = H * 2;
  const to = new THREE.WebGLRenderTarget(w, h, { samples: 4, colorSpace: THREE.SRGBColorSpace }), m = new Model(id, spec(id).color), box = new THREE.Box3().setFromObject(m.root), far = box.getSize(new THREE.Vector3());
  const pivot = new THREE.Group().add(m.root); m.root.position.copy(box.getCenter(new THREE.Vector3())).negate(); pivot.rotation.y = YAW; pivot.scale.setScalar(1 / Math.hypot(far.x * .62, far.z * .8) * 2.35);
  const c = new THREE.PerspectiveCamera(20, w / h, .1, 50); c.position.set(0, 2.1, 5); c.lookAt(0, 0, 0);
  c.updateMatrixWorld(); const q = new THREE.Vector3(), up = new THREE.Vector3().setFromMatrixColumn(c.matrixWorld, 1);
  for (let n = 0; n < 3; n++) { // nothing may touch the edge, and it sits in the middle
    const lo = [9, 9], hi = [-9, -9]; pivot.updateMatrixWorld(true); m.root.traverseVisible(o => { const p = (o as THREE.Mesh).geometry?.attributes.position; if (p) for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p as THREE.BufferAttribute, i).applyMatrix4(o.matrixWorld).project(c); lo[0] = Math.min(lo[0], q.x); hi[0] = Math.max(hi[0], q.x); lo[1] = Math.min(lo[1], q.y); hi[1] = Math.max(hi[1], q.y); } });
    const tall = Math.tan(10 * Math.PI / 180) * c.position.length(); pivot.position.x -= (lo[0] + hi[0]) / 2 * tall * w / h; pivot.position.addScaledVector(up, -(lo[1] + hi[1]) / 2 * tall); pivot.scale.multiplyScalar(Math.min(1.12, 1.88 / Math.max(hi[0] - lo[0], hi[1] - lo[1])));
  }
  scene.add(pivot); r.setRenderTarget(to); r.setClearColor(0, 0); r.clear(); r.render(scene, c);
  const px = new Uint8Array(w * h * 4); r.readRenderTargetPixels(to, 0, 0, w, h, px); r.setRenderTarget(null); pivot.removeFromParent(); m.dispose(); to.dispose();
  const [big, small] = [2, 1].map(k => { const e = document.createElement('canvas'); e.width = W * k; e.height = H * k; return e; }), g = big.getContext('2d')!, im = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = ((h - 1 - y) * w + x) * 4, j = (y * w + x) * 4, k = px[i + 3] / 255; for (let n = 0; n < 3; n++) im.data[j + n] = k ? px[i + n] / k : 0; im.data[j + 3] = px[i + 3]; }
  g.putImageData(im, 0, 0); const s = small.getContext('2d')!; s.imageSmoothingQuality = 'high'; s.drawImage(big, 0, 0, W, H); return small.toDataURL('image/webp', .86);
}
if (import.meta.env.DEV) Object.assign(window, { __photograph: photograph });
