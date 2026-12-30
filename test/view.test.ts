describe('what a driver sees of where the car is going', () => {
  const [, table] = roads[0], yaw = (v: Vector3) => Math.atan2(-v.x, -v.z), Y = V(0, 1, 0);
  /** A car moved by hand along a made-up line, so that this tests the view and nothing else: `at` says where it is, which way its nose points and how fast it goes, for every moment. */
  function film(at: (t: number) => { x: number; z: number; y?: number; nose: number; v: number; lost?: number; skid?: number }, secs: number, dt = DT, size: readonly [number, number] = SCREENS.desk, cutAt = Infinity) {
    const p = makePlayer(starters('car')[0], table) as PlayerCar, c = new PerspectiveCamera(60, size[0] / size[1], .3, 2400), cam = chaseState(), shots: { t: number; nose: number; view: number; pos: Vector3; x: number; y: number; z: number; pitch: number }[] = [], s = V(); cam.cut = true; p.progress = 40; p.lateral = 0; p.offRoad = true; let cut = false;
    for (let i = 0, n = Math.round(secs / dt); i <= n; i++) {
      const t = i * dt, a = at(t); p.pos.set(a.x, a.y ?? 60, a.z); p.quat.setFromAxisAngle(Y, a.nose); p.v = a.v; p.lost = a.lost ?? 0; p.h = a.nose; if (!cut && t >= cutAt) cut = cam.cut = true;
      chase(c, cam, p, table, { dt, now: t, intro: 0, shake: 0, time: t }); c.updateMatrixWorld(); s.copy(p.pos).project(c); const d = c.getWorldDirection(V()); shots.push({ t, nose: a.nose, view: yaw(d), pos: c.position.clone(), x: s.x, y: s.y, z: s.z, pitch: Math.asin(d.y) });
    }
    return shots;
  }
  /** Round and round at this many radians a second. */
  const circle = (rate: number, v: number) => (t: number) => ({ x: -Math.cos(rate * t) * v / rate, z: -Math.sin(rate * t) * v / rate, nose: rate * t, v });
  const off = (f: { nose: number; view: number }) => Math.abs(wrap(f.nose - f.view));

  it('stands perfectly still when the car does', () => { const f = film(() => ({ x: 0, z: 0, nose: 1, v: 0 }), 3); for (const s of f) { expect(s.pos.distanceTo(f[0].pos)).toBeLessThan(1e-6); expect(off(s)).toBeLessThan(1e-3); } });
  it('comes round with the nose, close behind it and with the car always on the picture, all the way round', () => {
    for (const size of Object.values(SCREENS)) for (const rate of [.8, -1.6, 2.6, 4]) { const f = film(circle(rate, 14), 6, DT, size); for (const s of f) { expect(off(s), `turning ${rate}`).toBeLessThan(.11 + Math.min(.47, Math.abs(rate) * .19)); expect(Math.abs(s.x)).toBeLessThan(.5); expect(Math.abs(s.y)).toBeLessThan(.8); expect(s.z).toBeLessThan(1); } }
  });
  it('does not swing about when left and right are tapped', () => {
    const wag = (t: number) => .09 * Math.sin(t * 2 * Math.PI / .36), f = film(t => ({ x: 0, z: -30 * t, nose: wag(t), v: 30 }), 3).filter(s => s.t > .5); expect(Math.max(...f.map(s => Math.abs(s.view))), 'a wagging nose hardly moves the view').toBeLessThan(.09 * .5);
    const g = film(t => ({ x: t < .5 ? 0 : -20 * Math.sin(.35) * (t - .5), z: t < .5 ? -20 * t : -10 - 20 * Math.cos(.35) * (t - .5), nose: t < .5 ? 0 : .35, v: 20 }), 2.5); expect(Math.max(...g.map(s => s.view)), 'and it never goes past a new direction').toBeLessThan(.352); expect(off(g.at(-1)!)).toBeLessThan(.03); expect(off(g.find(s => s.t > .85)!), 'which it soon has').toBeLessThan(.12);
  });
  it('looks over the nose in reverse and never flips about', () => { const f = film(t => ({ x: 0, z: t < 1 ? -8 * t : -8 + 9 * (t - 1), nose: 0, v: t < 1 ? 8 : -9 }), 4); for (const s of f) expect(off(s)).toBeLessThan(.02); });
  it('turns some of the way to where a sliding car is really going', () => {
    const f = film(t => ({ x: -30 * Math.sin(.4) * t, z: -30 * Math.cos(.4) * t, nose: 0, v: 30 }), 2).at(-1)!; expect(f.view).toBeGreaterThan(.08); expect(f.view).toBeLessThan(.25);
  });
  it('stays above and watches a car fall, and is behind it at once when it is put back', () => {
    const edge = 1, back = 2.1, f = film(t => t < edge ? { x: 0, z: -26 * t, nose: 0, v: 26 } : t < back ? { x: 0, z: -26 * t, y: 60 - 16 * (t - edge) ** 2, nose: 0, v: 26, lost: t - edge + .001 } : { x: 50, z: 40, nose: 2, v: 0 }, 3, DT, SCREENS.desk, back), at = (t: number) => f.find(s => s.t >= t - 1e-6)!, fall = f.filter(s => s.t > edge && s.t < back - .01);
    for (const s of fall) { expect(s.pos.y, 'never dives after it').toBeGreaterThanOrEqual(at(edge).pos.y - .01); expect(s.pos.y).toBeLessThan(at(edge).pos.y + 4); expect(Math.abs(s.x)).toBeLessThan(.6); expect(Math.abs(s.y), 'and keeps it in the picture').toBeLessThan(.95); expect(s.z).toBeLessThan(1); expect(s.pos.z, 'without going far out over the edge').toBeGreaterThan(-26 * edge - 6); }
    let jerk = 0; for (let i = 2; i < f.length; i++) if (f[i].t < back - .01) jerk = Math.max(jerk, f[i].pos.clone().sub(f[i - 1].pos).distanceTo(f[i - 1].pos.clone().sub(f[i - 2].pos))); expect(jerk, 'lets go of it softly').toBeLessThan(.12);
    const put = f.filter(s => s.t >= back - 1e-6); for (const s of put) { expect(s.pos.distanceTo(put[0].pos), 'one clean cut').toBeLessThan(1e-3); expect(off(s)).toBeLessThan(1e-3); }
  });
  it('shows the same at 30, 60 and 144 pictures a second', () => {
    const way = (t: number) => { const r = 1.1 * Math.sin(t * 1.7); return { x: -8 * Math.sin(t), z: -22 * t, nose: r, v: 24, skid: 0 }; }, films = [30, 60, 144].map(n => film(way, 3, 1 / n)); for (const t of [1, 1.5, 2, 2.5, 3]) { const [a, b, c] = films.map(f => f.find(s => s.t >= t - 1e-6)!); for (const o of [a, c]) { expect(o.pos.distanceTo(b.pos), `after ${t} s`).toBeLessThan(.25); expect(Math.abs(wrap(o.view - b.view))).toBeLessThan(.04); } }
  });
  it.each(roads)('stays over the table, out of the road and out of what stands about, for one who drives anywhere: %s', (id, w) => {
    const p = makePlayer(starters(w.kind)[0], w) as PlayerCar, c = new PerspectiveCamera(60, 16 / 9, .3, 2400), cam = chaseState(), s = V(), map = besideOf(w.path), solid = [...besideSolids(w)].flatMap(b => b.t === 'box' ? [b] : []); cam.cut = true; let t = 0, out = 0, off = 0, sunk = 0, inside = 0, jolt = 0, cuts = 0, all = 0, stuck = 0, seed = 7; const last = V(NaN), was = V(), rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, k = noControls(); let next = 0; p.onEvent = e => { if (e === 'respawn') { cam.cut = true; cuts++; last.x = NaN; } };
    while (t < 100 || off <= 200 && t < 500) { // barriers hold, so on some roads it takes a while to get off
      if (t > next) { next = t + .3 + rnd() * .9; k.gas = rnd() < .8; k.brake = !k.gas && rnd() < .8; k.steer = rnd() < .3 ? 0 : rnd() * 2 - 1; k.boost = rnd() < .2; k.drift = rnd() < .15; }
      t += DT; all++; p.update(DT, t, k); chase(c, cam, p, w, { dt: DT, now: t, intro: 0, shake: 0, time: t }); c.updateMatrixWorld(); const at = c.position; if (!p.lost) { s.copy(p.pos).project(c); if (Math.abs(s.x) > .75 || Math.abs(s.y) > .9 || s.z > 1) out++; }
      if (last.x === last.x) { const d = at.clone().sub(last); if (was.x === was.x) jolt = Math.max(jolt, d.distanceTo(was)); was.copy(d); } else was.x = NaN; last.copy(at);
      const within = !p.lost && solid.some(b => at.x > b.min.x && at.x < b.max.x && at.y > b.min.y && at.y < b.max.y && at.z > b.min.z && at.z < b.max.z); if (within) stuck++;
      if (!p.offRoad) continue; off++; const h = map.at(at.x, at.z, p.pos.y + 2); if (Number.isFinite(h) && at.y < h + .5) sunk++; if (within) inside++;
    }
    if (process.env.VIEW) console.log(id, { all, off, out, sunk, inside, stuck, cuts, jolt: jolt.toFixed(2) }); expect(off, 'it did leave the road').toBeGreaterThan(200); expect(out / all).toBeLessThan(.005); expect(stuck / all, 'in something, on the road or beside it').toBeLessThan(.01); expect(sunk / off, 'in the table').toBeLessThan(.01); expect(inside / off, 'in something').toBeLessThan(.06);
  }, 60000);
  it.each(roads)('keeps the car on the picture through a whole lap, and mostly looks where it points: %s', (_, w) => {
    const p = makePlayer(starters(w.kind)[0], w) as PlayerCar, c = new PerspectiveCamera(60, 16 / 9, .3, 2400), cam = chaseState(), s = V(); cam.cut = true; p.onEvent = e => { if (e === 'respawn') cam.cut = true; }; let t = 0, out = 0, far = 0, n = 0;
    while (p.progress < w.path.length && t < 90) { t += DT; p.update(DT, t, drive(p)); chase(c, cam, p, w, { dt: DT, now: t, intro: 0, shake: 0, time: t }); c.updateMatrixWorld(); if (p.lost) continue; n++; s.copy(p.pos).project(c); if (Math.abs(s.x) > .6 || Math.abs(s.y) > .85 || s.z > 1) out++; if (cam.fwd.dot(V(0, 0, -1).applyQuaternion(p.quat)) < .85) { far++; if (process.env.VIEW) console.log(Math.round(w.path.wrap(p.progress)), 'loop', w.path.loop[w.path.index(p.progress)], 'v', p.v.toFixed(0), 'leap', cam.leap.toFixed(2), 'drift', p.drifting.toFixed(2)); } }
    expect(out).toBe(0); expect(far / n).toBeLessThan(.03);
  }, 60000);
});
/** What the player sees while flying: the next hoop nearly always, a calm picture, and marks that tell the truth. `VIEW=1` prints the shares for every race. What is still missing is mostly hoops behind furniture or round a corner: raise the floors when hoops move. */
import { describe, expect, it } from 'vitest';
import { type InstancedMesh, Euler, Matrix4, PerspectiveCamera, Quaternion, Vector3 } from 'three';
import { passes } from '../src/airway';
import { drive } from '../src/bot';
import { besideOf, besideSolids } from '../src/beside';
import { chase, chaseState } from '../src/camera';
import { Rings } from '../src/fx';
import { V } from '../src/path';
import { PlayerCar } from '../src/car';
import { HAND, PlayerPlane } from '../src/plane';
import { makePlayer } from '../src/field';
import { RACES } from '../src/races';
import { type World, gatePos, noControls } from '../src/racers';
import { flies, starters } from '../src/specs';
import { blocked, flier, pilot } from './people';

