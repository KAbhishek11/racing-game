/** Cars stand on what is really modelled. A made-up road with a flat thing lying on it, made-up toy cars, and a second pair of eyes: rays of three.js itself, straight down onto the same faces. */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { Ground, drape, feet, shadowSheet, tableOf } from '../src/ground';
import { Path, type PathDef, V, newFrame } from '../src/path';
import { Model, need } from '../src/vehicles';

/** Toys in place of the real models: four wheels, two in a row, and six. `belly`: height of the underside. */
const TOYS: Record<string, { r: number; at: [x: number, z: number][]; belly: number }> = {
  tigertail: { r: .4, belly: .2, at: [[-.75, -1], [.75, -1], [-.75, 1], [.75, 1]] }, nightowl: { r: .55, belly: .25, at: [[0, -1.05], [0, 1.05]] }, starhopper: { r: .35, belly: .18, at: [[-.8, -1.1], [.8, -1.1], [-.8, 0], [.8, 0], [-.8, 1.1], [.8, 1.1]] },
};
vi.mock('three/examples/jsm/loaders/GLTFLoader.js', () => ({ GLTFLoader: class { async loadAsync(url: string) { return { scene: toy(/(\w+)\.glb/.exec(url)![1]) }; } } }));
function toy(id: string) {
  const t = TOYS[id], g = new THREE.Group(), body = new THREE.Mesh(new THREE.BoxGeometry(1.1, .5, 2.8, 6, 1, 12), new THREE.MeshStandardMaterial()); body.position.y = t.belly + .25; g.add(body);
  t.at.forEach(([x, z], i) => { const w = new THREE.Group(); w.name = `wheel_${z < 0 ? 'f' : 'r'}${i}`; w.position.set(x, t.r, z); w.add(new THREE.Mesh(new THREE.CylinderGeometry(t.r, t.r, .3, 32).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial())); g.add(w); }); return g;
}

