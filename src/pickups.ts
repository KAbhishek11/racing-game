import * as THREE from 'three';
import { clamp, V } from './path';
import { PickupLook } from './pickups_look';
import { type PowerId, SUITS } from './power';
import { Sight } from './pickups_sight';
import { Racer, World } from './racers';
import { flies } from './specs';
import { type Star, dice, onRoad, onWay, passed } from './stars';

/** A power-up lying on the course: placed like a star, and one of the three kinds that suit the vehicle. Two side by side have the same `row`, and only one of them can be had. */
export interface Pickup extends Star { id: PowerId; row: number; /** How far to the right of the middle of its pair; 0 alone. */ aside: number }

/** About so many units from one place to the next; none in the first and last stretch of the race, but the first one soon; how far a place keeps from the stars and from the next one; from how far before it whoever drives there has to see it. */
export const EVERY = 250, CLEAR = { start: 115, first: 205, end: 100 }, APART = { star: 13, sky: 17, next: 105 }, SEEN = 60;
/** How big they are, how high over the road the middle is (higher for a bike, whose rider sits right before the lens), how near counts as caught, free space round it, and how far two lie from the middle between them. One alone lies in the middle of the left or the right half, this much of the half width out. */
export const SIZE = { car: 2.2, air: 2.6 }, HIGH = { car: 2.9, bike: 5.2 }, TOUCH = { car: 3.2, air: 4.4 }, PAIR = 2.65, LANE = .45; const ROOM = { car: 2.5, air: 3 };
/** In the air: how far from any hoop at least, and from one that sways, as it takes the way along with it; from how far before it must neither lie across the rim of a hoop in the picture. */
export const HOOP = { off: 26, sway: 36 }, LOOK = [90, 60, 40];

/** Where they lie. On the road spread out evenly over the race, where they are seen from far off, often two side by side where it is wide enough. In the air one at a time, right on the lit way and midway between two hoops. The kinds are in a mix that never gives the same one twice running. */
export function lay(w: World, seed: number, stars: Star[] = []): Pickup[] {
  const r = dice(seed ^ 0x51f15e), out = flies(w.kind) ? aloft(w, r, stars) : along(w, r, stars); out.sort((x, y) => x[0].at - y[0].at); const bag: PowerId[] = []; let was: PowerId | undefined;
  const next = () => { if (!bag.length) { bag.push(...SUITS[w.kind]); for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; } if (bag[bag.length - 1] === was) bag.reverse(); } return was = bag.pop()!; };
  return out.flatMap((l, row) => l.map((s, i) => ({ ...s, row, aside: l.length > 1 ? (i ? 1 : -1) * PAIR : 0, id: next() })));
}

function along(w: World, r: () => number, stars: Star[]) {
  const p = w.path, high = w.kind === 'bike' ? HIGH.bike : HIGH.car, last = w.laps * p.length - CLEAR.end, begin = (CLEAR.start + CLEAR.first) / 2, count = Math.max(1, Math.round((last - begin) / EVERY)), part = (last - begin) / count, sight = Sight.of(w), out: Star[][] = [];
  /** Another part of the course right above would cut it in two. */
  const roof = (s: Star) => p.pos.some((q, i) => !p.gap[i] && q.y - s.foot.y > 1.5 && q.y - s.foot.y < high + SIZE.car + 1.5 && Math.hypot(q.x - s.foot.x, q.z - s.foot.z) < p.hw[i] + SIZE.car);
  const one = (at: number, d: number, far: number) => { const s = onRoad(w, at, d, high, ROOM.car); return s && !roof(s) && sight.from(at, s.pos, far) >= far ? s : undefined; };
  const spot = (at: number, two: boolean, far: number): Star[] | undefined => {
    if (at < CLEAR.start || at > last || stars.some(s => Math.abs(s.at - at) < (out.length ? APART.star : 8)) || out.some(o => Math.abs(o[0].at - at) < APART.next)) return;
    if (two) { const a = one(at, -PAIR, far), b = a && one(at, PAIR, far); return b && [a, b]; } const d = (r() < .5 ? -1 : 1) * p.widthAt(at) * LANE, s = one(at, d, far) ?? one(at, -d, far) ?? (far <= SEEN ? one(at, 0, far) : undefined); return s && [s];
  };
  for (let k = 0; k < count; k++) {
    const mid = begin + k * part, two = r() < .85, step = k ? 3 : .9; let got: Star[] | undefined;
    // First a good place near where it is due, then any that is seen from far enough, then further and further away. Better none than one nobody sees.
    for (const [wide, far, pair] of [[.2, SEEN + 25, two], [.36, SEEN + 10, two], [.45, SEEN, two], [.5, SEEN, false], [.62, SEEN, false], [.85, SEEN, false], [1, SEEN, false]] as const) {
      const near = k ? mid - part * wide : CLEAR.start, n = Math.floor((k ? part * wide * 2 : Math.min(part * wide * 2, CLEAR.first - near)) / step), from = Math.floor(r() * n); for (let i = 0; i < n && !got; i++) got = spot(near + (from + i * 7) % n * step + r() * step * .7, pair, far); if (got) break;
    }
    if (got) out.push(got);
  }
  return out;
}

