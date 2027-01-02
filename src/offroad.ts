import * as THREE from 'three';
import { type Beside, HOP, NOT, REACH, STEP, VOID, WALL, besideOf } from './beside';
import { type PlayerCar, sizeOf } from './car';
import { type Path, type SurfaceKind, V, clamp, damp, lerp, newFrame } from './path';
import { GRAVITY } from './physics';
import type { Controls } from './racers';

/** Top speed beside the road, as a share of that on it. */
const SLOW = .66;
/** A drop deeper than this is a fall; one deeper than HOP is a moment in the air. */
const DROP = 3.2;
/** Stands for no barrier. */ export const FREE = 99;
/** How high the lip of the road is, and so how high one has to be to fly over it. How far past the edge a barrier still leads whoever comes along beside it round its end, and the widest gap between two that counts as closed, on the outside of a bend the second one. */
const LIP = .9, LEAD = 2.6, NEXT = [11, 24];
/** Pressing against a barrier: how much speed that takes a second if it goes straight in. After so many seconds without touching it, a touch is a new one, and after so many it is one that turns the nose along. How fast the nose comes round then, and how fast if the player steers away from it. */
const PRESS = 7, FRESH = .35, ALONE = 1, ALONG = 1.6, AWAY = 2;
/** Behind a barrier for so long, it is put back: from there it might not find the way. */
const BEHIND = 4;
/** Seconds from falling, or from being lost, until it stands on the road again. */
export const GONE = 1.2;
/** Held up by something for so long, or half as long again crawling along it, it is put back; on the road it may be this much further round than it drove, and a little more; it is put back so far before the place where it left; and so much road it gets before a jump or a loop. */
const HELD = 1.2, FAIR = 1.5, SPARE = 6, BEFORE = 6, RUNUP = 34;

/** Between two places of the body where it feels for things: less than a square, or a thin one gets in between them and then holds it from inside. */
const FEEL = .42;
/** How far it goes before the next crumb is dropped on its way, and how high a step it can take back up. */
const CRUMB = .4, UP = STEP + .15;
const f = newFrame(), t = V(), u = V(), r = V(), axis = V(), turnBy = new THREE.Quaternion(), lie = new THREE.Quaternion(), m4 = new THREE.Matrix4();
/** What keeps a vehicle on the road, left and right at every sample: how far from the middle its side is held, FREE where nothing does, and how high that is over the road. Lips and rails, and the rows of things beside it; `side` is how far past the edge the side of this vehicle gets before its wheels touch the lip. */
export function barriers(p: Path, map: Beside, side: number) {
  const n = p.n, plain = (i: number) => !p.gap[i] && !p.loop[i], rows = map.m?.rows, at = [new Float32Array(n), new Float32Array(n)], top = [new Float32Array(n), new Float32Array(n)], low = new Float32Array(n), end = [new Uint8Array(n), new Uint8Array(n)];
  for (const s of [0, 1]) {
    const line = new Float32Array(n).fill(FREE), high = new Float32Array(n); for (let i = 0; i < n; i++) if (plain(i)) { if (p.wall[i]) { line[i] = p.hw[i] + side; high[i] = LIP; } const o = rows?.[s][i] ?? NOT; if (o !== NOT && p.hw[i] + o / 10 < line[i]) { line[i] = p.hw[i] + o / 10; high[i] = Math.max(high[i], rows![s + 2][i] / 10); } }
    // The squares that the things stand on may reach a little further in than the things: nobody shall get caught on those first.
    const close: number[] = [], y = (i: number, d: number) => p.pos[i].y + p.right[i].y * d + .1; for (let i = 0; i < n; i++) if (line[i] < FREE && line[i] > p.hw[i] + side + .05) { const q = p.pos[i], T = p.tan[i], R = p.right[i], g = s ? 1 : -1; map.look(q.x, q.z, close);
      for (let d = p.hw[i] + .1; d < line[i] + .15; d += .1) if ([-.5, -.25, 0, .25, .5].some(a => map.spot(q.x + T.x * a + R.x * d * g, q.z + T.z * a + R.z * d * g, y(i, d * g), close) === WALL)) { line[i] = Math.min(line[i], d - .15); break; } }
    // From where a lip ends to where a row begins, or the other way round, it is one barrier too, if there is not much between them.
    for (let a = 0, d = s ? 1 : -1; a < n; a++) if (line[a] < FREE && line[(a + 1) % n] === FREE) { let bend = 0; for (let c = 1; c * p.ds < 2 * NEXT[1] && plain((a + c) % n); c++) {
      const b = (a + c) % n; bend += p.k[b] * d; if (line[b] === FREE) continue; const k = bend / c, wide = c * p.ds * Math.max(.3, 1 - k * (line[a] + line[b]) / 2);
      if (wide < NEXT[+(k < -.012)]) for (let o = 1; o < c; o++) { const j = (a + o) % n; line[j] = lerp(line[a], line[b], o / c); high[j] = Math.min(high[a], high[b]); } break;
    } }
    for (let i = 0; i < n; i++) { at[s][i] = line[i]; top[s][i] = high[i]; if (plain(i)) for (const g of [-1, 1]) for (let o = 1; o < 8; o++) { const j = (i + g * o + n) % n; if (!plain(j)) break; const l = line[j] + o * p.ds; if (l < at[s][i] && l < p.hw[i] + LEAD + side) { at[s][i] = l; top[s][i] = high[j]; } } }
  }
  for (let i = 0; i < n; i++) { low[i] = FREE; for (let o = -4; o < 5; o++) for (const a of at) low[i] = Math.min(low[i], a[(i + o + n) % n]); for (const s of [0, 1]) for (let o = -5; o < 6; o++) if (at[s][(i + o + n) % n] >= FREE) end[s][i] = 1; } return { at, top, low, end };
}
export type Barriers = ReturnType<typeof barriers>;
/** Worked out once for every course and width. */ const known = new WeakMap<Path, Map<number, Barriers>>();
export function barriersOf(p: Path, map: Beside, side: number) { let had = known.get(p); if (!had) known.set(p, had = new Map()); let bar = had.get(side); if (!bar) had.set(side, bar = barriers(p, map, side)); return bar; }
const turned = (a: number) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));