declare const process: { env: Record<string, string | undefined> };
const DT = 1 / 60, DEG = 180 / Math.PI, SCREENS = { desk: [1280, 720], phone: [844, 390], upright: [390, 844] } as const, wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const worlds: [string, World][] = [], roads: [string, World][] = [];
for (const r of RACES) { const l = (await r.load()).layout(); (flies(l.world.kind) ? worlds : roads).push([r.id, l.world]); if (l.next && flies(l.next.kind)) worlds.push([r.id + '+', l.next]); }

/** Six flights by someone average. A hoop counts as seen when most of nine points on it are on the picture with nothing solid, nor the plane itself, in front; the last few metres before it do not count, as there it is all round the picture. */
function look(w: World, W: number, H: number) {
  let n = 0, seen = 0, off = 0, roll = 0; const turning: number[] = [], q = V(), s = V(), e = new Euler(), was = new Quaternion(), x = V(), y = V();
  for (let seed = 1; seed <= 6; seed++) {
    const list = starters(w.kind), p = makePlayer(list[seed % list.length], w) as PlayerPlane, hand = w.kind === 'copter' ? flier(seed, 'ordinary') : pilot(seed, 1), c = new PerspectiveCamera(60, W / H, .3, 2400), cam = chaseState(); p.place(-14, 2); p.v = 12; let t = 0, calm = 1; cam.fwd.set(0, 0, -1).applyQuaternion(p.quat); p.onEvent = v => { if (v === 'respawn') calm = 1; };
    while (!p.finish && t < 130) {
      t += DT; calm -= DT; p.update(DT, t, hand(p, t)); chase(c, cam, p, w, { dt: DT, now: t, intro: 0, shake: 0, time: t }); c.updateMatrixWorld();
      e.setFromQuaternion(c.quaternion, 'YXZ'); if (calm < 0) { roll = Math.max(roll, Math.abs(e.z)); off = Math.max(off, Math.abs(wrap(e.y - p.yaw))); turning.push(was.angleTo(c.quaternion) / DT * DEG); } was.copy(c.quaternion);
      const g = w.gates[p.nextGate % w.gates.length]; if (w.path.delta(w.path.wrap(p.progress), g.s) < 10) continue; n++; let ok = 0; x.crossVectors(g.dir, V(0, 1, 0)).normalize(); y.crossVectors(x, g.dir);
      for (let k = 0; k < 9; k++) {
        gatePos(g, t, q); if (k) q.addScaledVector(x, Math.cos(k * Math.PI / 4) * g.r * .9).addScaledVector(y, Math.sin(k * Math.PI / 4) * g.r * .9); s.copy(q).project(c); if (s.z > 1 || Math.abs(s.x) > .97 || Math.abs(s.y) > .97) continue;
        s.copy(q).sub(c.position).normalize(); const a = V().copy(p.pos).sub(c.position), d = a.dot(s); if (a.lengthSq() - d * d < 1.2) continue; if (!blocked(w, c.position, q.addScaledVector(s, -.5))) ok++;
      }
      if (ok > 4) seen++;
    }
  }
  turning.sort((a, b) => a - b); return { seen: seen / n, off: off * DEG, roll: roll * DEG, mean: turning[turning.length >> 1], quick: turning[Math.floor(turning.length * .95)] };
}

