import * as THREE from 'three';
import { Path, V, clamp, damp, lerp, newFrame } from './path';
import { GRAVITY } from './physics';
import { Collider, Controls, Gate, Mover, Racer, type Woe, World, gatePos, moverPose, noControls } from './racers';
import { Spec } from './specs';

const f = newFrame(), g0 = newFrame(), e1 = new THREE.Euler(), q1 = new THREE.Quaternion();
const a1 = V(), a2 = V(), a3 = V(), tip = V(), hoop = V(), dir = V(), side = V(), norm = V(), wind = V(), slip = V(), blown = V();
const TAU = Math.PI * 2, ease = (t: number) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export const turnTo = (from: number, to: number) => { const d = (to - from) % TAU; return d > Math.PI ? d - TAU : d < -Math.PI ? d + TAU : d; };

/** How the field lines up: rivals' skill and lanes, grid spacing and offset, and speed off the line. */
/** closer: so much nearer to the quickest are the others when all are at their keenest. */
export const PLANE_GRID = { skills: [.97, .935, .86], closer: .75, lanes: [-2.2, 2.2, 0], slot: 4.5, side: 2.3, v0: 12 };

/** Size of a plane for touching things: smaller than it looks, so a wing tip never costs anything. */
const R = 1.05;
/** Steepest climb or dive the stick asks for, and the bank of a full normal and tight turn. */
const STEEP = .6, LEAN = 1.15, HARD = 1.3;
/** Paper planes, as shares of their top speed: the glide they come back to, and where the nose starts to drop. */
const FLOAT = .92, STALL = .68;
/** What gliding costs a paper plane in speed each second, and how fast a slow one gets its glide back. It has no engine, so it pays for both with height: see `sink`. */
const DRAG = .52, TRIM = .5;
/** What the motor of a toy plane adds in a second below the speed it is set for, and what the air takes off above it, more and more the faster it dives. */
const motor = (v: number, cap: number, accel: number) => { const e = cap - v; return e > 0 ? Math.min(e * 1.7 + 1.5, accel) : Math.max(e * 1.4 * (v / cap) ** 2, -45); };
/** What the air takes off a paper plane that is faster than its glide. */
const brake = (v: number, t: { top: number; drag: number }) => Math.max(0, v - t.top * FLOAT) * t.drag * Math.max(1, (v / t.top) ** 3);

/** Within this distance of the next hoop nobody is lost. */
const CLOSE = 60;
/** How many times faster than the plane its place in the race may move, when it has to catch up. */
const CATCH = 6;
/**
 * How the player's plane answers the stick. Nothing here knows where the course goes: it flies where it is steered, and straight and level when let go.
 * The stick turns the nose at once; the bank rolls in behind it and deepens the turn, so a tap nudges and a held key hauls it round. The stick also slides the plane that way, which is what makes small corrections easy.
 * press, let: how fast the turn builds and stops (toy, paper). first: share of a full turn there without any bank. wide: how much wider it turns when faster than its top speed. even: toy planes, share of top speed below which a long turn gets no tighter, so that its end does not run away from slower hands. slide, rise: sideways and upwards speed at full stick; in, out: how fast that comes and goes. nose, level: how fast the nose tips and comes back. back: how much faster it rolls out of a turn than in. help: how much more of a turn it gives that already leads towards a hoop well off to that side; never without a stick, never against it. ease: share of speed a full turn costs. room: how far outside the ring of a hoop still counts.
 */
export const HAND = { press: { plane: 11, paper: 10 }, let: 36, first: .3, wide: .4, even: .94, help: .3, slide: 9, rise: 8, in: 14, out: 20, nose: 9, level: 13, back: 1.6, ease: .16, room: 2.6 };
/** The stick towards what is asked, building at one rate and letting go at another. */
export const follow = (x: number, to: number, on: number, off: number, dt: number) => x + (to - x) * damp(to * x < 0 || Math.abs(to) < Math.abs(x) ? off : on, dt);

/** Eases to a target without overshoot, both starting and stopping gently, and the same at any frame rate. */
export class Spring {
  x = 0; /** Rate of change. */ d = 0;
  to(target: number, rate: number, dt: number) { const e = this.x - target, c = this.d + rate * e, k = Math.exp(-rate * dt); this.x = target + (e + c * dt) * k; this.d = (this.d - rate * c * dt) * k; }
  set(x: number) { this.x = x; this.d = 0; }
}

/** Moving air has no hard edge: it comes up over this far. */
const RIM = 4;
/** Moving air at a point: fills in the push and returns how strongly it blows, 0 to 1. A wind with a `time` swells and dies away. */
export function windAt(w: World, p: THREE.Vector3, t: number, out: THREE.Vector3) {
  let most = 0; out.set(0, 0, 0);
  for (const b of w.winds) {
    if (p.x < b.min[0] || p.y < b.min[1] || p.z < b.min[2] || p.x > b.max[0] || p.y > b.max[1] || p.z > b.max[2]) continue;
    const k = (b.time ? .5 - .5 * Math.cos(t / b.time * TAU) : 1) * ease(Math.min(p.x - b.min[0], b.max[0] - p.x, b.min[1] < 1 ? RIM : p.y - b.min[1], b.max[1] - p.y, p.z - b.min[2], b.max[2] - p.z) / RIM); most = Math.max(most, k);
    out.x += b.push[0] * k; out.y += b.push[1] * k; out.z += b.push[2] * k;
  }
  return most;
}

/** The course as rivals fly it: the same line with its corners rounded off, as no wing turns on the spot. What stands around it is the same. */
const softened = new WeakMap<World, World>(), ROUND = 4;
export function softly(w: World) {
  let out = softened.get(w); if (out) return out;
  const p = w.path, n = p.n, at = (i: number) => (i + n) % n, path = Object.create(p) as Path; let pos = p.pos, up = p.up;
  const blur = (l: THREE.Vector3[]) => { const sum = V(); for (let j = -ROUND; j <= ROUND; j++) sum.add(l[at(j)]); return l.map((_, i) => { const m = sum.clone().divideScalar(2 * ROUND + 1); sum.add(l[at(i + ROUND + 1)]).sub(l[at(i - ROUND)]); return m; }); };
  for (let k = 0; k < 3; k++) { pos = blur(pos); up = blur(up); }
  path.pos = pos; path.tan = pos.map((_, i) => pos[at(i + 1)].clone().sub(pos[at(i - 1)]).normalize());
  path.right = path.tan.map((t, i) => t.clone().cross(up[i]).normalize()); path.up = path.right.map((q, i) => q.clone().cross(path.tan[i]));
  path.k = Float32Array.from(path.right, (q, i) => a1.copy(path.tan[at(i + 1)]).sub(path.tan[at(i - 1)]).dot(q) / (2 * p.ds));
  softened.set(w, out = { ...w, path }); return out;
}

/** Room for error around every point of the course: how far a plane may stray before something solid is near. */
const known = new WeakMap<World, Float32Array>();
function clearance(w: World) {
  let out = known.get(w); if (out) return out;
  const b = w.bounds; out = new Float32Array(w.path.n);
  w.path.pos.forEach((q, i) => {
    let d = Math.min(b.round ? b.x - Math.hypot(q.x, q.z) : Math.min(b.x - Math.abs(q.x), b.z - Math.abs(q.z)), q.y, b.y - q.y);
    for (const c of w.colliders) d = Math.min(d, c.t === 'box' ? a1.copy(q).clamp(c.min, c.max).distanceTo(q) : Math.hypot(Math.max(0, Math.hypot(q.x - c.x, q.z - c.z) - c.r), Math.max(0, c.y0 - q.y, q.y - c.y1)));
    out![i] = clamp(d - R - .8, .8, 5.5);
  });
  known.set(w, out); return out;
}

/** The next hoop that counts, from k on. k runs on from lap to lap, over all hoops; golden ones are never "next". */
const counts = (gates: Gate[], k: number) => { for (let i = 0; i < gates.length; i++) if (!gates[(k + i) % gates.length].gold) return k + i; return k; };
/** How far right (x) and up (y) of the course a hoop is when a plane d away at speed v gets there. */
export function hoopOff(p: Path, g: Gate, t: number, out: THREE.Vector3) { const i = p.index(g.s + .01); gatePos(g, t, hoop).sub(p.pos[i]); return out.set(hoop.dot(p.right[i]), hoop.dot(p.up[i]), 0); }

