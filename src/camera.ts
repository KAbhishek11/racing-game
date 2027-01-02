import { flies } from './specs';
import * as THREE from 'three';
import { V, clamp, damp, lerp } from './path';
import { PlayerCar } from './car';
import type { Player } from './field';
import { PlayerCopter } from './copter';
import { PlayerPlane } from './plane';
import { type Collider, type Gate, gatePos, moverPose, type World } from './racers';
import { trackLayout } from './track';
import { besideOf, besideSolids } from './beside';

/** Numbers that shape the view behind each kind of vehicle. dist and high: where the camera sits. stiff: how fast it follows. turn: how fast it comes round after the nose. slide: how much of the way it turns from the nose to where a sliding car is really going. bend: how much of the road ahead it looks into, and most: never further than this. */
const CAR = { dist: 6.1, high: 2.15, stiff: 7.5, turn: 12, slide: .4, bend: .3, most: .2, lean: .075, ahead: 6, fov: 58, rush: 14, top: 84 };
/** Lower and closer behind a bike, as there is less of it. roll: share of its lean that the view goes along with. */
const BIKE = { ...CAR, dist: 5.5, high: 1.95, lean: .03, roll: .07 };
/** The same for planes. The view turns towards the hoop on its own and only partly with the nose, so tapping a key hardly moves it. mind: how much of the way to the hoop it turns, and most: how far off the nose, on a wide and on an upright screen. far: never further than this, however the plane twists. lead: how far before a hoop it starts looking for the one after. tilt: looks this far down, which keeps the plane under the hoop. trail: seconds of sideways slide the camera is late by. */
const FLY = { dist: 9.4, high: 3.5, stiff: 7, lean: .075, mind: [.8, 1], most: [.85, 1.3], far: 1.15, rise: .8, lead: 34, tilt: .1, trail: .11, fov: 60, rush: 15, top: 85, down: -.48, up: .5 };
/** Falling off the table: the camera lets go of the car, slides on for a moment and looks after it from above. slow: how fast it stops, rise: how much higher it goes, down: how steeply it looks at most. */
const DROP = { slow: 6, rise: 2.4, down: -1.15 };
/** Helicopters: they climb and drop far more steeply, so the view may look up and down further, and starts to look for the next hoop earlier. */
const HANG: typeof FLY = { ...FLY, dist: 9.8, high: 3.7, lead: 38, rise: .7, down: -.85, up: .66 };

export const chaseState = () => ({ fwd: V(0, 0, -1), up: V(0, 1, 0), fov: 60, bank: 0, /** How far the camera is drawn in towards a plane to stay out of the furniture, 0 to 1. */ pull: 0, /** Planes: how fast the view is turning and tipping, where the plane was, and how far it has slid from the middle. */ turn: 0, tip: 0, was: V(NaN), slid: V(), /** How far the camera has stepped aside for something in its way, how fast that is changing, and where it is stepping to. */ aside: V(), step: V(), to: V(), /** Which way vehicle and view faced a moment ago, and how fast each is turning. */ yaw: NaN, eye: NaN, bend: 0, swing: 0, /** Which side it swings round by once a car has finished: 1 right, -1 left, 0 not yet. */ round: 0, /** Cars: how far the view has gone over to that of a jump, how fast that changes, how far a landing pushed it down, how fast that goes, and whether the car was in the air. */ leap: 0, leaps: 0, dip: 0, dips: 0, lands: 0, /** Cars: how fast the view is turning, which way the car is really going, what the camera looks at, how far something under or over it moves it up or down, and how fast that changes. */ whirl: V(), vel: V(), look: V(NaN), lift: 0, lifts: 0, /** The car was just put somewhere else: the next picture is taken from there at once. */ cut: false });
type State = ReturnType<typeof chaseState>;
/** Before a jump the view rises and turns to where it comes down, or the lip would hide that: how many seconds ahead, how much higher, and how much of the way it turns. dip: how far the hardest landing pushes it down. */
const LEAP = { ahead: 1.5, up: 1.7, turn: .55, over: 5, dip: 4.6 };
const right = V(), up = V(), fwd = V(), tmp = V(), view = V(), ahead = V(), go = V(), Y = V(0, 1, 0);

