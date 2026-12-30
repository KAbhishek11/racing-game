/** The edge of the road and everything beyond it, on all car and bike courses as they are in the game: barriers that hold, open edges, driving beside the road, bumping, falling, and being put back. */
// @ts-expect-error: the project has no types for node
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { Quaternion } from 'three';
import { DATA, NOT, WALL, besideOf, keyOf, pack } from '../src/beside';
import { PlayerBike } from '../src/bike';
import { drive } from '../src/bot';
import { PlayerCar } from '../src/car';
import { bumpRacers, makeField } from '../src/field';
import { GONE } from '../src/offroad';
import { Path, V, clamp } from '../src/path';
import { type Controls, type RaceEvent, type World, moverPose, noControls } from '../src/racers';
import { SPECS } from '../src/specs';
import { dice } from './people';
import { practice } from './practice';
import { solidOf, survey } from '../tools/survey';

vi.setConfig({ testTimeout: 120000 }); // a computer that may be busy
const IDS = ['dining', 'garage', 'kitchen', 'sewing', 'pool', 'final', 'counter', 'freezer', 'cab'], DT = 1 / 60, RUNUP = 34;
const load = async (id: string) => (await import(`../src/races/${id}.ts`)).layout().world as World;
const keys = (steer = 0, more: Partial<Controls> = {}): Controls => ({ ...noControls(), gas: true, steer, ...more }), BACK = { gas: false, brake: true };
type Log = { t: number; e: RaceEvent; s: number }[];
/** One of the vehicles for this course, at place s, with a clock of its own and a list of what happened. */
function at(w: World, s: number, v = 0, h = 0, lateral = 0, n = 0) {
  const all = SPECS.filter(q => q.kind === w.kind), spec = all[n % all.length], c = w.kind === 'bike' ? new PlayerBike(spec, w, true) : new PlayerCar(spec, w, true), log: Log = []; let t = 5; c.progress = c.safe = s; c.lateral = lateral; c.update(1e-5, t, noControls()); c.v = v; c.h = h;
  c.onEvent = e => { log.push({ t, e, s: c.progress }); }; return { c, log, /** Goes on for so long, or until `stop`. */ run(sec: number, k: (t: number) => Controls, stop = () => false) { for (let i = 0; i < sec * 60 && !stop(); i++) { t += DT; c.update(DT, t, k(t)); sound(c); } return t; }, has: (...e: RaceEvent[]) => log.some(l => e.includes(l.e)) };
}
/** Thrown up, so high that it flies over whatever stands along the road there, and comes down beside it. */
const thrown = (c: PlayerCar, up = 14) => c['leave'](c.v * Math.cos(c.h), c.v * Math.sin(c.h), up);
/** Where a barrier holds, left and right: at every sample with a lip, a rail or a thing of a row on it and on those next to it. Around its ends one may get past. */
const holds = (w: World) => { const p = w.path, rows = besideOf(p).m!.rows; return [0, 1].map(k => Array.from({ length: p.n }, (_, i) => [-2, -1, 0, 1, 2, 3].every(o => { const j = (i + o + p.n) % p.n; return !p.loop[j] && !p.gap[j] && (p.wall[j] === 1 || rows[k][j] !== NOT); }))); };
/** How far from the middle of the road it holds the side of a vehicle, 99 where nothing does. */
const line = (c: PlayerCar, k: number, s: number) => { const p = c.world.path, q = p.wrap(s) / p.ds, j = Math.floor(q) % p.n, a = c.away['bar'].at[k], b = a[(j + 1) % p.n]; return a[j] >= 99 || b >= 99 ? Math.max(a[j], b) : a[j] + (b - a[j]) * (q % 1); };
const near: number[] = [];
/** Always a number, never inside something, and never lost for longer than it takes. */
function sound(c: PlayerCar) {
  if (!Number.isFinite(c.pos.x + c.pos.y + c.pos.z + c.v + c.h + c.lateral + c.progress + c.quat.x + c.quat.w)) throw new Error(`not a number at ${c.progress}`);
  if (c.lost > GONE + DT) throw new Error(`lost for ${c.lost} s at ${c.progress}`);
  const m = besideOf(c.world.path), { x, y, z } = c.pos; m.look(x, z, near); if (c.offRoad && !c.flying && !c.lost && m.spot(x, z, y, near) === WALL && m.spot(x, z, y + .5, near) === WALL) throw new Error(`inside something at ${c.pos.toArray().map(x => x.toFixed(1))}, s ${c.progress.toFixed(0)}`);
}
/** Every so many units of the lap, where the road is just a road for the next ones. */
const plain = (w: World, step: number, clear = 0) => { const p = w.path, o: number[] = []; for (let s = 0; s < p.length; s += step) { let ok = true; for (let a = 0; a <= clear; a += 1) { const i = p.index(p.wrap(s + a)); if (p.loop[i] || p.gap[i]) ok = false; } if (ok) o.push(s); } return o; };
const bendAhead = (p: Path, s: number, len: number) => { let a = 0; for (let o = 0; o < len; o += p.ds) a += p.k[p.index(p.wrap(s + o))] * p.ds; return a; };