/** A hoop right where a plane is set down: fills in how far aside its middle is, less and less for one further off, so that nobody waits with a wing through its frame. */
export function amid(w: World, s: number, out: THREE.Vector3) {
  out.set(0, 0, 0); for (const g of w.gates) if (!g.gold) { const k = ease(1.6 - Math.abs(w.path.delta(w.path.wrap(s), g.s)) / 10); if (k > 0) { hoopOff(w.path, g, 0, out).multiplyScalar(k); break; } } return out;
}
/** Keeps wings off the frames of the hoops ahead: through the middle of an ordinary one, and well inside or well outside a golden one, whichever it is on already. x, y: where the plane is now. */
const FRAME = 3.7;
function thread(w: World, s: number, v: number, time: number, x: number, y: number, off: THREE.Vector3, gold: boolean) {
  for (const g of w.gates) {
    if (!gold && g.gold) continue; const d = w.path.delta(w.path.wrap(s), g.s); if (d < -4 || d > 58) continue;
    hoopOff(w.path, g, time + Math.max(0, d) / Math.max(20, v), a1); const k = ease(1 - (d - 24) / 34), dx = off.x - a1.x, dy = off.y - a1.y, l = Math.hypot(dx, dy); let to = l;
    if (!g.gold) to = Math.min(l, g.r - FRAME); else if (Math.abs(l - g.r) < FRAME) to = Math.hypot(x - a1.x, y - a1.y) < g.r ? g.r - FRAME : g.r + FRAME;
    if (l > .05 && to !== l) { off.x += dx / l * (to - l) * k; off.y += dy / l * (to - l) * k; }
  }
}

/** Looks two seconds ahead for things that move. Adds to `off` (right, up) whatever it takes to go round them. `kept`: the way round each that was chosen, which holds until it is past, so that nobody turns back in front of something swinging through. */
export function dodge(w: World, s: number, v: number, time: number, off: THREE.Vector3, kept?: Map<Mover, THREE.Vector2>) {
  for (const m of w.movers) if (m.r) { const had = kept?.get(m); let met = false; for (let t = 0; t < 2.1; t += .26) {
    moverPose(m, time + t, a2, q1, tip); w.path.frame(s + v * t, g0);
    a3.copy(g0.pos).addScaledVector(g0.right, off.x).addScaledVector(g0.up, off.y); tip.y = clamp(a3.y, tip.y, tip.y + m.h); a3.sub(tip);
    const d = a3.length(), need = m.r + 5 - d; if (need <= 0 || Math.abs(a3.dot(g0.tan)) > m.r + 5) continue;
    a3.addScaledVector(g0.right, -.7 * off.x).addScaledVector(g0.up, -.7 * off.y); // round it on the side the course runs, whichever lane it comes from
    let x = a3.dot(g0.right), y = a3.dot(g0.up); const l = Math.hypot(x, y); if (l < .3) { x = 1; y = .3; } else { x /= l; y /= l; }
    if (kept) { const k = had ?? kept.get(m); met = true; if (!k) kept.set(m, new THREE.Vector2(x, y)); else if (k.x * x + k.y * y > .3) k.set(x, y); else ({ x, y } = k); }
    off.x += x * need; off.y += y * need;
  } if (had && !met) kept!.delete(m); }
}
/** Will something swing across right where it is flying? Then the only thing left is to hold back a little and let it pass. */
function crossing(w: World, s: number, v: number, time: number, x: number, y: number) {
  for (const m of w.movers) if (m.r) for (let t = .2; t < 1.7; t += .2) { moverPose(m, time + t, a2, q1, tip); w.path.frame(s + v * t, g0); a3.copy(g0.pos).addScaledVector(g0.right, x).addScaledVector(g0.up, y); tip.y = clamp(a3.y, tip.y, tip.y + m.h); if (a3.distanceTo(tip) < m.r + 2.6) return true; }
  return false;
}

/** The same for walls and furniture, which a lane can lead into where rivals make way for each other. Their wings need this much. */
const SPAN = 3;
/** What stands within reach of each stretch of the course, looked up once: rivals ask several times a frame. */
const beside = new WeakMap<World, Collider[][]>(), STRETCH = 8;
function near(w: World, s: number) {
  let l = beside.get(w); if (!l) { l = []; for (let i = 0; i * STRETCH < w.path.length; i++) { w.path.frame((i + .5) * STRETCH, g0); const q = g0.pos; l.push(w.colliders.filter(c => (c.t === 'box' ? a3.copy(q).clamp(c.min, c.max).distanceTo(q) : Math.hypot(Math.max(0, Math.hypot(q.x - c.x, q.z - c.z) - c.r), Math.max(0, c.y0 - q.y, q.y - c.y1))) < 22)); } beside.set(w, l); }
  return l[Math.floor(w.path.wrap(s) / STRETCH)] ?? w.colliders;
}
function shy(w: World, s: number, v: number, off: THREE.Vector3) {
  for (let t = 0; t < 1.1; t += .2) {
    const solid = near(w, s + v * t); w.path.frame(s + v * t, g0); a3.copy(g0.pos).addScaledVector(g0.right, off.x).addScaledVector(g0.up, off.y);
    if (w.bounds.round) { const l = Math.hypot(a3.x, a3.z), by = l - w.bounds.x + SPAN; if (by > 0) { tip.set(-a3.x / l, 0, -a3.z / l); const x = tip.dot(g0.right), y = tip.dot(g0.up), k = by / Math.max(.3, x * x + y * y); off.x += x * k; off.y += y * k; a3.copy(g0.pos).addScaledVector(g0.right, off.x).addScaledVector(g0.up, off.y); } }
    for (const c of solid) {
      if (c.t === 'box') tip.set(clamp(a3.x, c.min.x, c.max.x), clamp(a3.y, c.min.y, c.max.y), clamp(a3.z, c.min.z, c.max.z)); else { const l = Math.hypot(a3.x - c.x, a3.z - c.z), k = Math.min(1, c.r / (l || 1)); tip.set(c.x + (a3.x - c.x) * k, clamp(a3.y, c.y0, c.y1), c.z + (a3.z - c.z) * k); }
      tip.sub(a3).negate(); let d = tip.length(); if (d > SPAN) continue; if (d < .05) { tip.copy(g0.pos).sub(a3); d = -.5; } // already in it: back towards the course
      const x = tip.dot(g0.right), y = tip.dot(g0.up), l = Math.hypot(x, y); if (l < .05) continue; off.x += x / l * (SPAN - d); off.y += y / l * (SPAN - d); a3.copy(g0.pos).addScaledVector(g0.right, off.x).addScaledVector(g0.up, off.y);
    }
  }
}

/** Paper never holds quite still: a small rattle that grows with whatever it is being put through. */
const flutter = (t: number, seed: number, amount: number) => (Math.sin(t * 13.1 + seed) * .6 + Math.sin(t * 21.7 + seed * 2) * .4) * amount;