/** Is a point inside something, or right up against it? */
const held = V(), over = V(), tip = V(), spin = new THREE.Quaternion();
function buried(w: World, x: number, y: number, z: number, time: number) {
  for (const m of w.movers) if (m.r) { moverPose(m, time, held, spin, tip); if (y > tip.y - .5 && y < tip.y + m.h + .5 && Math.hypot(x - tip.x, z - tip.z) < m.r + .5) return true; }
  for (const c of w.colliders) if (c.t === 'box' ? x > c.min.x - .5 && x < c.max.x + .5 && y > c.min.y - .5 && y < c.max.y + .5 && z > c.min.z - .5 && z < c.max.z + .5 : y > c.y0 - .5 && y < c.y1 + .5 && Math.hypot(x - c.x, z - c.z) < c.r + .5) return true;
  return false;
}

/** Something solid near the camera: an upright cylinder, or a block turned by the angle whose sine and cosine are s and c. */
interface Lump { x: number; z: number; y0: number; y1: number; r: number; w: number; d: number; s: number; c: number }
const lumps = new WeakMap<World, Lump[]>(), near: Lump[] = [], PAST = [0, .09, .18, .28, .4], went = PAST.map(() => ({ x: 0, y: 0, z: 0, s: 0, c: 1, on: [] as Lump[] }));
/** Everything a camera could run into, and the arrow boards beside the bends, which cars drive through but nobody can see through. */
function solids(w: World) {
  let l = lumps.get(w); if (l) return l; const plain = { r: 0, w: 0, d: 0, s: 0, c: 1 };
  l = w.colliders.map(c => c.t === 'cyl' ? { ...plain, x: c.x, z: c.z, r: c.support ? c.r * .75 : c.r, y0: c.y0, y1: c.y1 } : lump(c));
  if (!flies(w.kind)) for (const b of trackLayout(w.path).chevrons) l.push({ x: b.x, z: b.z, y0: b.y + .9, y1: b.y + 3.6, r: 0, w: 1.85, d: .2, s: Math.sin(b.yaw), c: Math.cos(b.yaw) });
  lumps.set(w, l); return l;
}
const lump = (c: Extract<Collider, { t: 'box' }>): Lump => ({ r: 0, s: 0, c: 1, x: (c.min.x + c.max.x) / 2, z: (c.min.z + c.max.z) / 2, w: (c.max.x - c.min.x) / 2, d: (c.max.z - c.min.z) / 2, y0: c.min.y, y1: c.max.y });
/** What stands beside the road. It only matters to one who drives there. */
const props = new WeakMap<World, Lump[]>(), standing = (w: World) => { let l = props.get(w); if (!l) props.set(w, l = besideSolids(w).flatMap(c => c.t === 'box' ? lump(c) : [])); return l; };
/** How far a point is from it; below 0 inside. */
function gap(l: Lump, x: number, y: number, z: number) {
  x -= l.x; z -= l.z; const v = Math.max(l.y0 - y, y - l.y1), h = l.r ? Math.hypot(x, z) - l.r : Math.max(Math.abs(x * l.c - z * l.s) - l.w, Math.abs(x * l.s + z * l.c) - l.d); return v > 0 && h > 0 ? Math.hypot(v, h) : Math.max(v, h);
}
/** Room the lens wants round it, and the places it may step to: this far to either side and up, in units, and this much of the way in towards the vehicle. */
const ROOM = 1.1, OVER = 1.6, SIDE = [0, 1.1, -1.1, 2.2, -2.2, 3.4, -3.4, 4.8, -4.8], RISE = [0, 1.2, 2.6, 4.4], PULL = [0, .22, .42, .62];
/**
 * Steps out of the way of whatever the camera is about to run into, or that is about to come between it and the vehicle: looks a little ahead along the bend both are in, picks the smallest step that keeps the view clear, and eases there.
 * With nothing in the way it does nothing at all.
 */
