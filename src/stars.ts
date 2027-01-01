import * as THREE from 'three';
import { airway } from './airway';
import { V, clamp, newFrame } from './path';
import { Collider, Racer, World, moverPose } from './racers';
import { flies } from './specs';
import { StarLook } from './starlook';

/** One star. `at` is how far into the race it lies, so it belongs to a single lap; `pos` is its middle and `foot` the point a vehicle has to come near: the road under it, or the star itself in the air. */
export interface Star { at: number; pos: THREE.Vector3; foot: THREE.Vector3; up: THREE.Vector3; right: THREE.Vector3; tan: THREE.Vector3 }

/** How near counts as caught, further than it looks; metres of course left free after the start and before the finish. */
export const REACH = { car: 2.2, air: 3.5 }, QUIET = { start: 75, end: 45 };
/** Free space round a star: to furniture and to anything that moves. Height over the road. */
const ROOM = { car: 1.7, air: 3 }, HEIGHT = 1.15;
/** Small repeatable random numbers. */
export const dice = (seed: number) => () => { seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const f = newFrame(), a = V(), quat = new THREE.Quaternion();

/** Distance from q to something solid; 0 inside. */
export const gapTo = (q: THREE.Vector3, c: Collider) => c.t === 'box' ? a.copy(q).clamp(c.min, c.max).distanceTo(q) : Math.hypot(Math.max(0, Math.hypot(q.x - c.x, q.z - c.z) - c.r), Math.max(0, c.y0 - q.y, q.y - c.y1));
const sweeps = new WeakMap<World, Collider[]>();
/** Everywhere the moving things ever go, as upright cylinders. */
export function sweep(w: World) {
  let out = sweeps.get(w); if (out) return out; out = [];
  const pos = V(), tip = V(); for (const m of w.movers) if (m.r) { const n = m.move.k === 'still' ? 1 : 72; for (let i = 0; i < n; i++) { moverPose(m, m.move.k === 'still' ? 0 : i / n * m.move.time, pos, quat, tip); out.push({ t: 'cyl', x: tip.x, z: tip.z, r: m.r, y0: tip.y, y1: tip.y + m.h }); } }
  sweeps.set(w, out); return out;
}
/** Whether q has nothing solid near it, now or ever. */
export function free(w: World, q: THREE.Vector3, room: number) {
  for (const c of w.colliders) if (gapTo(q, c) < room) return false; for (const c of sweep(w)) if (gapTo(q, c) < room + .3) return false; return true;
}

/** A star on the road, `d` to the side; undefined where one must not lie: over a jump or in a loop, on a spill, where cars land, at the rail, or on the outside of a bend, where reaching for it ends in the wall. */
export function onRoad(w: World, at: number, d: number, high = HEIGHT, room = ROOM.car): Star | undefined {
  const p = w.path, i = p.index(at), s = p.wrap(at); let hw = p.hw[i];
  for (let o = -14; o <= 10; o++) { const j = (i + o + p.n) % p.n; if (p.loop[j] || p.gap[j]) return; hw = Math.min(hw, p.hw[j]); }
  let k = 0; for (let o = -4; o <= 14; o++) { const x = p.k[(i + o + p.n) % p.n]; if (Math.abs(x) > Math.abs(k)) k = x; }
  const side = hw - 1.9; if (side < 0 || Math.abs(d) > side || Math.abs(k) > .022 && d * Math.sign(k) < -side * .25) return;
  for (const q of p.patches) if (Math.abs(p.delta(q.s, s)) < q.len / 2 + 7 && Math.abs(d - q.d) < q.w + 2.4) return;
  for (const h of p.hops) { const x = p.delta(h.s, s); if (x > -5 && x < 34) return; }
  p.frame(at, f); const foot = f.pos.clone().addScaledVector(f.right, d), pos = foot.clone().addScaledVector(f.up, high); if (!free(w, pos, room)) return;
  return { at, pos, foot, up: f.up.clone(), right: f.right.clone(), tan: f.tan.clone() };
}
/** A star in the air, x to the right of the way through the hoops and y above it. Never in a hoop, and well away from one that sways, as there is no saying where the way runs then. */
export function inAir(w: World, at: number, x: number, y: number): Star | undefined {
  const p = w.path, s = p.wrap(at), b = w.bounds, room = ROOM.air; for (const g of w.gates) if (Math.abs(p.delta(g.s, s)) < (g.sway && !g.gold ? 20 : 9)) return;
  p.frame(at, f); const mid = airway(p, w.gates, at, 0, V()), pos = mid.clone().addScaledVector(f.right, x).addScaledVector(f.up, y);
  if (b.round && Math.hypot(pos.x, pos.z) > b.x - room || Math.abs(pos.x) > b.x - room || Math.abs(pos.z) > b.z - room || pos.y < room || pos.y > b.y - room || !free(w, pos, room) || !free(w, mid.lerp(pos, .5), ROOM.air - .6)) return;
  return { at, pos, foot: pos, up: f.up.clone(), right: f.right.clone(), tan: f.tan.clone() };
}

const c = V(), Y = V(0, 1, 0);
/** Right on the way through the hoops, facing along it and leaning into the bend as the lit arrows under it do; undefined where there is no room. */
export function onWay(w: World, at: number, room: number): Star | undefined {
  const p = w.path, b = w.bounds, pos = airway(p, w.gates, at, 0, V()); if (b.round && Math.hypot(pos.x, pos.z) > b.x - room || Math.abs(pos.x) > b.x - room || Math.abs(pos.z) > b.z - room || pos.y < room || pos.y > b.y - room || !free(w, pos, room)) return;
  const tan = airway(p, w.gates, at + 2, 0, V()).sub(airway(p, w.gates, at - 2, 0, c)).normalize(), right = V().crossVectors(tan, Y).normalize().addScaledVector(Y, -clamp(p.k[p.index(at)] * 7, -.45, .45)); right.addScaledVector(tan, -right.dot(tan)).normalize();
  return { at, pos, foot: pos, up: V().crossVectors(right, tan), right, tan };
}

/** Lays out `count` stars: the same number on every lap, some alone and some three in a row, each group somewhere in its own part of the lap. */
export function scatter(w: World, count: number, seed: number): Star[] {
  const p = w.path, L = p.length, air = flies(w.kind), r = dice(seed), out: Star[] = [], STEP = air ? 11 : 8.5, extra = Math.floor(r() * w.laps);
  /** The air ones stay close to the lit way, since planes are steered by hand. Three in a row lead somewhere: onto a pad if there is one ahead, or round the inside of a bend. */
  const group = (lap: number, at: number, n: number): Star[] | undefined => {
    const l: (Star | undefined)[] = []; let from = 0, to = 0;
    if (air) { const turn = r() * Math.PI * 2, far = Math.sqrt(r()) * 2.6, on = (r() - .5) * .7; for (let i = 0; i < n; i++) l.push(inAir(w, at + i * STEP, Math.cos(turn + i * on) * far, Math.sin(turn + i * on) * far * .75)); }
    else {
      const side = p.widthAt(at) - 1.9, pad = n > 1 ? p.pads.find(q => { const x = p.delta(p.wrap(at), q.s); return x > 0 && x < 75; }) : undefined, k = p.k[p.index(at + STEP)];
      if (pad) { at += p.delta(p.wrap(at), pad.s) - 9 - (n - 1) * STEP; from = to = pad.d; } else if (n > 1 && Math.abs(k) > .012) { from = Math.sign(k) * side * r() * .4; to = Math.sign(k) * side * (.5 + r() * .5); } else { from = (r() < .5 ? -1 : 1) * side * (.4 + r() * .6); to = clamp(from + (r() - .5) * 3, -side, side); }
      for (let i = 0; i < n; i++) l.push(onRoad(w, at + i * STEP, n > 1 ? from + (to - from) * i / (n - 1) : from));
    }
    return l.every(q => q && q.at > QUIET.start && q.at < w.laps * L - QUIET.end && Math.floor(q.at / L) === lap && out.every(o => Math.abs(o.at - q.at) > 20)) ? l as Star[] : undefined;
  };
  for (let lap = 0; lap < w.laps; lap++) {
    let n = Math.floor(count / w.laps) + +((lap + extra) % w.laps < count % w.laps); const sizes: number[] = []; while (n > 0) { const k = n >= 3 && (n > 5 || r() < .7) && sizes.filter(x => x > 1).length < 2 ? 3 : 1; sizes.push(k); n -= k; } sizes.sort(() => r() - .5);
    const a0 = lap ? lap * L : QUIET.start, a1 = lap === w.laps - 1 ? w.laps * L - QUIET.end : (lap + 1) * L, part = (a1 - a0) / sizes.length;
    sizes.forEach((k, j) => {
      let got: Star[] | undefined; for (let i = 0; i < 90 && !got; i++) got = group(lap, i < 45 ? a0 + (j + r()) * part : a0 + r() * (a1 - a0), k);
      for (let i = 0; i < k && !got?.[i]; i++) for (let q = 0; q < 400; q++) { const one = group(lap, a0 + r() * (a1 - a0), 1); if (one) { out.push(...one); break; } } // no room for a row: one at a time
      if (got) out.push(...got);
    });
  }
  return out.sort((x, y) => x.at - y.at);
}

/** Whether the way from `was` to `to`, the last frame and this one, came close enough to s. Height matters less than aim. */
export function passed(was: THREE.Vector3, to: THREE.Vector3, s: Star, reach: number) {
  const dx = to.x - was.x, dy = to.y - was.y, dz = to.z - was.z, l = dx * dx + dy * dy + dz * dz, x = s.foot.x - was.x, y = s.foot.y - was.y, z = s.foot.z - was.z, t = l ? clamp((x * dx + y * dy + z * dz) / l, 0, 1) : 0;
  const ox = x - dx * t, oy = y - dy * t, oz = z - dz * t, up = ox * s.up.x + oy * s.up.y + oz * s.up.z; return ox * ox + oy * oy + oz * oz - up * up * .55 < reach * reach;
}

const enum Is { Waiting, Caught, Gone }
/** Stars lying about in one race (or one leg of it). main.ts moves them once a frame and gets back how many were caught. */
export class Stars {
  group: THREE.Group; list: Star[]; private is: Uint8Array; private age: Float32Array; private look: StarLook; private was = V(); private first = 0; private begun = false; private reach: number;
  /** `count` stars over all the laps of w; `seed` decides where, so the same seed gives the same places. */
  constructor(public w: World, public count: number, public seed: number) {
    this.list = scatter(w, count, seed); this.is = new Uint8Array(this.list.length); this.age = new Float32Array(this.list.length); this.reach = flies(w.kind) ? REACH.air : REACH.car;
    this.look = new StarLook(this.list.length, flies(w.kind)); this.group = this.look.group; this.draw(0, -5, undefined);
  }
  /** Moves and draws them, and returns how many the player picked up in this frame. `time` is the race clock, `now` runs on in pauses. */
  tick(dt: number, p: Racer, _time: number, now: number): number {
    if (!this.begun || this.was.distanceToSquared(p.pos) > 144) this.was.copy(p.pos); this.begun = true; let n = 0; // put back on the course: no sweeping across the room
    const on = Math.max(p.progress, p.reached); // progress trails a plane that has cut a corner; what it flies through there counts all the same
    for (let i = this.first; i < this.list.length; i++) {
      const s = this.list[i], d = s.at - on; if (d > 14) break; if (this.is[i] === Is.Caught) this.age[i] += dt;
      if (this.is[i] === Is.Caught && this.age[i] > FLY || this.is[i] === Is.Waiting && d < -14) this.is[i] = Is.Gone;
      if (this.is[i] === Is.Waiting && !p.finish && passed(this.was, p.pos, s, this.reach)) { this.is[i] = Is.Caught; n++; }
    }
    while (this.first < this.list.length && this.is[this.first] === Is.Gone) this.first++;
    this.was.copy(p.pos); this.draw(now, on, p.pos); return n;
  }
  private draw(now: number, progress: number, to: THREE.Vector3 | undefined) {
    const l = this.look; l.begin(now);
    for (let i = this.first; i < this.list.length; i++) { const s = this.list[i], d = s.at - progress; if (d > SEE) break; if (this.is[i] === Is.Gone) continue; l.add(s, i, clamp((SEE - d) / 28, 0, 1) * clamp((d + 14) / 5, 0, 1), this.is[i] === Is.Caught ? this.age[i] / FLY : 0, to); }
    l.end();
  }
  dispose() { this.group.removeFromParent(); this.look.dispose(); }
}
/** Seconds a caught star takes to reach the vehicle, and how far ahead stars can be seen. */
const FLY = .2, SEE = 115;
