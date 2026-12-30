/**
 * The inspector: runs whole races and looks only at what anybody can see, where every vehicle and moving thing is and how it lies, from one picture to the next. It knows the road and the furniture, not the code that drives.
 * Reports whatever a child who has thrown toys would call wrong, by race, place and size. ONLY=garage,pool looks at some races; ALL=1 also prints what is only worth a look.
 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { WALL, besideOf } from '../src/beside';
import { drive, fly } from '../src/bot';
import { PlayerCar } from '../src/car';
import { bumpRacers, makeField } from '../src/field';
import { V, clamp, newFrame } from '../src/path';
import { PlayerPlane } from '../src/plane';
import { type RaceEvent, type Racer, type World, moverPose, noControls } from '../src/racers';
import { RACES } from '../src/races';
import { flies, starters } from '../src/specs';
import { driver, pilot, turn } from './people';

declare const process: { env: Record<string, string | undefined> };
/** Written out on purpose: if the game's own changes, this is to notice. */
const GRAVITY = 32, DT = 1 / 60, DEG = 180 / Math.PI;
const only = process.env.ONLY?.split(','), all = !!process.env.ALL, /** TRACE='rival gum,27.8,.3' prints what one of them does round a moment. */ trace = process.env.TRACE?.split(',');

/** What can be wrong: from when it is worth a look, and from when anybody would notice. */
const RULES = {
  gravity: { look: 5, bad: 9, unit: 'off 32', says: 'falls with another gravity than everything else' },
  hovers: { look: 8, bad: 16, unit: 'of 32 missing', says: 'hangs in the air' },
  'air speed': { look: 1.5, bad: 4, unit: 'u/s', says: 'changes its speed over the ground in the air' },
  'air bend': { look: 14, bad: 26, unit: 'degrees', says: 'flies round a bend with nothing to push against' },
  'take-off': { look: 5, bad: 9, unit: 'u/s', says: 'is thrown up with no spring there' },
  impact: { look: 21, bad: 27, unit: 'u/s', says: 'comes down so hard that it would break' },
  'landing gain': { look: 2, bad: 5, unit: 'u/s', says: 'is faster after landing than before' },
  edge: { look: .3, bad: .7, unit: 'units', says: 'comes up through the far edge of a jump' },
  glued: { look: .5, bad: 1, unit: 'units', says: 'sticks to a road that falls away faster than it can fall' },
  loop: { look: .1, bad: 3, unit: 'u/s\u00b2 short', says: 'is upside down without the speed to stay there' },
  steep: { look: .4, bad: .5, unit: 'slope', says: 'goes up or down a wall' },
  shove: { look: 60, bad: 85, unit: 'u/s\u00b2', says: 'is pushed along by nothing' },
  stop: { look: 65, bad: 100, unit: 'u/s\u00b2', says: 'is held back by nothing' },
  leap: { look: .18, bad: .4, unit: 'units', says: 'jumps in one step' },
  snap: { look: 4, bad: 8, unit: 'degrees', says: 'is turned with a jerk in one step' },
  spin: { look: 5.5, bad: 8, unit: 'rad/s', says: 'turns faster than anything that heavy' },
  'put back': { look: 1, bad: 1, unit: 'time(s)', says: 'vanishes and is set down elsewhere' },
  'in each other': { look: .4, bad: .8, unit: 'units', says: 'drives through another' },
  'in furniture': { look: .35, bad: .8, unit: 'units', says: 'is inside something solid' },
  'flat turn': { look: 14, bad: 28, unit: 'degrees', says: 'turns without banking, or leaning the wrong way' },
  sideways: { look: 17, bad: 28, unit: 'degrees', says: 'flies sideways with no wind or knock' },
  lifted: { look: 15, bad: 24, unit: 'degrees', says: 'rises or sinks without pointing there' },
  'free climb': { look: .6, bad: .85, unit: 'of the price unpaid', says: 'climbs without an engine and keeps its speed' },
  pendulum: { look: .25, bad: .5, unit: 'off its time', says: 'swings at another pace than its length allows' },
  flips: { look: 15, bad: 40, unit: 'degrees', says: 'turns round in one step' },
  'no roll': { look: .35, bad: .7, unit: 'of the turn missing', says: 'slides where a ball rolls' },
  flung: { look: 50, bad: 90, unit: 'u/s\u00b2', says: 'moves with more force than such a thing has' },
} as const;
type Rule = keyof typeof RULES;
interface Finding { rule: Rule; who: string; at: THREE.Vector3; t: number; size: number; n: number }
const near = (a: THREE.Vector3, b: THREE.Vector3) => a.distanceToSquared(b) < 18 * 18, place = (p: THREE.Vector3) => p.toArray().map(Math.round).join(',');
class Report {
  list: Finding[] = [];
  /** One line for each thing that is wrong at one place; the worst of them counts. */
  add(rule: Rule, who: string, at: THREE.Vector3, t: number, size: number) {
    if (!(size >= RULES[rule].look)) return; const old = this.list.find(f => f.rule === rule && near(f.at, at));
    if (!old) { this.list.push({ rule, who, at: at.clone(), t, size, n: 1 }); return; } old.n++; if (rule === 'put back') old.size++; else if (size > old.size) { old.size = size; old.who = who; old.t = t; old.at.copy(at); }
  }
  bad() { return this.list.filter(f => f.size >= RULES[f.rule].bad).sort((a, b) => b.size / RULES[b.rule].bad - a.size / RULES[a.rule].bad); }
  table(id: string) {
    const rank = (f: Finding) => f.size / RULES[f.rule].bad, l = this.list.filter(f => all || rank(f) >= 1).sort((a, b) => rank(b) - rank(a)), rest = this.list.length - l.length;
    return `${id}: ${this.bad().length} bad${rest ? `, ${rest} worth a look (ALL=1)` : ''}\n` + l.map(f => `  ${rank(f) >= 1 ? 'BAD ' : 'look'} ${f.rule.padEnd(13)} ${f.size.toFixed(f.size < 10 ? 2 : 0).padStart(5)} ${RULES[f.rule].unit.padEnd(20)} at ${place(f.at).padEnd(14)} ${f.who} ${f.t.toFixed(1)} s, x${f.n}: ${RULES[f.rule].says}`).join('\n');
  }
}