function dodge(cam: State, at: THREE.Vector3, p: Player, w: World, dt: number, time: number) {
  const yaw = Math.atan2(-fwd.x, -fwd.z), eye = Math.atan2(-cam.fwd.x, -cam.fwd.z); if (dt > 0 && cam.yaw === cam.yaw) { const k = damp(9, dt); cam.bend += (clamp(wrap(yaw - cam.yaw) / dt, -3, 3) - cam.bend) * k; cam.swing += (clamp(wrap(eye - cam.eye) / dt, -3, 3) - cam.swing) * k; } cam.yaw = yaw; cam.eye = eye;
  const ox = at.x - p.pos.x, oy = at.y - p.pos.y, oz = at.z - p.pos.z, plane = p instanceof PlayerPlane, speed = plane ? p.v : cam.vel.length(), to = plane || speed < 2 ? fwd : go.copy(cam.vel).multiplyScalar(1 / speed), reach = speed * .4 + 12; near.length = 0; // a car may slide or go backwards
  for (const all of p instanceof PlayerCar && along(p) < 1 ? [solids(w), standing(w)] : [solids(w)]) for (const l of all) if (Math.abs(l.x - p.pos.x) < reach + l.r + l.w + l.d && Math.abs(l.z - p.pos.z) < reach + l.r + l.w + l.d && l.y1 > p.pos.y - 9 && l.y0 < p.pos.y + 16) near.push(l);
  PAST.forEach((t, i) => {
    const q = went[i], a = cam.bend * t / 2, b = cam.swing * t, s = Math.sin(a), c = Math.cos(a), far = speed * t; q.on.length = 0; q.s = Math.sin(b); q.c = Math.cos(b);
    q.x = p.pos.x + (to.x * c + to.z * s) * far; q.y = p.pos.y + to.y * far; q.z = p.pos.z + (to.z * c - to.x * s) * far;
    for (const l of near) if (gap(l, q.x + ox / 2, q.y + oy / 2, q.z + oz / 2) < 13) q.on.push(l);
    for (const m of w.movers) if (m.r) { moverPose(m, time + t, held, spin, tip); if (Math.abs(tip.x - q.x) < 20 && Math.abs(tip.z - q.z) < 20) q.on.push({ x: tip.x, z: tip.z, y0: tip.y, y1: tip.y + m.h, r: m.r, w: 0, d: 0, s: 0, c: 1 }); }
  });
  const flat = Math.hypot(cam.fwd.x, cam.fwd.z) || 1, rx = -cam.fwd.z / flat, rz = cam.fwd.x / flat, high = plane ? w.bounds.y - 1 : 1e9; let best = Infinity, bx = 0, by = 0;
  const deep = Math.hypot(ox, oy, oz) * .8; let bz = 0;
  for (const pull of PULL) if (pull < .5 || plane) for (const up of RISE) for (const side of SIDE) {
    const size = Math.hypot(side, up * 1.3, pull * deep); let cost = size * .3 + Math.hypot(side - cam.to.x, up - cam.to.y, (pull - cam.to.z) * deep) * .22; if (cost >= best) continue;
    for (let i = 0; i < PAST.length && cost < best; i++) {
      const q = went[i], X = (ox + rx * side) * (1 - pull), Y = (oy + up) * (1 - pull) + OVER * pull, Z = (oz + rz * side) * (1 - pull), x = X * q.c + Z * q.s, z = Z * q.c - X * q.s, k = 1 - i * .13; if (q.y + Y > high && up) cost += 4;
      for (const l of q.on) { const g = gap(l, q.x + x, q.y + Y, q.z + z); if (g < ROOM) cost += ((ROOM - Math.max(g, -2)) * 2 + (g < .5 ? 3 : 0)) * k; for (let e = .3; e < .9; e += .2) if (gap(l, q.x + x * e, q.y + Y * e + .6 * (1 - e), q.z + z * e) < .1) cost += 1.6 * k; }
    }
    if (cost < best) { best = cost; bx = side; by = up; bz = pull; }
  }
  if (!bx && !by && !bz && cam.aside.lengthSq() < 1e-6 && cam.step.lengthSq() < 1e-6) { cam.aside.set(0, 0, 0); return; }
  cam.to.set(bx, by, bz); const r = 11, e = Math.exp(-r * dt); tmp.copy(cam.aside).sub(cam.to); over.copy(cam.step).addScaledVector(tmp, r);
  cam.aside.copy(tmp).addScaledVector(over, dt).multiplyScalar(e).add(cam.to); cam.step.addScaledVector(over, -r * dt).multiplyScalar(e);
  at.x += rx * cam.aside.x; at.y += cam.aside.y; at.z += rz * cam.aside.x; at.lerp(tmp.copy(p.pos).add(over.set(0, OVER, 0)), cam.aside.z);
}