/**
 * Everything that happens to the player's car or bike at the edge of the road and beyond it. While `on` it drives here, in the directions of the room and not along the road, because beside a sharp bend one place belongs to several places of the road.
 * What is there comes from beside.ts; the road itself is worked out from its course. The car's own fields are kept filled in, so that nobody else has to know.
 */
export class OffRoad {
  /** It is not on the road, nor flying over it. */ on = false; /** How far round it was when it left. */ left = 0; /** What it stands on. */ kind: SurfaceKind = 'table';
  private x = 0; private y = 0; private z = 0; /** Where the nose points in the room: 0 is +x, a quarter turn to the right +z. */ private yaw = 0; private lat = 0; private vy = 0; private level = 0;
  private pitch = 0; private bank = 0; private went = 0; private time = 0; private wait = 0; /** How long it has been trying to get away from ax, az. */ private calm = 0; private braked = false; /** How long it has been grinding along something solid. */ private ground = 0; private touch = 0; private search = 0; /** How far its middle is past the edge, and whether the whole of it has been, which is when the player is told. */ private out = 0; private told = false; private behind = 0; /** So much further it still follows the way it came. */ private guide = 0; private ax = 0; private az = 0; /** Lost, but with ground under it. */ private stray = false; private down = false; private spin = 0;
  /** The way it came, as places it has stood at, and which way it was driving there: 1 forwards, -1 backwards. */ private way: { x: number; y: number; z: number; yaw: number; dir: number }[] = [];
  /** Samples of the road close by. */ private near: number[] = []; private nx = 0; private nz = 0;
  /** When it last touched a barrier; the same from the side of the road; how far the nose still turns along it, and how far it does so now. */ private last = -9; private inside = -9; /** How fast it went into it just now. */ private press = 0; private along = 0; private swing = 0;
  /** The deepest place of the body in a barrier: how deep, which way out that is, and how much the barrier closes in there. */ private deep = 0; private px = 0; private pz = 0; private slope = 0; /** Whether that is near its end, and whether the body is on the far side of it, not on that of the road. */ private end = false; private far = false;
  /** Whether the player has steered since it was put back, and where that was. */ private hand = true; private put0 = NaN;
  private map: Beside; private bar: Barriers;
  constructor(private c: PlayerCar) { const p = c.world.path; this.map = besideOf(p); this.bar = barriersOf(p, this.map, sizeOf(c)[2] - c.takes.lip); }

