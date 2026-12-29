// Measures, inside the running game, how far vehicles sink into or float over the things around them. Loaded by tools/clip_run.mjs.
// Sunk and float are in units (a car is about 1.8 wide and 3 long); cuts counts edges of the vehicle that pass through a face of the room.
const T = __game.THREE, V = (x, y, z) => new T.Vector3(x, y, z), CELL = 3, at = new T.Box3();
const key = (x, y, z) => x + ',' + y + ',' + z;

/** All faces of the room, in boxes of CELL units. `moving`: things that move by themselves are taken where they are at each look, not where they were at the first. */
export function room(group, skip = /^(sky|glow|dust)/, moving = true) {
  const grid = new Map(), wide = [], names = [], movers = []; group.updateMatrixWorld(true);
  group.traverse(o => { if (!o.isMesh || !o.visible || skip.test(o.material?.name ?? '')) return;
    if (moving && o.matrixAutoUpdate) { o.geometry.boundingBox ?? o.geometry.computeBoundingBox(); movers.push({ o, id: names.push((o.parent?.name || o.name) + '/' + (o.material?.name ?? '')) - 1 }); return; } // rooms.ts lets only the matrices of movers follow
    const g = o.geometry, p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count, id = names.push((o.parent?.name || o.name) + '/' + (o.material?.name ?? '')) - 1, v = [V(), V(), V()];
    for (let i = 0; i < n; i += 3) {
      for (let k = 0; k < 3; k++) v[k].fromBufferAttribute(p, ix ? ix.getX(i + k) : i + k).applyMatrix4(o.matrixWorld);
      const t = { a: v[0].clone(), b: v[1].clone(), c: v[2].clone(), id }, lo = v[0].clone().min(v[1]).min(v[2]).divideScalar(CELL).floor(), hi = v[0].clone().max(v[1]).max(v[2]).divideScalar(CELL).floor();
      if ((hi.x - lo.x + 1) * (hi.y - lo.y + 1) * (hi.z - lo.z + 1) > 60000) continue;
      if ((hi.x - lo.x + 1) * (hi.y - lo.y + 1) * (hi.z - lo.z + 1) > 4000) { wide.push([new T.Box3().setFromPoints(v), t]); continue; }
      for (let x = lo.x; x <= hi.x; x++) for (let y = lo.y; y <= hi.y; y++) for (let z = lo.z; z <= hi.z; z++) { const k = key(x, y, z), l = grid.get(k); if (l) l.push(t); else grid.set(k, [t]); }
    } });
  return { names, near(box) { const s = new Set(wide.filter(w => w[0].intersectsBox(box)).map(w => w[1])), lo = box.min.clone().divideScalar(CELL).floor(), hi = box.max.clone().divideScalar(CELL).floor(); for (let x = lo.x; x <= hi.x; x++) for (let y = lo.y; y <= hi.y; y++) for (let z = lo.z; z <= hi.z; z++) for (const t of grid.get(key(x, y, z)) ?? []) s.add(t);
    for (const { o, id } of movers) { o.updateWorldMatrix(true, false); if (!at.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld).intersectsBox(box)) continue; const p = o.geometry.attributes.position, ix = o.geometry.index, pts = Array.from({ length: p.count }, (_, i) => V().fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld)); for (let i = 0, n = ix ? ix.count : p.count; i < n; i += 3) { const [a, b, c] = [0, 1, 2].map(k => pts[ix ? ix.getX(i + k) : i + k]); s.add({ a, b, c, id }); } }
    return [...s]; } };
}