describe('the view from behind a plane', () => {
  it.each(worlds)('keeps the next hoop on the picture, and is calm: %s', (id, w) => {
    const all = Object.entries(SCREENS).map(([name, [W, H]]) => [name, look(w, W, H)] as const); if (process.env.VIEW) console.log(id.padEnd(9), all.map(([k, r]) => `${k} ${(r.seen * 100).toFixed(1)}%`).join('  '), `| turns ${all[0][1].mean.toFixed(0)}, mostly under ${all[0][1].quick.toFixed(0)} a second; off the nose at most ${all[0][1].off.toFixed(0)}, roll ${all[0][1].roll.toFixed(1)}`);
    for (const [name, r] of all) { expect(r.seen, `${name}: seen`).toBeGreaterThan(name === 'upright' ? .75 : .83); expect(r.off, `${name}: left on the picture is left for the plane`).toBeLessThan(85); expect(r.roll, `${name}: roll`).toBeLessThan(6); /* a helicopter's spiral never stops turning */ expect(r.mean, name).toBeLessThan(w.kind === 'copter' ? 50 : 45); if (w.kind === 'copter') expect(r.quick, name).toBeLessThan(130); }
  }, 60000);
  it('hardly stirs when a key is tapped, and does not jump when a hoop is passed', () => {
    const w = worlds[0][1], p = new PlayerPlane(starters(w.kind)[0], w, true), c = new PerspectiveCamera(60, 1.7), cam = chaseState(), was = new Quaternion(), e = new Euler(); p.place(-14, 0); p.v = 38; cam.fwd.set(0, 0, -1).applyQuaternion(p.quat); let t = 0, most = 0, jump = 0, rate = 0, last = 0, roll = 0; const hand = pilot(2, .3);
    while (p.nextGate < 12 && t < 40) { t += DT; const k = p.nextGate; p.update(DT, t, hand(p, t)); chase(c, cam, p, w, { dt: DT, now: t, intro: 0, shake: 0, time: t }); last = rate; rate = was.angleTo(c.quaternion) / DT * DEG; was.copy(c.quaternion); if (k !== p.nextGate) jump = Math.max(jump, Math.abs(rate - last)); if (t > 1) most = Math.max(most, Math.abs(rate - last)); }
    expect(jump).toBeLessThan(20); expect(most).toBeLessThan(60);
    const free = { ...w, colliders: [], movers: [], winds: [] } as World, f = new PlayerPlane(starters(w.kind)[0], free, true); f.place(w.gates[0].s - 70, 0); f.v = 40; const s = chaseState(); s.fwd.set(0, 0, -1).applyQuaternion(f.quat); const turn: number[] = [], nose: number[] = [];
    for (let i = 0; i < 40; i++) { f.update(DT, i * DT, { ...noControls(), steer: i > 20 && i < 27 ? 1 : 0 }); chase(c, s, f, free, { dt: DT, now: i * DT, intro: 0, shake: 0, time: i * DT }); e.setFromQuaternion(c.quaternion, 'YXZ'); if (i >= 20) { turn.push(e.y); nose.push(f.yaw); roll = Math.max(roll, Math.abs(e.z)); } }
    const swing = (a: number[]) => Math.max(...a) - Math.min(...a); expect(swing(nose)).toBeGreaterThan(.03); expect(swing(turn)).toBeLessThan(swing(nose) * .6); expect(roll * DEG).toBeLessThan(2);
  });
});