/** The side with more room to swing round to the front of a car that has finished: 1 right, -1 left. */
function roomier(p: Player, w: World, dist: number, high: number) {
  let least = Infinity, pick = 1; for (const side of [1, -1]) {
    let cost = p.lateral * side * .2; for (let t = .15; t < 3; t += .15) {
      const i = w.path.index(p.progress + p.v * .85 * t), a = 2.5 * (1 - Math.exp(-1.4 * t)); tmp.copy(w.path.pos[i]).addScaledVector(w.path.right[i], p.lateral + Math.sin(a) * side * dist).addScaledVector(w.path.tan[i], -Math.cos(a) * dist); tmp.y += high;
      for (const l of solids(w)) cost += clamp(3 - gap(l, tmp.x, tmp.y, tmp.z), 0, 4);
    }
    if (cost < least) { least = cost; pick = side; }
  }
  return pick;
}

const TAU = Math.PI * 2, wrap = (a: number) => a - TAU * Math.round(a / TAU), ease = (t: number) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
/** Where a hoop is, as a turn off the nose and an angle above the level. */
const look = { turn: 0, rise: 0 };
function sight(p: PlayerPlane, g: Gate, time: number) { gatePos(g, time, ahead).sub(p.pos); look.turn = wrap(Math.atan2(-ahead.x, -ahead.z) - p.yaw); look.rise = Math.atan2(ahead.y, Math.max(8, Math.hypot(ahead.x, ahead.z))); return look; }
/** The view from behind a plane: turned towards the next hoop, and over to the one after shortly before this one is passed, so that nothing jumps. Only the view turns; the plane goes where it is steered, and as the view never leaves the nose far behind, left on the picture is always left for the plane. */
function follow(cam: State, p: PlayerPlane, w: World, dt: number, time: number, tall: number) {
  const n = w.gates.length, k = p.nextGate, F = p instanceof PlayerCopter ? HANG : FLY; let turn = 0, rise = 0;
  if (n) {
    const g = w.gates[k % n], gap = g.s + Math.floor(k / n) * w.path.length - p.progress; let j = k + 1; while (w.gates[j % n].gold && j < k + n) j++;
    const s = sight(p, g, time), past = ease((F.lead - gap) / (F.lead - 3)); turn = s.turn; rise = s.rise;
    if (past) { const b = sight(p, w.gates[j % n], time); turn = turn * (1 - past) + b.turn * past; rise += (b.rise - rise) * past; }
  }
  // Right behind there is no telling left from right: look where the plane is going until it has come round some of the way.
  const most = lerp(FLY.most[0], FLY.most[1], tall); turn = most * Math.tanh(lerp(FLY.mind[0], FLY.mind[1], tall) * turn / most) * (1 - ease((Math.abs(turn) - 2.3) / .7)); rise = clamp(lerp(p instanceof PlayerCopter ? p.slope : p.pitch, rise, F.rise), F.down, F.up);
  const yaw = Math.atan2(-cam.fwd.x, -cam.fwd.z), pitch = Math.asin(clamp(cam.fwd.y, -1, 1)), r = FLY.stiff, ease2 = (x: number, v: number) => { const c = v + r * x, e = Math.exp(-r * dt); return [(x + c * dt) * e, (v - r * c * dt) * e]; };
  const [dy, vy] = ease2(wrap(yaw - p.yaw - turn), cam.turn), [dp, vp] = ease2(pitch - rise, cam.tip); cam.turn = vy; cam.tip = vp; const off = wrap(turn + dy), y = p.yaw + off + (clamp(off, -FLY.far, FLY.far) - off) * damp(12, dt), t = rise + dp; // eased, as a knock can turn the plane in no time
  cam.fwd.set(-Math.sin(y) * Math.cos(t), Math.sin(t), -Math.cos(y) * Math.cos(t));
}