/** The loader of the models asks for this, and there is no browser here. */ globalThis.ProgressEvent ??= class {} as never;

describe.each(IDS)('beside the road of %s', id => {
  it('knows the room as it is now, and a car there stands on a real face of it', async () => {
    const w = await load(id), b = readFileSync(`public/rooms/${id}.glb`), solid = await solidOf(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, w);
    expect(DATA[keyOf(w.path)] === pack(survey(solid, w)), `out of date: node tools/beside.mjs ${id}`).toBe(true);
    let n = 0; const wrong: string[] = []; for (const s of plain(w, 19)) for (const side of [-1, 1]) { // a second pair of eyes: straight down onto the faces themselves
      const { c, run, has } = at(w, s, 15, side * .9); thrown(c); run(3, () => keys(), () => c.offRoad && !c.flying && c.away['time'] > .5 || has('respawn')); if (!c.offRoad || c.flying) continue; const { x, y, z } = c.pos; besideOf(w.path).look(x, z, near); besideOf(w.path).spot(x, z, y, near); if (besideOf(w.path).road >= 0) continue; n++; let best = Infinity;
      for (const [X, Z] of [[x, z], [x - .5, z], [x + .5, z], [x, z - .5], [x, z + .5]]) for (const { at: t } of solid) for (let i = 0; i < t.length; i += 9) { const e = (a: number, b: number) => (t[a] - X) * (t[b + 2] - Z) - (t[b] - X) * (t[a + 2] - Z), A = e(i, i + 3), B = e(i + 3, i + 6), C = e(i + 6, i), S = A + B + C; if (!S || Math.min(A, B, C) < 0 && Math.max(A, B, C) > 0) continue; const h = (B * t[i + 1] + C * t[i + 4] + A * t[i + 7]) / S - y; if (Math.abs(h) < Math.abs(best)) best = h; }
      if (Math.abs(best) > .35) wrong.push(`${s} ${side} at ${[x, y, z].map(v => v.toFixed(1))}: ${best.toFixed(2)}`);
    }
    expect(n).toBeGreaterThan(5); expect(wrong.length, `of ${n}: ${wrong.join('; ')}`).toBeLessThanOrEqual(n * .05); // squares are half a unit wide, so a face that near will do
  });

  it.each(['car', 'bike'] as const)('no %s gets through a barrier from the road, however hard, from whatever angle and at 30, 60 or 120 pictures a second', async kind => {
    const w = { ...await load(id), kind, movers: [] } as World, p = w.path, real = holds(w), all = SPECS.filter(q => q.kind === kind), r = dice(7), out: string[] = []; let n = 0, put = 0;
    for (const fps of [30, 60, 120]) for (let i = fps % 7; i < p.n; i += 13) for (const k of [0, 1]) for (const [v, h] of [[12, 1.5], [30, .3], [44, .8], [52, 1.57], [15 + r() * 37, .05 + r() * 1.5]]) {
      if (!real[k][i]) continue; const side = k ? 1 : -1, spec = all[n++ % all.length], c = new (kind === 'bike' ? PlayerBike : PlayerCar)(spec, w, true), hand = n % 3 ? 0 : side * .7; let t = 5, off = false, was = 0; c.progress = c.safe = i * p.ds; c.update(1e-5, t, noControls()); c.v = v; c.h = side * h; c.boost = 1; c.onEvent = e => { off ||= e === 'off'; };
      for (let q = 0; q < 2.5 * fps; q++) {
        t += 1 / fps; c.update(1 / fps, t, keys(hand, { boost: v > 40 })); if (c.flying) break; if (c.lost) { if (!off) put++; break; }
        const past = side * c.lateral - line(c, k, c.progress); if (real[k][p.index(c.progress)] && past > 0 && was < .03 && was > -50) { out.push(`${spec.id} at ${fps}, from ${i} ${side} with ${v.toFixed(0)} and ${h.toFixed(2)}: ${c.progress.toFixed(1)}, ${c.lateral.toFixed(1)}`); break; } was = past;
      }
    }
    expect(n).toBeGreaterThan(300); expect(out).toEqual([]); expect(put, 'put back while a barrier held it').toBe(0);
  });

  it('a light touch costs next to nothing, a hard one a lot, and whoever steers or backs away is free at once', async () => {
    const w = await load(id), p = w.path, real = holds(w); let n = 0, light = 0; const slow: string[] = [];
    for (const s of plain(w, 7, 40)) for (const side of [-1, 1]) {
      const i = p.index(s), k = +(side > 0), bar = at(w, s).c.away['bar'].at[k], calm = (len: number, most: number) => { for (let o = -4; o < len / p.ds; o++) { const j = (i + o + p.n) % p.n; if (!real[k][j] || bar[j] > p.hw[j] + 1.2 || Math.abs(p.k[j]) > most || Math.abs(p.tan[j].y) > .1) return false; } return !p.patches.some(q => p.delta(s, q.s) > -5 && p.delta(s, q.s) < len + 15); };
      if (calm(16, .03)) { const a = at(w, s, 30, side * .08, side * (p.hw[i] - 1.8), n); a.run(.8, () => keys(), () => a.c['scrape'] > 0); const v0 = a.c.v; if (a.c['scrape'] > 0) { light++; a.run(.4, () => keys()); if (a.c.v < v0 * .88) slow.push(`light at ${s} ${side}: ${v0.toFixed(1)} to ${a.c.v.toFixed(1)}`); expect(a.has('off'), `light touch at ${s} ${side}`).toBe(false); } }
      if (!calm(14, .05)) continue; n++;
      const b = at(w, s, 30, side * 1.4, 0, n); b.run(1.5, () => keys()); expect(Math.abs(b.c.v), `straight in at ${s}`).toBeLessThan(6); expect(b.has('off', 'respawn'), `straight in at ${s} ${side}`).toBe(false); const yaw = () => { const T = p.tan[p.index(b.c.progress)]; return Math.atan2(T.z, T.x) + b.c.h; }, h = yaw(); b.run(4, () => keys()); expect(Math.abs(Math.sin(yaw() - h)), `its nose stays where it points, ${s} ${side}`).toBeLessThan(.12); expect(b.has('off', 'respawn', 'fall'), `and nobody puts it back, ${s} ${side}`).toBe(false);
      const l = side * b.c.lateral, free = () => side * b.c.lateral < l - 1.5 && b.c.v > 8; b.run(1.5, () => keys(-side), free); if (!free()) slow.push(`steers away at ${s} ${side}: ${b.c.v.toFixed(1)}, ${b.c.lateral.toFixed(1)}`);
      const d = at(w, s, 30, side * 1.4, 0, n); d.run(1.5, () => keys()); const m = side * d.c.lateral; d.run(.8, () => keys(0, BACK)); if (side * d.c.lateral > m - 1) slow.push(`backs away at ${s} ${side}`);
    } expect(n).toBeGreaterThan(3); expect(light).toBeGreaterThan(0); expect(slow).toEqual([]);
  });

  it('nobody is carried round a bend by its edge: hands off it rolls off where that is open, and all but stops where a barrier stands', async () => {
    const w = await load(id), p = w.path; let bends = 0, held = 0, left = 0; const late: string[] = [];
    for (const s of plain(w, 17, 60)) { if (Math.abs(bendAhead(p, s, 45)) < .9) continue; const { run, has, c } = at(w, s, 22, 0, 0, bends); bends++; run(6, () => keys(), () => has('off', 'fall', 'respawn') || c['scrape'] > 0 && c.v < 9); if (has('off', 'fall')) left++; else if (c.v < 9) held++; else late.push(`${s}: ${c.progress.toFixed(0)}/${c.lateral.toFixed(1)} at ${c.v.toFixed(0)}`); }
    expect(bends, 'bends').toBeGreaterThan(5); expect((left + held) / bends, late.join('  ')).toBeGreaterThan(.93); expect(held).toBeGreaterThan(0);
  });

  it('straight out from anywhere, at any speed: a barrier holds it, and where there is none it ends on the ground, against something, or back on the road in time, and gets out again', async () => {
    const w = await load(id), p = w.path, real = holds(w); let n = 0, off = 0, open = 0, falls = 0, bumps = 0; const stuck: string[] = [], wrong: string[] = [];
    for (const s of plain(w, 23)) for (const side of [-1, 1]) for (const v of [9, 32]) {
      const { c, run, log, has } = at(w, s, v, side * 1.1, 0, n++), k = +(side > 0); let free = true, shut = true; for (let o = -4; o < 22; o++) { const i = p.index(p.wrap(s + o)); free &&= c.away['bar'].at[k][i] >= 99 && !p.gap[i]; shut &&= real[k][i] && c.away['bar'].at[k][i] < p.hw[i] + 1.5; } const t0 = run(3, () => keys()), gone = has('off', 'fall'); if (gone) off++; if (free) open++;
      if (shut && log.some(l => l.e === 'off' && l.t < 6)) wrong.push(`${s} ${side} ${v} got out`); if (free && !gone && !has('bump')) wrong.push(`${s} ${side} ${v} did not get out`); if (has('fall')) falls++; if (has('bump')) bumps++;
      const fell = log.find(l => l.e === 'fall'), put = log.find(l => l.e === 'respawn'); if (fell && fell.t < t0 - GONE - .1) expect(put!.t - fell.t).toBeCloseTo(GONE, 1);
      if (!c.offRoad || Math.abs(c.v) > 2) continue; // held up by something: backwards gets it out, or a turn, and if not it is put back
      const x = c.pos.x, z = c.pos.z, clear = () => Math.hypot(c.pos.x - x, c.pos.z - z) > 2 || !c.offRoad; run(1.2, () => keys(0, BACK), clear); if (!clear()) run(3, t => keys(Math.sin(t * 3) > 0 ? 1 : -1, Math.sin(t * 2) > 0 ? BACK : {}), clear); if (!clear()) stuck.push(`${s} ${side} ${v} at ${c.pos.toArray().map(q => q.toFixed(1))}`);
    }
    expect(wrong).toEqual([]); expect(off).toBeGreaterThanOrEqual(open * .8); expect(stuck.join('\n')).toBe(''); expect(falls + bumps).toBeGreaterThan(0);
  });

  it('over an open edge it only counts as off when all of it is past, the first bit costs little speed, and steering brings it back', async () => {
    const w = await load(id), p = w.path; let n = 0, back = 0, put = 0; const wrong: string[] = [];
    for (const s of plain(w, 11, 60)) for (const side of [-1, 1]) {
      const i = p.index(s), k = +(side > 0); let ok = p.hw[i] > 4; { const { c } = at(w, s); for (let o = -8; o < 60; o++) { const j = p.index(p.wrap(s + o)); ok &&= c.away['bar'].at[k][j] >= 99 && Math.abs(p.k[j]) < .01; } } if (!ok) continue;
      const { c, run, has } = at(w, s, 30, side * .12, side * (p.hw[i] - 1), n++), half = c.takes.fat; run(1.5, () => keys(), () => has('off', 'bump', 'respawn')); if (!has('off')) continue; if (Math.abs(c.lateral) < p.hw[p.index(c.progress)] + half * .5) wrong.push(`${s} ${side}: off at ${c.lateral.toFixed(1)}`); if (c.v < 29) wrong.push(`${s} ${side}: ${c.v.toFixed(1)}`);
      run(4, () => keys(clamp((-side * .3 - c.h) * 2, -1, 1)), () => has('back', 'bump', 'respawn')); if (has('back')) back++; else if (!has('bump')) put++;
    } if (n > 4) { expect(wrong).toEqual([]); expect(back).toBeGreaterThan(0); expect(put).toBeLessThanOrEqual(n * .2); }
  });

  it('thrown over a barrier it finds its way back, or is put back before long, and nobody drives in from behind', async () => {
    const w = { ...await load(id), movers: [] }, p = w.path, real = holds(w); let n = 0, home = 0, put = 0; const wrong: string[] = [];
    for (const s of plain(w, 19, 30)) for (const side of [-1, 1]) {
      if (!real[+(side > 0)][p.index(s)]) continue; const { c, run, has, log } = at(w, s, 11 + n % 3 * 4, side * 1.1, 0, n), k = +(side > 0); thrown(c); run(3, () => keys(0, { gas: false }), () => !c.flying); if (!c.offRoad || c.lost || side * c.lateral < line(c, k, c.progress) || line(c, k, c.progress) >= 99) continue; n++; const t0 = run(0, () => keys());
      let was = side * c.lateral; const t = run(9, () => ({ ...drive(c), boost: false }), () => { const now = side * c.lateral, l = line(c, k, c.progress), i = p.index(c.progress), under = c.pos.y < p.pos[i].y + c.lateral * p.right[i].y - 1.6; if (!under && !has('respawn') && !c.lost && !c.flying && real[k][p.index(c.progress)] && now < l - .1 && was > l) wrong.push(`${s} ${side}: drove in at ${c.progress.toFixed(1)}`); was = now; return has('back', 'respawn'); }); if (has('respawn')) put++; else if (has('back')) home++; else wrong.push(`${s} ${side}: still out after ${(t - t0).toFixed(1)} s, ${log.map(l => l.e)}`);
    } expect(n).toBeGreaterThan(3); expect(home + put).toBe(n); expect(wrong).toEqual([]);
  });

  it('is put back upright and standing, on plain road, with run-up enough to go on from there', async () => {
    const w = await load(id), p = w.path; let n = 0;
    for (let s = 3; s < p.length; s += 14) {
      const { c, run, has } = at(w, s, 0, 0, 0, n++); c.v = 20; c.h = 2; c.respawn(); const i = p.index(c.progress), next = c.lim.launchers.map(l => p.wrap(l.b * p.ds - p.wrap(c.progress))).sort((a, b) => a - b)[0] ?? 99, was = c.progress;
      expect([c.v, c.h, c.lateral, c.lost]).toEqual([0, 0, 0, 0]); expect(c.offRoad || c.flying).toBe(false); expect(c.ghost).toBeGreaterThan(1); expect(p.loop[i] + p.gap[i], `in a loop or a gap at ${s}`).toBe(0); expect(next).toBeGreaterThan(RUNUP - .5); expect(c.progress).toBeLessThanOrEqual(s + .01); expect(s - c.progress).toBeLessThan(110);
      if (next < 60) { run(9, () => ({ ...drive(c), boost: false })); expect(has('fall'), `cannot take the jump from ${was.toFixed(0)}`).toBe(false); expect(c.progress).toBeGreaterThan(was + next); }
    }
  });

  it('short of the far side of a jump, or beside it, it falls and starts again before the run-up', async () => {
    const w = await load(id), p = w.path; for (const j of new (w.kind === 'bike' ? PlayerBike : PlayerCar)(SPECS.find(q => q.kind === w.kind)!, w, true).lim.jumps) {
      const s = p.wrap(j.a * p.ds - 2); for (const [v, h] of [[8, 0], [24, .7], [24, -.7]]) { const { c, run, log, has } = at(w, s, v, h); run(6, () => keys(0, { gas: false }), () => has('respawn')); if (h && !has('respawn')) { expect(c.offRoad || Math.abs(c.v) < 12, 'beside it').toBe(true); continue; } expect(has('respawn')).toBe(true); expect(c.progress).toBeLessThan(s); const f = log.find(l => l.e === 'fall'); if (f) expect(log.at(-1)!.t - f.t).toBeCloseTo(GONE, 1); }
    }
  });

  it('whoever drove into something beside the road backs out of it again', async () => {
    const w = { ...await load(id), movers: [] }; let n = 0, tried = 0, out = 0; const held: string[] = [];
    for (const wild of [0, 1, 1, 1]) for (const s of plain(w, 13)) { // gas and no steering, and any steering at all
      const r = dice(s * 7 + ++n), a = at(w, s, r() * 30, wild * (r() * 2 - 1), 0, n), c = a.c, far = () => Math.hypot(c.pos.x - x, c.pos.z - z); let left = false, hand = 0, k = 0, { x, z } = c.pos;
      a.run(8, () => keys(k++ % 40 ? hand : hand = wild * (r() * 2 - 1)), () => { left ||= c.offRoad; return left && !c.offRoad || c.offRoad && !c.flying && c.away['touch'] > 0 && Math.abs(c.v) < 3; }); a.run(r() * .5, () => keys(hand)); a.run(1.5, () => noControls());
      if (!c.offRoad || a.has('fall', 'respawn')) continue; ({ x, z } = c.pos); const fell = Math.max(...c.away['way'].map(q => q.y)) - c.pos.y > 1.25; let top = 0;
      tried++; a.run(1.5, () => keys(0, BACK), () => { top = Math.min(top, c.v); return !c.offRoad || far() > 4; }); if (!c.offRoad || far() > 4 || fell && far() > 1) out++; else if (far() < 1 || top > -4) held.push(`${c.spec.id} from ${s}: at ${c.progress.toFixed(1)}, ${c.lateral.toFixed(1)}, moved ${far().toFixed(2)}`); // what fell off the road finds its side behind it
    }
    expect(tried).toBeGreaterThan(40); expect(held).toEqual([]); expect(out / tried).toBeGreaterThan(.97);
  });
  it('wild hands for two minutes: nothing breaks, nobody is stuck for good, and R helps at any time', async () => {
    const w = await load(id), p = w.path;
    for (let seed = 1; seed <= 4; seed++) {
      const r = dice(seed * 7 + 3), { c, run, log } = at(w, r() * p.length, 0, 0, 0, seed); let still = 0, k = keys(); const stuck: string[] = [];
      for (let n = 0; n < 160; n++) { const a = r(); k = keys(r() < .3 ? 0 : r() * 2 - 1, a < .12 ? BACK : { boost: a > .8, drift: a > .7 && a < .85 }); if (r() < .02) { c.respawn(); expect(c.offRoad || c.lost > 0 || c.away.on).toBe(false); } const s = c.pos.clone(); run(.75, () => k); if (c.pos.distanceTo(s) < .4 && k.gas) { still += .75; if (still > 2) { const q = c.pos.clone(), hand = Math.sin(c.h) > 0 ? -1 : 1; run(1, () => keys(hand)); if (c.pos.distanceTo(q) < 1) { run(3.5, () => keys(0, BACK), () => c.lost > 0); if (c.pos.distanceTo(q) < 1 && !c.lost) stuck.push(`${c.progress.toFixed(1)}, ${c.lateral.toFixed(1)}, seed ${seed}`); } still = 0; } } else still = 0; } // against a barrier wild hands may stand for long, but whoever steers the other way or backs off gets away, or is put back when wedged between two things
      expect(stuck).toEqual([]); expect(log.filter(l => l.e === 'fall').length + log.filter(l => l.e === 'off' || l.e === 'bump').length).toBeGreaterThan(0);
      c.respawn(); const s = c.progress; run(12, () => drive(c)); expect(c.progress, 'drives on afterwards').toBeGreaterThan(s + 150);
    }
  });
});