/** One picture of one vehicle, and what can be worked out from it and the one before. */
interface Shot { t: number; p: THREE.Vector3; q: THREE.Quaternion; vel: THREE.Vector3; up: THREE.Vector3; s: number; i: number; /** Height over the road, and across it. */ h: number; d: number; /** On something, over a gap or in the air, or beside the road. */ on: 'road' | 'air' | 'side'; gap: boolean; loop: boolean; /** Something touched it a moment ago. */ knock: boolean; /** Flames or a pad to see. */ lit: boolean; /** Spring pad under it a moment ago. */ sprung: boolean; wind: boolean; /** Angle turned since the last picture, about each axis of the world, in radians. */ spun: THREE.Vector3 }
const f = newFrame(), q0 = new THREE.Quaternion(), mq = new THREE.Quaternion(), tmp = V(), tip = V(), at = V();

/** What the last vehicle looked at was deepest in. */
let what = '';
/** Half length, half width and height of what everybody sees as the body, a little inside its paint. Beside the road, where it can drive right up to things, what counts is where the models are: some of the boxes round them are bigger. */
const BODY = { car: [1.5, .9, 1.1], bike: [1.4, .4, 1.5], plane: [1.2, .8, .6], copter: [1.2, .7, .9], paper: [1.2, .7, .4] };
function inside(w: World, a: Racer, t: number) {
  const [l, b, h] = BODY[w.kind]; let most = -9; what = ''; const wheels = !flies(w.kind), off = a instanceof PlayerCar && (a.offRoad || a.lost > 0 || Math.abs(a.lateral) > w.path.widthAt(a.progress) + 1), more = (n: number, name: string) => { if (n > most) { most = n; what = name; } };
  for (const z of [-l, 0, l]) for (const x of [-b, b]) for (const y of wheels ? [.45, h] : [-h / 2, h / 2]) {
    tmp.set(x, y, z).applyQuaternion(a.quat).add(a.pos);
    if (!off || besideOf(w.path).at(tmp.x, tmp.z, tmp.y) === WALL) for (const c of w.colliders) { const name = (c as { name?: string }).name ?? 'the furniture'; if (c.t === 'cyl') more(Math.min(c.r - Math.hypot(tmp.x - c.x, tmp.z - c.z), tmp.y - c.y0, c.y1 - tmp.y), name); else more(Math.min(tmp.x - c.min.x, c.max.x - tmp.x, tmp.y - c.min.y, c.max.y - tmp.y, tmp.z - c.min.z, c.max.z - tmp.z), name); }
    for (const m of w.movers) if (m.r) { moverPose(m, t, at, mq, tip); more(Math.min(m.r - Math.hypot(tmp.x - tip.x, tmp.z - tip.z), tmp.y - tip.y, tip.y + m.h - tmp.y) - .15, m.id); } // a ball that rolls up to the edge squeezes a rival who is caught there a little deeper, for a quarter of a second: it always did
  }
  return most;
}
/** How deep two of them stand in each other, seen as boxes. */
function overlap(w: World, a: Racer, b: Racer) {
  const [l, wide, h] = BODY[w.kind], ax = [a, b].flatMap(r => [V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)].map(v => v.applyQuaternion(r.quat))), half = [wide, h / 2, l], lift = flies(w.kind) ? 0 : h / 2; let least = Infinity;
  tmp.copy(a.pos).addScaledVector(ax[1], lift).sub(b.pos).addScaledVector(ax[4], -lift);
  for (const n of ax) { let reach = 0; for (let k = 0; k < 3; k++) reach += half[k] * (Math.abs(ax[k].dot(n)) + Math.abs(ax[k + 3].dot(n))); least = Math.min(least, reach - Math.abs(tmp.dot(n))); }
  return least;
}

