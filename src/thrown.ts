import * as THREE from 'three';
import { type Beside, WALL, besideOf } from './beside';
import { type AiCar, sizeOf } from './car';
import { type Barriers, FREE, barriersOf } from './offroad';
import { V, clamp, damp, lerp, newFrame } from './path';
import { GRAVITY } from './physics';
import { moverPose } from './racers';

const f = newFrame(), t = V(), u = V(), r = V(), q = V(), tip = V(), turn = new THREE.Quaternion(), Y = V(0, 1);
const smooth = (x: number) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
/** How long it flies off, the first that will do; how far past the edge it comes down, and how far on. Seconds and units. */
const FLIGHT = [.74, .9, 1.04], OUT = [3.4, 4.4, 2.7, 5.6, 7], ON = [9, 5.5, 2.5, 13];
/** The hop back over the lip: how long it takes, and how fast it goes along the road by then. */
const HOP = [.64, .78, .92], RUN = 13;
/** It stands there until so long after it was hit. For someone coming past it waits a little longer, but not for ever. */
const REST = 2.3, WAIT = 1.4;
/** A place more than this below the road is not one to come back from by itself, nor one this much above it. */
const LOW = 1.7, HIGH = 1;
/** Off the edge of everything: seconds until it may be put back where nobody is looking, and the longest it waits for that. How far behind someone nobody looks. */
const GONE = 1.9, LATEST = 3.2, UNSEEN = 11;
/** Half as high as a car: what it tumbles about. */ const MID = .7;
/** Where there is no room beside the road at all, it spins on it for so long. */ const SPUN = 1.9;

interface Plan { how: 'aside' | 'drop' | 'spin'; side: number; /** Where it comes down, and when. */ s1: number; d1: number; time: number; y1: number; /** Speed upwards as it leaves. */ up: number; /** Whole turns over its side on the way. */ rolls: number;
  /** The way back: where that starts, how long it is and how far to the side it ends; the time of the hop, 0 if it can just drive. */ s2: number; len: number; d2: number; hop: number; y2: number }

/**
 * What a ram or a gale does to a rival on wheels. It is thrown over the edge of the road, comes down beside it, stands there a moment, and drives back on, over the lip with a hop if there is one. Everything is looked up before it leaves: where there is room to land, and a free way there and back.
 * With only air beside the road it falls, and is put back once nobody is looking; with walls on both sides, as in a tunnel, it spins on the road. In a loop, over a jump and in the air it waits for the end of that.
 * Meanwhile nobody can touch it, so it is never in the way.
 */
export class Thrown {
  on = false; private plan?: Plan; private at: 'wait' | 'fly' | 'rest' | 'back' | 'lie' | 'spin' = 'wait'; private t = 0; private look = 0; private tries = 0; private both = false; private s0 = 0; private d0 = 0; private from = V(); private to = V(); private yaw = 0; private y = 0; private v0 = 0;
  private map: Beside; private bar: Barriers; private near: number[] = [];
  constructor(private c: AiCar) { const p = c.world.path; this.map = besideOf(p); this.bar = barriersOf(p, this.map, sizeOf(c)[2] - c.takes.lip); }
  /** both: it was hit square from behind, so it may go to either side. */
  start(side: number, both: boolean) { this.on = true; this.at = 'wait'; this.t = this.look = 0; this.tries = 0; this.both = both; this.c.woe = { kind: 'knock', t: 0, side }; }

  /** Before each step on the road. True if it has the car in hand: then nothing else moves it. */
  update(dt: number, time: number) {
    const c = this.c, woe = c.woe!; c.ghost = Math.max(c.ghost, .25); this.t += dt;
    if (this.at === 'wait') { c.slick += (1 - c.slick) * damp(8, dt); if ((this.look -= dt) > 0) return false; this.look = .1; const p = c.flying ? undefined : this.find(time, woe.side); if (!p) return false; this.leave(p); }
    if (this.at === 'fly') this.fly(dt); else if (this.at === 'rest') this.rest(dt); else if (this.at === 'back') this.back(dt); else if (this.at === 'lie') this.lie(dt); else this.spin(dt);
    return true;
  }