/** What the gusts that a paper plane has saved up are worth to a rival, spread over the whole course. */
const GUSTS = .7;
/** The most a rival is off its way before it hurries back no faster: keeps every swerve one that wings could fly. */
const SWERVE = 8;
/** The tightest circle a rival's lane may take it round, on the inside of a bend. */
const TIGHT = 12;
/** Glue on a rival: for how long, and what share of its speed it leaves. A knock: how long it is thrown aside and down, how far and how fast at most, what share of its speed it is left with until then and a moment after, how fast it loses that, and in how many seconds it turns over how often. How long after a power-up it gets no help to catch up again. */
const GLUED = 2.5, GLUEY = .5, KNOCK = { time: 1.5, far: 11, fast: 30, slow: .24, until: 3, brake: 46, roll: 1.35, turns: 2, over: 4.4 }, SORE = 12;
/** Which ways it can go, sideways and up, the best first, and how far it has to stay off everything. */
const WAYS = [[1, -.75], [1, 0], [1, .6], [.3, -1], [.3, 1], [-1, -.5], [-1, .5]] as const, OFF = 3.1;
/** Nearer than this to anything solid a rival is stopped from going closer. */
const RUB = 2;
/** Computer pilot: follows the course in its own lane, through every hoop, and round anything that moves. */
export class AiPlane extends Racer {
  protected limit: Float32Array; private way: World; private room: Float32Array; private x = new Spring(); private y = new Spring(); protected bank = new Spring(); /** More room for others than wings need. */ protected wide = 0; private next = 0; private round = new Map<Mover, THREE.Vector2>(); /** 0 to 1: how little it eases off when it leads, set by makeField. */ keen = 0; /** Which way something solid ahead presses it, sideways and up. */ private hem = new THREE.Vector2(); private charge = .4; private set = false; private idle = 0; private sore = 0; /** Where a knock throws it, from the line of the course. */ private thrown = new THREE.Vector2();
  /** `waits`: the slowest of the field, who hangs back for the player when ahead or only just behind, so that a beginner too has someone to race. */
  constructor(spec: Spec, world: World, public skill: number, private lane: number, private waits = false) {
    super(spec, world, false);
    world = this.way = softly(world); const p = world.path, n = p.n, paper = world.kind === 'paper', t = this.tune, top = (t.top + (paper ? 39 : 42.1)) / 2; // rivals are closer matched than the vehicles are
    this.room = clearance(world); this.next = counts(world.gates, 0);
    // The speed it has at every point of the course by the same laws as the player's plane: slower uphill, faster downhill, carried by warm air, pushed on by hoops, and never quicker into a bend than it can turn. Flown round three times, so that the end of a lap leads into the start of the next.
    this.limit = new Float32Array(n); const hoops = new Set(paper ? world.gates.filter(g => !g.gold).map(g => p.index(g.s)) : []), own = { top, drag: t.drag }; let v = top, up = 0;
    for (let k = 0; k < 3 * n; k++) {
      const i = k % n, time = p.ds / v, bend = t.turn * 1.28 / (Math.abs(p.k[i]) + 1e-4); let push = -GRAVITY * p.tan[i].y;
      if (paper) { windAt(world, p.pos[i], .5, wind); up += (wind.y - 1.1 * up) * time; push += GRAVITY * up / v + GUSTS - DRAG - brake(v, own) - 3 * Math.min(1, Math.abs(p.k[i]) * v / t.turn); if (hoops.has(i)) v += fresh(v, top) * t.lift; } else push += motor(v, top * 1.015, t.accel);
      v = Math.min(bend, Math.max(top * (paper ? STALL : .5), v + push * time)); this.limit[i] = v;
    }
    // Sweep backwards twice so each braking zone starts early enough.
    for (let i = 2 * n - 1; i >= 0; i--) {
      const a = i % n, b = (a + 1) % n;
      this.limit[a] = Math.min(this.limit[a], Math.sqrt(this.limit[b] ** 2 + 2 * 26 * p.ds));
    }
  }
  /** Glue holds it back. A knock throws it away from `by` and down, as far as there is room, rolling over; then it finds its way back to its lane. */
  struck(kind: Woe['kind'], by: Racer) {
    if (this.woe || this.finish || this.isPlayer) return false; const p = this.way.path; p.frame(this.progress, f); a1.copy(this.pos).sub(by.pos); const x = a1.dot(f.right), side = Math.abs(x) > .3 ? Math.sign(x) : Math.sign(this.lane) || 1; this.sore = SORE; this.padTime = 0;
    if (kind === 'glue') { this.woe = { kind, t: 0, side }; return true; }
    let best = -1; WAYS.forEach(([a, b], i) => { const l = Math.hypot(a, b); for (const far of [KNOCK.far, 8.5, 6.5, 4.5, 3]) { const dx = a * side / l * far, dy = b / l * far, worth = far * (1 - i * .06); if (worth <= best) break; if (this.free(this.x.x + dx, this.y.x + dy)) { best = worth; this.thrown.set(this.x.x + dx, this.y.x + dy); break; } } });
    if (best < 0) this.thrown.set(this.x.x, this.y.x); const dx = this.thrown.x - this.x.x, dy = this.thrown.y - this.y.x, l = Math.hypot(dx, dy); if (l > 0) { const v = Math.min(KNOCK.fast, l * 3.4); this.x.d = dx / l * v; this.y.d = dy / l * v; }
    this.woe = { kind, t: 0, side: Math.abs(dx) > .5 ? Math.sign(dx) : side }; this.ghost = KNOCK.time; return true;
  }
  /** Is there clear air that far off the course, from here to where it will be when it has got over a knock? */
  private free(x: number, y: number) {
    const w = this.way, b = w.bounds; for (let s = 0; s < 40; s += 3) {
      w.path.frame(this.progress + s, g0); const k = Math.min(1, .3 + s / 10); a3.copy(g0.pos).addScaledVector(g0.right, lerp(this.x.x, x, k)).addScaledVector(g0.up, lerp(this.y.x, y, k)); if (b.round ? Math.hypot(a3.x, a3.z) > b.x - OFF : Math.abs(a3.x) > b.x - OFF || Math.abs(a3.z) > b.z - OFF) return false; if (a3.y < OFF || a3.y > b.y - OFF) return false;
      for (const c of near(w, this.progress + s)) if ((c.t === 'box' ? tip.copy(a3).clamp(c.min, c.max).distanceTo(a3) : Math.hypot(Math.max(0, Math.hypot(a3.x - c.x, a3.z - c.z) - c.r), Math.max(0, c.y0 - a3.y, a3.y - c.y1))) < OFF) return false;
      for (const g of w.gates) if (Math.abs(w.path.delta(w.path.wrap(this.progress + s), g.s)) < 2) { const d = gatePos(g, this.now + s / 25, hoop).distanceTo(a3); if (Math.abs(d - g.r) < 2.6) return false; }
    } return true;
  }
  update(dt: number, time: number, c: Controls, leader: number) {
    const w = this.way, p = w.path, i = p.index(this.progress), t = this.tune, paper = w.kind === 'paper';
    if (!this.set) { this.set = true; amid(w, this.progress, a1); this.x.set(this.lateral + a1.x); this.y.set(a1.y); }
    this.padTime = Math.max(0, this.padTime - dt); this.charge += dt * .1; this.sore = Math.max(0, this.sore - dt); this.ghost = Math.max(0, this.ghost - dt); const { woe } = this, hit = woe?.kind === 'knock' && woe.t < KNOCK.time, held = woe && woe.t < (woe.kind === 'glue' ? GLUED : KNOCK.until); if (woe && (woe.t += dt) > (woe.kind === 'glue' ? GLUED : KNOCK.over)) this.woe = undefined; p.frame(this.progress, f);
    const ahead = p.k[p.index(this.progress + this.v * .4)], left = p.length * w.laps - this.progress;
    // Gentle rubber band keeps the pack in sight without ever teleporting. It lets go over the last lap, so the finish is earned; only for someone well behind do they ease off right to the end, and not for a plane that nobody has touched for a while (`c` is what the player does).
    this.idle = c.steer || c.pitch ? 0 : this.idle + dt;
    const lag = leader - this.progress, alone = this.idle > 5, kind = 1 - this.keen * .5, band = 1 + clamp(lag / 240, alone ? 0 : -.11 * kind, this.sore ? 0 : .06) * clamp(left / p.length, .35, 1) + (alone ? 0 : this.waits ? clamp((lag - 40) / 250, -.25, 0) : clamp((lag + 60) / 900, -.22, 0)) * (1 - this.keen);
    let target = this.limit[i] * (this.skill + this.spurred(leader)) * band;
    if (this.charge > 1 && !this.finish && !woe && Math.abs(p.k[i]) + Math.abs(ahead) + Math.abs(p.k[p.index(this.progress + this.v)]) < .03) { this.charge = 0; this.padTime = .9; }
    this.boosting = this.padTime > 0; if (this.boosting) target *= 1.14;
    if (this.finish) target *= .75;

    // Where to be: its own lane where there is room, squeezing up for hoops and tight places, and cutting bends a little.
    const room = Math.min(this.room[i], this.room[p.index(this.progress + this.v * .5)]), near = lerp(.75, 1.5, ease((room - 1.5) / 3));
    slip.set(this.lane * near + clamp(ahead * 60, -1.6, 1.6), Math.sin(this.progress * .019 + this.lane * 1.7) * 1.7 * near, 0); let sum = slip.length(); if (sum > room) slip.multiplyScalar(room / sum);
    if (w.gates.length) {
      const n = w.gates.length; let g = w.gates[this.next % n], d = g.s + Math.floor(this.next / n) * p.length - this.progress;
      if (d < -2) { this.next = counts(w.gates, this.next + 1); g = w.gates[this.next % n]; d = g.s + Math.floor(this.next / n) * p.length - this.progress; }
      const k = ease(1 - (d - 18) / 40); if (k > 0) { sum = slip.length(); const most = g.r - 3; if (sum > most) slip.multiplyScalar(lerp(1, most / sum, k)); slip.addScaledVector(hoopOff(p, g, time + Math.max(0, d) / Math.max(20, this.v), a1), k); }
    }
    if (hit) slip.set(this.thrown.x, this.thrown.y, 0); else for (const o of this.pack) if (o !== this) { // give each other room, more so for the player
      a1.copy(this.pos).sub(o.pos); const ds = a1.dot(f.tan); if (Math.abs(ds) > 9) continue;
      if (this.wide && o instanceof PlayerPlane) { // rotors: go by where the two will be closest within the next moment, as a player may come from any side
        const c = Math.cos(o.pitch), v = side.set(Math.sin(o.yaw) * c, -Math.sin(o.pitch), Math.cos(o.yaw) * c).multiplyScalar(o.v).addScaledVector(f.tan, this.v).addScaledVector(f.right, this.x.d).addScaledVector(f.up, this.y.d); a1.addScaledVector(v, clamp(-a1.dot(v) / (v.lengthSq() + 1), 0, .45));
      }
      const x = a1.dot(f.right), y = a1.dot(f.up), l = Math.hypot(x, y) || 1, berth = ((o.isPlayer ? 5 : 4) + this.wide) * (1 - Math.abs(ds) / 9);
      if (l < berth) { slip.x += (l > .2 ? x / l : 1) * (berth - l) * 1.3; slip.y += y / l * (berth - l) * 1.3; if (ds < 0 && l < 2.6) target = Math.min(target, o.v - 1); }
    }
    sum = slip.length(); const most = Math.max(room, 2.6) + 4.5; if (sum > most && !hit) slip.multiplyScalar(most / sum);
    let bend = 0; for (const s of [0, .25, .5]) { const k = p.k[p.index(this.progress + this.v * s)]; if (Math.abs(k) > Math.abs(bend)) bend = k; } const inside = Math.max(0, 1 / (Math.abs(bend) + 1e-4) - TIGHT); if (slip.x * bend > 0) slip.x = clamp(slip.x, -inside, inside);
    thread(w, this.progress, this.v, time, this.x.x, this.y.x, slip, true); this.hem.set(-slip.x, -slip.y); shy(w, this.progress, this.v, slip); this.hem.x += slip.x; this.hem.y += slip.y; dodge(w, this.progress, this.v, time, slip, this.round); thread(w, this.progress, this.v, time, this.x.x, this.y.x, slip, false);

    const blow = windAt(w, this.pos, time, wind); if (blow) { const k = paper ? 1 : .6; this.x.d += wind.dot(f.right) * k * dt; this.y.d += wind.dot(f.up) * k * dt; target += clamp(wind.dot(f.tan) * k * .5, -5, 5); }
    if (crossing(w, this.progress, this.v, time, lerp(this.x.x, slip.x, .5), lerp(this.y.x, slip.y, .5))) target = Math.min(target, t.top * (paper ? .72 : .62));
    if (held) target = Math.min(target, t.top) * (woe!.kind === 'glue' ? GLUEY : KNOCK.slow); target = Math.min(target, t.top * t.boostTop); // never faster than the same plane is in the player's hands
    this.v += clamp(target - this.v, -(woe ? KNOCK.brake : 28) * dt, (paper ? this.v < t.top * .7 && !woe ? 30 : 12 : t.accel) * (this.boosting ? 1.6 : 1) * dt); // paper is only quick to gather speed when it is thrown
    const reach = hit ? KNOCK.far : SWERVE; slip.x = clamp(slip.x, this.x.x - reach, this.x.x + reach); slip.y = clamp(slip.y, this.y.x - reach, this.y.x + reach); this.x.to(slip.x, 3.4, dt); this.y.to(slip.y, 3.4, dt); this.lateral = this.x.x; this.slide = this.x.d;
    p.frame(this.progress, f); a1.copy(f.pos).addScaledVector(f.right, this.x.x).addScaledVector(f.up, this.y.x); p.frame(this.progress + 1, f); a2.copy(f.pos).addScaledVector(f.right, this.x.x).addScaledVector(f.up, this.y.x);
    this.progress += this.v * dt / Math.max(.4, a1.distanceTo(a2)); // the outside of a bend is longer than the inside
    p.frame(this.progress, f); this.pos.copy(f.pos).addScaledVector(f.right, this.x.x).addScaledVector(f.up, this.y.x); this.rub(dt);

    // The nose points where it is really going, and it banks for the turn it is really making.
    dir.copy(f.tan).multiplyScalar(Math.max(10, this.v)).addScaledVector(f.right, this.x.d).addScaledVector(f.up, this.y.d).normalize();
    const pull = (f.k + p.k[p.index(this.progress + this.v * .15)]) * .5 * this.v * this.v + clamp((slip.x - this.x.x) * 11.5 - this.x.d * 6.8, -45, 45);
    this.attitude(dt, time, dir, pull, blow); if (woe) this.reel(woe); this.countLaps(time);
  }
  /** On top of how it lies in the air: over and over from a knock, slower and slower, or shaking itself in glue. */
  protected reel(w: Woe) {
    if (w.kind === 'glue') { this.quat.multiply(q1.setFromEuler(e1.set(0, 0, Math.sin(w.t * 13) * .1 * clamp((GLUED - w.t) * 3, 0, 1)))); return; }
    const x = clamp(w.t / KNOCK.roll, 0, 1); if (x < 1) this.quat.multiply(q1.setFromEuler(e1.set(-.5 * Math.sin(x * Math.PI), 0, -w.side * TAU * KNOCK.turns * (1 - (1 - x) ** 1.8), 'YXZ')));
  }
  /** Pressed against something by another plane, it slides along it: what goes in is stopped, and it eases off again. */
  private rub(dt: number) {
    for (const c of near(this.way, this.progress)) {
      if (c.t === 'box') tip.copy(this.pos).clamp(c.min, c.max); else { const x = this.pos.x - c.x, z = this.pos.z - c.z, k = Math.min(1, c.r / (Math.hypot(x, z) || 1)); tip.set(c.x + x * k, clamp(this.pos.y, c.y0, c.y1), c.z + z * k); }
      tip.sub(this.pos).negate(); const d = tip.length(); if (d > RUB || d < .05) continue; tip.divideScalar(d); const x = tip.dot(f.right), y = tip.dot(f.up), into = Math.min(0, this.x.d * x + this.y.d * y), out = (RUB - d) * damp(4, dt);
      const stop = into * damp(9, dt); this.x.d -= x * stop; this.y.d -= y * stop; this.x.x += x * out; this.y.x += y * out; this.pos.addScaledVector(f.right, x * out).addScaledVector(f.up, y * out); this.lateral = this.x.x;
    }
  }
  /** How it lies in the air: `to` is where it is really going, `pull` how hard it is turning. */
  protected attitude(dt: number, time: number, to: THREE.Vector3, pull: number, blow: number) {
    const paper = this.world.kind === 'paper'; this.bank.to(-clamp(Math.atan(pull / GRAVITY), -HARD, HARD), paper ? 4.6 : 7.5, dt); this.steerView = clamp(-this.bank.x / LEAN, -1, 1);
    const shake = paper ? flutter(time, this.lane * 3, .03 + .09 * Math.abs(this.steerView) + .08 * blow) : 0;
    this.quat.setFromEuler(e1.set(Math.asin(clamp(to.y, -1, 1)), Math.atan2(-to.x, -to.z) + shake * .25, this.bank.x + shake, 'YXZ'));
  }
  /** Knocked sideways by another plane. */
  shoved(way: THREE.Vector3, by: number) { this.way.path.frame(this.progress, f); let x = way.dot(f.right) * by, y = way.dot(f.up) * by; const l = this.hem.length(); if (l > .05) { const n = Math.min(0, (x * this.hem.x + y * this.hem.y) / l); x -= this.hem.x / l * n; y -= this.hem.y / l * n; } this.x.d += x; this.y.d += y; } // with a wall there, it is the other one that has to give way
}

