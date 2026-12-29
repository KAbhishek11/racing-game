import * as THREE from 'three';
// @ts-expect-error Node's own types are not installed; this file only runs in Vitest.
import { readFileSync } from 'node:fs';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Slot } from '../src/custom/catalog';
import { SPOTS } from '../src/custom/spots';
import { bared, lay, patch, placesOf, softened, vinyl } from '../src/custom/stickers';
import { spec, SPECS } from '../src/specs';

/** A vehicle from its file, without its pictures, which Node cannot read. */
async function body(id: string) {
  const b = readFileSync(`public/models/${id}.glb`), n = b.readUInt32LE(12), j = JSON.parse(b.toString('utf8', 20, 20 + n)); for (const k of ['images', 'textures', 'samplers']) delete j[k];
  j.materials = j.materials?.map((m: { name: string }) => ({ name: m.name })); for (const k of ['extensionsUsed', 'extensionsRequired']) j[k] = j[k]?.filter((e: string) => !/texture|materials/.test(e));
  let s = JSON.stringify(j); const t = new TextEncoder(); while (t.encode(s).length % 4) s += ' '; const text = t.encode(s), rest = b.subarray(20 + n), out = new Uint8Array(20 + text.length + rest.length), v = new DataView(out.buffer);
  out.set(b.subarray(0, 20)); v.setUint32(8, out.length, true); v.setUint32(12, text.length, true); out.set(text, 20); out.set(rest, 20 + text.length); return (await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(out.buffer, '')).scene;
}
const bodies = new Map<string, THREE.Group>(), SLOTS: Slot[] = ['side', 'deck'], took: number[] = [];
const SOLID = /^(?!glass|clear|glow|wheel|prop|rotor|gear)/;
beforeAll(async () => { for (const { id } of SPECS) bodies.set(id, await body(id)); }, 60000);
afterAll(() => { took.sort((a, b) => a - b); console.log(`one slot: ${took[took.length >> 1].toFixed(1)} ms in the middle, ${took[took.length - 1].toFixed(1)} ms at most`); });

const sheet = (id: string, slot: Slot, item = 'star', ratio = 1) => { const t = performance.now(), g = lay(id, bodies.get(id)!, slot, item, ratio); took.push(performance.now() - t); return g!; };
const at = (g: THREE.BufferGeometry, name: string, i: number) => new THREE.Vector3().fromBufferAttribute(g.attributes[name], i);
/** Middle, direction and size of every triangle. */
function* faces(g: THREE.BufferGeometry) { for (let i = 0; i < g.attributes.position.count; i += 3) { const [a, b, c] = [0, 1, 2].map(k => at(g, 'position', i + k)), n = b.clone().sub(a).cross(c.clone().sub(a)), size = n.length() / 2; if (size > 1e-7) yield { i, mid: a.clone().add(b).add(c).divideScalar(3), n: n.normalize(), size }; } }
/** How many units the picture grows to the right and up per unit along `way` in this triangle. */
function grows(g: THREE.BufferGeometry, i: number, way: THREE.Vector3) {
  const [a, b, c] = [0, 1, 2].map(k => at(g, 'position', i + k)), uv = [0, 1, 2].map(k => new THREE.Vector2().fromBufferAttribute(g.attributes.uv as THREE.BufferAttribute, i + k)), e = b.clone().sub(a), f = c.clone().sub(a), ee = e.dot(e), ef = e.dot(f), ff = f.dot(f), d = ee * ff - ef * ef, x = way.dot(e), y = way.dot(f), s = (x * ff - y * ef) / d, t = (y * ee - x * ef) / d;
  return uv[1].sub(uv[0]).multiplyScalar(s).add(uv[2].sub(uv[0]).multiplyScalar(t));
}
/** The mean of it over a part of a sheet. */
function mean(g: THREE.BufferGeometry, way: THREE.Vector3, part: (p: THREE.Vector3, n: THREE.Vector3) => boolean) { const sum = new THREE.Vector2(); for (const f of faces(g)) if (part(f.mid, f.n)) sum.addScaledVector(grows(g, f.i, way), f.size); return sum; }