/** Runs one race the way the game does, two small steps for each picture, and hands every picture to the inspectors. */
function watch(w: World, out: Report, seed: number, leg2: boolean) {
  const own = starters(w.kind), mine = own[seed % own.length], { player, racers } = makeField(mine, own.filter(s => s !== mine), w, leg2 ? [0, -9, -18, 9] : undefined, 34), person = seed ? player instanceof PlayerCar ? driver(seed, .5) : pilot(seed, .5) : undefined;
  const air = flies(w.kind), names = racers.map((r, i) => `${i ? 'rival' : seed ? 'person' : 'bot'} ${r.spec.id}`), films: Shot[][] = racers.map(() => []), hit = racers.map(() => -9), lit = racers.map(() => -9), sprung = racers.map(() => -9), back = racers.map(() => -9), deep = racers.map(() => 0), left = racers.map(() => false), pairs = new Map<string, number>();
  let t = 0, end = 0; racers.forEach((r, i) => { r.onEvent = (e: RaceEvent) => { if (e === 'hit' || e === 'bump') hit[i] = t; if (e === 'boost' || e === 'pad' || e === 'gate' || e === 'drift') lit[i] = t; if (e === 'off' || e === 'over' || e === 'fall') left[i] = true; if (e === 'respawn') { back[i] = t; if (!(person && !i && left[i])) out.add('put back', names[i], r.pos, t, 1); left[i] = false; } }; }); // a player who ran off the road may be put back on it, and nobody else
  while (t < 260 && t < end + 1.5 || !end) {
    if (t > 260) break; const c = player.finish ? noControls() : person ? (person as (p: Racer, t: number) => ReturnType<typeof noControls>)(player, t) : player instanceof PlayerPlane ? fly(player) : drive(player as PlayerCar);
    for (let k = 1; k <= 2; k++) { const now = t + DT / 2 * k; for (const r of racers) r.update(DT / 2, now, c, player.progress); bumpRacers(racers, () => { hit[0] = t; }); }
    t += DT; if (player.finish && !end) end = t;
    racers.forEach((r, i) => {
      if (!Number.isFinite(r.pos.x + r.pos.y + r.pos.z + r.quat.w)) throw new Error(`${names[i]} is nowhere at ${t}`);
      const film = films[i], was = film.at(-1), p = r.pos.clone(), moved = was ? p.distanceTo(was.p) : 0;
      if (moved > 5 && t - back[i] > .1) { back[i] = t; out.add('put back', names[i], was!.p, t, 1); }
      const n = w.path.nearest(p, was && moved < 5 ? was.s : r.progress, air ? 45 : 9), k = n.i; w.path.frame(n.s, f); tmp.copy(p).sub(f.pos); const h = tmp.dot(f.up), d = tmp.dot(f.right), gap = w.path.gap[k] === 1, loop = w.path.loop[k] === 1;
      for (const o of racers) if (o !== r && o.pos.distanceToSquared(p) < (air ? 6 : 4.4) ** 2) hit[i] = Math.max(hit[i], t - .15);
      for (const m of w.movers) if (m.r) { moverPose(m, t, at, mq, tip); if (Math.hypot(p.x - tip.x, p.z - tip.z) < m.r + (m.long ?? 0) + 3 && p.y > tip.y - 3 && p.y < tip.y + m.h + 2) hit[i] = t; }
      if (air && inside(w, r, t) > -1.2) hit[i] = t; if (r.boosting) lit[i] = t;
      for (const o of w.path.hops) if (Math.abs(w.path.delta(n.s, o.s)) < 2.2 && Math.abs(d - o.d) < o.w + 1.2) sprung[i] = t;
      const wind = w.winds.some(b => p.x > b.min[0] - 3 && p.x < b.max[0] + 3 && p.y > b.min[1] - 3 && p.y < b.max[1] + 3 && p.z > b.min[2] - 3 && p.z < b.max[2] + 3);
      const spun = V(); if (was) { q0.copy(was.q).invert().premultiply(r.quat); if (q0.w < 0) q0.set(-q0.x, -q0.y, -q0.z, -q0.w); spun.set(q0.x, q0.y, q0.z); const l = spun.length(); if (l > 1e-9) spun.multiplyScalar(2 * Math.asin(Math.min(1, l)) / l); }
      const x: Shot = { t, p, q: r.quat.clone(), vel: was ? p.clone().sub(was.p).divideScalar(DT) : V(), up: V(0, 1, 0).applyQuaternion(r.quat), s: n.s, i: k, h, d, on: air ? 'air' : Math.abs(d) > w.path.hw[k] + .1 ? 'side' : gap || h > .3 ? 'air' : 'road', gap, loop, knock: t - hit[i] < .4 || t - back[i] < 1.1, lit: t - lit[i] < .6, sprung: t - sprung[i] < .12, wind, spun };
      film.push(x); if (film.length > 200) film.shift(); if (t < .5) return;
      const bad = t - back[i] < 1.6 ? 0 : inside(w, r, t) - (r instanceof PlayerCar && r.lost > 0 ? .4 : 0); /* tumbling down beside something its corners brush it */ deep[i] = bad > RULES['in furniture'].look ? deep[i] + 1 : 0; if (deep[i] > 3) out.add('in furniture', `${names[i]} in ${what}`, p, t, bad);
      if (t - back[i] > .6) jerks(film, w, names[i], out); if (trace && names[i].startsWith(trace[0]) && Math.abs(t - +trace[1]) < +trace[2]) console.log(`# ${names[i]} ${t.toFixed(2)} at ${p.toArray().map(v => v.toFixed(2)).join(' ')} ${x.on} v ${x.vel.length().toFixed(1)} up ${x.vel.y.toFixed(1)} h ${h.toFixed(2)} aside ${d.toFixed(2)} turned ${(spun.length() * DEG).toFixed(1)} ${x.knock ? 'knock' : ''} ${x.lit ? 'lit' : ''} ${x.sprung ? 'sprung' : ''} road slope ${w.path.tan[k].y.toFixed(2)} k ${w.path.k[k].toFixed(3)} gap ${+gap} loop ${+loop}`); if (air) wings(film, w, names[i], out); else wheels(film, w, names[i], out);
    });
    for (let i = 0; i < racers.length; i++) for (let j = i + 1; j < racers.length; j++) { if (t < 1 || racers[i].pos.distanceToSquared(racers[j].pos) > 16 || t - back[i] < 1.6 || t - back[j] < 1.6) continue; const key = `${i}${j}`, o = overlap(w, racers[i], racers[j]), n = o > RULES['in each other'].look ? (pairs.get(key) ?? 0) + 1 : 0; pairs.set(key, n); if (n > 5) out.add('in each other', `${names[i]} and ${names[j]}`, racers[i].pos, t, o); }
  }
  expect(player.finish, 'the player gets home').toBeGreaterThan(0);
}