it('a short way over the table to a later part of the road is no gain', async () => {
  let tried = 0, met = 0; for (const id of IDS) {
    const w = await load(id), p = w.path; for (const s of plain(w, 9, 10)) {
      const i = p.index(s), q = p.pos[i]; let to = -1, best = 26; for (let j = 0; j < p.n; j += 2) { const ds = p.delta(s, j * p.ds), l = Math.hypot(p.pos[j].x - q.x, p.pos[j].z - q.z); if (ds > 90 && ds < p.length / 2 && !p.loop[j] && !p.gap[j] && l < best && l > p.hw[i] * 2 + 2 && Math.abs(p.pos[j].y - q.y) < .5) { best = l; to = j; } } if (to < 0) continue;
      const { c, run, has } = at(w, s, 0); c.h = Math.atan2(p.pos[to].z - q.z, p.pos[to].x - q.x) - Math.atan2(p.tan[i].z, p.tan[i].x); c.v = 24; thrown(c); tried++; run(5, () => keys(), () => has('back', 'respawn') || c.lost > 0); if (Math.hypot(c.pos.x - p.pos[to].x, c.pos.z - p.pos[to].z) < p.hw[to] + 2) met++;
      if (c.lost) run(1.3, () => keys(), () => has('respawn')); expect(c.progress - s, `${id} from ${s} to ${(to * p.ds).toFixed(0)}`).toBeLessThan(80);
    }
  } expect(tried).toBeGreaterThan(10); expect(met).toBeGreaterThan(3);
});