describe('stickers', () => {
  it('have places on every vehicle, on both flanks and on top', () => {
    expect(Object.keys(SPOTS).sort()).toEqual(SPECS.map(s => s.id).sort());
    for (const { id } of SPECS) { const [r, l] = placesOf(id, 'side'); expect(r.at[0], id).toBeGreaterThan(0); expect(l.at[0], id).toBeLessThan(0); expect(placesOf(id, 'deck').length, id).toBeGreaterThan(0); expect(placesOf(id, 'body'), id).toEqual([]); }
  });
  it.each(SPECS.map(s => s.id))('lie on the skin of %s', id => {
    const solid: THREE.Object3D[] = []; bodies.get(id)!.updateWorldMatrix(false, true); bodies.get(id)!.traverse(o => { if ((o as THREE.Mesh).isMesh && SOLID.test(o.name)) { for (const m of [(o as THREE.Mesh).material].flat()) m.side = THREE.DoubleSide; solid.push(o); } }); const ray = new THREE.Raycaster();
    const skin: { t: THREE.Triangle; b: THREE.Box3 }[] = []; for (const o of solid) { const g = (o as THREE.Mesh).geometry, p = g.attributes.position, ix = g.index, c = (i: number) => new THREE.Vector3().fromBufferAttribute(p, ix ? ix.getX(i) : i).applyMatrix4(o.matrixWorld); for (let i = 0; i < (ix ? ix.count : p.count); i += 3) { const t = new THREE.Triangle(c(i), c(i + 1), c(i + 2)); skin.push({ t, b: new THREE.Box3().setFromPoints([t.a, t.b, t.c]).expandByScalar(.06) }); } }
    const hit = new THREE.Vector3(), away = (p: THREE.Vector3) => { let d = 9; for (const { t, b } of skin) if (b.containsPoint(p)) d = Math.min(d, t.closestPointToPoint(p, hit).distanceTo(p)); return d; };
    for (const slot of SLOTS) {
      const g = sheet(id, slot), all = [...faces(g)]; expect(all.length, slot).toBeGreaterThan(1); expect(g.userData.cover, `${slot}: share with skin under it`).toBeGreaterThan(.72);
      for (const a of Object.values(g.attributes)) expect((a.array as Float32Array).every(Number.isFinite)).toBe(true); const uv = g.attributes.uv.array; expect(Math.min(...uv)).toBeGreaterThan(-1e-4); expect(Math.max(...uv)).toBeLessThan(1.0001);
      const ways = placesOf(id, slot).map(s => ({ at: new THREE.Vector3(...s.at), way: new THREE.Vector3(...s.from).normalize(), wide: Math.hypot(...s.size) / 2 + .01 })); const area = all.reduce((n, f) => n + f.size, 0); let off = 0; ray.far = .04; const taut = placesOf(id, slot).some(s => s.taut);
      for (const f of all) { // right under it, a hair away, lies the skin
        const [a, b, c] = [0, 1, 2].map(k => at(g, 'position', f.i + k)), many = Math.ceil(f.size / area * 200); for (let k = 0; k < many; k++) {
          let u = (.5 + k * .7549) % 1, v = (.5 + k * .5698) % 1; if (u + v > 1) [u, v] = [1 - u, 1 - v]; const p = many === 1 ? f.mid : a.clone().multiplyScalar(1 - u - v).addScaledVector(b, u).addScaledVector(c, v); let near = 9;
          for (const { at, way, wide } of ways) {
            const d = p.clone().sub(at); if (f.n.dot(way) < .01 || d.addScaledVector(way, -d.dot(way)).length() > wide) continue; ray.set(p.clone().addScaledVector(way, .01), way.clone().negate());
            near = Math.min(near, ...ray.intersectObjects(solid, false).map(h => Math.abs(h.distance - .013)));
          }
          // On the side of something raised that ray runs along the skin: there, and where the sheet is stretched over a star 3 cm high, the nearest skin counts.
          if (near > .001 && away(p) > (taut ? .036 : .0045)) off += f.size / many;
        }
      }
      expect(off / area, `${slot}: share that has no skin right under it`).toBeLessThan(.02);
      const skin = new THREE.Mesh(g, new THREE.MeshBasicMaterial()); let there = 0, tried = 0; ray.far = .5; // and whoever looks at it from outside sees it lying on top of everything
      for (const { at, way } of ways) { const r = Math.min(...placesOf(id, slot).find(s => at.distanceTo(new THREE.Vector3(...s.at)) < 1e-6)!.size) * .42, x = new THREE.Vector3(0, 1, .01).cross(way).normalize(), y = way.clone().cross(x);
        for (let k = 0; k < 60; k++) { const q = r * Math.sqrt((k + .5) / 60), t = k * 2.39996; ray.set(at.clone().addScaledVector(x, q * Math.cos(t)).addScaledVector(y, q * Math.sin(t)).addScaledVector(way, .12), way.clone().negate()); const first = ray.intersectObjects(solid, false)[0], mine = ray.intersectObject(skin, false)[0]; tried++; if (first && mine && first.distance - mine.distance > .002 && first.distance - mine.distance < (taut ? .036 : .004)) there++; } }
      expect(there / tried, `${slot}: share that is seen`).toBeGreaterThan(.8);
      for (const s of placesOf(id, slot)) expect(all.some(f => f.mid.distanceTo(new THREE.Vector3(...s.at)) < Math.max(...s.size)), `${slot} at ${s.at}`).toBe(true);
    }
  }, 20000);
  it.each(SPECS.map(s => s.id))('read the right way round on %s, and point forward', id => {
    const fore = new THREE.Vector3(0, 0, -1), up = new THREE.Vector3(0, 1, 0);
    for (const x of [1, -1]) { // from its own side the right flank has the nose on the right, the left one on the left
      const flank = (p: THREE.Vector3) => p.x * x > 0, right = mean(sheet(id, 'side', 'n5'), fore, flank), high = mean(sheet(id, 'side', 'n5'), up, flank); expect(right.x * x, 'number').toBeGreaterThan(0); expect(high.y, 'upright').toBeGreaterThan(0);
      expect(mean(sheet(id, 'side', 'shark', 1.2), fore, flank).x, 'shark').toBeLessThan(0); // drawn with its front to the left
    }
    const top = (_: THREE.Vector3, n: THREE.Vector3) => n.y > .85, number = mean(sheet(id, 'deck', 'n5'), fore, top), flames = mean(sheet(id, 'deck', 'flames', 1.5), fore, top); if (placesOf(id, 'deck').some(s => s.from[1] > .9)) { expect(number.y, 'the top of a number is in front').toBeGreaterThan(0); expect(flames.x, 'flames').toBeLessThan(0); }
  });
  it('show from behind, where the camera of a race is', () => {
    for (const { id, kind } of SPECS) {
      const eye = kind === 'car' ? [0, 2.15, 6.1] : kind === 'bike' ? [0, 1.95, 5.5] : kind === 'copter' ? [0, 3.7, 9.8] : [0, 3.5, 9.4], from = new THREE.Vector3(...eye); let seen = 0;
      for (const f of faces(sheet(id, 'deck'))) { const to = from.clone().sub(f.mid), d = to.length(); seen += Math.max(0, f.n.dot(to) / d) * f.size * (720 / 2 / Math.tan(36 * THREE.MathUtils.DEG2RAD) / d) ** 2; }
      expect(seen, `${id}: square pixels at 1280x720, before anything stands in front`).toBeGreaterThan(id === 'nightshift' ? 200 : 300); // its tail has no more flat room
    }
  });
  it('are made once, and again for another shape', () => { const g = sheet('tigertail', 'side'); expect(sheet('tigertail', 'side', 'n5')).toBe(g); expect(sheet('tigertail', 'side', 'star', 2)).not.toBe(g); expect(lay('nobody', bodies.get('tigertail')!, 'side', 'star', 1)).toBeUndefined(); });
});