/** It takes about five seconds in all, but up to twenty times that while others keep this Mac busy. */ const SLOW = 60000;
type Lies = { s: number; len: number; d: number; w: number; h: number };
/** A road round a big ring, 90 across: level, or climbing a hill and leaning into its bend. */
const ring = (hill: number, more: Partial<PathDef> = {}) => new Path({ halfWidth: 5, points: Array.from({ length: 24 }, (_, i) => { const a = i / 24 * Math.PI * 2; return [Math.cos(a) * 45, 4 + hill * Math.sin(a * 2), Math.sin(a) * 45] as [number, number, number]; }), ...more });
/** Its surface as faces, `rise` over the line at a place, and a flat box for each thing that lies on it. */
function road(p: Path, rise: (s: number, d: number) => number = () => 0, lies: Lies[] = [], from = 0, to = p.length) {
  const f = newFrame(), n = Math.round((to - from) / .5), m = 14, at: number[] = [], ix: number[] = [], put = (s: number, d: number, h: number) => { p.frame(s, f); at.push(...f.pos.clone().addScaledVector(f.right, d).addScaledVector(f.up, h).toArray()); };
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const s = from + (to - from) * i / n, d = (j / m * 2 - 1) * 5.3; put(s, d, rise(s, d)); if (i < n && j < m) { const a = i * (m + 1) + j, b = a + m + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); } }
  const mesh = (at: number[], ix: number[]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setIndex(ix); const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); o.updateMatrixWorld(true); return o; }, out = [mesh(at.slice(), ix)];
  for (const l of lies) { const b = new THREE.BoxGeometry(l.w, l.h, l.len, 4, 1, Math.ceil(l.len * 2)), q = b.attributes.position; at.length = 0; for (let i = 0; i < q.count; i++) put(l.s - q.getZ(i), l.d + q.getX(i), q.getY(i) + l.h / 2); out.push(mesh(at.slice(), [...b.index!.array])); }
  return out;
}
const eye = new THREE.Raycaster(), P = V(), UP = V();
/** How far p is over the first face below it, looking from `lift` higher up; NaN if there is none. */
function over(solid: THREE.Mesh[], p: THREE.Vector3, up: THREE.Vector3, lift: number) { eye.set(p.clone().addScaledVector(up, lift), up.clone().negate()); eye.far = 6; const h = eye.intersectObjects(solid, false)[0]; return h ? h.distance - lift : NaN; }
/** Only the faces round a place, as rays ask every one of them. */
function close(solid: THREE.Mesh[], c: THREE.Vector3) {
  const at: number[] = [], t = [V(), V(), V()]; for (const m of solid) { const a = m.geometry.attributes.position, ix = m.geometry.index!; for (let i = 0; i < ix.count; i += 3) { t[0].fromBufferAttribute(a, ix.getX(i)); if (t[0].distanceToSquared(c) > 9) continue; t[1].fromBufferAttribute(a, ix.getX(i + 1)); t[2].fromBufferAttribute(a, ix.getX(i + 2)); for (const p of t) at.push(p.x, p.y, p.z); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); return [new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))];
}
/** Gap under each wheel, and the smallest one under the body. */
function gaps(m: Model, all: THREE.Mesh[]) {
  const solid = close(all, m.root.position); m.root.updateMatrixWorld(true); UP.set(0, 1, 0).applyQuaternion(m.root.quaternion); const wheels: number[] = []; let body = Infinity;
  m.root.traverse(o => { const g = (o as THREE.Mesh).geometry; if (!g || (o as THREE.Mesh).material instanceof THREE.ShaderMaterial) return; if (!g.boundingBox) g.computeBoundingBox(); const wheel = /^wheel_/.test(o.parent!.name), a = g.attributes.position, seen = new Set<string>(); let low = Infinity;
    for (let i = 0; i < a.count; i++) { P.fromBufferAttribute(a, i); const k = P.toArray().map(x => x.toFixed(3)).join(); if (P.y > (wheel ? .7 : .99) * g.boundingBox!.min.y || seen.has(k)) continue; seen.add(k); const h = over(solid, P.applyMatrix4(o.matrixWorld), UP, wheel ? .35 : .5); if (h < low) low = h; }
    if (wheel) wheels.push(low); else body = Math.min(body, low); });
  return { wheels, body };
}
/** A car put on the line at s and d, `high` over it, and stood up. */
function put(m: Model, g: Ground, s: number, d: number, o: { high?: number; loose?: boolean; dt?: number; yaw?: number; lean?: number } = {}) {
  const f = g.path.frame(s, newFrame()); m.root.position.copy(f.pos).addScaledVector(f.right, d).addScaledVector(f.up, o.high ?? 0); m.root.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(f.right, f.up, f.tan.clone().negate())).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, o.yaw ?? 0, -(o.lean ?? 0), 'YXZ')));
  const was = m.root.position.clone(); m.stand(g, s, o.lean ?? 0, o.loose, o.dt ?? 0); return m.root.position.clone().sub(was).dot(f.up);
}

describe('the ground of a road', () => {
  const p = ring(0), book: Lies = { s: 60, len: 12, d: 1, w: 4, h: .3 }, g = new Ground(p, road(p, () => .05, [book]));
  it('is as high as what was modelled', () => { for (let s = 0; s < p.length; s += 7.3) if (Math.abs(s - 60) > 8) for (const d of [-4, 0, 3]) expect(g.at(s, d), `${s} ${d}`).toBeCloseTo(.05, 2); });
  it('has the flat things on it, and ends where they end', () => { for (const s of [55, 60, 65]) for (const d of [-.5, 1, 2.5]) expect(g.at(s, d)).toBeCloseTo(.3, 2); for (const [s, d] of [[52, 1], [68, 1], [60, -2], [60, 4]]) expect(g.at(s, d)).toBeCloseTo(.05, 2); });
  it('is the same across the start line, and beside the road as at its edge', () => { expect(g.at(p.length - .01, 0)).toBeCloseTo(g.at(.01, 0), 2); expect(g.at(p.length + 60, 1)).toBeCloseTo(g.at(60, 1), 5); expect(g.at(20, 30)).toBeCloseTo(.05, 2); });
  it('is nothing where there is no road, and ignores what hangs above', () => {
    const half = new Ground(p, road(p, undefined, [], 0, 100)); expect(half.at(50, 0)).toBeCloseTo(0, 2); expect(half.at(150, 0)).toBeNaN();
    expect(new Ground(p, [...road(p), ...road(p, () => 3)]).at(50, 0)).toBeCloseTo(0, 2);
  });
  it('can be looked at for one stretch only', () => { const part = new Ground(p, road(p, undefined, [book]), [50, 70], .2, .16); expect(part.at(60, 1)).toBeCloseTo(.3, 2); expect(part.at(52, 1)).toBeCloseTo(0, 2); });
  it('says how far a point is from it, in a bend and on a slope', () => { const q = ring(5, { bank: .3 }), h = new Ground(q, road(q)), f = newFrame(); for (let s = 3; s < q.length; s += 11) { q.frame(s, f); for (const d of [-3, 0, 3]) expect(h.gap(f.pos.clone().addScaledVector(f.right, d).addScaledVector(f.up, .7), s + 1.5, f.up), `${s} ${d}`).toBeCloseTo(-.7, 1); } });
});