  // ---------------------------------------------------------------- looking for a place
  private find(time: number, side: number): Plan | undefined {
    const c = this.c, p = c.world.path, i = p.index(c.progress); if (p.loop[i] || p.gap[i]) return; this.near.length = 0; for (let k = 0; k < p.n; k++) if (!p.gap[k] && Math.hypot(p.pos[k].x - c.pos.x, p.pos[k].z - c.pos.z) < 45) this.near.push(k);
    const sides = this.both ? [side, -side] : [side]; for (const s of sides) { const a = this.aside(s, time); if (a) return a; } for (const s of sides) { const a = this.drop(s); if (a) return a; }
    if (this.tries++ < 6) return; // a little further on there may be room
    return this.open(c.progress, c.progress + 18) ? { how: 'spin', side, s1: 0, d1: side * Math.max(.5, p.hw[i] - 1.6), time: SPUN, y1: 0, up: 0, rolls: 0, s2: 0, len: 0, d2: 0, hop: 0, y2: 0 } : undefined;
  }
  /** Neither loop nor jump between these two places. */
  private open(a: number, b: number) { const p = this.c.world.path; for (let s = a; s <= b; s += p.ds) { const i = p.index(s); if (p.loop[i] || p.gap[i]) return false; } return true; }
  /** The place `d` to the right of the road at s, on the height of the road there. */
  private spot(s: number, d: number, out: THREE.Vector3) { const p = this.c.world.path; p.frame(s, f); return out.copy(f.pos).addScaledVector(f.right, d); }
  /** Height of the ground at x, z for one at height y, or WALL. `road`: may it be the road itself? */
  private floor(x: number, z: number, y: number, road = false) { const h = this.map.spot(x, z, y, this.near); return this.map.road >= 0 && !road ? WALL : h; }
  /** Level ground all round, `wide` each way: how high, or WALL. */
  private stand(x: number, z: number, y: number, wide: number) { const h = this.floor(x, z, y); if (!Number.isFinite(h)) return h; for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, e = this.floor(x + Math.cos(a) * wide, z + Math.sin(a) * wide, h); if (!(Math.abs(e - h) < .4)) return WALL; } return h; }
  /** Does something at height y over the edge of the road go clear of what holds cars there? Also says whether the place is still so close to it that the squares may only be full because of it. */
  private over(s: number, d: number, y: number, slack = 0): [clear: boolean, close: boolean] {
    const p = this.c.world.path, i = p.index(s), k = +(d > 0), l = this.bar.at[k][i], e = Math.abs(d); if (l >= FREE) return [true, false]; const close = e > Math.min(l, p.hw[i]) - 1.4 && e < l + 2.4; return [!close || y > this.spot(s, d, q).y + this.bar.top[k][i] + .1 - slack, close];
  }
  /** Everything that moves is far from there then. */
  private quiet(x: number, z: number, y: number, a: number, b: number) { for (const m of this.c.world.movers) if (m.r) for (let k = a; k <= b; k += .25) { moverPose(m, k, q, turn, tip); if (Math.abs(tip.y - y) < m.h + 3 && Math.hypot(tip.x - x, tip.z - z) < m.r + (m.long ?? 0) + 2.4) return false; } return true; }

  private aside(side: number, time: number): Plan | undefined {
    const c = this.c, p = c.world.path, s0 = c.progress, y0 = c.pos.y, b = V(), wide = sizeOf(c)[0] - .1;
    for (const o of OUT) for (const on of ON) {
      const s1 = s0 + on, i = p.index(s1), d1 = side * (p.hw[i] + o); if (1 - p.k[i] * d1 < .45 || !this.open(s0 - 1, s1 + 6)) continue; const road = this.spot(s1, d1, b).y, y1 = this.stand(b.x, b.z, road + .3, wide); if (!(y1 > road - LOW && y1 < road + HIGH)) continue;
      if (!this.quiet(b.x, b.z, y1, time + .3, time + REST + 1.6)) continue; const s2 = s1 + 2.6, e = this.spot(s2, d1, V()); if (!(Math.abs(this.stand(e.x, e.z, y1, 1.5) - y1) < .45)) continue;
      for (const T of FLIGHT) {
        const up = (y1 - y0 + GRAVITY / 2 * T * T) / T; let ok = true; for (let k = 1; k < 16 && ok; k++) {
          const w = k / 16, x = lerp(c.pos.x, b.x, w), z = lerp(c.pos.z, b.z, w), y = y0 + up * w * T - GRAVITY / 2 * (w * T) ** 2, s = lerp(s0, s1, w), d = lerp(c.lateral, d1, w), [clear, close] = this.over(s, d, y, k < 4 ? 1 : .2); if (!clear) ok = false; else if (!close && this.floor(x, z, y, true) === WALL) ok = false;
        }
        if (!ok) continue; const way = this.way(side, s2, d1, y1); if (way) return { how: 'aside', side, s1, d1, time: T, y1, up, rolls: 1, ...way };
      }
    }
  }
  /** A free way back on to the road from beside it. */
  private way(side: number, s2: number, d1: number, y1: number) {
    const c = this.c, p = c.world.path; for (const hop of [0, ...HOP]) {
      const len = hop ? RUN * hop / .8 : 13, s3 = s2 + len, i = p.index(s3), d2 = side * clamp(p.hw[i] - 2.6, 0, 3), y2 = this.spot(s3, d2, q).y; if (!this.open(s2, s3 + 5)) continue; if (!hop && Math.abs(y1 - y2) > .5) continue; let ok = true, h = y1;
      for (let k = 1; k <= 16 && ok; k++) {
        const w = k / 16, s = s2 + w * len, d = lerp(d1, d2, smooth(w)), y = hop ? this.arc(w, hop, y1, y2) : h, [clear, close] = this.over(s, d, y, hop ? .2 : 0); if (!clear || !hop && close) { ok = false; break; }
        this.spot(s, d, tip); const own = Math.abs(d) < p.hw[p.index(s)]; if (own && !hop) { h = tip.y; continue; } if (own) continue; for (const [a, e] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const g = this.floor(tip.x + a, tip.z + e, y, true); if (g === WALL && !close || !hop && !(Math.abs(g - y) < .5)) ok = false; if (!hop && !a && !e && Number.isFinite(g)) h = g; }
      }
      if (ok) return { s2, len, d2, hop, y2 };
    }
  }
  /** Height on the way back at a share w of it: along the ground, a hop, and along the road. */
  private arc(w: number, hop: number, y1: number, y2: number) { const x = clamp((w - .15) / .8, 0, 1) * hop, up = (y2 - y1 + GRAVITY / 2 * hop * hop) / hop; return y1 + up * x - GRAVITY / 2 * x * x; }
  private drop(side: number): Plan | undefined {
    const c = this.c, p = c.world.path, y0 = c.pos.y, up = 10.5, s0 = c.progress; for (const fast of [11, 14, 9]) for (const on of [7, 3, 12]) {
      p.frame(s0, f); const wx = f.right.x * side * fast + f.tan.x * on, wz = f.right.z * side * fast + f.tan.z * on, i = p.index(s0); let ok = true;
      for (let k = .06; k < 1.9 && ok; k += .06) {
        const x = c.pos.x + wx * k, z = c.pos.z + wz * k, y = y0 + up * k - GRAVITY / 2 * k * k, d = c.lateral + side * fast * k, s = s0 + on * k, near = Math.abs(d) < p.hw[i] + 6, [clear, close] = near ? this.over(s, d, y, k < .2 ? 1 : .2) : [true, false]; if (!clear) { ok = false; break; } if (Math.abs(d) < p.hw[i] + .5) continue;
        const h = this.floor(x, z, y, true); if (h === WALL && !close) { ok = false; break; } if (!Number.isFinite(h) || y > h + .05) continue; if (this.map.road >= 0 || y0 - h < LOW || !(Math.abs(this.stand(x, z, h, 1.5) - h) < .5)) { ok = false; break; }
        return { how: 'drop', side, s1: s0 + on * k, d1: d, time: k, y1: h, up: (h - y0 + GRAVITY / 2 * k * k) / k, rolls: Math.max(1, Math.round(k / .6)), s2: wx, len: wz, d2: 0, hop: 0, y2: 0 };
      }
      if (ok) return { how: 'drop', side, s1: s0 + on, d1: c.lateral + side * fast * 9, time: 9, y1: -Infinity, up, rolls: 15, s2: wx, len: wz, d2: 0, hop: 0, y2: 0 };
    }
  }

  // ---------------------------------------------------------------- going there and back
  private leave(p: Plan) {
    const c = this.c; this.plan = p; c.woe!.side = p.side; this.t = 0; this.s0 = c.progress; this.d0 = c.lateral; this.v0 = c.v; this.from.copy(c.pos); this.yaw = this.head(c.progress); c.slick = 0; c.rear = 0; c['settle'] = c['rock'] = c['sag'] = 0; c.padTime = 0; c.boosting = false;
    if (p.how === 'spin') { this.at = 'spin'; return; } if (p.how === 'aside') { this.spot(p.s1, p.d1, this.to); this.to.y = p.y1; } else this.to.set(c.pos.x + p.s2 * p.time, p.y1, c.pos.z + p.len * p.time);
    this.at = 'fly'; c.flying = c.airborne = true;
  }
  /** Which way the road goes there, as an angle: 0 is +x, a quarter turn to the right +z. */
  private head(s: number) { this.c.world.path.frame(s, f); return Math.atan2(f.tan.z, f.tan.x); }
  /** Stands it at x, y, z, nose along `yaw`, over its side by `roll` about its own middle. */
  private pose(x: number, y: number, z: number, yaw: number, roll = 0, nose = 0) {
    const c = this.c, a = Math.cos(yaw), b = Math.sin(yaw); t.set(a, 0, b); u.copy(Y); r.set(-b, 0, a); c['orient'](t, u, r, 0, roll, nose); c.lean = 0; c.pos.set(x, y, z); if (roll) c.pos.addScaledVector(Y, MID).addScaledVector(tip.copy(Y).applyQuaternion(c.quat), -MID);
  }
  /** How far round it has spun: once, and slower and slower, over by the time it stands. */
  private spun(t: number) { const x = clamp(t / 1.35, 0, 1); return this.plan!.side * Math.PI * 2 * (1 - (1 - x) ** 2); }
  private fly(dt: number) {
    const c = this.c, P = this.plan!, w = Math.min(1, this.t / P.time), x = lerp(this.from.x, this.to.x, w), z = lerp(this.from.z, this.to.z, w), k = Math.min(this.t, P.time), y = this.from.y + P.up * k - GRAVITY / 2 * k * k;
    c.progress = lerp(this.s0, P.s1, P.how === 'drop' ? Math.min(1, w * P.time / .8) : w); c.lateral = clamp(lerp(this.d0, P.d1, w), -20, 20); c.v = Math.max(6, Math.hypot(this.to.x - this.from.x, this.to.z - this.from.z) / P.time); c.slide = 0; c['y'] = y; c.lost = this.t + 1e-3; c.alt = Math.max(0, y - (P.y1 > -1e9 ? P.y1 : this.from.y - 99));
    const over = P.time > 5 ? this.t / .62 : P.rolls * (w < .5 ? 2 * w * w : 1 - 2 * (1 - w) ** 2) * .5 + P.rolls * w * .5; this.pose(x, y, z, this.yaw + this.spun(this.t), P.side * Math.PI * 2 * over);
    if (P.how === 'drop' && this.t > GONE && this.put()) return; if (w < 1) return;
    c.impact = GRAVITY * P.time - P.up; c.landings++; c.flying = c.airborne = false; c.alt = 0; c.v = Math.min(c.v, 7); this.y = P.y1; if (P.how === 'drop') { this.at = 'lie'; return; } c.offRoad = true; c.lost = 0; this.at = 'rest';
  }
  /** Beside the road: it slides on a little, still turning, and stands. */
  private rest(dt: number) {
    const c = this.c, P = this.plan!, p = c.world.path; c.v = Math.max(c.progress < P.s2 ? 1.8 : 0, c.v - 9.5 * dt); c.progress = Math.min(P.s2, c.progress + c.v * dt / Math.max(.45, 1 - p.k[p.index(c.progress)] * P.d1)); c.lateral = P.d1;
    this.spot(c.progress, P.d1, q); this.ground(dt, q.x, q.z); const own = this.yaw + this.spun(this.t), to = this.head(c.progress), k = smooth((this.t - 1.5) / .6), left = to - own - Math.PI * 2 * Math.round((to - own) / (Math.PI * 2)); this.pose(q.x, this.y, q.z, own + left * k);
    if (c.progress < P.s2 || this.t < Math.max(REST, P.time + .5) || this.t < REST + WAIT && this.busy(P.s2 + P.len)) return; this.at = 'back'; this.d0 = 0; c.v = Math.max(c.v, 3);
  }
  private ground(dt: number, x: number, z: number) { const h = this.floor(x, z, this.y, true); if (h !== WALL && Math.abs(h - this.y) < 1.3) this.y += (h - this.y) * damp(20, dt); }
  /** Would it come out right in front of somebody, or into one? */
  private busy(s: number) { const p = this.c.world.path; return this.c.pack.some(o => { if (o === this.c || o.woe?.kind === 'knock') return false; const d = p.delta(p.wrap(o.progress), p.wrap(s)); return d > -5 && d < 6 + o.v * .8; }); }
  /** The way back; d0 is how far along it is. */
  private back(dt: number) {
    const c = this.c, P = this.plan!, p = c.world.path, up = P.hop > 0 && this.d0 / P.len > .15; if (!up) c.v = Math.min(RUN, c.v + (P.hop ? 34 : 22) * dt); this.d0 += c.v * dt; const w = Math.min(1, this.d0 / P.len), s = P.s2 + w * P.len, d = lerp(P.d1, P.d2, smooth(w)), was = c.lateral; c.progress = s; c.lateral = d; c.slide = (d - was) / Math.max(dt, 1e-4);
    this.spot(s, d, q); const on = Math.abs(d) < p.hw[p.index(s)]; let nose = 0; c.offRoad = !on;
    if (P.hop) { const y = this.arc(w, P.hop, P.y1, P.y2); nose = up && w < .95 ? clamp((y - this.y) / Math.max(dt, 1e-4) / 40, -.25, .3) : 0; this.y = y; c.flying = c.airborne = up && w < .95; if (c.flying) c.alt = Math.max(.01, y - Math.min(q.y, P.y1)); else c.alt = 0; } else if (on) this.y += (q.y - this.y) * damp(25, dt); else this.ground(dt, q.x, q.z);
    const turned = Math.atan2(clamp(c.slide, -12, 12), Math.max(6, c.v)); this.pose(q.x, this.y, q.z, this.head(s) + turned, 0, nose); c['y'] = this.y; if (w < 1) return;
    c['sag'] = clamp(this.y - q.y, -.6, 0); c['aim'] = turned; c['want'] = d; c.slide = clamp(c.slide, -3, 3); c.impact = P.hop ? 8 : 0; if (P.hop) c.landings++; this.done(.5);
  }
  /** Lies where it fell, until it can be put back. */
  private lie(dt: number) { const c = this.c; c.lost += dt; c.v = Math.max(0, c.v - 20 * dt); this.pose(this.to.x, this.y, this.to.z, this.yaw + this.spun(this.t)); if (this.t > GONE) this.put(); }
  /** Puts it back on the road about where it left, if the player has gone by; when that takes too long it comes down from a little above. */
  private put() {
    const c = this.c, p = c.world.path, me = c.pack.find(o => o.isPlayer), late = this.t > LATEST; let s = this.s0 - 1; for (let n = 0; n < 80 && !this.open(s - 2, s + 9); n++) s -= 2;
    const seen = !!me && p.delta(p.wrap(me.progress), p.wrap(s)) > -UNSEEN && p.delta(p.wrap(me.progress), p.wrap(s)) < 150; if ((seen || this.busy(s + 4)) && !late) return false;
    c.progress = s; c.lateral = clamp(c['lane'], -p.hw[p.index(s)] + 1.6, p.hw[p.index(s)] - 1.6); c.slide = 0; c['aim'] = c['tuck'] = 0; c['want'] = c.lateral; c.flying = false; c.alt = 0; c.v = 14; this.spot(s, c.lateral, c.pos); this.done(1.2); if (seen) { c['leave'](14, 0, 2); c['y'] += 2.2; } return true;
  }
  /** No room on either side: round and round on the road, up against its edge. */
  private spin(dt: number) {
    const c = this.c, P = this.plan!, p = c.world.path, w = Math.min(1, this.t / P.time), i = p.index(c.progress), edge = Math.max(.4, p.hw[i] - 1.7), hop = Math.max(0, 7 * this.t - GRAVITY / 2 * this.t ** 2); c.v = lerp(this.v0, 3, Math.min(1, w * 2.2)); c.progress += c.v * dt; c.lateral = clamp(lerp(this.d0, P.d1, smooth(w * 1.8)), -edge, edge); c.slide = 0;
    c.flying = hop > .02; c.alt = c.flying ? hop : 0; p.frame(c.progress, f); c.pos.copy(f.pos).addScaledVector(f.right, c.lateral); c.pos.y += hop; c['y'] = c.pos.y; c['orient'](f.tan, f.up, f.right, P.side * Math.PI * 4 * (1 - (1 - w) ** 2), 0); c.lean = 0; if (w < 1) return; c['aim'] = c['tuck'] = 0; c['want'] = c.lateral; this.done(.8);
  }
  private done(ghost: number) { const c = this.c; this.on = false; c.lost = 0; c.offRoad = c.flying = c.airborne = false; c.alt = c['vy'] = 0; c.ghost = ghost; c['jam'] = 0; }
}