/** How fast a turbo blows a paper plane along, as a share of its top speed, and what it adds for the others who are boosting already. */
const TURBO = 1.32, EXTRA = 1.05;
/** What a friend's power-up does to the player, as shares of top speed and in seconds. glue: what it leaves (toy, rotor; paper, which would fall out of the air). hit: how long a knock has the plane in hand; slow: what it is left with by then; over: when it has all of its speed again, bit by bit; far: how far it is thrown, as far as there is room. brake: how fast speed goes. rest: for so long nothing can hit it again. */
const WOE = { glue: [.5, .55], hit: 1.15, over: 4.5, slow: [.2, .32], far: [10, 7.5, 5.5, 3.5], brake: 60, rest: 3 };
/** The quickest a knock turns the nose, together with what the hands do, in radians a second. */
const SPIN = 5;
/** Player plane: free flight through the room, with hoops to hit in order. The stick banks it, and the bank turns it. */
export class PlayerPlane extends Racer {
  yaw = 0; boost = .35; /** Counts up over all hoops, lap after lap; never rests on a golden one. */ nextGate = 0; /** The hoop just flown through, for the picture. */ lastGate = 0;
  missed = 0; slow = 0; wrongWay = false; bump = 0;
  /** How far a paper plane is into a stall, 0 to 1. */ droop = 0;
  protected bank = new Spring(); protected nose = new Spring(); protected steer = 0; protected lift = 0; protected hard = 0; protected slip = 0; private hop = 0; private wasBoost = false; private prev = V();
  /** Movement on top of flying forwards: wind, knocks, and being shoved. */ readonly air = V();
  /** Last thing touched, for as long as it matters. */ protected wall = V(); private touch = 0;
  private get turbo() { return this.rush > 0; } /** A turbo on top of the tank adds a little more. */ protected get extra() { return this.turbo && (this.wasBoost || this.padTime > 0) ? EXTRA : 1; }
  private gust = 0; private gustPower = 0; private launch = 0; private stalled = false; private blow = 0; private inWind = 0; /** Speed still to come from a hoop just flown through. */ private kick = 0; private back = 0; private still = 0; private far = 0; private idle = 0; protected off = 0; /** Nearest it has been to the next hoop, which one that was, and seconds since it last got nearer. */ private best = 0; private aimed = -1; private away = 9;
  /** Where it really is on the course, laps included. `progress`, which everyone else reads, follows it without leaping. */ private on = 0;
  private near = { s: 0, i: 0, dist: 0 }; private auto = noControls(); private gold: Float64Array;
  get reached() { return this.on; } get roll() { return this.bank.x; } get pitch() { return this.nose.x; }
  constructor(spec: Spec, world: World, isPlayer: boolean) { super(spec, world, isPlayer); this.gold = new Float64Array(world.gates.length).fill(-1e9); this.nextGate = counts(world.gates, 0); if (world.kind === 'paper') this.launch = .85; }