describe.each(Object.keys(TOYS))('a car standing: %s', id => {
  const ready = need(id), car = async () => { await ready; return new Model(id, '#fff'); };
  it('has its wheels and underside where its model has them', () => { const f = feet(toy(id)); expect(f.wheels.length).toBe(TOYS[id].at.length); for (const w of f.wheels) { expect(w.r).toBeCloseTo(TOYS[id].r, 2); expect(w.y).toBeCloseTo(0, 2); } expect(Math.min(...f.belly.map(b => b[1]))).toBeCloseTo(TOYS[id].belly, 2); });
  const flat = ring(0), hill = ring(5, { bank: .3 }), wave = (s: number, d: number) => .12 * Math.sin(s * .5) * Math.cos(d * .4);
  const ways: [string, Path, THREE.Mesh[]][] = [['flat', flat, road(flat)], ['above its line', flat, road(flat, () => .25)], ['sloped and leaning', hill, road(hill)], ['wavy', flat, road(flat, wave)]];
  it.each(ways)('has every wheel on the road: %s', async (_, p, solid) => {
    const m = await car(), g = new Ground(p, solid); for (let s = 2; s < p.length; s += 13.7) for (const [d, yaw] of [[0, 0], [-3, .5], [2.5, -1.4]]) { put(m, g, s, d, { yaw }); const { wheels, body } = gaps(m, solid), at = `${s.toFixed(1)} ${d} ${yaw}`; for (const w of wheels) { expect(w, at).toBeGreaterThan(-.06); expect(w, at).toBeLessThan(.15); } expect(body, at).toBeGreaterThan(0); }
  }, SLOW);
  it('has every wheel on something while it climbs onto a book and off again', async () => {
    const book: Lies = { s: 60, len: 12, d: 1, w: 4, h: .16 }, solid = road(flat, undefined, [book]), g = new Ground(flat, solid), m = await car(); for (let s = 50; s < 70; s += .43) for (const d of [1, -1, 3]) { put(m, g, s, d); const { wheels, body } = gaps(m, solid), at = `${s.toFixed(2)} ${d}`; for (const w of wheels) { expect(w, at).toBeGreaterThan(-.09); expect(w, at).toBeLessThan(.2); } expect(body, at).toBeGreaterThan(-.02); } // the edge of a book falls between two places where the height is known, so a tyre may bite into it a little
  }, SLOW);
  it('goes up rather than let its underside into something between its wheels', async () => {
    const bar: Lies = { s: 60, len: .9, d: 0, w: .9, h: .42 }, solid = road(flat, undefined, [bar]), g = new Ground(flat, solid), m = await car(); expect(put(m, g, 60, 0)).toBeGreaterThan(.1); const { wheels, body } = gaps(m, solid); expect(body).toBeGreaterThan(-.02); for (const w of wheels) expect(w).toBeGreaterThan(-.06);
  }, SLOW);
  it('is not pulled down in a jump, but never lands below the road', async () => {
    const solid = road(hill), g = new Ground(hill, solid), m = await car(); for (const high of [.3, 1, 3]) for (let s = 5; s < hill.length; s += 31) { expect(put(m, g, s, 0, { high, loose: true }), `${high}`).toBeGreaterThan(-1e-6); expect(put(m, g, s, 0, { high, loose: true })).toBeLessThan(.06); }
    for (let s = 5; s < hill.length; s += 31) { put(m, g, s, 0, { high: -.3, loose: true }); for (const w of gaps(m, solid).wheels) expect(w).toBeGreaterThan(-.06); }
  }, SLOW);
  it('comes to rest within a moment, and keeps the lean it has on purpose', async () => {
    const solid = road(flat, () => .25), g = new Ground(flat, solid), m = await car(); let last = 0; for (let i = 0; i < 40; i++) last = put(m, g, 30, 0, { dt: 1 / 60 }); expect(last).toBeCloseTo(.25, 2);
    put(m, g, 30, 0, { lean: .1 }); m.root.updateMatrixWorld(true); const side = V(1).applyQuaternion(m.root.quaternion); expect(-side.y).toBeGreaterThan(.06); // rolled towards its right
  }, SLOW);
  it('stays whole over a hole in the road', async () => { const g = new Ground(flat, road(flat, undefined, [], 0, 100)), m = await car(); for (let s = 95; s < 110; s += .7) { const up = put(m, g, s, 0); expect(Math.abs(up), `${s}`).toBeLessThan(.6); expect(m.root.quaternion.toArray().every(Number.isFinite)).toBe(true); } }, SLOW);
  it('lets its wheels hang in the air, and pushes them in at once when it is down', async () => {
    const solid = road(flat), g = new Ground(flat, solid), m = await car(), all = () => { const y: number[] = []; m.root.traverse(o => { if (/^wheel_/.test(o.name)) y.push(o.position.y - TOYS[id].r); }); return y; };
    for (let i = 0; i < 30; i++) put(m, g, 30, 0, { dt: 1 / 60 }); for (const y of all()) expect(Math.abs(y)).toBeLessThan(.02);
    for (let i = 0; i < 40; i++) { const was = all(); put(m, g, 30, 0, { high: 2, loose: true, dt: 1 / 60 }); all().forEach((y, k) => expect(Math.abs(y - was[k])).toBeLessThan(.06)); } for (const y of all()) expect(y).toBeCloseTo(-.1, 2);
    put(m, g, 30, 0, { dt: 1 / 60 }); for (const y of all()) expect(y).toBeGreaterThan(-.02);
  }, SLOW);
  it('goes down on its springs in a landing and comes back once: deeper the harder it was, not at all after a small hop, never into the road', async () => {
    const solid = road(flat), g = new Ground(flat, solid), m = await car(), body = () => { let y = 0; m.root.traverse(o => { if ((o as THREE.Mesh).isMesh && !/^wheel_/.test(o.parent!.name) && !((o as THREE.Mesh).material instanceof THREE.ShaderMaterial)) y = m.root.worldToLocal(o.getWorldPosition(P)).y; }); return y; };
    const land = (hit: number) => { for (let i = 0; i < 60; i++) { put(m, g, 30, 0, { dt: 1 / 60 }); m.ride(1 / 60, false, 0); } m.root.updateMatrixWorld(true); const rest = body(), way: number[] = []; let power = 0;
      for (let i = 0; i < 90; i++) { put(m, g, 30, 0, { dt: 1 / 60 }); power += m.ride(1 / 60, false, i ? 0 : hit); m.root.updateMatrixWorld(true); way.push(body() - rest); if (i < 12) expect(gaps(m, solid).body, `${hit} ${i}`).toBeGreaterThan(-1e-3); } return { way, power }; };
    const soft = land(8), hard = land(20), hop = land(2); expect(hop.power).toBe(0); expect(Math.max(...hop.way.map(Math.abs))).toBeLessThan(.002); expect(hard.power).toBeGreaterThan(soft.power + .3);
    for (const { way } of [soft, hard]) { const low = Math.min(...way), at = way.indexOf(low), up = Math.max(...way); expect(low).toBeLessThan(-.03); expect(at).toBeLessThan(9); expect(way.indexOf(up)).toBeGreaterThan(at); expect(up).toBeGreaterThan(.005); expect(up).toBeLessThan(-low * .7); expect(Math.min(...way.slice(way.indexOf(up)))).toBeGreaterThan(-.03); expect(Math.max(...way.slice(50).map(Math.abs))).toBeLessThan(.003); }
    expect(Math.min(...hard.way)).toBeLessThan(Math.min(...soft.way) - .02);
  }, SLOW);
  it('turns its wheels with the road, and lets them run on in the air', async () => {
    const m = await car(); let w!: THREE.Object3D; m.root.traverse(o => { if (/^wheel_r/.test(o.name)) w = o; }); const turn = (v: number, air: boolean) => { const was = w.rotation.x; m.tick(1 / 60, v, 0, false, .28, air); return was - w.rotation.x; };
    for (let i = 0; i < 20; i++) turn(30, false); expect(turn(30, false) * TOYS[id].r * 60).toBeCloseTo(30, 0); for (let i = 0; i < 30; i++) turn(5, true); expect(turn(5, true) * TOYS[id].r * 60).toBeGreaterThan(24); for (let i = 0; i < 20; i++) turn(5, false); expect(turn(5, false) * TOYS[id].r * 60).toBeCloseTo(5, 0);
  });
});