const shapes = new Map();
/** Points and edges of a vehicle in the space of each of its meshes. */
function shape(m) {
  let s = shapes.get(m.geometry); if (s) return s; const p = m.geometry.attributes.position, ix = m.geometry.index, at = new Map(), pts = [], of = [];
  for (let i = 0; i < p.count; i++) { const v = V().fromBufferAttribute(p, i), k = v.toArray().map(x => x.toFixed(3)).join(); let j = at.get(k); if (j === undefined) { j = pts.push(v) - 1; at.set(k, j); } of.push(j); }
  const edges = new Set(); for (let i = 0; i < (ix ? ix.count : p.count); i += 3) for (let k = 0; k < 3; k++) { const a = of[ix ? ix.getX(i + k) : i + k], b = of[ix ? ix.getX(i + (k + 1) % 3) : i + (k + 1) % 3]; if (a !== b) edges.add(a < b ? a * 1e6 + b : b * 1e6 + a); }
  s = { pts, edges: [...edges].map(e => [Math.floor(e / 1e6), e % 1e6]) }; shapes.set(m.geometry, s); return s;
}
const e1 = V(), e2 = V(), q = V(), r = V(), d = V();
function hit(o, dir, t) { e1.subVectors(t.b, t.a); e2.subVectors(t.c, t.a); q.crossVectors(dir, e2); const det = e1.dot(q); if (Math.abs(det) < 1e-9) return -1; const u = r.subVectors(o, t.a).dot(q) / det; if (u < 0 || u > 1) return -1; const w = r.cross(e1), v = dir.dot(w) / det; if (v < 0 || u + v > 1) return -1; return e2.dot(w) / det; }
/** First face met going down from p, at most `far` away. */
const drop = (p, down, tris, far) => { let best = far, id = -1; for (const t of tris) { const h = hit(p, down, t); if (h > 1e-4 && h < best) { best = h; id = t.id; } } return [best, id]; };

/** One vehicle where it stands now. `up` is away from the road; without it (planes) only cuts are counted. With it, `high` has those cuts that are over .1 above the bottom of the wheel, or of the body, they belong to: how deep a bottom goes in is measured by itself, and one that only grazes the road is no fault, but a wing in a rail is. */
export function check(space, root, up, tyres = true) {
  root.updateMatrixWorld(true); const box = new T.Box3(), parts = [];
  root.traverse(o => { if (!o.isMesh || !o.visible || o.renderOrder === 2 || o.material?.isShaderMaterial) return; const s = shape(o), pts = s.pts.map(v => v.clone().applyMatrix4(o.matrixWorld)); pts.forEach(p => box.expandByPoint(p)); let w = o; while (w && !/^wheel_/.test(w.name) && w !== root) w = w.parent; parts.push({ s, pts, wheel: w && w !== root ? w : null }); });
  const tris = space.near(box.clone().expandByScalar(1.5)).filter(t => box.clone().expandByScalar(1.5).intersectsTriangle(new T.Triangle(t.a, t.b, t.c))), out = { cuts: 0, into: {} };
  const foot = new Map(); if (up) { const down = up.clone().negate(); out.wheels = {}; out.body = 0; out.high = 0; out.highInto = {}; for (const { pts, wheel } of parts) for (const p of pts) foot.set(wheel, Math.min(foot.get(wheel) ?? Infinity, p.dot(up)));
    for (const { pts, wheel } of parts) {
      const c = wheel && wheel.getWorldPosition(V()); let low = pts.map(p => [p, p.dot(up)]).sort((a, b) => a[1] - b[1]); const floor = low[0][1]; low = wheel ? low.slice(0, 60) : low.filter((x, i) => i % 5 === 0 && x[1] < floor + .5); let gap = 9;
      for (const [p, h] of low) { const lift = wheel ? c.dot(up) - h : .6, [far] = drop(p.clone().addScaledVector(up, lift), down, tris, 3), g = far - lift; gap = Math.min(gap, g); }
      if (wheel) out.wheels[wheel.name.slice(6)] = +Math.min(out.wheels[wheel.name.slice(6)] ?? 9, gap).toFixed(3); else out.body = +Math.min(out.body, gap).toFixed(3);
    } }
  // Edges through faces, with the faces sorted into small boxes so that each edge meets only its neighbours.
  const small = new Map(), S = .5, bb = new T.Box3(), tr = new T.Triangle();
  for (const t of tris) { const lo = t.a.clone().min(t.b).min(t.c).max(box.min).divideScalar(S).floor(), hi = t.a.clone().max(t.b).max(t.c).min(box.max).divideScalar(S).floor(); tr.set(t.a, t.b, t.c);
    for (let x = lo.x; x <= hi.x; x++) for (let y = lo.y; y <= hi.y; y++) for (let z = lo.z; z <= hi.z; z++) { bb.min.set(x * S, y * S, z * S); bb.max.set((x + 1) * S, (y + 1) * S, (z + 1) * S); if (!bb.intersectsTriangle(tr)) continue; const k = key(x, y, z), l = small.get(k); if (l) l.push(t); else small.set(k, [t]); } }
  if (small.size) for (const { s, pts, wheel } of parts) { if (wheel && !tyres) continue; const from = up ? foot.get(wheel) + .1 : 0; for (const [i, j] of s.edges) { const a = pts[i], b = pts[j]; d.subVectors(b, a); let cut = -1, along = 0;
    for (let k = 0; k <= 2 && cut < 0; k++) { const l = small.get(key(Math.floor((a.x + d.x * k / 2) / S), Math.floor((a.y + d.y * k / 2) / S), Math.floor((a.z + d.z * k / 2) / S))); if (l) for (const t of l) { const h = hit(a, d, t); if (h > .001 && h < .999) { cut = t.id; along = h; if (!up || a.dot(up) + d.dot(up) * h > from) break; } } }
    if (cut >= 0) { out.cuts++; const n = space.names[cut]; out.into[n] = (out.into[n] ?? 0) + 1; if (up && a.dot(up) + d.dot(up) * along > from) { out.high++; out.highInto[n] = (out.highInto[n] ?? 0) + 1; } } } }
  return out;
}