  /** After a power-up: seconds until the next one can hit. */ private sore = 0; private upright = new THREE.Quaternion();
  /** How it would lie if it did not tumble: what the view goes by. */ get view() { return this.woe ? this.upright : this.quat; }
  /** Hit by a friend's power-up; in a race alone nobody has one, and rivals never do. Glue holds it back, a knock blows it aside and down, as far as the air is clear. */
  struck(kind: Woe['kind'], by: Racer, way = 0) {
    if (by instanceof AiPlane || this.woe || this.finish || this.ghost || this.sore) return false; const p = this.world.path; p.frame(this.near.s, f); a1.copy(this.pos).sub(by.pos); const s = Math.sign(way) || Math.sign(a1.dot(f.right)) || 1; this.upright.copy(this.quat); this.woe = { kind, t: 0, side: s }; if (kind === 'glue') return true;
    this.rush = this.padTime = this.gust = this.launch = this.kick = 0; a2.copy(this.pos).sub(f.pos); const x = a2.dot(f.right), y = a2.dot(f.up); let best = 0, dx = 0, dy = 0;
    WAYS.forEach(([a, b], i) => { const l = Math.hypot(a, b); for (const far of WOE.far) { const worth = far * (1 - i * .06); if (worth <= best) break; const u = a * s / l * far, v = b / l * far; if (this.clear(x, y, u, v)) { best = worth; dx = u; dy = v; break; } } });
    if (Math.abs(dx) > .5) this.woe.side = Math.sign(dx); p.frame(this.near.s, f); const k = this.world.kind === 'paper' ? 1.7 : 2.6; this.air.set(0, 0, 0).addScaledVector(f.right, dx * k).addScaledVector(f.up, dy * k); this.ghost = WOE.hit; return true;
  }
  /** Is the air clear from where it is now, seen from the line of the course, to (u, v) further aside and up, and on from there? */
  private clear(x: number, y: number, u: number, v: number) {
    const w = this.world, b = w.bounds; for (let s = 0; s < 36; s += 3) {
      w.path.frame(this.near.s + s, g0); const k = Math.min(1, s / 12), back = 1 - clamp((s - 18) / 18, 0, 1); a3.copy(g0.pos).addScaledVector(g0.right, (x + u * k) * back).addScaledVector(g0.up, (y + v * k) * back); if (b.round ? Math.hypot(a3.x, a3.z) > b.x - OFF : Math.abs(a3.x) > b.x - OFF || Math.abs(a3.z) > b.z - OFF) return false; if (a3.y < OFF || a3.y > b.y - OFF) return false;
      for (const c of w.colliders) if ((c.t === 'box' ? tip.copy(a3).clamp(c.min, c.max).distanceTo(a3) : Math.hypot(Math.max(0, Math.hypot(a3.x - c.x, a3.z - c.z) - c.r), Math.max(0, c.y0 - a3.y, a3.y - c.y1))) < OFF) return false;
    } return true;
  }
  private well() { this.woe = undefined; this.sore = WOE.rest; }
  /** Glue and a knock take speed away, but never so much that paper falls. */
  private held(dt: number, paper: boolean) {
    const w = this.woe!, top = this.tune.top, k = +paper, to = top * (w.kind === 'glue' ? WOE.glue[k] * (this.boosting ? 1.06 : 1) : lerp(WOE.slow[k], 1, clamp((w.t - WOE.hit) / (WOE.over - WOE.hit), 0, 1))); this.v = Math.max(Math.min(this.v, to), this.v - WOE.brake * dt); if (paper) this.v = Math.max(this.v, Math.min(to, this.v + 20 * dt));
  }
  /** On top of how it lies in the air: over and over from a knock, slower and slower, or shaking itself in glue. */
  protected whirl(w: Woe) {
    if (w.kind === 'glue') { this.quat.multiply(q1.setFromEuler(e1.set(0, 0, Math.sin(w.t * 13) * .1 * clamp((GLUED - w.t) * 3, 0, 1)))); return; }
    const x = clamp(w.t / WOE.hit, 0, 1); if (x < 1) this.quat.multiply(q1.setFromEuler(e1.set(-.5 * Math.sin(x * Math.PI), 0, -w.side * TAU * 2 * (1 - (1 - x) ** 1.8), 'YXZ')));
  }

  place(s: number, lateral: number) {
    const p = this.world.path; p.frame(s, f);
    this.progress = this.on = this.far = s; this.lateral = lateral; amid(this.world, s, a1); this.pos.copy(f.pos).addScaledVector(f.right, lateral + a1.x).addScaledVector(f.up, a1.y); this.prev.copy(this.pos);
    this.yaw = Math.atan2(-f.tan.x, -f.tan.z); this.nose.set(Math.asin(clamp(f.tan.y, -1, 1))); this.bank.set(0);
    this.aimed = -1; this.away = 9; this.hands = false; this.steer = this.lift = this.hard = this.slip = this.hop = this.droop = this.kick = this.touch = this.back = this.still = this.idle = this.spared = 0; this.stalled = this.wrongWay = this.knocked = false; this.air.set(0, 0, 0);
    this.pose(0);
  }
  protected pose(time: number) {
    const paper = this.world.kind === 'paper', jolt = Math.max(0, this.bump - .1) * Math.sin(time * 34) * .5;
    const shake = jolt + (paper ? flutter(time, 0, .025 + .1 * Math.abs(this.steerView) + .05 * this.hard + .14 * this.droop + .07 * this.blow) : 0);
    const float = paper ? 1 - Math.abs(this.steerView) : 0; // paper rides the air: a slow nod and sway, only in the picture
    this.quat.setFromEuler(e1.set(this.nose.x + float * .02 * Math.sin(time * 1.7), this.yaw + shake * .2, this.bank.x + shake + float * .05 * Math.sin(time * 1.15), 'YXZ'));
  }
  /** Knocked sideways by another plane. */
  shoved(way: THREE.Vector3, by: number) { this.air.addScaledVector(way, by); }
  protected aim() { const c = Math.cos(this.nose.x); return dir.set(-Math.sin(this.yaw) * c, Math.sin(this.nose.x), -Math.cos(this.yaw) * c); }