describe('the aiming mark', () => {
  /** Lets go of everything at many places and turns, and flies on to the hoop: when lined up is claimed, it has to go through. */
  it('never says lined up to a plane that will miss, sway included', () => {
    let said = 0, kept = 0, through = 0; for (const [, w] of worlds) { const free = { ...w, colliders: [], movers: [], winds: [] } as World;
      w.gates.forEach((g, k) => { if (g.gold) return; for (const yaw of [-.3, -.12, 0, .1, .25]) for (const back of [25, 45]) for (const t0 of [0, 1.7]) for (const hold of [0, -1, 1]) {
        const p = makePlayer(starters(w.kind)[0], free) as PlayerPlane, at = gatePos(g, t0, V()); p.place(g.s - back, 0); p.v = p.tune.top * .95; p.pos.copy(at).addScaledVector(g.dir, -back); p.yaw += yaw; p.nextGate = k; let t = t0; const held = { ...noControls(), steer: hold, pitch: -hold * .7 }; for (let i = 0; i < 9; i++) p.update(DT, t += DT, hold ? held : noControls()); if (p.nextGate !== k) continue; const ok = passes(p, g, t) < g.r; let hit = false; p.onEvent = e => { if (e === 'gate') hit = true; };
        for (let i = 0; i < 150 && p.nextGate === k; i++) p.update(DT, t += DT, noControls()); through += +hit; if (ok) { said++; kept += +hit; }
      } }); }
    if (process.env.VIEW) console.log(`lined up: said ${said}, went through ${kept}; all that went through ${through}`); expect(said).toBeGreaterThan(100); expect(kept / said).toBeGreaterThan(.99); expect(said / through).toBeGreaterThan(.5);
  });
  it('opens the hoop just wide enough for a near miss that counts, and not for one that does not', () => {
    const w = { ...worlds[0][1], colliders: [], movers: [], winds: [] } as World, k = w.gates.findIndex(g => !g.gold && !g.sway), g = w.gates[k], m = new Matrix4(), s = new Vector3();
    const wide = (off: number) => { const p = new PlayerPlane(starters(w.kind)[0], w, true), r = new Rings(w.gates, w.path); p.nextGate = k; p.place(g.s - 14, 0); p.v = 40; p.yaw = Math.atan2(-g.dir.x, -g.dir.z); p.pos.copy(g.pos).addScaledVector(g.dir, -14).addScaledVector(V().crossVectors(g.dir, V(0, 1, 0)).normalize(), off); let most = 0, t = 0; while (p.nextGate === k && t < .3) { p.update(DT, t += DT, noControls()); r.tick(DT, t, k, p.progress, t, p); (r.group.children[0] as InstancedMesh).getMatrixAt(k, m); most = Math.max(most, s.setFromMatrixScale(m).x * 6); } return most; };
    expect(wide(0)).toBeLessThan(g.r * 1.03); expect(wide(g.r + HAND.room - .6)).toBeGreaterThan(g.r + HAND.room - 1); expect(wide(g.r + HAND.room + 4)).toBeLessThan(g.r * 1.03);
  });
});