it('beside the road it stands on the table, and its shadow lies there too', async () => {
  const p = ring(0, { grounds: [{ x0: -60, x1: 60, z0: -60, z1: 60, y: 3.2, kind: 'table' }] }), g = tableOf({ path: p }), top = new THREE.Mesh(new THREE.BoxGeometry(120, .4, 120, 120, 1, 120).translate(0, 3, 0), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); await need('tigertail'); const m = new Model('tigertail', '#fff');
  for (const [x, z, yaw] of [[0, 0, .3], [30, 10, 2], [-20, 22, 4]]) {
    m.root.position.set(x, 3.3, z); m.root.quaternion.setFromAxisAngle(V(0, 1, 0), yaw); m.stand(g, 0); for (const w of gaps(m, [top]).wheels) { expect(w).toBeGreaterThan(-.06); expect(w).toBeLessThan(.06); }
    const b = new THREE.Mesh(shadowSheet(2.5, 4)); b.position.set(x, 3.2, z); drape(b, g, 0, 0); b.updateMatrixWorld(true); const a = b.geometry.attributes.position; for (let i = 0; i < a.count; i++) expect(P.fromBufferAttribute(a, i).applyMatrix4(b.matrixWorld).y).toBeCloseTo(3.23, 1);
  }
  expect(g.below(V(80, 3.2, 0), 0)).toBeNaN(); // past the edge of the table there is nothing
});