/** The middle between two hoops first, then further and further from it, as on a straight one midway would lie right across the rim of the hoop behind it. */
const MIDDLE = Array.from({ length: 19 }, (_, i) => .5 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .032);
/** What suits between each hoop and the next, best first: `s` along the lap. */
const between = new WeakMap<World, { s: number; star: Star }[][]>();
function gaps(w: World) {
  let all = between.get(w); if (all) return all; const p = w.path, sight = Sight.of(w), g = w.gates.filter(q => !q.gold).sort((a, b) => p.wrap(a.s) - p.wrap(b.s)); all = g.map((a, i) => {
    const len = p.wrap(g[(i + 1) % g.length].s - a.s), l: { s: number; star: Star }[] = [];
    for (const f of MIDDLE) { const s = p.wrap(a.s) + len * f; if (w.gates.some(q => Math.abs(p.delta(q.s, p.wrap(s))) < (q.sway ? HOOP.sway : HOOP.off))) continue; const star = onWay(w, s, ROOM.air); if (star && sight.from(s, star.pos, SEEN) >= SEEN && LOOK.every(d => sight.pastHoops(s, star.pos, d, SIZE.air * 1.1))) l.push({ s, star }); }
    return l;
  }); between.set(w, all); return all;
}
/** Goes from hoop to hoop and takes about every second or third gap, so that they come in a steady beat; one that does not suit is left out and the beat goes on after it. */
function aloft(w: World, r: () => number, stars: Star[]): Star[][] {
  const g = gaps(w), L = w.path.length, last = w.laps * L - CLEAR.end, l: { n: number; star: Star; cost: number; by: number }[] = [];
  for (let n = 0; n < g.length * (w.laps + 1); n++) { const lap = Math.floor(n / g.length) - 1, c = g[n % g.length].find(q => { const at = q.s + lap * L; return at >= CLEAR.start && at <= last && !stars.some(s => Math.abs(s.at - at) < APART.sky); }); if (c) l.push({ n, star: { ...c.star, at: c.s + lap * L }, cost: Infinity, by: -1 }); }
  l.sort((a, b) => a.star.at - b.star.at);
  l.forEach((x, i) => {
    x.cost = Math.max(0, x.star.at - CLEAR.first) / 45; for (let j = 0; j < i; j++) { const y = l[j], d = x.star.at - y.star.at, hops = x.n - y.n; if (d < APART.next) continue; const c = y.cost + (hops < 2 ? 1.5 : 0) + (d < 360 ? ((d - EVERY) / 110) ** 2 : 1 + (d - 360) / 45); if (c < x.cost) { x.cost = c; x.by = j; } } x.cost += r() * .9; // the dice only choose between what is about as good
  });
  let end = -1, best = Infinity; l.forEach((x, i) => { const c = x.cost + Math.max(0, last - x.star.at - EVERY) / 45; if (c < best) { best = c; end = i; } }); const out: Star[][] = []; for (; end >= 0; end = l[end].by) out.push([l[end].star]); return out;
}