it('a course nobody has looked at: its table is flat and empty, and beyond it one falls', () => {
  const round = (grounds?: any[]) => ({ ...practice(false), colliders: [], path: new Path({ halfWidth: 5, points: Array.from({ length: 24 }, (_, i) => { const a = i / 24 * Math.PI * 2; return [Math.cos(a) * 60, .2, Math.sin(a) * 60] as [number, number, number]; }), grounds, surfaces: [{ id: 'mat', kind: 'felt', from: [60, 1], to: [60, -1], y: .2, rail: false }] }) });
  const flat = at(round([{ x0: -80, x1: 80, z0: -80, z1: 80, y: 0, kind: 'table' }]), 10, 20); flat.run(2, () => keys()); expect(flat.has('off')).toBe(true); expect(flat.has('fall')).toBe(false); expect(flat.c.pos.y).toBeLessThan(.3);
  const none = at(round(), 10, 20); none.run(6, () => keys(), () => none.has('respawn')); expect(none.has('fall')).toBe(true); expect(none.has('respawn')).toBe(true);
});

it('somebody who presses against the high rim of a road from beside it does not crawl along it for ever', () => {
  const w = practice(false), p = w.path; let held = 0; const log: string[] = []; for (let x = 90; x <= 112; x += 1) for (const v of [20, 30, 40]) { // the outside of the bend, where the road is tipped up to two units above the table
    const i = p.index(p.nearest(p.pos[0].clone().set(x, 0, -16)).s), { c, run, has } = at(w, i * p.ds, v, .5, p.hw[i] - 1); thrown(c, 10); run(3, () => keys(.3), () => c.offRoad && !c.flying); if (!c.offRoad) continue; run(.5, () => keys(.3)); let slow = 0, worst = 0;
    run(20, () => ({ ...drive(c), boost: false }), () => { slow = c.offRoad && Math.abs(c.v) < 6 ? slow + DT : 0; worst = Math.max(worst, slow); return has('back', 'respawn'); }); held++; if (worst > 3 || !has('back', 'respawn')) log.push(`${x} at ${v}: ${worst.toFixed(1)} s`);
  } expect(held).toBeGreaterThan(20); expect(log).toEqual([]);
});