describe('the shadow under one in a jump', () => {
  const plain = ring(0), at = (s: number) => plain.frame(s, newFrame()).pos.toArray() as [number, number, number], p = ring(0, { gap: { from: at(60), to: at(80) } }), floor = new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), deck = 4;
  const down = (y: number) => { const f = new THREE.Mesh(floor.clone().translate(0, y, 0), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); f.updateMatrixWorld(true); return f; }, holed = [...road(p, undefined, [], 0, 60), ...road(p, undefined, [], 80, p.length)];
  const lay = (g: Ground, s: number, high: number) => { const f = p.frame(s, newFrame()), b = new THREE.Mesh(shadowSheet(2.5, 4)); b.position.copy(f.pos); b.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(f.right, f.up, f.tan.clone().negate())); drape(b, g, s, high); const a = b.geometry.attributes.position, c = b.geometry.attributes.color; return Array.from({ length: a.count }, (_, i) => ({ y: a.getY(i) + deck, dark: c.getW(i) })); };
  it('lies on the road, softer the higher it flies', () => { const g = new Ground(p, [...holed, down(0)]); let last = 2; for (const high of [0, 1, 3, 6]) { const all = lay(g, 30, high); for (const { y, dark } of all) { expect(y).toBeCloseTo(deck + .03, 1); expect(dark).toBeLessThan(last); } last = Math.min(...all.map(x => x.dark)); } expect(lay(g, 30, 0)[0].dark).toBeCloseTo(1, 1); });
  it('falls on the floor under a gap, faintly, and never on a road that is not there', () => { const g = new Ground(p, [...holed, down(1)]); for (const { y, dark } of lay(g, 70, 2)) { expect(y).toBeCloseTo(1.03, 1); expect(dark).toBeLessThan(.35); expect(dark).toBeGreaterThan(0); } });
  it('is not seen at all with nothing below, and ends at the edge of the road', () => {
    for (const { dark } of lay(new Ground(p, holed), 70, 2)) expect(dark).toBe(0); const g = new Ground(p, [...holed, down(0)]);
    for (const { y, dark } of lay(g, 59.5, 1)) { if (dark) expect(Math.abs(y - deck - .03)).toBeLessThan(.1); } expect(lay(g, 59.5, 1).some(x => !x.dark)).toBe(true); expect(lay(g, 59.5, 1).some(x => x.dark > .5)).toBe(true);
  });
});