  // ---------------------------------------------------------------- the edge
  /** It has moved on the road, going `move` to the right. Barriers hold it there, however hard it goes in; where there is none it rolls off once its middle is past the edge. */
  edge(dt: number, move: number) {
    const c = this.c, p = c.world.path, i = p.index(c.progress), side = Math.sign(c.lateral), out = Math.abs(c.lateral) - p.hw[i]; if (Math.abs(c['steer']) > .1) this.hand = true; this.wait = Math.max(0, this.wait - dt);
    if (p.loop[i]) { const edge = p.hw[i] - c.takes.lip, l = out + c.takes.lip; if (l <= 0) return; c.lateral = side * Math.max(edge, edge + l - (Math.max(0, move * side) + 10) * dt); if (Math.sin(c.h) * side * c.v > 0) c.h -= c.h * damp(16, dt); return; }
    if (this.touches(0)) {
      const s = -this.pz, l = Math.hypot(1, this.slope), along = c.v * Math.cos(c.h), back = this.strike(dt, along, move, this.slope / l, -s / l); c.lateral -= s * Math.min(this.deep, (17 + Math.abs(c.v) * 1.3 + Math.abs(move)) * dt + .02); c.h += this.swing;
      if (back) { c['lat'] = -s * back; c['loose'] = 1; } return;
    }
    if (out > .2 && move * side > 0 && !p.gap[i]) this.leave();
  }
  /** Is some part of its body in a barrier, seen from the road? Only in one that reaches higher than `alt`. */
  private touches(alt: number) {
    const c = this.c, p = c.world.path, [nose, tail, half] = sizeOf(c), i = p.index(c.progress), { at, top, low } = this.bar; this.deep = 0; if (Math.abs(c.lateral) + Math.hypot(Math.max(nose, tail), half) < low[i]) return false;
    p.frame(c.progress, f); const cos = Math.cos(c.h), sin = Math.sin(c.h), bend = Math.max(.35, 1 - f.k * c.lateral);
    for (let k = 0; k < 6; k++) {
      const a = k < 2 ? nose : k < 4 ? -tail : 0, b = k & 1 ? half : -half, ds = a * cos - b * sin, dl = a * sin + b * cos + c.lateral, j = p.index(c.progress + ds / bend), q = p.pos[j], T = p.tan[j], R = p.right[j], n = (j + 1) % p.n;
      const x = f.pos.x + f.tan.x * ds + f.right.x * dl - q.x, y = f.pos.y + f.tan.y * ds + f.right.y * dl - q.y, z = f.pos.z + f.tan.z * ds + f.right.z * dl - q.z, d = x * R.x + y * R.y + z * R.z, s = +(d > 0), l0 = at[s][j], l1 = at[s][n]; if (l0 >= FREE || top[s][j] <= alt) continue;
      const slope = l1 >= FREE ? 0 : (l1 - l0) / p.ds, deep = Math.abs(d) - l0 - slope * clamp(x * T.x + y * T.y + z * T.z, 0, p.ds); if (deep > this.deep) { this.deep = deep; this.slope = slope; this.pz = s ? -1 : 1; }
    } return this.deep > 0;
  }
  /** It is up against a barrier with (nx, nz) pointing away from it, and goes (vx, vz). The harder it goes in, the more speed that takes; `swing` is how far the nose turns, which it only does along it at a light touch, or where the player steers. Returns how fast it is thrown back. */
  private strike(dt: number, vx: number, vz: number, nx: number, nz: number) {
    const c = this.c, now = c['clock'], free = now - this.last, all = Math.hypot(vx, vz), into = -(vx * nx + vz * nz), more = into - this.press; this.last = now; this.press = Math.max(0, into); this.swing = 0; if (into <= 0) return 0;
    const sq = clamp(into / all, 0, 1), way = Math.sign(vx * nz - vz * nx) || 1, hand = c['steer'] * (c.v < 0 ? -1 : 1); let back = 0;
    if (free > ALONE && sq < .26) this.along = Math.asin(sq); if (hand * way < -.2) this.along = 0;
    if (free > FRESH && into > 3) {
      c.v *= sq > .85 ? -.13 : 1 - .15 * sq - .85 * sq * sq; back = Math.min(3.5, into * .15); if (into > 6 && !this.wait) { this.wait = .5; c.onEvent('bump'); }
    } else { if (more > 8 && !this.wait) { this.wait = .5; c.onEvent('bump'); } /* slid along one to where it turns in: a knock, but it slides on */ c.v -= c.v * Math.min(1, PRESS * sq * sq / (Math.sqrt(1 - sq * sq) + .1) * dt); }
    if ((hand * way > .1 || sq > .95 && Math.abs(hand) > .1) && (hand * c.h < 0 || Math.cos(c.h) < -.3)) this.swing = Math.sign(hand) * Math.sqrt(Math.abs(hand)) * AWAY * dt; else if (this.along > 0) { const a = Math.min(this.along, ALONG * dt); this.along -= a; this.swing = way * a; }
    c['rub'] = Math.min(1, c['rub'] + dt * (.2 + 4 * sq)); if (all > 2) c['scrape'] = .15; return back;
  }
  /** Flying over the road or beside it: it only gets over a barrier if it is higher than that, and what stands taller beside it throws it back. True if it comes down beside the road and is dealt with here from now on. */
  air(dt: number) {
    const c = this.c, p = c.world.path, i = p.index(c.progress), l = Math.abs(c.lateral), s = Math.sign(c.lateral), k = +(s > 0), over = this.bar.at[k][i], past = l - p.hw[i];
    const wall = () => { p.frame(c.progress, f); const x = f.pos.x + f.right.x * c.lateral, z = f.pos.z + f.right.z * c.lateral; this.map.look(x, z, this.near); return this.map.spot(x, z, c['y'], this.near) === WALL; };
    if (past > 0 && wall()) { this.pz = -s; this.deep = past; }
    else if (c.alt <= 0 ? past > .3 : c['vy'] < 0 && (past > 2 || l > over && past > 0 && c.alt < this.bar.top[k][i])) { this.landed(); return true; }
    else if (l > over || !this.touches(c.alt)) return false;
    const e = -this.pz; c.lateral -= e * Math.min(this.deep, (17 + Math.abs(c.v)) * dt + .02); const into = c['across'] * e; if (into <= 0) return false;
    const T = p.tan[i], flat = Math.hypot(T.x, T.z) || 1, was = Math.atan2(c['across'], c['fore']); c['fx'] += T.z / flat * e * into * 1.25; c['fz'] -= T.x / flat * e * into * 1.25; c['across'] -= e * into * 1.25; c.v = Math.hypot(c['fx'], c['fz']); c['skew'] += turned(was - Math.atan2(c['across'], c['fore'])); if (into > 5 && !this.wait) { this.wait = .5; c.onEvent('bump'); } return false;
  }
  private leave() {
    const c = this.c; this.take(); this.left = c.progress; this.went = 0; const cos = Math.cos(this.yaw), sin = Math.sin(this.yaw), vx = c.v * cos - this.lat * sin, vz = c.v * sin + this.lat * cos, u = Math.hypot(vx, vz) || 1, own = this.way.pop()!;
    for (let k = 6; k > 0; k--) this.way.push({ ...own, x: this.x - vx / u * k * CRUMB, z: this.z - vz / u * k * CRUMB }); this.way.push(own); // it was on the road a moment ago
  }
  /** The whole of it is past the edge. */
  private tell() { if (this.told) return; this.told = this.c.offRoad = true; this.c.onEvent('off'); }
  /** Came down from a flight beside the road, no wheel on the ground yet. */
  landed() { const c = this.c; this.take(); this.left = c.safe; this.went = Math.max(0, c.progress - c.safe); c.flying = c.airborne = true; this.tell(); this.level = c.world.path.pos[c.world.path.index(c.progress)].y; }
  /** Short of the far side of a jump. */
  fell() { this.take(); this.left = this.c.safe; this.went = 0; this.c.v *= .35; this.fall(); }
  /** Takes over from the road, or from a flight over it. */
  private take() {
    const c = this.c, p = c.world.path; p.frame(c.progress, f); const road = Math.atan2(f.tan.z, f.tan.x), air = c.flying; this.yaw = road + c.h; this.x = f.pos.x + f.right.x * c.lateral; this.z = f.pos.z + f.right.z * c.lateral; this.y = air ? c['y'] : f.pos.y + f.right.y * c.lateral; this.vy = air ? c['vy'] : 0; this.level = this.y;
    const cos = Math.cos(this.yaw), sin = Math.sin(this.yaw); if (air) { const x = c['fx'], z = c['fz']; c.v = x * cos + z * sin; this.lat = z * cos - x * sin; } else { const go = c['lat'], s = Math.sin(c.h) * c.v; this.lat = clamp((go - s) * Math.cos(c.h), -16, 16); }
    t.set(0, 0, -1).applyQuaternion(c.quat); r.set(1, 0, 0).applyQuaternion(c.quat); this.pitch = clamp(Math.asin(clamp(t.y, -1, 1)), -.5, .5); this.bank = clamp(-Math.asin(clamp(r.y, -1, 1)) - c.lean, -.5, .5);
    this.on = true; this.stray = this.down = false; this.ax = this.x; this.az = this.z; this.time = this.wait = this.calm = this.ground = this.touch = this.guide = this.out = this.behind = 0; this.told = false; c['drop'](); c['skew'] = 0; c.drifting = 0; c['sag'] = 0; this.way.length = 0; this.crumb();
  }