/** From one picture to the next nothing leaps or snaps round. */
function jerks(film: Shot[], w: World, who: string, out: Report) {
  const n = film.length; if (n < 4) return; const c = film[n - 1], b = film[n - 2]; if (c.t - film[0].t < .1) return;
  if (c.p.distanceTo(b.p) > 5 || c.knock && c.vel.length() > 90) return; // that is "put back"
  const landed = b.on === 'air' && c.on !== 'air' || film[n - 3].on === 'air' && c.on !== 'air', hard = landed ? Math.max(0, -b.vel.dot(c.up)) * DT : 0; // what goes into the road in a landing is no leap, on the road or beside it
  out.add('leap', who, c.p, c.t, (tmp.copy(c.vel).sub(b.vel).length() * DT - hard - (c.sprung ? .15 : 0) - (c.on === 'side' && b.vel.y < -3 ? Math.max(0, c.vel.y - b.vel.y) * DT : 0)) * (c.knock ? .5 : 1)); // a knock may do twice as much
  tmp.copy(c.spun).sub(b.spun); if (flies(w.kind)) { const nose = V(0, 0, -1).applyQuaternion(c.q); tmp.addScaledVector(nose, -.65 * tmp.dot(nose)); } // a flick of the wings is what a stick thrown over does
  out.add('snap', who, c.p, c.t, tmp.length() * DEG * (c.knock || landed ? .5 : 1));
  if (!c.loop && !c.knock) { /* a plane may roll as fast as it likes */ const l = Math.min(8, n - 1); tmp.set(0, 0, 0); for (let k = 0; k < l; k++) tmp.add(film[n - 1 - k].spun); out.add('spin', who, c.p, c.t, (flies(w.kind) ? Math.abs(tmp.y) : tmp.length()) / l / DT); }
}

