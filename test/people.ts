/** Pretend players for the tests: they play the way people do, not the way the computer does. */
import { PerspectiveCamera, Quaternion, Vector3 } from 'three';
import { Path, V, clamp, newFrame } from '../src/path';
import { clearLine, PlayerCar } from '../src/car';
import type { PlayerPlane } from '../src/plane';
import { makePlayer } from '../src/field';
import { chase, chaseState } from '../src/camera';
import * as air from '../src/airway';
import { Controls, World, gatePos, moverPose, noControls } from '../src/racers';
import type { Spec } from '../src/specs';
import { spot } from '../src/ui/marker';

const DT = 1 / 60, hold = (c: Partial<Controls>): Controls => ({ ...noControls(), ...c });
/** Small repeatable random numbers. */
export const dice = (seed: number) => () => { seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const turn = (d: number) => Math.atan2(Math.sin(d), Math.cos(d));
/** Someone on a keyboard: only full stick or none, changes their mind a few times a second at best, misjudges the aim, and lets go when they feel the nose is about to come round. Higher slop is clumsier. */
export function pilot(seed: number, slop: number): (p: PlayerPlane, t: number) => Controls {
  const r = dice(seed), f = newFrame(), h = V(); let next = 0, kx = 0, ky = 0, hard = false, boost = false, yaw = NaN, spin = 0, nose = 0, climb = 0;
  return (p, t) => {
    if (yaw !== yaw) { yaw = p.yaw; nose = p.pitch; } spin += (turn(p.yaw - yaw) / DT - spin) * .25; yaw = p.yaw; climb += ((p.pitch - nose) / DT - climb) * .25; nose = p.pitch;
    if (t >= next) {
      const w = p.world, g = w.gates[p.nextGate % Math.max(1, w.gates.length)], d = g ? w.path.delta(p.progress, g.s) : -1; w.path.frame(p.progress + 9 + p.v * .35, f); if (d > 0 && d < 30) gatePos(g, t, f.pos); h.copy(f.pos).sub(p.pos);
      let bend = 0; for (let d = 3; d < 27; d += 4) bend = Math.max(bend, Math.abs(w.path.k[w.path.index(p.progress + d)])); const off = () => (r() + r() - 1) * .22 * slop;
      const x = turn(yaw - Math.atan2(-h.x, -h.z)) + spin * .22 + off(), y = Math.atan2(h.y, Math.hypot(h.x, h.z)) - nose - climb * .2 + off();
      kx = Math.abs(x) < .07 ? 0 : Math.sign(x); ky = Math.abs(y) < .07 ? 0 : Math.sign(y); if (p.spec.kind === 'copter') { /* a tap turns it further, and it climbs only while the key is down */ if (Math.abs(x) < .14) kx = 0; const e = h.y + off() * 9; ky = Math.abs(e) < 1.2 ? 0 : Math.sign(e); } hard = Math.abs(x) > .35 && bend > .04; boost = Math.abs(x) < .12 && bend < .02 && p.boost > (p.boosting && !p.padTime ? .05 : .6); next = t + .07 + r() * .2 * slop;
    }
    return hold({ steer: kx, pitch: ky, drift: hard, boost });
  };
}

/**
 * Someone flying who knows only what the screen shows. `flier` below plays from the picture of the real chase camera, late, and has nothing but its fingers.
 *
 * Where the numbers come from. They are round figures from memory of the literature on people steering things, not fitted to this game, and must not be tuned to it: if a race comes out too hard, change the race or the plane.
 * late: from eye to finger. Trained operators tracking by hand act on a picture .2-.4 s old (McRuer & Jex 1967); ten-year-olds react about a third slower than adults (Kail 1991).
 * tail: now and then much later than usual; reaction times have a long tail, longer in children.
 * beat: corrections come in separate steps, 2-4 a second, not as a smooth stream (Craik 1947; Miall 1993; Loram 2011).
 * see: misjudged share of an offset. Observation noise in tracking is about a tenth of what is seen for someone trained and attentive (Levison, Baron & Kleinman 1969), more with less practice.
 * aim: how far off, in radians, the feel for "where am I heading" is; 1-2 degrees at best (Warren 1988).
 * hand: spread of how long a key is held, as a share; timing of short intervals is good to 5-10% in adults (Wing & Kristofferson 1973). press: shortest tap in seconds; ordinary key presses last .08-.12 s.
 * know: how far off the feel for the plane is at the start (each person by a share of their own, always the same way). It fades by 8% with every press: aimed movements are relearned at some 5-20% a try (Shadmehr 2010). own: how much of what their fingers did since the picture they see is allowed for.
 * A first move falls a little short, at .93 of the way, as aimed movements do (Meyer 1988; Elliott 2001), and is not changed before its effect can have been seen (the psychological refractory period).
 * wrong: chance of the wrong key on a fresh press; 1-4% in quick choices. away: glances away a minute, .3-.9 s each.
 * sure: share of the hoop's radius that counts as "lined up", so they leave it alone. next: seconds before a hoop at which the eyes go on to the one after (people look about a second ahead when they are used to it: Land & Lee 1994).
 * mark: how far they go by the aiming mark on the screen, where there is one, rather than by feel; lining up two things that are drawn is about three times as exact as judging a heading.
 * heed: how many seconds ahead of them something solid begins to count. Road users start to swerve or brake 1-2 s before they would hit, and under 1 s counts as a near miss (time to collision, Lee 1976; Hyden 1987); children judge it later and worse (Hoffmann 1994). shy: how much it counts against the thing they want to fly to. The way round is the free direction closest to that thing, as people walk round obstacles (Fajen & Warren 2003). Only what is on the picture counts, as late and as misjudged as all else.
 * level: judges height from where it will fly once the stick is let go (1) or from where the nose happens to point (0). upright: how much of the camera's leaning it sees through.
 */
export interface Skill { late: number; tail: number; beat: number; see: number; aim: number; hand: number; press: number; know: number; own: number; wrong: number; away: number; sure: number; next: number; level: number; mark: number; upright: number; heed: number; shy: number; /** Error in radians at which it reaches for the tight turn; none for beginners. */ tight?: number; boosts?: boolean; /** Thumb on glass instead of keys. */ thumb?: boolean }
export const SKILL = {
  practised: { late: .25, tail: .02, beat: .2, see: .1, aim: .02, hand: .08, press: .08, know: .1, own: .9, wrong: .005, away: .5, sure: .4, next: .45, level: 1, mark: 1, upright: .9, heed: 1.5, shy: 1, tight: .8, boosts: true },
  ordinary: { late: .28, tail: .05, beat: .26, see: .16, aim: .035, hand: .13, press: .09, know: .2, own: .7, wrong: .015, away: 1.5, sure: .5, next: .25, level: .85, mark: .8, upright: .75, heed: 1.2, shy: .9, tight: 1.1, boosts: true },
  beginner: { late: .35, tail: .09, beat: .33, see: .25, aim: .05, hand: .2, press: .1, know: .3, own: .4, wrong: .04, away: 3, sure: .6, next: 0, level: .6, mark: .5, upright: .6, heed: .8, shy: .6 },
  phone: { late: .3, tail: .05, beat: .24, see: .18, aim: .035, hand: .15, press: 0, know: .2, own: .65, wrong: .01, away: 1.5, sure: .5, next: .25, level: .85, mark: .8, upright: .75, heed: 1.2, shy: .9, boosts: true, thumb: true },
} satisfies Record<string, Skill>;
export type Level = keyof typeof SKILL;

/** What a few minutes of trying a plane out teach: how far it turns and climbs, all told, for a press of so many seconds. Measured on the plane itself, so the players get used to any change in the handling. */
const HOLDS = [0, .1, .2, .35, .6, 1], TILTS = [0, .25, .5, .75, 1], feels = new Map<Spec, { turn: number[]; up: number[]; down: number[]; /** Rate of turn with a thumb stick this far over. */ stick: number[] }>(); let sky: Path;
export function feel(spec: Spec) {
  let f = feels.get(spec); if (f) return f;
  sky ??= new Path({ halfWidth: 5, points: [[0, 300, 600], [0, 300, 0], [0, 300, -600], [300, 300, -900], [600, 300, 0], [300, 300, 900]] });
  const w: World = { kind: spec.kind, path: sky, laps: 9, colliders: [], gates: [], movers: [], winds: [], bounds: { x: 1e4, y: 1e4, z: 1e4 } }, at = sky.nearest(V(0, 300, 0)).s;
  const go = (c: Partial<Controls>, T: number) => { const p = makePlayer(spec, w) as PlayerPlane; p.place(at, 0); p.v = p.tune.top * .95; let t = 0; const step = (c: Controls) => p.update(DT, t += DT, c); for (let i = 0; i < 40; i++) step(noControls()); const x = p.pos.x, y = p.pos.y, yaw = p.yaw; for (let i = 0; i < T * 60; i++) step(hold(c)); for (let i = 0; i < 24; i++) step(noControls()); return { turn: Math.abs(turn(p.yaw - yaw)) + Math.max(0, Math.abs(p.pos.x - x) - p.v * (.4 + T * .5) * Math.sin(Math.abs(turn(p.yaw - yaw)))) / 60, y: p.pos.y - y }; };
  const flat = HOLDS.map(T => go({}, T).y); f = { turn: HOLDS.map(T => go({ steer: 1 }, T).turn), up: HOLDS.map((T, i) => go({ pitch: 1 }, T).y - flat[i]), down: HOLDS.map((T, i) => flat[i] - go({ pitch: -1 }, T).y), stick: TILTS.map(x => go({ steer: x }, .5).turn / .5) };
  feels.set(spec, f); return f;
}
/** How long to press for so much. */
function press(table: number[], want: number, x = HOLDS) { let i = 1; while (i < table.length - 1 && table[i] < want) i++; const d = Math.max(1e-3, table[i] - table[i - 1]); return Math.max(0, x[i - 1] + (want - table[i - 1]) / d * (x[i] - x[i - 1])); }

/** What a stick so far over does. */
const bent = (table: number[], x: number) => { const i = Math.min(3, Math.floor(x * 4)); return table[i] + (table[i + 1] - table[i]) * (x * 4 - i); };

/** What a few minutes of trying a car or bike out teach, measured on the vehicle itself, so the players get used to any change in the handling: how fast it comes round while a key is down, in radians a second, at each of these speeds; how much of that a short press gives; the highest speed at which it still gets round a bend of each of these radii without screeching or running off; and how much faster than a bend of usual size it comes round in that bend. */
const PACES = [5, 10, 16, 23, 30, 37, 44], TAPS = [0, .05, .08, .12, .2, .35, .6], BENDS = [9, 12, 16, 21, 28, 40, 60], handling = new Map<string, { turn: number[]; hold: number[]; tap: number[]; more: number }>(); let plain: World;
export const ringRoad = (R: number, hw: number): World => ({ kind: plain.kind, path: new Path({ halfWidth: hw, base: 'wood', grounds: [{ x0: -900, x1: 900, z0: -900, z1: 900, y: 0 }], points: Array.from({ length: 24 }, (_, i) => [Math.cos(i / 12 * Math.PI) * R, .1, Math.sin(i / 12 * Math.PI) * R] as [number, number, number]) }), laps: 99, colliders: [], gates: [], movers: [], winds: [], bounds: { x: 900, y: 900, z: 900 } });
const between = (x: number[], y: number[], at: number) => { let i = 1; while (i < x.length - 1 && x[i] < at) i++; return y[i - 1] + (y[i] - y[i - 1]) * clamp((at - x[i - 1]) / (x[i] - x[i - 1]), 0, 1); };
export function grasp(spec: Spec): { turn: number[]; hold: number[]; tap: number[]; more: number } {
  let g = handling.get(spec.id); if (g) return g; plain = { kind: spec.kind } as World; const open = ringRoad(600, 60), yaw = (c: PlayerCar) => { const f = V(0, 0, -1).applyQuaternion(c.quat); return Math.atan2(-f.x, -f.z); };
  const go = (w: World, v: number) => { const c = makePlayer(spec, w) as PlayerCar; c.progress = c.safe = 5; c.v = v; c.boost = 0; c.update(1e-5, 0, noControls()); c.v = v; return c; };
  const press = (v: number, T: number) => { const c = go(open, v); let t = 0; const step = (steer: number) => { c.update(DT, t += DT, hold({ steer, gas: c.v < v })); }; for (let i = 0; i < 6; i++) step(0); const a = yaw(c); for (let i = 0; i < Math.round(T * 60); i++) step(1); for (let i = 0; i < 18; i++) step(0); return Math.abs(turn(yaw(c) - a)); };
  const steady = PACES.map(v => Math.max(.2, press(v, .6) / .6)), tap = TAPS.map(T => press(30, T) / (press(30, .6) / .6));
  const best = BENDS.map(R => { const w = ringRoad(R, 5), side = Math.sign(w.path.k[9]); let lo = 6, hi = 60; for (let n = 0; n < 6; n++) { const v = (lo + hi) / 2, c = go(w, v); let t = 0, off = false; while (t < 2.4 && !off) { c.update(DT, t += DT, hold({ steer: c.lateral * side + c.h * side * 7 < 0 ? side : 0, gas: c.v < v })); if (t < .4) c.lateral = clamp(c.lateral, -2, 2); off = Math.abs(c.lateral) > 5 || c.offRoad || c.lost > 0 || c.skid > .2; } if (off) hi = v; else lo = v; } return lo; });
  const w = ringRoad(24, 5), b = go(w, 30), side = Math.sign(w.path.k[9]); for (let i = 0; i < 9; i++) b.update(DT, i * DT, hold({ steer: side })); const from = yaw(b); for (let i = 0; i < 6; i++) b.update(DT, (9 + i) * DT, hold({ steer: side }));
  handling.set(spec.id, g = { turn: steady, hold: best, tap, more: Math.abs(turn(yaw(b) - from)) / 6 / DT / (30 / 24) }); return g;
}
/**
 * Someone at the keyboard of a car or bike. They press the gas themselves and know only full left, nothing and full right; how far to turn they can only choose by how long they press, in separate taps a few times a second.
 * They see the road on the screen as it was `late` seconds ago, misjudge angles by the shares in SKILL, allow for part of what their own fingers did since, and beginners look closer in front of the bonnet (Mourant & Rockwell 1972), though far enough to hold a straight road, which anybody can. A key that is down they watch, and let go in time.
 * For a bend that looks sharper than they can take they lift, or brake if it is much too sharp. How fast is too fast they know from trying the vehicle out, give or take their own `know`. When the tyres screech they let go of the gas.
 * Off the road they steer for the nearest bit of road ahead, back out if they are stuck, and press R when it takes too long.
 * They know nothing the screen does not show: no forces, no limits, no help from the course. If a race comes out too hard, change the race or the car, not them.
 * They steer for the furthest point of the road that they could reach in a straight line without leaving it, as the eyes do in a bend (Land & Lee 1994), up to `gaze` seconds ahead. foresee: how many seconds before a bend they start to think about its speed. line: whether they go round spills and take pads. patience: seconds off the road before they press R. Every time they go off they take bends 12% slower, as moves are relearned at 5-20% a try (Shadmehr 2010), and forget it as gradually. trust: how much of the speed they believe they can carry they really use.
 */
const WHEEL = {
  practised: { gaze: .9, foresee: 1.6, line: true, patience: 2.5, trust: .97 }, ordinary: { gaze: .75, foresee: 1.3, line: true, patience: 3.5, trust: .97 }, beginner: { gaze: 1, foresee: .9, line: false, patience: 5, trust: 1 }, phone: { gaze: .75, foresee: 1.3, line: true, patience: 3.5, trust: .97 },
} satisfies Record<Level, object>;
/** The clumsiness that older tests ask for by number: 1 is a beginner, about a half somebody average, next to nothing somebody good. */
const levelOf = (slop: number): Level => slop >= .75 ? 'beginner' : slop > .2 ? 'ordinary' : 'practised';
export function driver(seed: number, who: Level | number, other?: Partial<Skill>): (c: PlayerCar, t: number) => Controls {
  const level = typeof who === 'string' ? who : levelOf(who), m: Skill = { ...SKILL[level], ...other }, h = WHEEL[level], r = dice(seed * 7919 + 13), n = () => (r() + r() + r() + r() - 2) * Math.sqrt(3), f = newFrame();
  /** The last half second or so of the picture, and which key was down. */
  const film: { t: number; pos: Vector3; nose: Vector3; way: Vector3; right: Vector3; s: number; d: number; v: number; off: boolean; skid: number; key: number }[] = [], was = V(NaN), aim = V(), mid = V();
  let next = .15 + r() * .3, key = 0, until = 0, gas = false, brake = false, boost = false, line = 0, off = 0, stuck = 0, back = 0, backKey = 0, sharpness = 1, wary = 1, out = false, calm = true, sense = Math.exp(n() * m.know), judge = Math.exp(n() * m.know * .5);
  return (c, t) => {
    const p = c.world.path, nose = V(0, 0, -1).applyQuaternion(c.quat), right = V(1, 0, 0).applyQuaternion(c.quat); if (c.spec.kind === 'bike') right.applyAxisAngle(nose, -c.lean);
    const way = V().copy(c.pos).sub(was); if (way.length() > 3) { film.length = 0; key = 0; next = t + m.late + r() * .15; } /* put back on the road: they have to find themselves first */ if (!(way.length() > .06 && way.length() < 3) || c.v < 0) way.copy(nose); else way.normalize(); was.copy(c.pos);
    film.push({ t, pos: c.pos.clone(), nose, way, right, s: c.progress, d: c.lateral, v: c.v, off: c.offRoad, skid: c.skid, key }); while (film.length > 60) film.shift();
    if (t >= next) {
      const late = m.late + (r() < m.tail ? r() * .3 : 0); let i = film.length - 1; while (i > 0 && film[i].t > t - late) i--; const q = film[i], v = Math.max(0, q.v), g = grasp(c.spec), swing = (s: number) => Math.max(between(PACES, g.turn, v), v * Math.abs(p.k[p.index(s)]) * g.more), did = swing(q.s), rate = swing(q.s + v * .3);
      // Where it will be by the time the finger moves, as far as they allow for that.
      let turned = 0; for (let k = i, n = 0; k < film.length; k++) { n++; if (k === film.length - 1 || film[k + 1].key !== film[k].key) { turned += film[k].key * between(TAPS, g.tap, n * DT) * did * m.own; n = 0; } }
      const gone = v * late * m.own, from = q.s + gone; let far = 7; p.frame(from + far, f);
      if (!q.off) { p.frame(from, f); mid.copy(f.pos); for (let d = 7; d < 5 + v * h.gaze; d += 3) { p.frame(from + d, f); aim.copy(f.pos).sub(mid); const l = Math.hypot(aim.x, aim.z) || 1; let out = 0; for (let e = 3; e < d; e += 3) { const o = p.pos[p.index(from + e)]; out = Math.max(out, Math.abs((o.x - mid.x) * aim.z - (o.z - mid.z) * aim.x) / l); } if (out > p.widthAt(from + d) * .45) break; far = d; } }
      p.frame(from + far, f); if (h.line && !q.off) { const room = Math.max(0, p.widthAt(from + far) - 2.6), side = clamp(line, -room, room); if (!(Math.abs(f.k) > .015 && side * f.k < 0)) f.pos.addScaledVector(f.right, side); } line = h.line ? clearLine(c) : 0;
      const see = (d: Vector3) => Math.atan2(f.pos.dot(q.right), f.pos.dot(d)), at = f.pos.sub(q.pos).addScaledVector(q.way, -gone * Math.cos(turned / 2)).addScaledVector(q.right, -gone * Math.sin(turned / 2)), D = Math.max(3, at.length());
      const seen = (see(q.nose) + see(q.way)) / 2 - turned, e = turn(seen) * (1 + n() * m.see) + n() * m.aim;
      let ask = Math.abs(e) > 1.2 ? 9 * Math.sign(e) : 2 * Math.sin(e) / D * Math.max(v, 4), near = Math.abs(Math.sin(e)) * D < m.sure * p.widthAt(from + far) * .4;
      // About to run over the edge: turned enough to miss it, whatever they were looking at.
      if (!q.off) { p.frame(from, f); const dir = V().copy(q.nose).add(q.way), tilt = (Math.atan2(dir.dot(f.right), dir.dot(f.tan)) + turned) * (1 + n() * m.see) + n() * m.aim, side = Math.sign(tilt), room = p.widthAt(from) - 1 - (q.d + gone * Math.sin(tilt - turned / 2)) * side, save = v * ((1 - Math.cos(tilt)) / Math.max(.5, room) + Math.max(0, -side * f.k)); if (Math.abs(tilt) < 1.3 && room < v * Math.abs(Math.sin(tilt)) * 1.2 && -side * ask < save) { ask = -side * save; near = false; } }
      const need = Math.abs(ask), beat = m.beat * (.75 + r() * .5); next = t + beat; if (r() < m.away * beat / 60) next += .3 + r() * .6;
      const share = need * m.beat / (rate * sense), down = key === Math.sign(ask) && t < until + DT * 2; /* the finger is down already: it only comes up later */ let press = (down ? share : between(g.tap, TAPS, share)) * (1 + n() * m.hand); if (need >= rate * .7) press = 9; /* keep it down and see */ if (near) press = 0; /* near enough: leave it */ else if (press < m.press && !down) press = r() * m.press < press ? m.press : 0; // the shortest tap there is, or none
      const was = key; key = press ? Math.sign(ask) : 0; if (key && key !== was) { if (r() < m.wrong) key = -key; sense += (1 - sense) * .03; } until = t + (press > beat * .9 ? 9 : press); if (press > beat * .9) next = Math.min(next, t + beat * .5); /* a key that is held down they watch, to let go in time */
      // Speed: the sharpest bend they can see coming, and whether there is time to be slow enough for it.
      let worst = 0; const reach = v * h.foresee, bias = judge * sharpness * h.trust * wary; let tight = false;
      for (let d = gone; d < gone + 4 + reach; d += 2) { const k = Math.abs(p.k[p.index(q.s + d)]); if (k < .012 || p.loop[p.index(q.s + d)]) continue; const ok = between(BENDS, g.hold, 1 / k) * bias, room = Math.max(0, d - gone); if (ok < v * 1.02) tight = true; worst = Math.max(worst, v - Math.sqrt(ok * ok + 2 * 26 * room)); }
      if (tight && calm) { sharpness = Math.exp(n() * m.see * .4); wary += (1 - wary) * .12; } if ((c.offRoad || c.lost > 0) && !out) wary *= .88; out = c.offRoad || c.lost > 0; /* once bitten: a bit slower into the next bends, and bolder again with every one that goes well */ calm = !tight;
      const lost = Math.abs(e) > .9; brake = worst > (level === 'beginner' ? 5 : 3) && v > 8 || lost && v > 16; gas = !brake && worst <= .5 && !(q.skid > .45 && !q.off && v > 12) && !(lost && v > 9);
      boost = !!m.boosts && !tight && !q.off && Math.abs(e) < .12 && c.boost > (c.boosting ? .05 : .5);
      // Off the road, or up against something: back out, try again, and in the end give up and press R.
      off = c.offRoad || c.wrongWay ? off + next - t : 0; stuck = !back && gas && Math.abs(c.v) < 2.5 && t > 2 && !c.lost ? stuck + next - t : 0; if (stuck > .5) { back = t + .7 + r() * .4; backKey = -Math.sign(e || 1); stuck = 0; }
      if (off > h.patience && !c.lost && !c.flying) { c.respawn(); off = 0; key = 0; }
    }
    if (back) { if (t < back) return hold({ steer: backKey, brake: true }); back = 0; next = t; }
    return hold({ steer: t < until ? key : 0, gas, brake, boost });
  };
}

const LAPTOP = [1280, 720], PHONE = [844, 390], o = V(), d = V(), side = V(), top = V();
type Solid = World['colliders'][number];
let t0 = 0, t1 = 1;
function slab(p: number, v: number, lo: number, hi: number) { if (Math.abs(v) < 1e-9) { if (p < lo || p > hi) t1 = -1; return; } const x = (lo - p) / v, y = (hi - p) / v; t0 = Math.max(t0, Math.min(x, y)); t1 = Math.min(t1, Math.max(x, y)); }
/** How far along from a to a + v (0 to 1) it runs into c, made `fat` bigger all round; 2 if it does not. */
function meets(c: Solid, a: Vector3, v: Vector3, fat: number) {
  t0 = 0; t1 = 1;
  if (c.t === 'box') { slab(a.x, v.x, c.min.x - fat, c.max.x + fat); if (t0 >= t1) return 2; slab(a.y, v.y, c.min.y - fat, c.max.y + fat); if (t0 >= t1) return 2; slab(a.z, v.z, c.min.z - fat, c.max.z + fat); }
  else { slab(a.y, v.y, c.y0 - fat, c.y1 + fat); if (t0 >= t1) return 2; const x = a.x - c.x, z = a.z - c.z, A = v.x * v.x + v.z * v.z, B = x * v.x + z * v.z, C = x * x + z * z - (c.r + fat) ** 2, D = B * B - A * C; if (D < 0 || A <= 1e-9 && C > 0) return 2; if (A > 1e-9) { const q = Math.sqrt(D); t0 = Math.max(t0, (-B - q) / A); t1 = Math.min(t1, (-B + q) / A); } }
  return t0 < t1 ? t0 : 2;
}
/** Is there anything solid between two points, or, with `fat`, that close to the line between them? */
export function blocked(w: World, a: Vector3, b: Vector3, fat = 0) { d.copy(b).sub(a); return w.colliders.some(c => meets(c, a, d, fat) < 2); }
const gapTo = (c: Solid, p: Vector3) => c.t === 'box' ? Math.hypot(p.x - clamp(p.x, c.min.x, c.max.x), p.y - clamp(p.y, c.min.y, c.max.y), p.z - clamp(p.z, c.min.z, c.max.z)) : Math.hypot(Math.max(0, Math.hypot(p.x - c.x, p.z - c.z) - c.r), Math.max(0, c.y0 - p.y, p.y - c.y1));
const tip = V(), turned = new Quaternion(), ray = V();
/** Everything solid within `far` of p as it stands now, whatever moves included, with how close to it somebody would want to pass. */
function around(w: World, p: Vector3, far: number, t: number) {
  const out: { c: Solid; fat: number; moves: boolean }[] = [], add = (c: Solid, moves = false) => { const g = gapTo(c, p); if (g > .05 && g < far + 2) out.push({ c, fat: Math.min(1.5, g - .1), moves }); }; for (const c of w.colliders) add(c);
  for (const m of w.movers) if (m.r) { moverPose(m, t, o, turned, tip); add({ t: 'cyl', x: tip.x, z: tip.z, r: m.r, y0: tip.y, y1: tip.y + m.h }, true); } return out;
}
/** How far it is free from p in a direction, walls, floor and ceiling included, up to `far`. */
function free(w: World, near: ReturnType<typeof around>, p: Vector3, dir: Vector3, far: number) {
  let s = far; for (const a of ['x', 'y', 'z'] as const) { const hi = w.bounds[a] - 1.5, lo = a === 'y' ? 1.5 : -hi, v = dir[a]; if (Math.abs(v) > .02) s = Math.min(s, Math.max(0, ((v > 0 ? hi : lo) - p[a]) / v)); }
  if (w.bounds.round) { const R = w.bounds.x - 1.5, A = dir.x * dir.x + dir.z * dir.z, B = p.x * dir.x + p.z * dir.z, C = p.x * p.x + p.z * p.z - R * R; if (A > 1e-6) s = Math.min(s, Math.max(0, (Math.sqrt(Math.max(0, B * B - A * C)) - B) / A)); }
  ray.copy(dir).multiplyScalar(far); for (const { c, fat } of near) s = Math.min(s, meets(c, p, ray, Math.max(0, fat)) * far); return s;
}
/** Ways to look for a gap, in radians from where it is heading. */
const FAN = [0, .12, -.12, .25, -.25, .4, -.4, .6, -.6, .85, -.85, 1.1, -1.1].flatMap(x => [0, .15, -.15, .35, -.35, .6, -.6].map(y => [x, y]));

/** One look at the screen. x, y: how far the thing to fly at is right of and above the place the plane is heading for, in radians; for an arrow only which way it points. */
interface Look { t: number; what: 'hoop' | 'road' | 'arrow' | 'none'; /** Which hoop it is about. */ k: number; x: number; y: number; far: number; wide: number; /** The aiming mark was on the picture. */ mark?: boolean; /** Keeping clear of something. */ shy?: boolean }

export function flier(seed: number, level: Level | Skill): (p: PlayerPlane, t: number) => Controls {
  const m: Skill = typeof level === 'string' ? SKILL[level] : level, r = dice(seed * 7919 + 13), n = () => (r() + r() + r() + r() - 2) * Math.sqrt(3), off = [Math.exp(n() * m.know), Math.exp(n() * m.know)], [W, H] = m.thumb ? PHONE : LAPTOP;
  const camera = new PerspectiveCamera(60, W / H, .3, 2400), cam = chaseState(), looks: Look[] = [], at = V(), to = V(), q = V(), was: [number, number][] = [];
  const key = [0, 0], end = [0, 0], from = [-9, -9], ask = [0, 0], out = [0, 0]; let next = 0, glance = 0, seen = false, lost = 0, boost = false, hard = false, busy = 0, wander = 0, frame = 0;
  /** Where a point is on the screen, as angles right and up from the middle; false if it is not on the picture. */
  const place = (v: Vector3, out: Vector3) => { out.copy(v).applyMatrix4(camera.matrixWorldInverse); const z = Math.max(1, -out.z), ok = out.z < -1; out.set(Math.atan(out.x / z), Math.atan(out.y / z), 0); return ok; };
  /** What they are after, or, if they see that they would run into something on the way, the free way next to it. A wall close behind the hoop counts too: then they go through on the side the lane leaves by, and turn off once their eyes are past the hoop. */
  const past = (p: PlayerPlane, t: number, L: Look): Look => {
    const w = p.world, reach = p.v * m.heed, hoop = L.what === 'hoop', D = L.what === 'road' ? Math.min(reach, L.far) : reach; if (D < 4) return L;
    air.heading ? air.heading(p, D / p.v, q) : q.set(-Math.sin(p.yaw) * Math.cos(p.pitch), Math.sin(p.pitch), -Math.cos(p.yaw) * Math.cos(p.pitch)); q.normalize(); const yaw = Math.atan2(-q.x, -q.z), up = Math.asin(q.y), near = around(w, p.pos, D, t), dir = V();
    const hidden = (at: Vector3) => { if (D + 2 < camera.position.distanceTo(p.pos)) return blocked(w, camera.position, at); d.copy(at).sub(camera.position); return near.some(n => !n.moves && meets(n.c, camera.position, d, 0) < 2); }; // only what is near can be in between
    /** How far it looks free that way. */
    const open = (x: number, y: number) => { const e = clamp(up + y, -1.3, 1.3); dir.set(-Math.sin(yaw - x) * Math.cos(e), Math.sin(e), -Math.cos(yaw - x) * Math.cos(e)); const s = free(w, near, p.pos, dir, D); return s >= D * .98 || !spot(o.copy(dir).multiplyScalar(s).add(p.pos), 1, camera, W, H, !!m.thumb).seen || hidden(o) ? D : s; };
    const aims = hoop || L.what === 'road', x0 = aims ? L.x : 0, y0 = aims ? L.y : 0, s = open(x0, y0); if (s >= D) return L;
    let gx = aims ? x0 : L.what === 'arrow' ? L.x * .9 : 0, gy = aims ? y0 : L.what === 'arrow' ? L.y * .9 : 0, most = 9; // where they would like to go
    if (hoop && s > L.far) { // something behind the hoop: which way does the lane go on?
      air.airway(w.path, w.gates, p.progress + L.far + 30, t, q); if (spot(q, 1, camera, W, H, !!m.thumb).seen && !blocked(w, camera.position, q)) { q.sub(p.pos); gx = turn(yaw - Math.atan2(-q.x, -q.z)); gy = Math.atan2(q.y, Math.hypot(q.x, q.z)) - up; }
      if (L.far / p.v > m.next) most = Math.atan(L.wide / L.far) * m.sure;
    }
    const way = FAN.map(([x, y]) => ({ x, y, c: Math.hypot(x - gx, y - gy) + .2 * Math.hypot(x, y) })).sort((a, b) => a.c - b.c).find(f => open(f.x, f.y) >= D); if (!way) return L;
    let dx = (way.x - x0) * m.shy, dy = (way.y - y0) * m.shy; const l = Math.hypot(dx, dy); if (l > most) { dx *= most / l; dy *= most / l; }
    return { t, what: 'road', k: L.k, x: x0 + dx, y: y0 + dy, far: Math.min(D, L.far), wide: 4, mark: L.mark, shy: true };
  };
  const look = (p: PlayerPlane, t: number): Look => {
    const w = p.world, N = w.gates.length, L = w.path.length, s = (k: number) => w.gates[k % N].s + Math.floor(k / N) * L; let k = p.nextGate;
    if (s(k) - p.progress < p.v * m.next) { let j = k + 1; while (w.gates[j % N].gold) j++; gatePos(w.gates[j % N], t, at); if (spot(at, 1, camera, W, H, !!m.thumb).seen && !blocked(w, camera.position, at)) k = j; }
    const g = w.gates[k % N]; gatePos(g, t, at); const mark = spot(at, g.r, camera, W, H, !!m.thumb, seen); seen = mark.seen; lost = seen ? 0 : lost + DT * 2;
    let what: Look['what'] = 'hoop', wide = g.r; to.copy(at);
    // In plain sight: at least half of its middle and rim. And nothing big sticking into the way, as far as anyone looks out for that.
    let clear = 0; if (seen) { side.set(-g.dir.z, 0, g.dir.x).normalize(); top.crossVectors(side, g.dir); for (const [x, y] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) clear += +!blocked(w, camera.position, o.copy(at).addScaledVector(side, x * g.r * .8).addScaledVector(top, y * g.r * .8)); }
    if (clear < 3 || blocked(w, p.pos, o.copy(at).sub(p.pos).clampLength(0, 60).add(p.pos), 1.5)) { // go by the lane drawn in the air, where that can be seen
      what = clear < 3 ? 'arrow' : 'hoop'; for (const a of [34, 24]) { air.airway(w.path, w.gates, p.progress + a, t, q); if (spot(q, 1, camera, W, H, !!m.thumb).seen && !blocked(w, camera.position, q)) { what = 'road'; wide = 4; to.copy(q); break; } }
    }
    if (what === 'arrow' && !seen) return { t, what: lost > .12 ? 'arrow' : 'none', k, x: Math.cos(mark.turn), y: -Math.sin(mark.turn), far: 60, wide: 0 };
    // Compared with the spot the plane is heading for, that far ahead.
    const far = to.distanceTo(p.pos), nose = p.pitch * (1 - m.level); q.set(-Math.sin(p.yaw) * Math.cos(nose), Math.sin(nose), -Math.cos(p.yaw) * Math.cos(nose)).multiplyScalar(far).add(p.pos); place(q, d); let hx = d.x, hy = d.y;
    const drawn = !!air.heading && far > 18 && p.v > 24; if (drawn && place(air.heading(p, far / p.v, q).add(p.pos), d)) { hx += (d.x - hx) * m.mark; hy += (d.y - hy) * m.mark; } place(to, d); // the mark on the screen, as src/ui/marker.ts draws it
    const x = d.x - hx, y = d.y - hy, e = camera.matrixWorld.elements, lean = Math.atan2(e[1], e[5]) * m.upright, X = x * Math.cos(lean) - y * Math.sin(lean), Y = x * Math.sin(lean) + y * Math.cos(lean), l = Math.hypot(X, Y) || 1;
    return what === 'arrow' ? { t, what, k, x: X / l, y: Y / l, far, wide: 0 } : { t, what, k, x: X, y: Y, far, wide, mark: drawn };
  };
  return (p, t) => {
    chase(camera, cam, p, p.world, { dt: DT, now: t, intro: 0, shake: 0, time: t }); camera.updateMatrixWorld(); if (p.finish) return noControls();
    if (t > glance + 1 && r() < m.away / 60 * DT) glance = t + .3 + r() * .6;
    if (frame++ % 2 === 0 && t > glance) { looks.push(past(p, t, look(p, t))); if (looks.length > 60) looks.shift(); }
    was.push([ask[0], ask[1]]); if (was.length > 60) was.shift();
    wander += -wander * DT * .5 + n() * m.aim * Math.sqrt(DT); // the feel for where it is heading drifts about
    const back = m.late + (busy > t ? .1 : 0), f = feel(p.spec), rate = (f.turn[5] - f.turn[4]) / .4;
    if (t >= next) {
      next = t + m.beat * (.75 + r() * .5) - Math.log(1 - r()) * m.tail; let i = looks.length - 1; while (i > 0 && looks[i].t > t - back) i--;
      const L = looks[i]; if (!L || L.t > t - back + .02) return noControls(); boost = hard = false;
      const both = (key[0] || ask[0]) && (key[1] || ask[1]) ? 1.3 : 1, noise = () => (1 + n() * m.see * both);
      let old: Look | undefined; for (let j = i; j >= 0 && L.t - looks[j].t < .2; j--) if (looks[j].k === L.k && looks[j].what === L.what && looks[j].shy === L.shy) old = looks[j];
      const e = [0, 0], size = Math.atan(L.wide / L.far), okay = Math.max(.03, size * m.sure);
      for (const a of [0, 1]) {
        const v = a ? L.y : L.x, mine = was.slice(-Math.round((t - L.t + .1) / DT)).reduce((s, c) => s + c[a], 0) * DT; // what its fingers have done that the picture does not show yet
        if (L.what === 'none') continue; let T = 0, dir = 0;
        if (L.what === 'arrow') { if (Math.abs(v) > (a ? .5 : .3)) { dir = Math.sign(v); T = m.beat * 1.6; e[a] = dir; } }
        else {
          let x = v * noise() + wander * (a ? .7 : 1) * (L.mark ? 1 - .67 * m.mark : 1); const drift = old && L.t - old.t > .08 && !mine ? (v - (a ? old.y : old.x)) / (L.t - old.t) : 0; x += drift * back * m.own;
          if (Math.abs(x) > okay) { dir = Math.sign(x); const need = Math.abs(x) * .93 * off[a]; T = press(a ? dir > 0 ? f.up : f.down : f.turn, a ? Math.tan(Math.min(1.2, need)) * L.far : need) - mine * dir * m.own; }
          e[a] = x - mine * m.own * (a ? 0 : rate);
          if (m.thumb) { // as far over as it is off: trained people close such a loop at 3-4.5 radians a second (McRuer), a thumb on glass a little lower
            const gain = 2.8; ask[a] = Math.abs(x) < okay * .7 ? n() * .04 : a ? clamp(T / .5, 0, 1) * dir : Math.sign(e[0]) * clamp(press(f.stick, Math.abs(e[0]) * gain * off[0], TILTS), 0, 1);
            ask[a] *= 1 + n() * m.hand; if (Math.sign(ask[a]) !== Math.sign(out[a])) off[a] **= .92; if (r() < m.wrong) ask[a] *= -1; continue;
          }
        }
        if (m.thumb) { ask[a] = dir * (.85 + r() * .15); continue; }
        if (key[a] === dir && t < from[a] + back) continue; // too early to see what this press has done
        if (T < m.press * .5) { key[a] = 0; continue; }
        T = Math.max(m.press * (.9 + r() * .3), T * (1 + n() * m.hand * both)); if (key[a] !== dir && r() < m.wrong) { dir = -dir; T = m.late * 1.1; }
        if (key[a] !== dir) { from[a] = t; off[a] **= .92; } key[a] = dir; end[a] = t + T;
      }
      if (L.what === 'hoop' || L.what === 'arrow') { hard = !!m.tight && Math.abs(e[0]) > m.tight; boost = !!m.boosts && L.what === 'hoop' && Math.abs(e[0]) < .12 && Math.abs(e[1]) < .15 && L.far > 55 && p.boost > .45; }
      if (looks.at(-1)!.k !== L.k) busy = t + .15; // eyes on a new hoop: one slower step
    }
    for (const a of [0, 1]) {
      if (m.thumb) { out[a] += (clamp(ask[a], -1, 1) - out[a]) * (1 - Math.exp(-DT / .09)); was.at(-1)![a] = a ? out[a] : Math.sign(out[a]) * bent(f.stick, Math.abs(out[a])) / rate; } else { if (t >= end[a]) key[a] = 0; ask[a] = out[a] = key[a]; }
    }
    return hold({ steer: clamp(out[0], -1, 1), pitch: clamp(out[1], -1, 1), boost, drift: hard && Math.abs(out[0]) > .5 });
  };
}