/** Turns the view of a car after its target, a spring that never swings past it. It works any way up, so a loop needs nothing of its own. */
function turnTo(cam: State, to: THREE.Vector3, r: number, dt: number) {
  over.crossVectors(to, cam.fwd); const s = over.length(), a = Math.atan2(s, to.dot(cam.fwd));
  // Nearly face to face, any way round is as short: stay level and go on the way it is turning.
  if (a > 2.4) over.copy(up).multiplyScalar(Math.sign(over.dot(up) - cam.whirl.dot(up) * .3) || 1); else if (s > 1e-6) over.multiplyScalar(1 / s); else over.set(0, 0, 0);
  r += 9 * ease((a - .3) / .5); // far behind, as in a tight turn at walking pace, it hurries
  over.multiplyScalar(a); const e = Math.exp(-r * dt); tmp.copy(cam.whirl).addScaledVector(over, r); over.addScaledVector(tmp, dt).multiplyScalar(e); cam.whirl.addScaledVector(tmp, -r * dt).multiplyScalar(e);
  const left = over.length(); cam.fwd.copy(to); if (left > 1e-7) cam.fwd.applyAxisAngle(over.multiplyScalar(1 / left), left); cam.fwd.normalize();
}
/** Its middle is past the edge of the road: from then on it stands on what is there, though the player is only told once the whole of it is. */
export const beside = (p: PlayerCar) => p.offRoad || p['away'].on;
/** How far a car points along its road: 1 along it, 0 across it or the wrong way. */
const along = (p: PlayerCar) => beside(p) ? 0 : ease((Math.cos(p.h) - .35) / .45);
/** Which way to look for a car whose nose is `fwd`: some of the way to where it is really going when it slides, and a little into the bend ahead. Never round to the back: in reverse it still looks over the nose. */
function aim(cam: State, p: PlayerCar, C: typeof CAR) {
  const w = p.world.path, i = w.index(p.progress), j = w.index(p.progress + 5 + Math.max(0, p.v) * .45), slip = Math.atan2(cam.vel.dot(right), Math.max(1, cam.vel.dot(fwd))); let turn = clamp(slip, -.6, .6) * C.slide * clamp((p.v - 8) / 14, 0, 1);
  if (!w.loop[i] && !w.loop[j]) turn += clamp(Math.atan2(w.tan[j].dot(w.right[i]), w.tan[j].dot(w.tan[i])) * C.bend, -C.most, C.most) * along(p) * clamp(p.v / 20, 0, 1);
  return fwd.applyAxisAngle(up, -turn);
}
/** Keeps the camera of a car beside the road over the table and out of the road itself: over a low one, under a high one. */
function clearOf(cam: State, at: THREE.Vector3, p: PlayerCar, dt: number) {
  const w = p.world.path; let want = 0;
  if (along(p) < 1 || p.flying || Math.abs(p.lateral) > w.widthAt(p.progress)) {
    const h = besideOf(w).at(at.x, at.z, p.pos.y + 2); let low = Number.isFinite(h) ? h + 1 : -Infinity, roof = Infinity;
    for (let i = 0; i < w.n; i++) { const q = w.pos[i]; if (w.gap[i] || w.loop[i] || Math.hypot(at.x - q.x, at.z - q.z) > w.hw[i] + .8) continue; const y = q.y + (at.x - q.x) * w.right[i].x * w.right[i].y + (at.z - q.z) * w.right[i].z * w.right[i].y; if (y < p.pos.y + 3.4) low = Math.max(low, y + 1.1); else roof = Math.min(roof, y - 1.3); }
    want = Math.min(Math.max(at.y, low), roof) - at.y;
  }
  const r = 14, d = cam.lift - want, c = cam.lifts + r * d, e = Math.exp(-r * dt); cam.lift = want + (d + c * dt) * e; cam.lifts = (cam.lifts - r * c * dt) * e; at.y += cam.lift;
}
/** Watches a car fall, from where the camera was when it went over the edge. */
function watch(camera: THREE.PerspectiveCamera, cam: State, p: PlayerCar, w: World, dt: number, time: number) {
  const c = camera.position, k = damp(DROP.slow, dt) / DROP.slow; tmp.copy(c).addScaledVector(go.copy(cam.vel).setY(0), k); cam.vel.multiplyScalar(Math.exp(-DROP.slow * dt)); if (!buried(w, tmp.x, tmp.y, tmp.z, time)) c.copy(tmp);
  const up = (t: number) => t > 0 ? (1 + 5 * t) * Math.exp(-5 * t) : 1; c.y += DROP.rise * (up(p.lost - dt) - up(p.lost)); cam.look.lerp(p.pos, damp(11, dt)); cam.up.lerp(Y, damp(6, dt)).normalize();
  tmp.copy(cam.look).sub(c); const flat = Math.max(.5, Math.hypot(tmp.x, tmp.z)); go.set(cam.fwd.x, 0, cam.fwd.z).normalize(); if (Math.hypot(tmp.x, tmp.z) < .5) { tmp.x = go.x * flat; tmp.z = go.z * flat; } tmp.y = Math.max(tmp.y, Math.tan(DROP.down) * flat);
  camera.up.copy(cam.up); camera.lookAt(tmp.add(c));
}