it.each([30, 60, 120])('the sugar cubes of the dining table hold whoever only has the gas down, at %i pictures a second, and S or the wheel gets it away', async fps => {
  const w = await load('dining'), mine = SPECS.find(s => s.id === 'tigertail')!; for (const way of [keys(0, BACK), keys(-1), keys(1)]) {
    const f = makeField(mine, SPECS.filter(s => s.kind === 'car' && s !== mine).slice(0, 3), w), c = f.player as PlayerCar, ev: RaceEvent[] = []; let t = 0; c.onEvent = e => { ev.push(e); };
    const go = (sec: number, k: Controls, stop = () => false) => { for (let i = 0; i < sec * fps && !stop(); i++) { t += 1 / fps; for (const r of f.racers) r.update(1 / fps, t, k, c.progress); bumpRacers(f.racers, () => {}); } };
    go(20, keys(), () => c.progress > 185 && c.v < 7); expect(c.progress).toBeGreaterThan(185); expect(c.progress).toBeLessThan(260); go(4, keys()); expect(c.v, 'it all but stands').toBeLessThan(9); expect(ev).not.toContain('off'); expect(ev).not.toContain('respawn');
    if (way.steer && way.steer * c.h > 0) continue; const { x, z } = c.pos; go(1.5, way); expect(Math.hypot(c.pos.x - x, c.pos.z - z)).toBeGreaterThan(4); expect(ev).not.toContain('off');
  }
});
it('a ball that rolls against somebody who has no room to give way does not roll over them', async () => {
  const w = await load('pool'); let held = 0; const over: string[] = []; for (const s of plain(w, 23)) for (const side of [-1, 1]) {
    const a = at({ ...w, movers: [] }, s, 20, side * 1.1); a.run(2, () => keys(), () => a.has('bump') && a.c.offRoad && !a.c.flying); if (!a.has('bump') || !a.c.offRoad || a.c.flying) continue; const { x, y, z } = a.c.pos, h = Math.atan2(w.path.tan[w.path.index(a.c.progress)].z, w.path.tan[w.path.index(a.c.progress)].x) + a.c.h, X = Math.cos(h), Z = Math.sin(h); // it stands with its nose against something, and the ball comes from behind
    const ball = { id: 'ball', r: 2, h: 4, move: { k: 'slide' as const, a: [x - X * 14, y, z - Z * 14] as [number, number, number], b: [x + X * 6, y, z + Z * 6] as [number, number, number], time: 12 }, phase: -5 / 12 }, b = at({ ...w, movers: [ball] }, s, 20, side * 1.1), p = V(), q = new Quaternion(), foot = V(); let deep = 0, now = 5;
    b.run(14, t => { now = t; return keys(0, { gas: !b.has('bump') }); }, () => { moverPose(ball, now, p, q, foot); if (now > 7 && b.c.offRoad && !b.c.ghost && !b.c.flying) deep = Math.max(deep, ball.r + b.c.takes.fat - Math.hypot(b.c.pos.x - foot.x, b.c.pos.z - foot.z)); return b.has('respawn'); }); held++; if (deep > .6) over.push(`${s} ${side}: ${deep.toFixed(2)}`);
  } expect(held).toBeGreaterThan(5); expect(over).toEqual([]);
});
