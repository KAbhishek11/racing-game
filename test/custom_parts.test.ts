/** Parts: everything has a place on every vehicle, wheels go exactly where the old ones were, and what is worn never changes how a vehicle stands or drives. */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { type Look, ITEMS, fetchLook, fits, itemsFor, slotsOf } from '../src/custom';
import { mountOf } from '../src/custom/mounts';
import { fit, loadPart, sizeOf, tyre } from '../src/custom/parts';
import { KINDS, SPECS, spec } from '../src/specs';
import { Model, need } from '../src/vehicles';

vi.mock('three/examples/jsm/loaders/GLTFLoader.js', () => ({ GLTFLoader: class { async loadAsync(url: string) { return { scene: /\/parts\//.test(url) ? thing(url) : toy(url) }; } } }));
const TRAILS = /streamers|foxtail|cans|ribbon|paperchain|buttonstring|banner|windsock|kitetail/, DT = 1 / 60, solid = () => new THREE.MeshStandardMaterial(), parts = ITEMS.filter(i => i.sort === 'part'), rolling = SPECS.filter(s => s.kind === 'car' || s.kind === 'bike');
const named = (o: THREE.Object3D, name: string, x = 0, y = 0, z = 0) => { o.name = name; o.position.set(x, y, z); return o; };
/** A box on wheels: big ones behind, small ones in front, and those on the left made as the mirror picture of those on the right. */
function toy(url: string) {
  const g = new THREE.Group(), kind = spec(/(\w+)\.glb/.exec(url)![1]).kind; g.add(named(new THREE.Mesh(new THREE.BoxGeometry(1, .5, 3), solid()), 'body', 0, .8));
  const wheel = (name: string, x: number, r: number, z: number, w: number) => { const o = named(new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 32).rotateZ(Math.PI / 2), solid()), name, x, r, z); if (x < 0) o.scale.x = -1; g.add(o); };
  if (kind === 'car') for (const s of [-1, 1]) { wheel(`wheel_f${s < 0 ? 'l' : 'r'}`, s * .8, .3, -1.1, .2); wheel(`wheel_r${s < 0 ? 'l' : 'r'}`, s * .8, .45, 1, .34); }
  if (kind === 'bike') { wheel('wheel_f', 0, .4, -1.1, .12); wheel('wheel_r', 0, .42, .9, .16); } return g;
}
/** As the real ones are made: wheels one across on the x axis with a mark on the outer side, soft things straight back, loads straight down, spinning ones in a piece of their own. */
function thing(url: string) {
  const id = /(\w+)\.glb/.exec(url)![1], g = new THREE.Group(), i = parts.find(p => p.id === id)!;
  if (i.slots[0] === 'wheels') { const c = new THREE.CylinderGeometry(1, 1, 1, 32).rotateZ(Math.PI / 2); g.add(named(new THREE.Mesh(c, solid()), 'body'), named(new THREE.Mesh(new THREE.BoxGeometry(.02, .1, .1), solid()), 'mark', .49)); return g; }
  const long = TRAILS.test(id), hangs = i.kinds!.includes('copter') && i.slots[0] === 'top'; g.add(named(new THREE.Mesh(hangs ? new THREE.BoxGeometry(.3, 1, .3).translate(0, -.5, 0) : new THREE.BoxGeometry(.3, .3, long ? 1.4 : .3).translate(0, long ? 0 : .15, long ? .7 : 0), solid()), 'body'));
  const spin = { propcap: 'spin_y', radar: 'spin_y', windkey: 'spin_z' }[id]; if (spin) g.add(named(new THREE.Mesh(new THREE.BoxGeometry(.4, .02, .1), solid()), spin, 0, .3)); return g;
}
const model = async (id: string, look: Look = {}) => { await need(id); await fetchLook(id, look); return new Model(id, spec(id).color, look); };
const shows = (o: THREE.Object3D) => o.layers.test(new THREE.Layers()), worn = (m: Model) => { const l: string[] = []; m.root.traverse(o => { if (o.name.startsWith('part_')) l.push(o.name.slice(5)); }); return l; };
const plain = (m: Model) => { const l: unknown[] = []; m.root.traverse(o => l.push([o.name, o.uuid === m.root.uuid, o.layers.mask, ...o.position.toArray(), ...o.quaternion.toArray(), ...o.scale.toArray()])); return l; };

describe('places', () => {
  it('has one for every part on every vehicle that can wear it', () => {
    const bad: string[] = [];
    for (const s of SPECS) for (const slot of ['top', 'tail'] as const) for (const i of itemsFor(s, slot)) { const m = mountOf(s.id, i.id); if (!m || m.length < 3 || !m.every(Number.isFinite)) { bad.push(`${s.id} ${i.id}`); continue; }
      const [x, y, z, size = 1, pitch = 0, roll = 0] = m; if (Math.abs(x) > 1.45 || y < -.5 || y > 2.4 || Math.abs(z) > 3 || size < .4 || size > 1.6 || Math.abs(pitch) > 95 || Math.abs(roll) > 60) bad.push(`${s.id} ${i.id} ${m}`); }
    expect(bad).toEqual([]);
  });
  it('puts what trails at the back', () => { for (const s of SPECS) for (const i of itemsFor(s, 'tail')) if (TRAILS.test(i.id)) expect(mountOf(s.id, i.id)![2], `${s.id} ${i.id}`).toBeGreaterThan(.3); });
  it('hangs loads under the middle of a helicopter, puts hats on the helmet and the rest on top', () => {
    for (const s of SPECS) for (const i of itemsFor(s, 'top')) { const [x, y, z, size = 1] = mountOf(s.id, i.id)!, say = `${s.id} ${i.id}`; if (s.kind === 'copter') { expect(y, say).toBeLessThan(0); expect(Math.abs(x), say).toBeLessThan(.1); expect(Math.abs(z), say).toBeLessThan(.7); } else expect(y, say).toBeGreaterThan(s.kind === 'bike' ? 1.6 : -.1); if (s.kind === 'bike') { expect(Math.abs(x), say).toBeLessThan(.05); expect(size, say).toBeLessThan(.75); } }
  });
  it('fastens nothing from the back on top for want of a place', () => { const bad: string[] = []; for (const s of SPECS) for (const i of itemsFor(s, 'tail')) if (mountOf(s.id, i.id) === mountOf(s.id, 'nothing')) bad.push(`${s.id} ${i.id}`); expect(bad).toEqual([]); });
});

describe('wheels', () => {
  it('are as big as those they stand in for, on the same axles, with their outer side out', async () => {
    for (const s of rolling) for (const i of itemsFor(s, 'wheels')) {
      await need(s.id); await loadPart(i.id); const m = new Model(s.id, s.color);
      m.root.traverse(o => { if (!/^wheel_/.test(o.name)) return; const { r, lo, hi } = tyre(o), f = fit(s.id, 'wheels', i.id, o)!, b = sizeOf(f), say = `${s.id} ${i.id} ${o.name}`;
        expect(b.max.y, say).toBeCloseTo(r, 2); expect(b.min.y, say).toBeCloseTo(-r, 2); expect(b.max.x, say).toBeCloseTo(hi, 2); expect(b.min.x, say).toBeCloseTo(lo, 2);
        o.add(f.root); m.root.updateMatrixWorld(true); const mark = new THREE.Vector3(.49, 0, 0).applyMatrix4(f.root.matrixWorld), mid = o.getWorldPosition(new THREE.Vector3()); if (s.kind === 'car') expect(Math.sign(mark.x - mid.x), say).toBe(Math.sign(mid.x)); expect(f.root.matrixWorld.determinant(), say).toBeGreaterThan(0); f.root.removeFromParent(); f.free(); });
      m.dispose();
    }
  });
  it('turn, steer and are sprung as the old ones, which hide and come back', async () => {
    const a = await model('tigertail', { wheels: 'doughnuts' }), b = await model('tigertail'); for (let i = 0; i < 40; i++) for (const m of [a, b]) m.tick(DT, 20, .7, false);
    const wheels = (m: Model) => ['wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr'].map(n => m.root.getObjectByName(n)!); expect(wheels(a).map(w => w.rotation.toArray())).toEqual(wheels(b).map(w => w.rotation.toArray()));
    expect(wheels(a).map(shows)).toEqual([false, false, false, false]); for (const w of wheels(a)) { expect(w.children.length).toBe(1); w.children[0].traverse(o => expect(shows(o)).toBe(true)); }
    a.wear({}); expect(wheels(a).map(shows)).toEqual([true, true, true, true]); expect(wheels(a).map(w => w.children.length)).toEqual([0, 0, 0, 0]); a.dispose(); b.dispose();
  });
});

describe('a look', () => {
  it('leaves the way every vehicle stands alone, and takes nothing with it when it goes', async () => {
    for (const s of SPECS) {
      const bare = await model(s.id), feet = JSON.stringify(bare.feet), was = plain(bare), slots = slotsOf(s.kind).filter(x => ['top', 'tail', 'wheels'].includes(x)), look: Look = Object.fromEntries(slots.map(x => [x, itemsFor(s, x).at(-1)!.id]));
      const m = await model(s.id, look); expect(JSON.stringify(m.feet), s.id).toBe(feet); expect(new Set(worn(m)), s.id).toEqual(new Set(slots.flatMap(x => [look[x]!]))); m.wear({}); expect(plain(m), s.id).toEqual(was); m.dispose(); bare.dispose();
    }
  });
  it('swaps only what is different', async () => {
    const m = await model('mudpup', { top: 'duck', tail: 'flag' }), duck = m.root.getObjectByName('part_duck'), next: Look = { top: 'duck', tail: 'cans' }; await fetchLook('mudpup', next); m.wear(next);
    expect(m.root.getObjectByName('part_duck')).toBe(duck); expect(worn(m).sort()).toEqual(['cans', 'duck']); m.dispose();
  });
  it('is drawn with few calls: one for each piece of a part', async () => { for (const i of parts) { const s = SPECS.find(s => fits(i, s, i.slots[0]))!, m = await model(s.id, { [i.slots[0]]: i.id }); let n = 0; m.root.traverse(o => { if (o.userData.part && (o as THREE.Mesh).isMesh) n++; }); expect(n, i.id).toBeLessThanOrEqual(i.slots[0] === 'wheels' ? 8 : 2); m.dispose(); } });
});

describe('moving parts', () => {
  const run = async (id: string, look: Look, name: string, v: number, calm: boolean) => { const m = await model(id, look); m.calm = calm; const o = m.root.getObjectByName(name)!.children, spin = o[o.length - 1], from = spin.rotation.clone(); for (let i = 0; i < 60; i++) m.tick(DT, v, 0, false); m.dispose(); return Math.abs(spin.rotation.y - from.y) + Math.abs(spin.rotation.z - from.z); };
  it('turn slowly in the garage and faster on the road', async () => { for (const [item, slot] of [['propcap', 'top'], ['windkey', 'tail']] as const) { const slow = await run('mudpup', { [slot]: item }, `part_${item}`, 0, true), fast = await run('mudpup', { [slot]: item }, `part_${item}`, 35, false); expect(slow, item).toBeGreaterThan(.1); expect(slow, item).toBeLessThan(2); expect(fast, item).toBeGreaterThan(slow * 1.5); } });
  it('swing out of a bend, settle again, and stay finite when a frame takes long', async () => {
    for (const k of KINDS) for (const i of itemsFor(k, 'tail').filter(i => TRAILS.test(i.id))) {
      const s = SPECS.find(s => s.kind === k)!; await loadPart(i.id); const f = fit(s.id, 'tail', i.id)!, mat = (f.root.children[0] as THREE.Mesh).material as THREE.Material, sh = { uniforms: {} as Record<string, THREE.IUniform<THREE.Vector4>>, vertexShader: '', fragmentShader: '' }; mat.onBeforeCompile(sh as never, undefined as never); const arc = sh.uniforms.uArc.value, go = (steer: number, dt: number, n: number) => { for (let j = 0; j < n; j++) f.tick!({ dt, v: 35, steer, boosting: false, calm: false }); };
      go(1, DT, 90); expect(arc.z, i.id).toBeLessThan(-.1); go(-1, DT, 90); expect(arc.z, i.id).toBeGreaterThan(.1); go(0, DT, 240); expect(Math.abs(arc.z), i.id).toBeLessThan(.02); go(1, .5, 20); go(-1, 0, 2); expect(arc.toArray().every(Number.isFinite), i.id).toBe(true); f.free();
    }
  });
  it('hang plumb under a helicopter that noses down, trail at speed, swing out of a bend and never knock against it', async () => {
    const s = SPECS.find(s => s.kind === 'copter')!; for (const id of ['bucket', 'crate', 'magnet', 'ladder']) {
      await loadPart(id); const f = fit(s.id, 'top', id)!, o = f.root.children[0], heli = new THREE.Group(); heli.add(f.root); const down = () => { heli.updateMatrixWorld(true); return new THREE.Vector3(0, -1, 0).applyQuaternion(o.getWorldQuaternion(new THREE.Quaternion())); }, go = (v: number, steer: number, n: number, dt = DT) => { for (let i = 0; i < n; i++) f.tick!({ dt, v, steer, boosting: false, calm: false }); };
      go(0, 0, 400); expect(down().y, id).toBeLessThan(-.99); heli.rotation.set(-.4, 1, 0, 'YXZ'); go(0, 0, 400); expect(down().y, `${id} plumb`).toBeLessThan(-.99);
      heli.rotation.set(0, 0, 0); go(32, 0, 400); expect(down().z, `${id} trails`).toBeGreaterThan(.15); go(32, 1, 400); expect(down().x, `${id} right bend`).toBeLessThan(-.15); go(32, -1, 400); expect(down().x, `${id} left bend`).toBeGreaterThan(.15);
      heli.rotation.set(-1, 0, 1); go(40, 1, 20, .5); heli.updateMatrixWorld(true); const own = new THREE.Vector3(0, -1, 0).applyQuaternion(o.quaternion); expect(own.toArray().every(Number.isFinite), id).toBe(true); expect(own.y, `${id} stays below`).toBeLessThan(-.6); f.free();
    }
  });
});