const enum Is { Waiting, Taken, Gone }
/** Seconds a taken one needs to reach the vehicle, how far ahead they can be seen, and how far behind they are given up; how fast the other one of a pair goes. */
const FLY = .26, SEE = 200, BEHIND = -16, AWAY = .12;
/** The power-ups of one race, or of one leg of it. main.ts moves them once a frame. */
export class Pickups {
  group: THREE.Group; list: Pickup[]; private is: Uint8Array; private age: Float32Array; private told: Uint8Array; /** Places where one has been taken. */ private had = new Set<number>(); private look: PickupLook; private was = V(); private begun = false; private first = 0; private reach: number; private full = 0;
  constructor(public w: World, seed: number, stars: Star[] = [], tier = 2) {
    this.list = lay(w, seed, stars); this.is = new Uint8Array(this.list.length); this.told = new Uint8Array(this.list.length); this.age = new Float32Array(this.list.length); this.reach = flies(w.kind) ? TOUCH.air : TOUCH.car;
    this.look = new PickupLook(this.list.map(p => p.id), flies(w.kind), flies(w.kind) ? SIZE.air : SIZE.car, tier, w.kind === 'bike' ? .5 : 0); this.group = this.look.group; this.draw(0, -5);
  }
  /** Moves and draws them. Whatever the player passes through is offered to `take`; with a full slot that says no, and it stays where it is. Returns the one that was taken in this frame, or 'full' the first time one had to be left. */
  tick(dt: number, p: Racer, now: number, holds: boolean, take: (id: PowerId) => boolean): PowerId | 'full' | undefined {
    if (!this.begun || this.was.distanceToSquared(p.pos) > 144) this.was.copy(p.pos); this.begun = true; const on = Math.max(p.progress, p.reached); let got: PowerId | 'full' | undefined;
    let best = -1, near = Infinity; for (let i = this.first; i < this.list.length; i++) {
      const s = this.list[i], d = s.at - on; if (d > 14) break; if (this.is[i] === Is.Taken || this.had.has(s.row)) this.age[i] += dt;
      if (this.is[i] === Is.Taken && this.age[i] > FLY || this.is[i] === Is.Waiting && (d < BEHIND || this.age[i] > AWAY)) this.is[i] = Is.Gone;
      if (this.is[i] === Is.Waiting && !p.finish && !this.had.has(s.row) && passed(this.was, p.pos, s, this.reach)) { const far = s.foot.distanceToSquared(p.pos); if (far < near) { near = far; best = i; } }
    }
    if (best >= 0) { const { id, row } = this.list[best]; if (take(id)) { this.is[best] = Is.Taken; this.had.add(row); got = id; } else if (!this.told[row]) { this.told[row] = 1; got = 'full'; } }
    while (this.first < this.list.length && this.is[this.first] === Is.Gone) this.first++;
    this.full += ((holds ? 1 : 0) - this.full) * Math.min(1, dt * 7); this.was.copy(p.pos); this.draw(now, on, p.pos); return got;
  }
  /** Where in the race the next few lie that can still be had. */
  ahead(out: number[], most: number) { out.length = 0; for (let i = this.first; i < this.list.length && out.length < most; i++) if (this.is[i] === Is.Waiting) out.push(this.list[i].at); return out; }
  private draw(now: number, on: number, to?: THREE.Vector3) {
    const l = this.look; l.begin(now, this.full);
    for (let i = this.first; i < this.list.length; i++) { const s = this.list[i], d = s.at - on; if (d > SEE) break; if (this.is[i] !== Is.Gone) l.add(s, i, clamp((SEE - d) / 30, 0, 1) * clamp((d - BEHIND) / 5, 0, 1) * (this.is[i] === Is.Waiting ? 1 - this.age[i] / AWAY : 1), this.is[i] === Is.Taken ? Math.min(1, this.age[i] / FLY) : 0, to); }
    l.end();
  }
  dispose() { this.group.removeFromParent(); this.look.dispose(); }
}