const nap = ms => new Promise(f => setTimeout(f, ms));
/** Every vehicle of this kind on the home or garage screen, turned all the way round. */
export async function showroom(turns = 12, only) {
  const s = __game.show, space = room(s.room.group), air = s.air, out = [], up = V(0, 1, 0).applyQuaternion(s.star.q);
  for (let who = 0; who < s.list.length; who++) {
    if (only && !only.includes(s.list[who].id)) continue;
    s.swap(who); for (let i = 0; i < 100 && s.cast[0]?.m.id !== s.list[who].id; i++) await nap(100); if (s.cast[0].m.id !== s.list[who].id) { out.push({ id: s.list[who].id, missing: true }); continue; }
    const line = { id: s.list[who].id, sunk: 0, float: 0, body: 0, cuts: 0, at: 0, into: {}, ...air ? {} : { high: 0, highAt: 0, highInto: {} } };
    for (let k = 0; k < turns; k++) {
      s.came = 9; s.speed = 0; s.turn = k / turns * Math.PI * 2; s.tick(1e-4, innerWidth / innerHeight); const c = check(space, s.cast[0].m.root, air ? undefined : up);
      if (c.wheels) { const w = Object.values(c.wheels); line.sunk = Math.min(line.sunk, ...w); line.float = Math.max(line.float, ...w); line.body = Math.min(line.body, c.body); if (!k) line.first = c.wheels; }
      if (c.cuts > line.cuts) { line.cuts = c.cuts; line.at = Math.round(k / turns * 360); line.into = c.into; }
      if (c.high > line.high) { line.high = c.high; line.highAt = Math.round(k / turns * 360); line.highInto = c.highInto; }
    }
    out.push(line);
  }
  return out;
}

/** Steps the race without drawing it, which is most of the work. */
function steps(n) { const g = __game.renderer, draw = g.render; g.render = () => {}; try { __game.step(n); } finally { g.render = draw; } }
/**
 * Everyone in a race, every `gap` frames for `n` looks. Goes on into a second leg; `leg: 1` drives there first without looking.
 * Who is on wheels and who is in the air is asked of each vehicle at each look. `legs` has the count for each leg; the rest is for all of it.
 * The front wheel of a bike in a wheelie is up on purpose, but only by as much as its `rear` lifts it: that is not called floating, anything higher is. `reared` counts the looks that passed for this reason alone, `rearedTo` is the highest such wheel.
 */