describe('what a driver sees of a jump', () => {
  const lap = (w: World, [W, H]: readonly [number, number], still = false) => {
    const p = makePlayer(starters(w.kind)[0], w) as PlayerCar, c = new PerspectiveCamera(60, W / H, .3, 2400), cam = chaseState(), s = V(), ds = w.path.ds; p.onEvent = () => {}; cam.fwd.set(0, 0, -1).applyQuaternion(p.quat); let t = 0, n = 0, seen = 0, out = 0, bob = 0, dip = 0, was = NaN, rate = NaN;
    while (p.progress < w.path.length * 1.05 && t < 90) {
      t += DT; p.update(DT, t, drive(p)); chase(c, cam, p, w, { dt: DT, now: t, intro: 0, shake: 0, time: t, still }); c.updateMatrixWorld(); dip = Math.min(dip, cam.dip); const at = w.path.wrap(p.progress), y = s.copy(p.pos).project(c).y;
      const near = p.lim.jumps.find(j => { const lip = w.path.delta(at, j.a * ds), far = w.path.delta(at, j.b * ds); return lip < p.v * .4 && far > 0; }); if (!near) { was = rate = NaN; continue; }
      if (Math.abs(s.x) > .8 || Math.abs(y) > .85 || s.z > 1) out++; if (rate === rate) bob = Math.max(bob, Math.abs(y - was - rate)); rate = y - was; was = y;
      s.copy(w.path.pos[(near.b + Math.round(4 / ds)) % w.path.n]).project(c); n++; if (s.z < 1 && Math.abs(s.x) < .95 && Math.abs(s.y) < .95) seen++;
    }
    return { n, seen: seen / Math.max(1, n), out, bob, dip };
  };
  it.each(roads)('has the landing on the picture from well before the lip, and never bobs: %s', (id, w) => {
    for (const [name, size] of Object.entries(SCREENS)) { const r = lap(w, size); if (process.env.VIEW) console.log(id, name, r); expect(r.out, `${name}: the car itself`).toBe(0); if (r.n) expect(r.seen, `${name}: landing`).toBeGreaterThan(.97); expect(r.bob, `${name}: moves evenly`).toBeLessThan(.02); expect(r.dip, `${name}: dips gently`).toBeGreaterThan(-.35); }
    expect(lap(w, SCREENS.desk, true).dip, 'none for those who asked for less movement').toBe(0);
  }, 60000);
});