  // ---------------------------------------------------------------- what is there
  /** At how many places of its body something is in the way if it stands there, the middle of it counting for many; `nx`, `nz` is then the way out. */
  private hits(x: number, z: number, yaw: number) {
    const [nose, tail, half] = sizeOf(this.c), cos = Math.cos(yaw), sin = Math.sin(yaw); let n = 0; this.nx = this.nz = 0;
    const feel = (a: number, b: number) => { const x1 = a * cos - b * sin, z1 = a * sin + b * cos; if (this.map.spot(x + x1, z + z1, this.y, this.near) !== WALL) return; n += a || b ? 1 : 9; const l = Math.hypot(x1, z1) || 1; this.nx -= x1 / l; this.nz -= z1 / l; };
    const na = Math.ceil((nose + tail) / FEEL), nb = Math.max(2, Math.ceil(2 * half / FEEL)); feel(0, 0); for (let i = 0; i <= na; i++) for (let k = 0; k <= nb; k += i && i < na ? nb : 1) feel(-tail + (nose + tail) * i / na, -half + 2 * half * k / nb);
    const l = Math.hypot(this.nx, this.nz); if (l > .01) { this.nx /= l; this.nz /= l; } else { this.nx = -cos; this.nz = -sin; } return n;
  }

  // ---------------------------------------------------------------- driving there
  update(dt: number, time: number, k: Controls) {
    const c = this.c, p = c.world.path; if (c.lost) { this.gone(dt); return; }
    this.time += dt; this.wait = Math.max(0, this.wait - dt); this.map.look(this.x, this.z, this.near); const air = c.flying, x0 = this.x, z0 = this.z, slow = c.tune.top * lerp(1 + (c.tune.boostTop - 1) * c['push'], SLOW, clamp((this.out - 1) / 5, 0, 1)) * c.glued; if (Math.abs(c['steer']) > .1) this.hand = true;
    if (!air) c['pedals'](dt, k, slow, Math.sin(this.pitch), false, c.v > slow * 1.1);
    const v = Math.abs(c.v), hand = c['steer'], side = Math.sign(hand), most = c.hold / Math.max(8, v); let turn = air ? 0 : side * c.lock(side, Math.abs(hand)) * (c.v < 0 ? -1 : 1); const skid = clamp((Math.abs(turn) / most - 1.1) * 2.5, 0, 1); c.skid += (skid - c.skid) * damp(8, dt);
    c['yaw'] = turn = clamp(turn, -most, most); if (!air) { this.lat -= this.lat * damp(6, dt); c.v -= Math.sign(c.v) * Math.min(v, c.skid * c.tune.scrub * 8 * dt); }
    this.touch = Math.max(0, this.touch - dt); this.search -= dt; const n = Math.max(1, Math.ceil((v + Math.abs(this.lat)) * dt / .35)); for (let i = 0; i < n; i++) this.move(dt / n, turn); this.movers(time, dt); if (!this.on) return;
    if (this.guide <= 0 && (!air || this.y - c.alt > this.level - UP)) this.crumb();
    this.went += Math.hypot(this.x - x0, this.z - z0);
    this.stand(dt, air); if (c.lost || !this.on) return;
    // Held up by something, or gone for too long.
    if (Math.hypot(this.x - this.ax, this.z - this.az) > 1 || air) { this.ax = this.x; this.az = this.z; this.calm = 0; } else if (k.gas || k.brake) this.calm += dt; if (k.brake && !this.braked) this.calm = Math.min(this.calm, .4); this.braked = k.brake;
    if (k.brake || !this.touch || Math.abs(c.v) > 8) this.ground = 0; else if (k.gas) this.ground += dt; const out = this.out = this.track(dt), cos = Math.abs(Math.cos(c.h)), [nose, , half] = sizeOf(c); if (out > cos * half + Math.sqrt(1 - cos * cos) * nose) this.tell();
    // Held by a barrier on the side of the road, or by the things of it, it can always get away by itself, and stands there for as long as nobody tries. Behind one, it may not.
    const over = this.bar.at[+(c.lateral > 0)][p.index(c.progress)], past = over < FREE && Math.abs(c.lateral) > over; if (c['clock'] - this.inside < .25 || !this.told && this.touch && over < FREE && !past && !k.brake && Math.abs(hand) < .1) this.calm = this.ground = 0;
    this.behind = past ? this.behind + dt * (this.touch ? 2 : 1) : Math.max(0, this.behind - dt);
    const held = HELD * (this.told ? 1 : 2.5); // half on the road it has more time to find its way
    if (this.behind > BEHIND || out > REACH - 2 || this.calm > held || this.ground > held * 1.5 || this.time > 14 && out > 6 || this.time > 40) { this.astray(); return; }
    this.pose(dt);
  }
  private crumb() {
    const w = this.way, l = w.at(-1), far = (q: { x: number; z: number }) => Math.hypot(q.x - this.x, q.z - this.z); if (l && far(l) < CRUMB) return;
    for (let i = w.length - 2; i >= 0 && i > w.length - 9; i--) if (far(w[i]) < CRUMB) { w.length = i + 1; return; } // on its way back
    w.push({ x: this.x, y: this.c.flying ? this.y - this.c.alt : this.y, z: this.z, yaw: this.yaw, dir: Math.sign(this.c.v) || 1 }); if (w.length > 200) w.shift();
  }
  /** Where something is in its way: the way it came is always free, so there it gets out again, driving the other way than it came in. Not up a step that it fell off. */
  private retreat(dt: number) {
    const { x, y, z, yaw } = this, was = this.hits(x, z, yaw); if (!this.follow(dt, was)) return false; if (this.hits(this.x, this.z, this.yaw) <= Math.max(was, 2)) return true; Object.assign(this, { x, y, z, yaw }); return false;
  }
  private follow(dt: number, was: number) {
    const w = this.way, dir = -Math.sign(this.c.v); let go = Math.abs(this.c.v) * dt; if (!w.length || !dir) return false;
    if (w[w.length - 1].dir !== dir) { // it has gone back another way than it came, into the next thing: over to the old way, where there is room, but never the wrong way for its wheels
      if (this.search > 0) return false; this.search = .2; const bx = -Math.cos(this.yaw) * dir, bz = -Math.sin(this.yaw) * dir, list = w.map((q, i) => ({ q, i, l: Math.hypot(q.x - this.x, q.z - this.z) })).filter(o => o.q.dir === dir && o.l < 5 && (o.q.x - this.x) * bx + (o.q.z - this.z) * bz > -.3 * o.l && o.q.y < this.y + UP).sort((a, b) => a.l - b.l);
      const to = list.find(({ q, l }) => { const n = Math.ceil(l / CRUMB); for (let i = 1; i < n; i++) if (this.hits(this.x + (q.x - this.x) * i / n, this.z + (q.z - this.z) * i / n, this.yaw + turned(q.yaw - this.yaw) * i / n) > was) return false; return true; }); if (!to) return false;
      w.length = to.i + 1; const n = Math.ceil(to.l / CRUMB), { x, y, z, yaw } = this; for (let i = n - 1; i >= 0; i--) { const k = i / n; w.push({ x: x + (to.q.x - x) * k, y, z: z + (to.q.z - z) * k, yaw: yaw + turned(to.q.yaw - yaw) * k, dir }); }
    }
    while (w.length) {
      const q = w[w.length - 1], dx = q.x - this.x, dz = q.z - this.z, l = Math.hypot(dx, dz); if (l > 3 * CRUMB || q.y > this.y + (w.length > 1 ? UP : 1.2) || w.length < 2 && l < .15) return false; if (q.y > this.y + .1) this.y += (q.y - this.y) * Math.min(1, go / Math.max(l, .1));
      if (l > go) { this.x += dx / l * go; this.z += dz / l * go; this.yaw += turned(q.yaw - this.yaw) * go / l; return true; } this.x = q.x; this.z = q.z; this.yaw += turned(q.yaw - this.yaw); go -= l; if (w.length < 2) return true; w.pop();
    } return false;
  }
  /** A barrier close by, seen from beside the road: where the body reaches through it, `deep` and the way out to the side its middle is on. Solid from both sides, for whoever is not higher or a storey below. */
  private fence(x: number, z: number, yaw: number) {
    const c = this.c, p = c.world.path, [nose, tail, half] = sizeOf(c), cos = Math.cos(yaw), sin = Math.sin(yaw), { at, top, end } = this.bar; this.deep = 0; this.end = false;
    /** Is its middle on the far side of the barrier just beside it? */
    const beyond = (i: number, k: number) => { const j = (i + p.n) % p.n, l0 = at[k][j], l1 = at[k][(j + 1) % p.n]; if (l0 >= FREE) return; const q = p.pos[j], T = p.tan[j], l = Math.hypot(T.x, T.z) || 1, dx = x - q.x, dz = z - q.z, a = (dx * T.x + dz * T.z) / l; return (k ? 1 : -1) * (dz * T.x - dx * T.z) / l > l0 + (l1 >= FREE ? 0 : (l1 - l0) * clamp(a / p.ds, 0, 1)); };
    for (const i of this.near) {
      if (at[0][i] >= FREE && at[1][i] >= FREE) continue; const q = p.pos[i], T = p.tan[i], l = Math.hypot(T.x, T.z) || 1, tx = T.x / l, tz = T.z / l, dx = x - q.x, dz = z - q.z, ca = dx * tx + dz * tz; if (Math.abs(ca) > 3.6) continue;
      const cd = dz * tx - dx * tz, up = this.y - q.y - cd * p.right[i].y; if (up < -1.6) continue;
      for (let k = 0; k < 2; k++) {
        const l0 = at[k][i], s = k ? 1 : -1; if (l0 >= FREE || up > top[k][i] || s * cd < 0) continue; const next = at[k][(i + 1) % p.n], slope = next >= FREE ? 0 : (next - l0) / p.ds, n = Math.hypot(1, slope);
        for (let m = 0; m < 6; m++) {
          const u = m < 2 ? nose : m < 4 ? -tail : 0, w = m & 1 ? half : -half, X = u * cos - w * sin, Z = u * sin + w * cos, a = ca + X * tx + Z * tz; if (a < -.3 || a > p.ds + .3) continue;
          const e = s * (cd + Z * tx - X * tz) - l0 - slope * clamp(a, 0, p.ds); if (Math.abs(e) <= this.deep) continue; const mid = beyond(i + Math.floor(ca / p.ds), k) ?? s * cd > l0 + slope * ca ? 1 : -1, deep = -e * mid / n; if (deep <= this.deep || deep > 3) continue;
          this.deep = deep; this.end = end[k][i] > 0; const r = s * mid / n, o = -mid * slope / n; this.px = -tz * r + tx * o; this.pz = tx * r + tz * o; this.far = mid > 0;
        }
      }
    } return this.deep;
  }
  /** One small step: with the barriers first, then with everything else that stands there. */
  private move(dt: number, turn: number) {
    const c = this.c, { x, z, yaw } = this, was = this.fence(x, z, yaw), fits = (yaw: number) => this.fence(this.x, this.z, yaw) <= Math.max(this.end ? sizeOf(c)[2] * .7 : this.guide > 0 ? .3 : .02, was); this.step(dt, turn); if (fits(this.yaw)) return; // meeting the end of one, or going back the way it came, it is in it for a moment, but never as far as its middle
    if (fits(yaw)) { this.yaw = yaw; return; } this.x = x; this.z = z; this.yaw = yaw; c.v -= c.v * damp(12, dt); this.lat = 0; this.inside = -9; this.turnTo(dt, 0, 0); // it stands there with its nose against the end of it
  }
  /** Nose against something it still turns to where the player steers, given a little room towards (nx, nz). */
  private turnTo(dt: number, nx: number, nz: number) {
    const c = this.c, hand = c['steer'] * (c.v < 0 ? -1 : 1), b = this.yaw + Math.sign(hand) * Math.sqrt(Math.abs(hand)) * AWAY * dt; if (Math.abs(hand) < .1) return false;
    for (const o of [0, .04, .1]) { const x = this.x + nx * o, z = this.z + nz * o; if (!this.hits(x, z, b) && this.fence(x, z, b) < .02) { this.x = x; this.z = z; this.yaw = b; return true; } } return false;
  }
  private step(dt: number, turn: number) {
    const c = this.c; let a = this.yaw + turn * dt, cos = Math.cos(a), sin = Math.sin(a), dx = (c.v * cos - this.lat * sin) * dt, dz = (c.v * sin + this.lat * cos) * dt;
    if (dt > 0 && this.fence(this.x + dx, this.z + dz, a) > 0) {
      const { px, pz } = this, back = this.strike(dt, dx / dt, dz / dt, px, pz); this.touch = .25; if (!this.far) this.inside = c['clock'];
      for (let k = 0, left = Math.hypot(dx, dz) + 8 * dt; k < 4 && this.deep > 0 && left > 0; k++) { const by = Math.min(this.deep + .005, left); left -= by; dx += this.px * by; dz += this.pz * by; this.fence(this.x + dx, this.z + dz, a); }
      if (this.swing) { const b = a + this.swing; if (this.fence(this.x + dx, this.z + dz, b) < .3 && !this.hits(this.x + dx, this.z + dz, b)) { dx += this.px * this.deep; dz += this.pz * this.deep; a = b; cos = Math.cos(a); sin = Math.sin(a); } }
      if (back) { c.v += back * (px * cos + pz * sin); this.lat += back * (pz * cos - px * sin); }
    }
    if (this.guide > 0) { this.guide -= Math.abs(c.v) * dt; if (Math.abs(c['steer']) < .2 && this.retreat(dt)) return; this.guide = 0; }
    if (!this.hits(this.x + dx, this.z + dz, a)) { this.x += dx; this.z += dz; this.yaw = a; return; }
    if (this.retreat(dt)) { this.guide = 6; return; }
    this.touch = .25; this.inside = -9; const hx = this.nx, hz = this.nz, was = this.hits(this.x, this.z, this.yaw);
    if (Math.abs(c.v) < 8 && this.turnTo(dt, hx, hz)) { c.v -= c.v * damp(8, dt); return; }
    if (was) { // already in it, such as a road that was level a moment ago: out of there
      const x = this.x + this.nx * 5 * dt, z = this.z + this.nz * 5 * dt; if (this.hits(x + dx, z + dz, this.yaw) <= was) { this.x = x + dx; this.z = z + dz; return; } if (this.hits(this.x + dx, this.z + dz, this.yaw) < was) { this.x += dx; this.z += dz; return; }
      if (this.hits(x, z, this.yaw) <= was) { this.x = x; this.z = z; } if (Math.hypot(c.v, this.lat) > 7 && !this.wait) { this.wait = .5; c.onEvent('bump'); c.v *= -.12; this.lat = 0; } c.v -= c.v * damp(25, dt); this.lat -= this.lat * damp(25, dt); return; // it does not get on that way, and the dial says so
    }
    const into = -(dx * hx + dz * hz) / dt, all = Math.hypot(dx, dz) / dt || 1; if (into > 0) {
      dx += hx * into * dt; dz += hz * into * dt; if (into > 7 && !this.wait) { this.wait = .5; c.onEvent('bump'); c.v *= -.12; this.lat = hz * cos * 2 - hx * sin * 2; }
      else { c.v *= 1 - Math.min(.9, (into / all) ** 2 * 25 * dt); this.lat *= 1 - Math.min(1, 8 * dt); }
    }
    for (const w of [a, this.yaw]) if (!this.hits(this.x + dx, this.z + dz, w)) { this.x += dx; this.z += dz; this.yaw = w; return; }
    if (!this.hits(this.x, this.z, a)) this.yaw = a; if (Math.abs(c.v) < 1) return; this.lat = 0; if (all > 7 && !this.wait) { this.wait = .5; c.onEvent('bump'); c.v *= -.12; } else c.v *= 1 - Math.min(1, 25 * dt); // wedged in: it stands
  }
  /** Things that move push it aside, as far as there is room; where there is none, it is put back before they roll over it. */
  private movers(time: number, dt: number) {
    const c = this.c, m = c['movers']; if (!m.list.length) return; m.to(time);
    m.list.forEach((o, i) => { const q = m.at[i], a = m.dir[i]; if (!this.on || c.ghost || this.y > q.y + o.h || this.y + 1.3 < q.y) return; let dx = this.x - q.x, dz = this.z - q.z; if (o.long) { const k = clamp(dx * a.x + dz * a.z, -o.long, o.long); dx -= a.x * k; dz -= a.z * k; }
      const l = Math.hypot(dx, dz) || 1, deep = o.r + c.takes.fat - l; if (deep <= 0) return; dx /= l; dz /= l; const x = this.x + dx * Math.min(deep, 14 * dt), z = this.z + dz * Math.min(deep, 14 * dt); if (!this.hits(x, z, this.yaw)) { this.x = x; this.z = z; } else if (deep > .4) { c.onEvent('bump'); c.respawn(); return; }
      const on = -(dx * Math.cos(this.yaw) + dz * Math.sin(this.yaw)) * Math.sign(c.v); if (on > .2) c.v *= 1 - Math.min(1, on * 14 * dt); if (!this.wait) { this.wait = .7; c.onEvent('bump'); } });
  }
  /** Up and down: on the ground, off a step, back on the road, or over the edge of it all. */
  private stand(dt: number, air: boolean) {
    const c = this.c, p = c.world.path; let h = this.map.spot(this.x, this.z, this.y, this.near); const { road: i, d } = this.map; if (h === WALL) h = this.y;
    if (h < (air ? this.level : this.y) - DROP) { if (this.beyond()) this.astray(); else this.fall(); return; }
    if (air) { this.y += this.vy * dt - GRAVITY / 2 * dt * dt; this.vy -= GRAVITY * dt; if (this.y > h) { c.alt = this.y - h; return; } c.impact = -this.vy; c.landings++; c.flying = c.airborne = false; if (c.impact > 7) c.onEvent('land'); c.alt = this.vy = 0; if (h - this.y < .6) this.y = h; }
    else if (h < this.y - HOP) { c.flying = c.airborne = true; this.level = this.y; this.vy = clamp(c.v * Math.sin(this.pitch), -9, 5); c.alt = this.y - h; return; }
    this.y += Math.min((h - this.y) * damp(25, dt), 12 * dt); c.alt = 0;
    if (i >= 0 && Math.abs(d) < p.hw[i] && this.time > .12) { const T = p.tan[i], side = Math.sign(d), vx = c.v * Math.cos(this.yaw) - this.lat * Math.sin(this.yaw), vz = c.v * Math.sin(this.yaw) + this.lat * Math.cos(this.yaw); if ((vz * T.x - vx * T.z) * side < 0 || Math.abs(d) < p.hw[i] - .5) this.back(i, d); }
  }
  /** Further out than the squares reach? */
  private beyond() { const p = this.c.world.path; let least = 99; for (let i = 0; i < p.n; i++) least = Math.min(least, Math.hypot(p.pos[i].x - this.x, p.pos[i].z - this.z) - p.hw[i]); return least > REACH - 1.5; }
  /** Where it is, seen from the stretch of road that it left. Returns how far it is from its edge. */
  private track(dt: number) {
    const c = this.c, p = c.world.path, from = p.index(c.progress); let best = Infinity, to = from;
    for (const way of [-1, 1]) for (let o = 0, i = from; o < 14; o++, i = (i + way + p.n) % p.n) { while (p.loop[i]) i = (i + way + p.n) % p.n; const q = p.pos[i], l = Math.hypot(q.x - this.x, q.z - this.z) + Math.abs(q.y - this.y) * .3; if (l < best) { best = l; to = i; } }
    const T = p.tan[to], q = p.pos[to], l = Math.hypot(T.x, T.z) || 1, tx = T.x / l, tz = T.z / l, dx = this.x - q.x, dz = this.z - q.z, was = c.lateral;
    c.progress += p.delta(p.wrap(c.progress), p.wrap(to * p.ds + clamp(dx * tx + dz * tz, -p.ds, p.ds))); c.lateral = dz * tx - dx * tz; c.h = turned(this.yaw - Math.atan2(tz, tx)); c.slide = clamp((c.lateral - was) / Math.max(dt, 1e-4), -40, 40); return Math.hypot(dx, dz) - p.hw[to];
  }
  private pose(dt: number) {
    const c = this.c, cos = Math.cos(this.yaw), sin = Math.sin(this.yaw), [nose, tail, half] = sizeOf(c), at = (a: number, b: number) => { const h = this.map.spot(this.x + a * cos - b * sin, this.z + a * sin + b * cos, this.y, this.near); return Math.abs(h - this.y) < 1.2 ? h : this.y; };
    let up = 0, over = 0; if (c.flying) up = clamp(Math.atan2(this.vy, 14) * .5, -.4, .3); else { up = Math.atan2(at(nose, 0) - at(-tail, 0), nose + tail); over = c.spec.kind === 'bike' ? 0 : Math.atan2(at(0, -half) - at(0, half), 2 * half); }
    this.pitch += (up - this.pitch) * damp(c.flying ? 3 : 12, dt); this.bank += (over - this.bank) * damp(12, dt); c['slip'] -= c['slip'] * damp(7, dt);
    const g = c.world.path.def.grounds?.find(g => Math.abs(g.y - this.y) < .6 && this.x > g.x0 && this.x < g.x1 && this.z > g.z0 && this.z < g.z1); this.kind = g?.kind ?? 'table'; this.put(this.pitch, this.bank, c['slip'], c['roll'](dt));
  }
  /** Its axes in t, u and r, before it leans or slides. */
  private frame(pitch: number, bank: number) {
    const cos = Math.cos(this.yaw), sin = Math.sin(this.yaw), P = Math.cos(pitch), S = Math.sin(pitch); t.set(cos * P, S, sin * P); u.set(-cos * S, P, -sin * S); r.set(-sin, 0, cos);
    if (bank) { const a = Math.cos(bank), b = Math.sin(bank); axis.copy(r); r.multiplyScalar(a).addScaledVector(u, -b); u.multiplyScalar(a).addScaledVector(axis, b); }
  }
  private put(pitch: number, bank: number, yaw: number, roll: number) {
    this.frame(pitch, bank); this.c.pos.set(this.x, this.y, this.z); this.c['orient'](t, u, r, yaw, roll);
  }