  update(dt: number, time: number, c: Controls) {
    const t = this.tune, w = this.world, p = w.path, paper = w.kind === 'paper';
    if (this.finish) { this.guide(this.auto); this.auto.boost = this.auto.drift = false; c = this.auto; } // hand over to a gentle autopilot after the flag
    this.padTime = Math.max(0, this.padTime - dt); this.slow = Math.max(0, this.slow - dt); this.bump = Math.max(0, this.bump - dt); this.touch = Math.max(0, this.touch - dt); this.spared = Math.max(0, this.spared - dt); this.ghost = Math.max(0, this.ghost - dt);
    this.sore = Math.max(0, this.sore - dt); const { woe } = this; if (woe && (woe.t += dt) > (woe.kind === 'glue' ? GLUED : WOE.over)) { this.well(); if (paper) this.launch = .5; } // paper is thrown again
    if (this.woe?.kind === 'knock' && this.woe.t < WOE.hit && !this.finish) { blown.copy(this.air); this.air.set(0, 0, 0); this.guide(this.auto); this.air.copy(blown); c = this.auto; c.boost = c.drift = c.brake = false; c.steer *= .7; c.pitch *= .7; } // nobody steers now; its nose stays on the course, so that it comes out of it the right way round
    const tight = c.drift && !this.finish;

    // Leaning on something solid does nothing.
    let ask = clamp(c.steer || 0, -1, 1), rise = clamp(c.pitch || 0, -1, 1); if (ask || rise) this.hands = true; this.wantX = ask; this.wantY = rise;
    if (this.touch) { side.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)); const n = side.dot(this.wall); if (n * ask < 0) ask *= 1 - Math.min(1, Math.abs(n) * 1.3); if (this.wall.y * rise < 0) rise *= 1 - Math.min(1, Math.abs(this.wall.y) * 1.3); }

    // Boost. A toy plane burns it for as long as you hold on. A paper plane lets go a stored gust, up to a third of the bar at a time.
    const want = c.boost && !tight && (paper ? this.gust <= 0 && this.boost > .1 : this.boost > (this.wasBoost ? 0 : .06));
    if (paper) {
      this.gust = Math.max(0, this.gust - dt); if (want) { const a = Math.min(.34, this.boost); this.boost -= a; this.gust = .8; this.gustPower = a / .34 * t.gust; this.onEvent('boost'); }
      this.boost = Math.min(1, this.boost + .022 * dt); this.boosting = this.gust > 0 || this.padTime > 0 || this.turbo;
    } else {
      if (want && !this.wasBoost) this.onEvent('boost'); this.wasBoost = want;
      this.boost = clamp(this.boost + (want ? -t.boostDrain : .022 + .09 * this.hard * Math.abs(this.steer)) * dt, 0, 1); this.boosting = want || this.padTime > 0 || this.turbo;
    }

    this.blow = windAt(w, this.pos, time, wind); this.speed(dt, c, paper); if (this.woe) this.held(dt, paper);
    this.inWind = Math.max(0, this.inWind - dt); if (this.blow > .25) { if (!this.inWind) this.onEvent('gust'); this.inWind = 1; }
    this.air.addScaledVector(wind, (paper ? 1 : .7) * dt).multiplyScalar(Math.exp(-(paper ? 1.1 : 2.4) * dt));

    this.off = this.toHoop(time); this.prev.copy(this.pos); const yaw = this.yaw, n = Math.max(1, Math.ceil(dt * 120 - .01)); for (let k = 0; k < n; k++) this.fly(dt / n, ask, rise, tight, paper); // small steps, so it handles the same at any frame rate
    this.pos.addScaledVector(this.air, dt);
    this.own = turnTo(yaw, this.yaw); this.collide(dt, time); this.pose(time); if (this.woe) { this.upright.copy(this.quat); this.whirl(this.woe); }

    // Progress along the course.
    this.find(); this.on += p.delta(p.wrap(this.on), this.near.s); if (!this.finish) this.shortcut(time);
    p.frame(this.near.s, f); this.lateral = a1.copy(this.pos).sub(f.pos).dot(f.right);
    this.back = this.away > .4 && this.aim().dot(f.tan) < -.35 ? this.back + dt : 0; this.wrongWay = this.back > .5;
    if (!this.finish) { this.hoops(dt, time); this.rescue(dt, time); }
    const most = Math.max(20, this.v) * CATCH * dt; this.progress += clamp(this.on - this.progress, -most, most);
    this.countLaps(time);
  }

  /** What the stand-in pilot does now: fills in and returns c. */
  guide(c: Controls) { return pilot(this, c); }
  /** Is it standing still on purpose? */ protected get rests() { return false; }
  /** What it never gets slower than by touching things, and whether a touch this straight on is a knock. */ protected get least() { return this.tune.top * .6; } protected firm(_into: number) { return true; }

  /** Which way the next hoop is, in radians to the right of the nose; 0 without one near. Used only to give a little more of a turn already asked for. */
  private toHoop(time: number) {
    const g = this.world.gates, n = g.length; if (!n || this.finish) return 0;
    gatePos(g[this.nextGate % n], time, hoop).sub(this.pos); return hoop.lengthSq() > 160 * 160 ? 0 : -turnTo(this.yaw, Math.atan2(-hoop.x, -hoop.z));
  }
  /** One small step of flying where the hands say. */
  protected fly(dt: number, ask: number, rise: number, tight: boolean, paper: boolean) {
    const t = this.tune, H = HAND, lean = LEAN * (paper ? .86 : 1);
    this.steer = follow(this.steer, ask, H.press[paper ? 'paper' : 'plane'], H.let, dt); this.lift = follow(this.lift, rise, 14, 20, dt); this.hard += ((tight ? 1 : 0) - this.hard) * damp(9, dt);
    this.slip = follow(this.slip, ask * H.slide, H.in, H.out, dt); this.hop = follow(this.hop, rise * H.rise * (paper && rise > 0 ? this.spare : 1), H.in, H.out, dt);
    // The bank follows the stick, and the more it leans the way it is turning, the tighter it turns.
    const roll = -ask * lerp(lean, lean * HARD / LEAN, this.hard); this.bank.to(roll, t.roll * (roll * this.bank.x < 0 || Math.abs(roll) < Math.abs(this.bank.x) ? H.back : 1), dt);
    const s = -Math.sin(this.bank.x) / Math.sin(lean); this.steerView = clamp(s, -1, 1); this.drifting = this.hard * this.steerView;
    const most = t.turn * lerp(1, 1.4, this.hard) * Math.min(1, Math.pow(t.top / Math.max(this.v, 1), H.wide), paper ? 1 : lerp(clamp(this.v / t.top / H.even, .8, 1), 1, this.hard)) * (1 - .25 * this.droop) * (1 + H.help * clamp((this.off * Math.sign(this.steer) - .2) / .5, 0, 1));
    const by = this.steer * lerp(H.first, 1, clamp(s * Math.sign(this.steer), 0, 1)) * most * dt; this.yaw -= by / 2;
    // The stick sets how steep; let go and it levels off by itself. Small movements are finer still.
    const steep = lerp((this.lift * .6 + Math.sign(this.lift) * Math.max(0, Math.abs(this.lift) - .4) / .6 * .4) * STEEP * (paper && this.lift > 0 ? this.spare : 1), -.3, this.droop);
    this.nose.to(steep, steep * this.nose.x < 0 || Math.abs(steep) < Math.abs(this.nose.x) ? H.level : H.nose, dt);
    this.pos.addScaledVector(this.aim(), this.v * dt); this.pos.x += Math.cos(this.yaw) * this.slip * dt; this.pos.z -= Math.sin(this.yaw) * this.slip * dt; this.pos.y += (this.hop - (paper ? this.sink() : 0)) * dt; this.yaw -= by / 2;
  }

  /** How fast a paper plane drops through the air with its nose level: hardly at all at its glide, more when it is slower. Just enough for the speed that it holds or gains to come out of its height. */
  sink() { return this.woe ? 0 : (DRAG + TRIM * Math.max(0, this.tune.top * FLOAT - this.v)) * this.v / GRAVITY; }
  /** How steeply a paper plane still climbs, as a share: with little speed left to spend it rounds off by itself. */
  private get spare() { if (this.woe) return 1; const t = this.tune.top; return clamp((this.v - t * STALL) / (t * (FLOAT - STALL)), .2, 1); }

  protected speed(dt: number, c: Controls, paper: boolean) {
    const t = this.tune, turning = Math.abs(this.steerView), d = this.aim();
    // Height is paid for with speed and gives it back, all of it, in every kind of plane. Rising air is not a climb: it carries the plane for nothing.
    let push = (wind.x * d.x + wind.z * d.z) * (paper ? .7 : .45) - GRAVITY * (Math.sin(this.nose.x) + this.hop / Math.max(20, this.v));
    if (paper) {
      // No engine: a throw, height, hoops, gusts and warm air are all the speed there is. Slower than its glide it sinks more, and that brings the glide back.
      push -= brake(this.v, t) + (3 * turning + this.hard * (2 + 2 * turning) + (c.brake ? 12 : 0) + (this.slow > 0 ? 1 : 0)) * clamp((this.v - 18) / 9, 0, 1); // nothing the player does can hold it down at a crawl
      push += TRIM * Math.max(0, t.top * FLOAT - this.v); if (this.gust > 0) push += this.gustPower / .8; if (this.turbo) push += clamp((t.top * TURBO - this.v) * 2.5, 0, 26); if (this.launch > 0) { this.launch -= dt; push += Math.max(0, t.top - this.v) * 4; }
      if (this.v > t.top * 1.35) push -= (this.v - t.top * 1.35) * 2; if (this.finish) push -= Math.max(0, this.v - 28) * .6;
      this.boost = Math.min(1, this.boost + Math.max(0, wind.y) * .014 * dt); const kick = this.kick * damp(8, dt); this.kick -= kick; this.v += kick;
      // Held up for too long: it dips a little, gathers speed and carries on.
      if (this.woe) this.stalled = false; else if (this.v < t.top * STALL && this.nose.x > .05) this.stalled = true; else if (this.v > t.top * STALL + 4 || this.nose.x < -.25) this.stalled = false;
      this.droop += ((this.stalled ? 1 : 0) - this.droop) * damp(this.stalled ? 2.5 : 3, dt);
      this.v = Math.max(14, this.v + push * dt); return;
    }
    const cap = t.top * (this.boosting ? t.boostTop : 1) * this.extra * lerp(1, .86, this.hard) * (c.brake ? .55 : 1) * (this.slow > 0 ? .95 : 1) * (this.finish ? .62 : 1) * (1 - HAND.ease * turning), run = motor(this.v, cap, t.accel);
    this.v = Math.max(10, this.v + (push + run * (run > 0 ? this.boosting ? 2.2 : 1 : this.hard > .5 || c.brake ? 1.4 : 1)) * dt);
  }

  /** Nearest point of the course, looking only around where the plane was, so crossing stretches do not steal it. */
  private find() { this.closest(this.on, 45, 45); }
  private closest(at: number, back: number, ahead: number) {
    const p = this.world.path, c = p.index(at), q = this.pos; let best = c, bd = Infinity;
    for (let o = -Math.round(back / p.ds); o <= Math.round(ahead / p.ds); o++) { const i = (c + o + p.n) % p.n, d = p.pos[i].distanceToSquared(q); if (d < bd) { bd = d; best = i; } }
    this.near.i = best; this.near.dist = Math.sqrt(bd); this.near.s = p.wrap(best * p.ds + clamp(a1.copy(q).sub(p.pos[best]).dot(p.tan[best]), -p.ds, p.ds));
  }
  /** Distance of the next hoop along the course, laps included. */
  private due() { const g = this.world.gates, n = g.length, k = this.nextGate; return n ? g[k % n].s + Math.floor(k / n) * this.world.path.length : Infinity; }
  /** How much of the course may be left out on the way to the next hoop. Never near a whole lap, so nobody wins one by turning round. */
  private cut() { return Math.min(320, this.world.path.length * .45); }
  /** Off the line and flying at the next hoop, where the course goes the long way round: it is on the stretch leading up to that hoop, but never past it. */
  private shortcut(time: number) {
    const g = this.world.gates, due = this.due(), lag = due - this.on, was = this.near; if (!g.length) return;
    gatePos(g[this.nextGate % g.length], time, hoop).sub(this.pos);
    if (was.dist < 12 || hoop.length() > CLOSE || lag < 45 || lag > this.cut() || this.aim().dot(hoop) < 0 || this.aim().dot(g[this.nextGate % g.length].dir) < 0) return;
    const { s, i, dist } = was; this.closest(due, CLOSE, 0);
    if (this.near.dist < dist * .6) this.on = Math.min(due, due + this.world.path.delta(this.world.path.wrap(due), this.near.s)); else { was.s = s; was.i = i; was.dist = dist; }
  }

  /** Did this step go through hoop g, or past it by no more than `by`? */
  private through(g: Gate, dt: number, time: number, by = g.gold ? 1.8 : HAND.room) {
    const a = a1.copy(this.prev).sub(gatePos(g, time - dt, hoop)).dot(g.dir), b = a1.copy(this.pos).sub(gatePos(g, time, hoop)).dot(g.dir);
    return a <= 0 && b > 0 && a1.lengthSq() - b * b < (g.r + by) ** 2;
  }
  private hoops(dt: number, time: number) {
    const w = this.world, n = w.gates.length, paper = w.kind === 'paper'; if (!n) return;
    for (let i = 0; i < n; i++) if (w.gates[i].gold && this.on - this.gold[i] > 60 && Math.abs(w.path.delta(this.on, w.gates[i].s)) < 40 && this.through(w.gates[i], dt, time)) {
      this.gold[i] = this.on; this.lastGate = i; this.boost = Math.min(1, this.boost + .4); this.padTime = 1.2; if (paper) this.kick += 10; this.onEvent('gate'); this.onEvent('pad');
    }
    const k = this.nextGate, g = w.gates[k % n], due = this.due(), lag = due - this.on;
    if (lag > -40 && lag < Math.max(40, this.cut()) && this.through(g, dt, time)) {
      if (lag > 0) { this.on = due; this.find(); }
      this.lastGate = k; this.nextGate = counts(w.gates, k + 1); this.missed = 0; this.slow = 0; this.boost = Math.min(1, this.boost + (paper ? .11 : .09));
      if (paper) this.kick += fresh(this.v, this.tune.top) * this.tune.lift; else this.padTime = Math.max(this.padTime, .3); this.onEvent('gate');
    } else if (this.on > due + 7) { // a short sag in speed, and no boost earned
      this.nextGate = counts(w.gates, k + 1); this.missed++; this.slow = .6; this.onEvent('miss');
    }
  }
  /** Puts a plane that is lost, wedged or going nowhere back on the course. Whoever is still getting nearer to the next hoop is not lost, however far off the line. */
  private rescue(dt: number, time: number) {
    if (this.rests) { this.still = this.idle = 0; return; }
    const g = this.world.gates, gap = g.length ? gatePos(g[this.nextGate % g.length], time, hoop).distanceTo(this.pos) : 1e9;
    if (this.nextGate !== this.aimed || gap < this.best - .5) { this.aimed = this.nextGate; this.best = gap; this.away = this.idle = 0; } else this.away += dt;
    this.still = this.pos.distanceTo(this.prev) < 7 * dt ? this.still + dt : 0;
    if (this.on > this.far + 1) { this.far = this.on; this.idle = 0; } else this.idle += dt;
    if (this.away > 1.5 && gap > CLOSE && (this.near.dist > 46 || this.missed >= 3 && this.near.dist > 13) || this.still > .8 || this.idle > 6) this.again();
  }

  /** Lost for the third time before the same hoop: the bend is the trouble, so set down past it, within sight of that hoop. Only for someone who is flying: a plane left alone gets nowhere. */
  private again() {
    this.respawn(this.world.gates.length && this.lostAt === this.nextGate && this.lost++ && this.hands ? Math.max(this.on, this.due() - 45) : undefined); if (this.lostAt !== this.nextGate) this.lost = 0; this.lostAt = this.nextGate;
  }

  private hit = false; private knocked = false; /** Seconds in which no second knock comes: whoever hit something has to get away from it first. */ /** How far the hands turned the nose in this frame. */ private own = 0; private spared = 0; /** What the hands ask, whatever is in the way. */ private wantX = 0; private wantY = 0; private lostAt = -1; private lost = 0; /** Whether anyone has steered since it was last set down. */ private hands = false;
  private push(x: number, y: number, z: number, depth: number) { this.pos.x += x * depth; this.pos.y += y * depth; this.pos.z += z * depth; norm.x += x; norm.y += y; norm.z += z; this.hit = true; }
  private tube(x: number, z: number, r: number, y0: number, y1: number) {
    const p = this.pos; if (p.y < y0 - R || p.y > y1 + R) return;
    const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz) || 1e-4, out = d - r; if (out > R) return;
    const over = Math.max(y0 - p.y, p.y - y1), s = p.y > (y0 + y1) / 2 ? 1 : -1;
    if (out > 0 && over > 0) { const l = Math.hypot(out, over); if (l < R) this.push(dx / d * out / l, s * over / l, dz / d * out / l, R - l); } // rounded rim
    else if (over > out) this.push(0, s, 0, R - over); else this.push(dx / d, 0, dz / d, R - out);
  }
  /** Keeps the plane out of anything solid, and turns it to slide along whatever it touched. */
  private collide(dt: number, time: number) {
    const p = this.pos, b = this.world.bounds; norm.set(0, 0, 0); this.hit = false;
    if (b.round) { const l = Math.hypot(p.x, p.z); if (l > b.x - R) this.push(-p.x / l, 0, -p.z / l, l - b.x + R); }
    if (p.x > b.x - R) this.push(-1, 0, 0, p.x - b.x + R); if (p.x < R - b.x) this.push(1, 0, 0, R - b.x - p.x);
    if (p.z > b.z - R) this.push(0, 0, -1, p.z - b.z + R); if (p.z < R - b.z) this.push(0, 0, 1, R - b.z - p.z);
    if (p.y > b.y - R) this.push(0, -1, 0, p.y - b.y + R); if (p.y < R) this.push(0, 1, 0, R - p.y);
    for (const c of this.world.colliders) {
      if (c.t === 'cyl') { this.tube(c.x, c.z, c.r, c.y0, c.y1); continue; }
      const dx = p.x - clamp(p.x, c.min.x, c.max.x), dy = p.y - clamp(p.y, c.min.y, c.max.y), dz = p.z - clamp(p.z, c.min.z, c.max.z), d = Math.hypot(dx, dy, dz);
      if (d > R) continue; if (d > 1e-5) { this.push(dx / d, dy / d, dz / d, R - d); continue; }
      const x0 = p.x - c.min.x, x1 = c.max.x - p.x, y0 = p.y - c.min.y, y1 = c.max.y - p.y, z0 = p.z - c.min.z, z1 = c.max.z - p.z, m = Math.min(x0, x1, y0, y1, z0, z1); // centre is inside: leave by the nearest face
      if (m === x0) this.push(-1, 0, 0, m + R); else if (m === x1) this.push(1, 0, 0, m + R); else if (m === y0) this.push(0, -1, 0, m + R); else if (m === y1) this.push(0, 1, 0, m + R); else if (m === z0) this.push(0, 0, -1, m + R); else this.push(0, 0, 1, m + R);
    }
    for (const m of this.world.movers) if (m.r) { moverPose(m, time, a2, q1, tip); this.tube(tip.x, tip.z, m.r, tip.y, tip.y + m.h); }
    if (!this.hit || norm.lengthSq() < .01) { // just knocked clear: finish turning away, or it would only tap the same wall again
      const into = -this.aim().dot(this.wall); if (this.bump > 0 && this.knocked && into > 0) this.swing(a2.copy(dir).addScaledVector(this.wall, into * 1.06), damp(9, dt), dt); return;
    }
    norm.normalize(); const was = this.v; this.wall.copy(norm); this.touch = .15; const drift = this.air.dot(norm); if (drift < 0) this.air.addScaledVector(norm, -drift);
    const into = -this.aim().dot(norm); if (into <= 0) return;
    const away = this.wantX * (Math.cos(this.yaw) * norm.x - Math.sin(this.yaw) * norm.z) + this.wantY * norm.y > .2; // already steering clear: up to 45 degrees it only slides along
    if (!this.spared && into > (away ? .7 : .5) && this.firm(into)) { this.spared = 1.2; this.v *= 1 - (this.world.kind === 'paper' ? .25 : .4) * into * into; this.air.addScaledVector(norm, 3 + 7 * into); this.bump = .45; this.knocked = true; this.onEvent('hit'); } else this.v -= this.v * into * (away ? .1 : .4) * dt; // a knock once, then only rubbing
    this.v = Math.max(this.v, Math.min(was, this.least)); // it is never thrown on faster than it came
    // Swing the nose along the surface. Straight into it, go the way the course goes.
    a2.copy(dir).addScaledVector(norm, into * 1.06);
    if (into > .85) { this.world.path.frame(this.progress + 12, g0); a3.copy(g0.pos).sub(p).normalize(); a3.addScaledVector(norm, -a3.dot(norm)); if (a3.lengthSq() < .02) a3.set(norm.z, .2, -norm.x); a2.addScaledVector(a3.normalize(), 1.2); }
    this.swing(a2, damp(13, dt), dt); if (this.nose.d * norm.y < 0) this.nose.d = 0;
  }
  /** Turns the nose some of the way towards a direction, never so fast that the view behind loses it. */
  protected swing(to: THREE.Vector3, k: number, dt: number) {
    to.normalize(); const most = SPIN * dt, by = turnTo(this.yaw, Math.atan2(-to.x, -to.z)) * k * Math.min(1, Math.hypot(to.x, to.z) * 3); this.yaw += clamp(by, Math.min(0, -most - this.own), Math.max(0, most - this.own));
    this.nose.x += (clamp(Math.asin(clamp(to.y, -1, 1)), -.8, .8) - this.nose.x) * k;
  }

  respawn(s = this.on) {
    if (this.woe) this.well();
    const g = this.world.gates, n = g.length, L = this.world.path.length;
    this.place(s, 0); this.v = this.tune.top * (this.world.kind === 'paper' ? .75 : .6); this.missed = 0; this.slow = 0; this.gust = 0; this.ghost = 1.5; if (this.world.kind === 'paper') { this.boost = Math.max(this.boost, .34); this.launch = .5; } // thrown again
    if (n) { // next hoop is the first one still ahead of us
      let k = Math.max(0, Math.floor(s / L) * n); while (g[k % n].gold || g[k % n].s + Math.floor(k / n) * L < s + 4) k++;
      this.nextGate = Math.max(k, this.nextGate);
    }
    this.onEvent('respawn');
  }
}
/** A hoop gives a slow paper plane more than a fast one. */
const fresh = (v: number, top: number) => clamp(1.9 - v / top, .35, 1.4);