/** Cars and bikes: carried by a road or falling, and faster only by a motor. */
function wheels(film: Shot[], w: World, who: string, out: Report) {
  const n = film.length, c = film[n - 1], b = film[n - 2], p = w.path; if (n < 30) return; const flat = (x: Shot) => Math.hypot(x.vel.x, x.vel.z), clean = (k: number) => film.slice(-k).every(x => !x.knock);
  if (b.gap && !c.gap) out.add('edge', who, c.p, c.t, -c.h);
  if (c.on !== 'air' && b.on === 'air' && !c.loop && c.on === 'road') { // down again: look back at the whole flight
    let a = n - 2; while (a > 0 && film[a - 1].on === 'air') a--; const len = n - 1 - a, before = film[a - 2]; if (len >= 9 && before && !film.slice(a - 2).some(x => x.loop)) {
      const free = film.slice(a + 2, n - 2), first = free[0], last = free.at(-1)!, time = last.t - first.t, mid = film[a + (len >> 1)]; // the first and last pictures lie partly on the road
      if (time > .05) {
        const pull = -(last.vel.y - first.vel.y) / time; if (pull < GRAVITY / 2) out.add('hovers', who, mid.p, c.t, GRAVITY - pull);
        let worst = Math.abs(pull - GRAVITY); for (let k = 6; k < free.length; k++) worst = Math.max(worst, Math.abs(-(free[k].vel.y - free[k - 6].vel.y) / 6 / DT - GRAVITY)); if (!free.some(x => x.knock)) out.add('gravity', who, mid.p, c.t, worst);
        if (!free.some(x => x.knock)) { out.add('air speed', who, mid.p, c.t, Math.abs(flat(last) - flat(first))); out.add('air bend', who, mid.p, c.t, Math.abs(turn(Math.atan2(last.vel.x, last.vel.z) - Math.atan2(first.vel.x, first.vel.z))) * DEG); }
      }
      if (!film.slice(a - 2, a + 3).some(x => x.sprung || x.knock)) out.add('take-off', who, before.p, c.t, first.vel.y + GRAVITY * 3 * DT - before.vel.y);
      p.frame(c.s, f); const v = last.vel.clone(); v.y -= GRAVITY * 2 * DT; out.add('impact', who, c.p, c.t, -v.dot(f.up) - (before.lit ? 3 : 0)); // who takes a big jump with the flames on flies past its ramp, and comes down harder
    }
  }
  if (n > a10 && film[n - a10].on === 'road' && film[n - a10 - 1].on === 'air' && clean(a10 + 2) && !c.lit && !film.slice(-a10).some(x => x.on !== 'road')) out.add('landing gain', who, c.p, c.t, c.vel.length() - film[n - a10 - 2].vel.length() - 25 * a10 * DT);
  if (c.on !== 'road') return;
  p.frame(c.s, f); if (!c.loop) out.add('steep', who, c.p, c.t, Math.abs(f.tan.y));
  if (c.loop && c.up.y < .3 && film.length > 8) { const pull = tmp.copy(c.vel).sub(film[n - 9].vel).divideScalar(8 * DT).dot(f.up); out.add('loop', who, c.p, c.t, -(pull + GRAVITY * f.up.y)); }
  // Thrown from here, how far above the road would it be a moment later?
  const g = film[n - 9], gv = g ? g.vel.length() : 0; // looked at an eighth of a second later: who has taken off by then did not stick
  if (g && !g.loop && gv > 15 && g.vel.dot(p.tan[g.i]) > 0 && !g.sprung && !g.knock && film.slice(-16).every(x => x.on === 'road' && x.h < .1)) { let most = 0; const y0 = g.p.y, go = flat(g); for (let k = 1; k <= 30; k++) { const i = p.index(g.s + go * k * DT), t = k * DT; if (p.gap[i] || p.loop[i]) break; const q = p.pos[i], R = p.right[i], d = ((g.p.x + g.vel.x * t - q.x) * R.x + (g.p.z + g.vel.z * t - q.z) * R.z) / Math.max(.3, Math.hypot(R.x, R.z)); if (Math.abs(d) > p.hw[i]) break; // straight on, over a road that is tipped in a bend
    const up = y0 + g.vel.y * t - GRAVITY / 2 * t * t - q.y - R.y * d; if (up < -.05) break; most = Math.max(most, up); } out.add('glued', who, g.p, g.t, most); }
  // A quarter of a second of being pushed or held.
  const k = 15, a = film[n - 1 - k]; if (!clean(k + 1) || film.slice(-k - 1).some(x => x.on !== 'road')) return; const gain = (c.vel.length() - a.vel.length()) / k / DT, lip = [0, 5, 10, 15, 20].some(o => p.gap[p.index(c.s + o)]), spill = p.patches.some(q => Math.abs(p.delta(q.s, c.s)) < q.len / 2 + 6);
  if (gain > 0) out.add('shove', who, c.p, c.t, gain - (c.lit || a.lit ? 45 : 0) - (lip ? 30 : 0)); /* the launcher before a jump is there to be seen */ else if (!spill) out.add('stop', who, c.p, c.t, -gain);
}
const a10 = 10;