  // ---------------------------------------------------------------- and back
  /** Its wheels are on the road again: it drives on from there, unless that is much further round than it has come by itself. */
  private back(i: number, d: number) {
    const c = this.c, p = c.world.path, q = p.pos[i], T = p.tan[i], l = Math.hypot(T.x, T.z), s = p.wrap(i * p.ds + clamp(((this.x - q.x) * T.x + (this.z - q.z) * T.z) / l, -p.ds, p.ds)), gain = p.delta(p.wrap(this.left), s);
    if (Math.abs(gain) > this.went * FAIR + SPARE) { this.astray(); return; }
    c.progress = this.left + gain; c.lateral = d;
    for (let k = 0; k < 4; k++) { p.frame(c.progress, f); const { tan, right } = f, dx = this.x - f.pos.x, dz = this.z - f.pos.z, det = tan.x * right.z - tan.z * right.x; if (Math.abs(det) < .2) break; c.lateral = (tan.x * dz - tan.z * dx) / det; c.progress += clamp((dx * right.z - dz * right.x) / det / Math.max(.35, 1 - f.k * c.lateral), -1, 1); }
    p.frame(c.progress, f); c.lateral = clamp(c.lateral, -p.hw[i], p.hw[i]); c.h = turned(this.yaw - Math.atan2(f.tan.z, f.tan.x)); c['lat'] = c.v * Math.sin(c.h) + this.lat * Math.cos(c.h); c['loose'] = Math.min(1, Math.abs(this.lat) / 4);
    c['sag'] = clamp(this.y - f.pos.y - f.right.y * c.lateral, -1, 0); this.frame(this.pitch, this.bank); c['settle'] = clamp(-Math.asin(clamp(u.dot(f.tan), -1, 1)), -.6, .6); c['rock'] = clamp(Math.asin(clamp(u.dot(f.right), -1, 1)), -.6, .6); this.on = c.offRoad = c.flying = c.airborne = false; if (this.told) c.onEvent('back');
  }
  private lose() { const c = this.c; c.lost = 1e-3; c.offRoad = false; c.wrongWay = false; c.ghost = GONE + 1.5; c.throttle = c.skid = 0; c['yaw'] = 0; }
  /** Lost with ground under it: it stops there. */
  private astray() { this.stray = true; this.lose(); this.c.flying = this.c.airborne = false; this.pose(0); }
  /** Nothing under it any more. */
  private fall() { const c = this.c; this.stray = false; this.lose(); c.flying = c.airborne = true; c.alt = 99; this.spin = 1.5 + Math.min(1.5, Math.hypot(c.v, this.lat) * .05); c.pos.set(this.x, this.y, this.z); c.onEvent('fall'); }
  private gone(dt: number) {
    const c = this.c; c.lost += dt; if (c.lost >= GONE) { c.respawn(); return; }
    const cos = Math.cos(this.yaw), sin = Math.sin(this.yaw), dx = (c.v * cos - this.lat * sin) * dt, dz = (c.v * sin + this.lat * cos) * dt;
    if (this.stray) { this.map.look(this.x, this.z, this.near); c.v -= c.v * damp(6, dt); this.lat -= this.lat * damp(8, dt); const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / .35)); for (let i = 0; i < n; i++) this.move(dt / n, 0); this.pose(dt); return; }
    if (this.blocked(dx, dz, dt)) { if (Math.hypot(c.v, this.lat) > 7) c.onEvent('bump'); c.v = this.lat = 0; } else { this.x += dx; this.z += dz; }
    // The end that has nothing under it goes first: it turns over the way it goes.
    const h = this.map.at(this.x, this.z, this.y), [, , half] = sizeOf(c); if (this.down && h < this.y - half - 1) this.down = false; /* slid over the next edge */ if (!this.down) { this.y += this.vy * dt - GRAVITY / 2 * dt * dt; this.vy -= GRAVITY * dt; const l = Math.hypot(dx, dz) || 1; axis.set(l > 1e-6 && l !== 1 ? dz / l : -sin, .25, l > 1e-6 && l !== 1 ? -dx / l : cos).normalize(); c.quat.premultiply(turnBy.setFromAxisAngle(axis, this.spin * dt)); }
    if (h !== WALL && h !== VOID && this.y <= h + half) { if (!this.down) { this.down = true; c.impact = -this.vy; c.landings++; c.flying = false; } this.y += (h + half - this.y) * damp(18, dt); this.vy = 0; c.v -= c.v * damp(7, dt); this.lat -= this.lat * damp(7, dt); r.set(0, -1, 0); t.set(cos, 0, sin); u.crossVectors(r, t); lie.setFromRotationMatrix(m4.makeBasis(r, u, t.negate())); const left = c.quat.angleTo(lie); if (left > 1e-3) c.quat.slerp(lie, Math.min(damp(12, dt), 7 * dt / left)); }
    c.alt = this.down ? 0 : h === WALL || h === VOID ? 99 : this.y - h; c.lean = 0; c.pos.set(this.x, this.y, this.z);
  }
  /** Is there something in the way of its fall, or once it lies there, a step up? It is still rolling over then, so it takes up as much room as it is long all round, and is pushed out of what it came down in. */
  private blocked(dx: number, dz: number, dt: number) {
    const m = this.map, x = this.x + dx, z = this.z + dz; if (m.at(x + dx * 2, z + dz * 2, this.y) === WALL) return true; if (!this.down) return false;
    const wide = sizeOf(this.c)[0] + .4, h = m.at(this.x, this.z, this.y); let a = 0, b = 0; for (let k = 0; k < 16; k++) { const c = Math.cos(k * Math.PI / 8), s = Math.sin(k * Math.PI / 8); if (m.at(this.x + c * wide, this.z + s * wide, h) === WALL) { a -= c; b -= s; } }
    const l = Math.hypot(a, b); if (l > .1) { a *= 4 * dt / l; b *= 4 * dt / l; if (Math.abs(m.at(this.x + a, this.z + b, h) - h) < .1) { this.x += a; this.z += b; } } return m.at(x, z, h) > h + .1 || a * dx + b * dz < 0;
  }
  /** Where on the road it is put back: about where it left, but never in a loop or over a jump, nor so close before one that it could not take it. */
  place() {
    const c = this.c, p = c.world.path, L = c.lim.launchers; let s = this.on ? Math.min(this.left, c.safe) - BEFORE : c.safe;
    for (let n = 0; n < 4; n++) {
      const i = p.index(s); if (p.loop[i] || p.gap[i]) { let back = Infinity; for (const l of L) back = Math.min(back, p.wrap(s - l.b * p.ds)); s -= back + RUNUP; continue; }
      const near = L.find(l => { const d = p.wrap(l.b * p.ds - s); return d < RUNUP - .1; }); if (!near) break; s -= RUNUP - p.wrap(near.b * p.ds - s);
    }
    this.on = this.stray = this.down = false; if (!this.hand && this.put0 === this.put0) s = this.put0; this.hand = false; return this.put0 = s; // whoever does not steer gets no further by being put back
  }
}