/** Flies along the course: used after the flag, and by the stand-in human.  Fills in and returns c. */
export function pilot(p: PlayerPlane, c: Controls) {
  const w = p.world, path = w.path, t = p.tune, look = 7 + p.v * .22; slip.set(0, 0, 0);
  let bend = 0; for (let d = 2; d < 9 + p.v * .3; d += 3) bend = Math.max(bend, Math.abs(path.k[path.index(p.progress + d)]));
  if (w.gates.length) {
    const n = w.gates.length, g = w.gates[p.nextGate % n], d = g.s + Math.floor(p.nextGate / n) * path.length - p.progress;
    if (d > 0) hoopOff(path, g, p.now + d / Math.max(15, p.v), slip).multiplyScalar(ease(1.25 - d / 48));
  }
  dodge(w, p.progress, p.v, p.now, slip);
  path.frame(p.progress + look, f); a1.copy(f.pos).addScaledVector(f.right, slip.x).addScaledVector(f.up, slip.y).sub(p.pos).addScaledVector(p.air, -look / Math.max(20, p.v)); if (w.kind === 'paper') a1.y += p.sink() * look / Math.max(20, p.v); // allow for where the air is carrying it
  const e = -turnTo(p.yaw, Math.atan2(-a1.x, -a1.z)), up = Math.atan2(a1.y, Math.hypot(a1.x, a1.z));
  c.steer = clamp((w.kind === 'paper' ? e * 4 - p.steerView : e * 3.2), -1, 1); c.pitch = clamp(up * 1.1 / STEEP, -1, 1); c.brake = false;
  c.drift = Math.abs(e) > .14 && bend * p.v > t.turn * .95 || Math.abs(e) > .6;
  c.boost = !c.drift && bend < .022 && Math.abs(e) < .15 && p.boost > (p.boosting && !p.padTime ? .05 : .4); return c;
}