/** Planes, helicopters and paper: they bank to turn, go where they point, and height has its price. */
function wings(film: Shot[], w: World, who: string, out: Report) {
  const n = film.length, k = 15; if (n < 70) return; const c = film[n - 1], part = film.slice(-k); if (part.some(x => x.knock)) return;
  const copter = w.kind === 'copter', heading = (x: Shot) => Math.atan2(x.vel.x, -x.vel.z), bank = (x: Shot) => -Math.asin(clamp(tmp.set(1, 0, 0).applyQuaternion(x.q).y, -1, 1)) * DEG, flat = (x: Shot) => Math.hypot(x.vel.x, x.vel.z);
  if (flat(c) < 12) return; const breezy = part.some(x => x.wind);
  // Turned by how much while lying flat, or over to the wrong side?
  let turned = 0; for (let i = n - 1; i > n - 61 && i > 0; i--) { const by = turn(heading(film[i]) - heading(film[i - 1])) * DEG, lean = bank(film[i]) * Math.sign(by); if (film[i].knock || film[i].wind || Math.abs(by) < .5 || lean > 7 || turned * by < 0) break; turned += by; } out.add('flat turn', who, c.p, c.t, Math.abs(turned) * (copter ? .5 : 1)); // a helicopter can, slowly
  if (breezy) return; let slip = Infinity, rise = Infinity;
  for (const x of part) { const nose = tmp.set(0, 0, -1).applyQuaternion(x.q); slip = Math.min(slip, Math.abs(turn(heading(x) - Math.atan2(nose.x, -nose.z))) * DEG); rise = Math.min(rise, Math.abs(Math.atan2(x.vel.y, flat(x)) - Math.asin(clamp(nose.y, -1, 1))) * DEG); }
  out.add('sideways', who, c.p, c.t, slip - (copter ? 10 : 0)); if (!copter) out.add('lifted', who, c.p, c.t, rise);
  if (w.kind === 'paper') { const z = film[n - 61]; if (z && !film.slice(-61).some(x => x.lit || x.wind || x.knock)) { const high = c.p.y - z.p.y; if (high > 6) out.add('free climb', who, c.p, c.t, 1 - (z.vel.lengthSq() - c.vel.lengthSq()) / 2 / (GRAVITY * high)); } }
}