describe('patches over print', () => {
  it('lie under the sticker only where print would look out, solid in the middle and gone at the edge', () => {
    for (const { id, kind } of SPECS) for (const slot of SLOTS) for (const item of ['star', 'n5']) {
      const some = placesOf(id, slot).some(s => bared(s, item).length), g = patch(id, bodies.get(id)!, slot, item); expect(!!g, `${id} ${slot} ${item}`).toBe(some); if (kind === 'paper') expect(g).toBeUndefined(); if (!g) continue;
      const c = g.attributes.color; expect(c.itemSize).toBe(4); const a = Array.from({ length: c.count }, (_, i) => c.getW(i)); expect(Math.max(...a), id).toBeGreaterThan(.95); expect(Math.min(...a), id).toBeLessThan(.05); expect(a.every(x => x >= 0 && x <= 1)).toBe(true);
    }
  });
  it('are left out under a number whose plate hides the print', () => { const s = SPOTS.tinrocket.deck[0]; expect(bared(s, 'star').length).toBe(1); expect(bared(s, 'n5').length).toBe(0); });
  it('wear the paint of the vehicle, softened, for as long as it lives', () => {
    const paint = new THREE.MeshPhysicalMaterial({ clearcoat: 1, color: '#d3121f' }); paint.onBeforeCompile = () => {}; paint.customProgramCacheKey = () => 'paint'; const s = softened(paint); let gone = 0; s.addEventListener('dispose', () => gone++);
    expect(softened(paint)).toBe(s); expect(s.vertexColors).toBe(true); expect(s.transparent).toBe(false); expect(s.depthWrite).toBe(false); expect(s.onBeforeCompile).toBe(paint.onBeforeCompile); expect(s.customProgramCacheKey()).toBe('paint'); expect(paint.vertexColors).toBe(false); expect(s.color.equals(paint.color)).toBe(true);
    paint.dispose(); expect(gone).toBe(1); expect(softened(paint)).not.toBe(s);
  });
  it('and stickers are drawn among the solid things, a hair in front', () => { const m = vinyl(new THREE.Texture()); expect(m.transparent).toBe(false); expect(m.polygonOffset).toBe(true); expect(m.polygonOffsetFactor).toBeLessThan(0); expect(spec('tigertail').kind).toBe('car'); });
});