/** A ram reaches this much further than wings do. */ const RAM = 1.4;
/** An armed player knocks `o` off its course, and flies on as if nothing had been there. */
function rams(r: Racer, o: Racer) { if (!r.isPlayer || r.finish || !(r.ram > 0) || o.ghost || !o.struck('knock', r)) return false; r.ram = 0; r.onEvent('ram'); return true; }
/** Keeps planes from flying through each other. onBump gets a strength of 0 to 1. */
export function bumpPlanes(racers: Racer[], onBump: (strength: number) => void) {
  for (const r of racers) r.pack = racers;
  const upright = racers[0].world.kind === 'copter', near = upright ? 3.7 : 3.2, wide = upright ? 5.6 : 4.6; // wings reach further than what counts as a knock: up to there only rivals give way, and the player feels nothing. Rotors reach further still, but one flies over or under another closely
  for (let i = 0; i < racers.length; i++) for (let j = i + 1; j < racers.length; j++) {
    const a = racers[i], b = racers[j]; a1.copy(a.pos).sub(b.pos); const gap = upright ? Math.hypot(a1.x, a1.y * 1.4, a1.z) : a1.length();
    if (gap < wide + RAM && (rams(a, b) || rams(b, a)) || a.ghost || b.ghost || gap > wide) continue;
    a.world.path.frame(a.progress, f); const ds = a1.dot(f.tan); a1.addScaledVector(f.tan, -ds); if (a1.lengthSq() < .01) a1.copy(f.right); a1.normalize();
    if (a instanceof AiPlane) shove(a, a1, (wide - gap) * 7); if (b instanceof AiPlane) shove(b, a1, -(wide - gap) * 7); if (gap > near) continue;
    const firm = (near - gap) * (upright ? 18 : 9); shove(a, a1, firm); shove(b, a1, -firm);
    const back = ds > 0 ? b : a, front = ds > 0 ? a : b, d = back.v - front.v; if (d > 0 && Math.abs(ds) > near * .5) { const k = damp(8, a.step); back.v -= d * .6 * k; front.v += d * .4 * k; }
    if (a.now - (a.knocks.get(b) ?? -9) > 1.2 && (a.isPlayer || b.isPlayer)) { a.knocks.set(b, a.now); onBump(clamp(.35 + Math.abs(d) / 16, 0, 1)); }
  }
}
/** The same when the others are friends, each flown on a computer of its own: only the player's own plane may be moved here, and every browser does that for its own. An armed one knocks away whoever it comes near. */
export function nudgePlanes(me: PlayerPlane, racers: Racer[], onBump: (strength: number) => void) {
  for (const r of racers) r.pack = racers; const upright = me.world.kind === 'copter', near = upright ? 3.7 : 3.2, wide = upright ? 5.6 : 4.6;
  for (const o of racers) {
    if (o === me) continue; a1.copy(me.pos).sub(o.pos); const gap = upright ? Math.hypot(a1.x, a1.y * 1.4, a1.z) : a1.length(); if (gap < wide + RAM && me.woe?.kind !== 'knock' && rams(me, o) || me.ghost || o.ghost || gap > near) continue;
    me.world.path.frame(me.progress, f); const ds = a1.dot(f.tan), d = o.v - me.v; a1.addScaledVector(f.tan, -ds); if (a1.lengthSq() < .01) a1.copy(f.right).multiplyScalar(me.spec.id < o.spec.id ? -1 : 1); a1.normalize(); shove(me, a1, (near - gap) * (upright ? 18 : 9));
    if (Math.abs(ds) > near * .5 && d > 0 === ds > 0) me.v += d * (ds > 0 ? .4 : .6) * damp(8, me.step); // nose to tail: the one behind is held up, the one in front gets a push
    if (me.now - (me.knocks.get(o) ?? -9) > 1.2) { me.knocks.set(o, me.now); onBump(clamp(.35 + Math.abs(d) / 16, 0, 1)); }
  }
}
function shove(r: Racer, way: THREE.Vector3, by: number) { if (r instanceof PlayerPlane) r.shoved(way, by * r.step * 3); else if (r instanceof AiPlane) r.shoved(way, by * r.step * 9); }