export async function drive(n = 60, gap = 20, { leg = 0 } = {}) {
  for (let k = 0; __game.race.leg < leg; k++) { if (k > 600 || !__game.race.room.next) throw new Error('never came to leg ' + leg); steps(20); if (k % 10 === 9) await nap(0); }
  let r = __game.race, space = room(r.room.group); const up = V(), bad = [], sum = { looks: 0, sunk: 0, float: 0, body: 0 }, ids = {}, legs = {};
  for (let k = 0; k < n; k++) { steps(gap); const now = __game.race; if (!now) break; if (now !== r) { if (now.room !== r.room) break; if (now.room.group !== r.room.group) space = room(now.room.group); r = now; }
    const L = r.world.path.length, of = legs[r.leg] ??= { kind: r.world.kind, looks: 0, bad: 0, reared: 0, rearedTo: 0 };
    r.racers.forEach((x, i) => { const m = r.models[i]; if (!m.root.visible) return; const flies = !['car', 'bike'].includes(x.spec.kind), fly = flies || x.airborne || x.alt > 0; up.set(0, 1, 0).applyQuaternion(x.quat); const c = check(space, m.root, fly ? undefined : up.clone()); sum.looks++; of.looks++;
      const w = c.wheels ? Object.values(c.wheels) : [0], sunk = Math.min(...w), z = f => m.wheels.find(q => q.front === f).o.position.z, raised = c.wheels && x.spec.kind === 'bike' && x.rear > 0 ? (z(false) - z(true)) * Math.sin(x.rear) : 0,
        float = Math.max(...raised ? Object.entries(c.wheels).map(([n, g]) => n[0] === 'f' && g <= raised + .15 ? Math.min(g, 0) : g) : w), e = ids[m.id] ??= { sunk: 0, float: 0, body: 0, cuts: 0 };
      e.sunk = Math.min(e.sunk, sunk); e.float = Math.max(e.float, float); e.body = Math.min(e.body, c.body ?? 0); e.cuts = Math.max(e.cuts, c.cuts); if (c.high > (e.high ?? 0)) { e.high = c.high; e.highAt = +((x.progress % L) / L).toFixed(4); e.highInto = c.highInto; }
      if (fly && c.cuts) e.hits = (e.hits ?? 0) + 1;
      const fine = !(sunk < -.06 || float > .15 || (c.body ?? 0) < -.03 || (fly && c.cuts)); if (fine && Math.max(...w) > .15) { of.reared++; of.rearedTo = Math.max(of.rearedTo, ...w); }
      if (!fine) { of.bad++; bad.push({ id: m.id, me: !i, leg: r.leg, air: fly, s: +((x.progress % L) / L).toFixed(4), lat: +(x.lateral ?? 0).toFixed(1), sunk, float, body: c.body, cuts: c.cuts, into: c.cuts ? Object.entries(c.into).sort((a, b) => b[1] - a[1]).slice(0, 2).map(x => x.join(':')).join(' ') : '' }); } }); if (k % 5 === 4) await nap(0); }
  return { ...sum, ids, legs, bad: bad.length, worst: bad.sort((a, b) => a.sunk + (a.body ?? 0) - a.cuts / 200 - b.sunk - (b.body ?? 0) + b.cuts / 200).slice(0, 14) };
}

/** Each car's front wheels against its own body, standing straight and turned as far as they go; and the length and width of every vehicle. */
export async function selves() {
  const s = __game.show, out = [], P = V();
  for (let who = 0; who < s.list.length; who++) { s.swap(who); for (let i = 0; i < 100 && s.cast[0]?.m.id !== s.list[who].id; i++) await nap(100); const m = s.cast[0].m; s.came = 9; s.turn = 0; s.tick(1e-4, 1.6);
    const root = m.root, back = root.matrixWorld.clone(), box = new T.Box3(), cuts = {}; root.updateMatrixWorld(true); back.copy(root.matrixWorld).invert();
    const body = new T.Group(); body.updateMatrixWorld = () => {}; const space = { names: [], tris: [] };
    root.traverse(o => { if (!o.isMesh || o.material?.isShaderMaterial) return; let w = o; while (w && w !== root && !/^wheel_/.test(w.name)) w = w.parent; const q = shape(o).pts; q.forEach(p => box.expandByPoint(P.copy(p).applyMatrix4(o.matrixWorld).applyMatrix4(back))); if (w === root) (o.userData.b = true); });
    const wheels = m.wheels ?? [];
    if (wheels.length) for (const steer of [0, 1, -1]) { m.tick(0, 0, steer, false); root.updateMatrixWorld(true); const g = room({ updateMatrixWorld() {}, traverse(f) { root.traverse(o => { if (o.userData.b && o.visible) f(o); }); } }, /^\0/, false);
      for (const w of wheels) { const only = { updateMatrixWorld() {}, traverse(f) { w.o.traverse(f); } }, c = check(g, only); cuts[w.o.name + (steer ? steer > 0 ? '>' : '<' : '')] = c.cuts; } }
    out.push([m.id, 'w', +(box.max.x - box.min.x).toFixed(2), 'z', +box.min.z.toFixed(2), +box.max.z.toFixed(2), 'y', +box.min.y.toFixed(2), +box.max.y.toFixed(2), JSON.stringify(cuts)].join(' ')); }
  return out;
}

/** The vehicles of a cover picture, where they are parked. */
export function parked() { const s = __game.show, space = room(s.room.group); return { L: s.world.path.length, cast: s.cast.map(({ m }) => { const c = check(space, m.root, s.air ? undefined : V(0, 1, 0).applyQuaternion(m.root.quaternion)); return [m.id, JSON.stringify(c)].join(' '); }) }; }