/** What moves in the room by itself. */
function things(w: World, out: Report) {
  for (const m of w.movers) {
    const time = m.move.k === 'still' ? 1 : Math.abs(m.move.time), p = V(), q = new THREE.Quaternion(), foot = V(), was = V(), wasQ = new THREE.Quaternion(), v = V(), wasV = V(); let flip = 0, force = 0, rolled = 0, way = 0; const spot = V();
    for (let t = 0, k = 0; t < time + .05; t += DT, k++) {
      moverPose(m, t, p, q, foot); if (k > 0) { v.copy(foot).sub(was).divideScalar(DT); const by = q.angleTo(wasQ) * DEG; if (by > flip) { flip = by; spot.copy(p); } rolled += by / DEG; way += v.length() * DT; if (k > 1) force = Math.max(force, v.distanceTo(wasV) / DT); wasV.copy(v); } was.copy(foot); wasQ.copy(q);
    }
    if (m.move.k === 'swing' && m.tip && m.r) { const long = -m.tip[1] - m.h / 2, own = Math.PI * 2 * Math.sqrt(long / GRAVITY) * (1 + m.move.angle ** 2 / 16); out.add('pendulum', `${m.id} (${time} s, its length asks for ${own.toFixed(1)})`, foot, 0, Math.abs(Math.log(own / time))); }
    if (m.move.k !== 'spin' || Math.abs(time) > .8) out.add('flips', m.id, spot, 0, flip); if (m.r) out.add('flung', m.id, foot, 0, force);
    if (/ball(?!oon)/.test(m.id) && way > 1) out.add('no roll', m.id, foot, 0, 1 - rolled * m.r / way);
  }
}

for (const race of RACES) for (const leg of race.then ? [0, 1] : [0]) { const id = race.id + (leg ? '2' : ''); if (!only || only.includes(race.id) || only.includes(id)) describe(id, () => {
  it('looks right to somebody who has thrown toys', async () => {
    const l = (await race.load()).layout(), w = leg ? l.next! : l.world, out = new Report(); things(w, out); for (const seed of [0, 1]) watch(w, out, seed, !!leg); console.log(out.table(id));
    expect(out.bad().map(f => `${f.rule} ${f.size.toFixed(1)} at ${place(f.at)} (${f.who})`)).toEqual([]);
  }, 60000);
}); }