/** How near a jump is, 0 to 1: 1 from a moment before the lip until the car is down again. `ahead` is then where it is going to land. */
function jumping(p: PlayerCar) {
  const w = p.world.path, s = w.wrap(p.progress); let k = 0;
  for (const j of p.lim.jumps) { const lip = w.delta(s, j.a * w.ds), far = w.delta(s, j.b * w.ds), t = lip > 0 ? ease((LEAP.ahead - lip / Math.max(12, p.v)) / .8) : far > 0 || p.flying && far > -30 ? 1 : 0; if (t > k) { k = t; ahead.copy(w.pos[w.index(p.progress + Math.max(far + LEAP.over, 12))]); } }
  return k;
}
/** Places the camera for this frame. intro runs from 1 to 0 over the countdown. */
export function chase(camera: THREE.PerspectiveCamera, cam: State, p: Player, w: World, o: { dt: number; now: number; intro: number; shake: number; /** Race clock, for whatever moves. */ time?: number; /** For those who asked for less movement: no dip in a landing. */ still?: boolean }) {
  const { now, intro, shake, time = now } = o, car = p instanceof PlayerCar ? p : undefined; let { dt } = o; if (car && car.lost > 0 && !car.finish && !cam.cut) { watch(camera, cam, car, w, dt, time); return; }
  const plane = p instanceof PlayerPlane, C = p instanceof PlayerCopter ? HANG : plane ? FLY : p.spec.kind === 'bike' ? BIKE : CAR, table = !!car && beside(car), portrait = clamp(1.25 / camera.aspect, 1, 1.9);
  const q = p.view; /* not how it tumbles from a knock */ right.set(1, 0, 0).applyQuaternion(q); up.set(0, 1, 0).applyQuaternion(q); fwd.set(0, 0, -1).applyQuaternion(q); if (C === BIKE) { up.applyAxisAngle(fwd, -p.lean); right.applyAxisAngle(fwd, -p.lean); } if (p instanceof PlayerCopter) { const s = p.finish ? p.slope * .25 : p.slope; fwd.set(-Math.sin(p.yaw) * Math.cos(s), Math.sin(s), -Math.cos(p.yaw) * Math.cos(s)); } // where it goes, not how it leans
  if (car) {
    if (cam.cut) { dt = 1; cam.cut = false; cam.was.x = cam.yaw = NaN; cam.fwd.copy(fwd); cam.up.copy(up); for (const v of [cam.whirl, cam.vel, cam.aside, cam.step, cam.to]) v.set(0, 0, 0); cam.bend = cam.swing = cam.bank = cam.dips = cam.leaps = cam.lifts = 0; cam.lands = car.landings; }
    else if (dt > 0) { if (cam.was.x === cam.was.x) tmp.copy(p.pos).sub(cam.was).multiplyScalar(1 / dt).clampLength(0, 120); else tmp.copy(fwd).multiplyScalar(p.v); if (cam.was.x === cam.was.x) cam.vel.lerp(tmp, damp(14, dt)); else cam.vel.copy(tmp); cam.was.copy(p.pos); }
  }
  const jump = car && !p.finish ? jumping(car) * along(car) : 0; if (car && !p.finish) aim(cam, car, C as typeof CAR);
  if (car && dt > 0) { // both are springs that never swing past where they are going
    const r = 5.5, d = cam.leap - jump, c = cam.leaps + r * d, e = Math.exp(-r * dt); cam.leap = jump + (d + c * dt) * e; cam.leaps = (cam.leaps - r * c * dt) * e;
    if (car.landings > cam.lands && !o.still) cam.dips -= LEAP.dip * clamp((car.impact - 5) / 17, 0, 1); cam.lands = car.landings; const q = 15, b = cam.dips + q * cam.dip, g = Math.exp(-q * dt); cam.dip = (cam.dip + b * dt) * g; cam.dips = (cam.dips - q * b * dt) * g;
    if (jump) fwd.lerp(ahead.sub(p.pos).normalize(), LEAP.turn * jump).normalize();
  }
  const k = damp(C.stiff, dt), dist = C.dist * (portrait > 1 ? 1 + (portrait - 1) * (plane ? .35 : .55) : 1) + intro * 7, high = C.high + intro * 5 + cam.leap * LEAP.up + cam.dip;
  if (!p.finish) cam.round = 0; else if (!cam.round) cam.round = plane ? 1 : roomier(p, w, dist, high);
  if (plane && !p.finish) follow(cam, p, w, dt, time, clamp((portrait - 1) / .9, 0, 1)); else { cam.turn = cam.tip = 0; if (car && !p.finish) turnTo(cam, fwd, car.world.path.loop[car.world.path.index(car.progress)] ? CAR.stiff * 2 : CAR.turn, dt); else cam.fwd.lerp(p.finish ? tmp.copy(fwd).applyAxisAngle(Y, 2.5 * cam.round) : fwd, p.finish ? damp(1.4, dt) : k).normalize(); }
  tmp.set(0, 1, 0); if (!plane) tmp.lerp(up, table ? .2 : .9 - .55 * jump); cam.up.lerp(tmp, k).normalize();
  // Lean the view into turns, more at speed, like a head-mounted camera. Hardly at all behind a plane, which leans enough itself.
  cam.bank += (p.steerView * clamp(p.v / 45, 0, 1) * (C.lean + (plane || C === BIKE ? 0 : Math.abs(p.drifting) * .05)) + (C === BIKE ? p.lean * BIKE.roll : 0) - cam.bank) * damp(plane ? 3 : 4.5, dt); view.copy(cam.up).applyAxisAngle(cam.fwd, cam.bank);
  camera.position.copy(p.pos).addScaledVector(cam.fwd, -dist).addScaledVector(cam.up, high);
  if (!plane && p.finish) { // once in front it stays over the road, not in it or in what stands beside it
    const c = camera.position, along = tmp.copy(c).sub(p.pos).dot(w.path.tan[w.path.index(p.progress)]), j = w.path.index(p.progress + along), d = tmp.copy(c).sub(w.path.pos[j]).dot(w.path.right[j]), m = w.path.hw[j] - 1 + 12 * (1 - ease(along / dist / .7));
    c.addScaledVector(w.path.right[j], clamp(d, -m, m) - d);
    const rise = 2 - tmp.copy(c).sub(w.path.pos[j]).dot(w.path.up[j]); if (rise > 0 && w.path.up[j].y > .5) c.addScaledVector(w.path.up[j], Math.min(rise, 9)); // the road may climb ahead of the car
  }
  if (car) { dodge(cam, camera.position, p, w, dt, time); clearOf(cam, camera.position, car, dt); }
  if (plane) {
    // The plane slides across the picture first and the view comes after, so a nudge can be seen.
    if (dt > 0 && cam.was.x === cam.was.x) tmp.copy(p.pos).sub(cam.was).multiplyScalar(1 / dt).addScaledVector(fwd, -p.v).clampLength(0, 10); else tmp.set(0, 0, 0);
    cam.was.copy(p.pos); tmp.y *= .5; cam.slid.lerp(tmp.multiplyScalar(FLY.trail), damp(9, dt)); camera.position.sub(cam.slid); dodge(cam, camera.position, p, w, dt, time);
    const b = w.bounds, c = camera.position; c.set(clamp(c.x, 1 - b.x, b.x - 1), clamp(c.y, 1, b.y - 1), clamp(c.z, 1 - b.z, b.z - 1)); if (b.round) { const l = Math.hypot(c.x, c.z); if (l > b.x - 1) { c.x *= (b.x - 1) / l; c.z *= (b.x - 1) / l; } }
    // Draw the camera in if furniture is in the way: quickly in, gently out. It ends up over the plane rather than in it.
    over.copy(p.pos); over.y = Math.min(p.pos.y + 1.6, b.y - 1);
    let want = 0; for (let k = .3; k <= 1.01; k += .14) if (buried(w, over.x + (c.x - over.x) * k, over.y + (c.y - over.y) * k, over.z + (c.z - over.z) * k, time)) { want = Math.min(.75, 1.12 - k); break; }
    cam.pull += (want - cam.pull) * damp(want > cam.pull ? 8 : 3, dt); c.lerp(over, cam.pull);
  }
  if (shake > 0) camera.position.addScaledVector(cam.up, Math.sin(now * 71) * shake * .8).addScaledVector(right, Math.cos(now * 57) * shake * .6);
  camera.up.copy(view);
  if (plane && !p.finish) camera.lookAt(tmp.copy(camera.position).addScaledVector(cam.fwd, 10).addScaledVector(cam.up, -10 * FLY.tilt - cam.aside.y * .8).addScaledVector(over.set(-cam.fwd.z, 0, cam.fwd.x).normalize(), -cam.aside.x * .8)); else camera.lookAt(cam.look.copy(p.pos).addScaledVector(cam.fwd, CAR.ahead * (1 - Math.min(.8, Math.max(cam.aside.z * 1.5, Math.abs(cam.aside.x) / 8)))).addScaledVector(cam.up, .95));
  cam.fov += ((p.boosting ? C.top : C.fov + clamp(p.v / (plane ? 43 : 55), 0, 1) * C.rush) - cam.fov) * damp(plane ? 4 : 5, dt); camera.fov = cam.fov * (portrait > 1 ? plane ? 1.18 : 1.12 : 1); camera.updateProjectionMatrix();
}
