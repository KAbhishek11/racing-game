import { describe, expect, it, vi } from 'vitest';
import { V, clamp } from '../src/path';
import { mark, practice } from './practice';
import { dice, driver as human } from './people';
import { AiCar, CAR_GRID, PlayerCar, bumpCars, limits } from '../src/car';
import { GRAVITY } from '../src/physics';
import { Controls, RaceEvent, Racer, moverPose, noControls } from '../src/racers';
import { PATCHES, SPECS, starters } from '../src/specs';
import { drive } from '../src/bot';
import { makeField, makePlayer, rivalsFor } from '../src/field';
import { RACES } from '../src/races';

vi.setConfig({ testTimeout: 60000 }); // ten cars, on a computer that may be busy
const w = practice(false), all = practice(), p = w.path, cars = SPECS.filter(s => s.kind === 'car'), DT = 1 / 60;
const { lanes: LANES, skills: SKILLS, slot: SLOT, side: SIDE } = CAR_GRID;
type World = typeof w; type Driver = (c: PlayerCar, t: number) => Controls;
/** The gas is down unless it says otherwise. */
const steer = (s: number, more: Partial<Controls> = {}): Controls => ({ ...noControls(), gas: true, steer: s, ...more }), GAS = steer(0), brakes = { gas: false, brake: true };


function solo(c: PlayerCar, d: Driver, limit = 200) {
  const ev: Partial<Record<RaceEvent, number>> = {}; let t = 0, off = 0, run = 0, longest = 0, back = 0, last = c.progress;
  c.onEvent = e => { ev[e] = (ev[e] ?? 0) + 1; };
  while (!c.finish && t < limit) {
    t += DT; c.update(DT, t, d(c, t)); if (!Number.isFinite(c.pos.x + c.v)) throw new Error('NaN at ' + t);
    if (c.offRoad) { off += DT; run += DT; longest = Math.max(longest, run); } else run = 0;
    back = Math.max(back, last - c.progress); last = c.progress;
  }
  return { t, laps: c.lapTimes, ev, off, longest, back };
}

const clumsy = (seed: number) => human(seed, 1), average = (seed: number) => human(seed, .5);

/** Three to race against, not the same ones for each car. */
const others = (mine: number) => rivalsFor(cars[mine], dice(mine + 1));
/** Four cars from the grid, player at the back. */
function race(w: World, mine: number, d: Driver, dt = DT) {
  const p = w.path, me = new PlayerCar(cars[mine], w, true), rs: Racer[] = [me, ...others(mine).map((s, i) => new AiCar(s, w, SKILLS[i], LANES[i]))];
  rs.forEach((r, i) => { const slot = i ? i - 1 : 3; r.progress = -5 - slot * SLOT; r.lateral = slot % 2 ? SIDE : -SIDE; r.update(1e-5, 0, noControls(), r.progress); r.v = 0; }); me.safe = me.progress;
  let t = 0, bumps = 0, longest = 0, offs = 0, respawns = 0; const together = new Map<string, number>(); me.onEvent = e => { if (e === 'off' || e === 'over') offs++; if (e === 'respawn') respawns++; };
  while (!me.finish && t < 200) {
    t += dt; const c = d(me, t); for (const r of rs) r.update(dt, t, c, me.progress); bumpCars(rs, () => bumps++);
    for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) {
      const near = !rs[i].ghost && !rs[j].ghost && Math.max(Math.abs(rs[i].v), Math.abs(rs[j].v)) > 4 /* nose to tail and at a stand is a queue */ && Math.abs(p.delta(p.wrap(rs[i].progress), p.wrap(rs[j].progress))) < 2.5 && Math.abs(rs[i].lateral - rs[j].lateral) < 1.7, k = i + '' + j, run = near ? (together.get(k) ?? 0) + dt : 0;
      together.set(k, run); longest = Math.max(longest, run);
    }
  }
  const gaps = rs.slice(1).map(r => r.progress - me.progress);
  return { t, bumps, longest, offs, respawns, place: 1 + gaps.filter(g => g > 0).length, gaps };
}
const n1 = (x: number) => x.toFixed(1), row = (...c: (string | number)[]) => c.map((x, i) => String(x).padEnd(i ? 9 : 16)).join('');

describe('driving alone', () => {
  it('finishes with the bot and with a clumsy driver, and the clumsy one mostly stays on', () => {
    const laps: Record<string, number[]> = {}, out = [row('car', 'driver', 'lap s', 'off/lap', 'off s', 'longest', 'hit/lap')];
    for (const [on, w] of [['bare', practice(false)], ['full', all]] as const) for (const s of cars) for (const who of ['bot', 'average', 'clumsy'] as const) {
      const runs = (who === 'clumsy' || who === 'average' ? Array.from({ length: who === 'average' ? 30 : 12 }, (_, i) => i + 1) : [0]).map(seed => { const c = new PlayerCar(s, w, true); c.progress = -8; const r = solo(c, who === 'clumsy' ? clumsy(seed) : who === 'average' ? average(seed) : drive, who === 'clumsy' ? 260 : 200); expect(c.finish, s.name).toBeGreaterThan(0); expect(c.lap).toBe(3); if (who === 'bot') { expect(r.back).toBeLessThan(1e-6); expect(r.ev.respawn).toBeUndefined(); } return r; });
      const avg = (g: (r: typeof runs[0]) => number) => runs.reduce((a, r) => a + g(r), 0) / runs.length, offs = avg(r => (r.ev.off ?? 0) / 3), longest = Math.max(...runs.map(r => r.longest));
      (laps[on + ' ' + who] ??= []).push(avg(r => r.t / 3)); out.push(row(s.name, on + ' ' + who, n1(avg(r => r.t / 3)), n1(offs), n1(avg(r => r.off / 3)), longest.toFixed(2), n1(avg(r => (r.ev.hit ?? 0) / 3))));
      expect(offs, `${s.name}, ${who}`).toBeLessThan(who === 'bot' ? .1 : who === 'average' ? 1 : 3);
    }
    console.log(out.join('\n'));
    for (const who of ['bare bot', 'bare average', 'full bot', 'full average']) { const l = laps[who], free = l.slice(0, 4); expect(Math.max(...free) / Math.min(...free), who).toBeLessThan(who === 'full average' ? 1.05 : 1.035); // there chance has a say: one lap in two somebody runs off
      expect(Math.max(...l) / Math.min(...l), who).toBeLessThan(1.06); } // none of the free ones is the easy one, and stars buy a little speed, not the race
  });

  it('drives the same at 30, 60 and 120 frames a second', () => {
    const all = [30, 60, 120], keys = [1, 0, -1, 0, 1, 0, 0, -1]; // each for a fifth of a second, down the long straight
    const at = all.map(fps => { const { c } = put(w, -60, 60, 36); let t = 1; for (let i = 0; i < 1.6 * fps; i++) { t += 1 / fps; c.update(1 / fps, t, steer(keys[Math.floor(i / fps * 5 + 1e-6)])); } return c; });
    const laps = all.map(fps => { const c = new PlayerCar(cars[1], w, true); let t = 0; while (!c.finish && t < 200) { t += 1 / fps; c.update(1 / fps, t, drive(c)); } return c.finish; });
    console.log('30, 60, 120 fps: aside', at.map(c => c.lateral.toFixed(2)).join(' '), 'nose', at.map(c => c.h.toFixed(3)).join(' '), 'along', at.map(c => n1(c.progress)).join(' '), 'bot race', laps.map(n1).join(' '));
    for (const c of at) { expect(Math.abs(c.lateral - at[1].lateral)).toBeLessThan(.35); expect(Math.abs(c.h - at[1].h)).toBeLessThan(.012); expect(Math.abs(c.progress - at[1].progress)).toBeLessThan(.6); }
    for (const l of laps) expect(Math.abs(l - laps[1]) / laps[1]).toBeLessThan(.02);
  });

  it('gets through the loop and over the jump when it is driven, wherever it starts from', () => {
    let slowest = Infinity;
    for (let i = 0; i < p.n; i += 2) if (!p.loop[i] && !p.gap[i] && (p.loop[(i + 24) % p.n] || p.gap[(i + 24) % p.n])) {
      const c = new PlayerCar(cars[2], w, true); c.progress = c.safe = i * p.ds; let t = 0, resets = 0; c.onEvent = e => { if (e === 'respawn') resets++; };
      const inside = () => { const j = p.index(c.progress); return p.loop[j] || p.gap[j]; }; let been = false; // the jump is over when the wheels are down, not when the far edge is reached
      while (t < 8 && !(been && !inside() && !c.flying)) { t += DT; c.update(DT, t, drive(c)); if (inside()) { been = true; slowest = Math.min(slowest, c.v); } }
      expect(been && !inside(), 'from ' + i).toBe(true); expect(resets).toBe(0); expect(c.airborne).toBe(false);
    }
    console.log('slowest in the loop or jump', n1(slowest)); expect(slowest).toBeGreaterThan(16); // over the top of the loop
  });
});

describe('nobody drives but the player', () => {
  /** Every course for cars and bikes, without the things that move about in it: they may give it a push. */
  const courses = RACES.filter(r => r.kind === 'car' || r.kind === 'bike'), each = async (see: (w: World, id: string) => void) => { for (const r of courses) see({ ...(await r.load()).layout().world, movers: [] } as World, r.id); };
  /** Where the nose points in the room. */
  const nose = (c: PlayerCar) => { const f = V(0, 0, -1).applyQuaternion(c.quat); return Math.atan2(f.x, -f.z); }, angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
  it('stands still for ten seconds with no key down, everywhere', async () => {
    let n = 0; await each((w, id) => { const p = w.path; for (const s of [-8, ...Array.from({ length: Math.floor(p.length / 45) }, (_, i) => i * 45)]) { const i = p.index(s); if (p.loop[i] || p.gap[i] || Math.abs(p.tan[i].y) > .12) continue; n++;
      const c = makePlayer(starters(w.kind)[n % 4], w) as PlayerCar; c.progress = s; c.lateral = n % 5 - 2; c.h = n % 7 / 7; c.update(1e-5, 0, noControls()); for (let t = DT; t < .5; t += DT) c.update(DT, t, noControls()); /* put down half in a rail it is pushed out of it, once */ const h = c.h, d = c.lateral, s0 = c.progress, at = c.pos.clone(); for (let t = .5; t < 10; t += DT) c.update(DT, t, noControls());
      expect([c.v, c.progress, c.lateral], `${id} at ${s}`).toEqual([0, s0, d]); expect(Math.abs(s0 - s)).toBeLessThan(1); expect(c.h).toBeCloseTo(h, 9); expect(c.pos.distanceTo(at)).toBeLessThan(.02); } }); expect(n).toBeGreaterThan(100);
  });
  it('leaves the road at the first real bend with the gas down and no hand on the wheel, on every course, or ends up nose against the barrier there', async () => {
    const out: string[] = []; await each((w, id) => { const p = w.path; for (const s of starters(w.kind)) { const c = makePlayer(s, w) as PlayerCar; c.progress = c.safe = -8; let t = 0, bent = 0, gone = false, stands = 0, last = p.wrap(-8);
      while (t < 40 && !gone && stands < .5 && Math.abs(bent) < 1.6) { c.update(DT, t += DT, GAS); const at = p.wrap(c.progress), d = p.delta(last, at); bent += p.k[p.index(at)] * d * +!p.loop[p.index(at)]; last = at; gone = Math.abs(c.lateral) > p.widthAt(c.progress) - c.takes.lip - .02; stands = t > 2 && c.v < 8 ? stands + DT : 0; }
      if (s === starters(w.kind)[0]) out.push(`${id} ${n1(p.wrap(c.progress))} after ${n1(Math.abs(bent) * 57.3)} degrees${p.wall[p.index(c.progress)] ? ', wall' : ''}`); expect(gone || stands >= .5, `${id} ${s.name}, v ${n1(c.v)}, ${n1(c.lateral)} aside, the road has turned ${n1(bent)} by ${n1(c.progress)}`).toBe(true); } });
    console.log('gas only, at the edge:', out.join('; '));
  });
  it('rolls out in three to four seconds from top speed when the gas is let go', () => {
    for (const s of cars) { const r = put(w, -62, 60, 0, 0, s); r.c.v = r.c.tune.top; let t = 0; while (r.c.v > 0 && t < 9) { r.go(DT, noControls()); t += DT; } expect(t, s.name).toBeGreaterThan(2.8); expect(t, s.name).toBeLessThan(4.2); expect(r.c.v).toBe(0); }
  });
  it('brakes far sooner than it rolls out, then goes backwards, slowly', () => {
    const r = put(w, -40, 60, 36); let t = 0; while (r.c.v > 0 && t < 5) { r.go(DT, steer(0, brakes)); t += DT; } expect(t).toBeLessThan(1.3); const s = r.c.progress; r.go(1.5, steer(0, brakes)); expect(r.c.v).toBeCloseTo(-10, 0); expect(r.c.progress).toBeLessThan(s - 8); expect(r.c.wrongWay).toBe(false); expect(r.c.h).toBe(0);
    r.go(.6); expect(r.c.v).toBeGreaterThan(8); // and the gas takes it forward again at once
  });
  it('keeps pointing the same way in the room when the hands are off, on a straight and in a bend', () => {
    for (const [x, z, h] of [[-50, 60, 0], [-50, 60, .06], [-50, 60, -.09], [24, 14.5, 0], [112, 57, 0]]) { const r = put(w, x, z, 32); r.c.h = h; r.go(DT); const from = nose(r.c); let most = 0, n = 0; r.go(.8, GAS, () => { if (Math.abs(r.c.lateral) < 4.6 && !(r.c as unknown as { scrape: number }).scrape) { n++; most = Math.max(most, Math.abs(angle(nose(r.c) - from))); } }); expect(n).toBeGreaterThan(8); expect(most * 57.3, `${x},${z}`).toBeLessThan(z === 60 ? .6 : 3.5); } // a banked bend tips the way it points a little, seen from above
  });
  it('turns no further when the key is let go: a tap is a small correction, and it settles most of the way along the road, never past it', () => {
    const r = put(w, -50, 60, 36); r.go(.1, steer(1)); r.go(.12); const h = r.c.h; expect(h * 57.3).toBeGreaterThan(1); expect(h * 57.3).toBeLessThan(7); let least = 9, most = 0; r.go(.6, GAS, () => { least = Math.min(least, r.c.h); most = Math.max(most, r.c.h); }); expect(most).toBeLessThan(h + .001); expect(least).toBeGreaterThan(0); expect(r.c.h).toBeLessThan(h * .5);
    const was = r.c.h; r.go(.4); const then = r.c.h; expect(then).toBeLessThan(was + 1e-6); r.go(.3); expect(Math.abs(r.c.h - then)).toBeLessThan(.002); // and that is over in a moment: from then on it keeps the way it points
  });
  it('can be turned round and driven back: that is shown, and no lap is counted twice', () => {
    const r = put(w, -40, 60, 0), { c } = r; c.h = Math.PI; r.go(1.5); expect(c.v).toBeGreaterThan(15); const s = c.progress; r.go(.5); expect(c.progress).toBeLessThan(s - 5); expect(c.wrongWay).toBe(true); expect(c.lap).toBe(0);
    r.go(5, c => drive(c)); expect(c.wrongWay).toBe(false); expect(Math.abs(c.h)).toBeLessThan(.6); expect(c.progress).toBeGreaterThan(s);
    const at = (h: number) => { c.h = h; c.lateral = 0; r.go(.6, c => steer(0, { gas: c.v < 20 })); }; c.progress = p.length - 4; c.v = 20; at(0); expect(c.lap).toBe(1); for (let k = 0; k < 3; k++) { at(Math.PI); expect(c.lap).toBe(1); at(0); expect(c.lap).toBe(1); } expect(c.lapTimes).toHaveLength(1);
  });
  it('falls short of the far side when a jump is taken far too slowly, and is put back before it', () => {
    const j = limits(w).jumps[0], c = new PlayerCar(cars[0], w, true); c.progress = c.safe = (j.a - 14) * p.ds; const ev: RaceEvent[] = []; c.onEvent = e => ev.push(e); let t = 0; while (t < 8 && !ev.includes('respawn')) c.update(DT, t += DT, steer(0, { gas: c.v < 9 })); expect(ev).toContain('respawn'); expect(p.delta(j.a * p.ds, p.wrap(c.progress))).toBeLessThan(0);
  });
  it('drives on by itself once the race is over', () => { const c = new PlayerCar(cars[0], w, true); c.progress = -8; let t = 0; while (!c.finish && t < 200) c.update(DT, t += DT, drive(c)); const s = c.progress; for (const end = t + 6; t < end;) c.update(DT, t += DT, noControls()); expect(c.progress - s).toBeGreaterThan(70); expect(Math.abs(c.lateral)).toBeLessThan(p.widthAt(c.progress)); });
});

describe('open edges', () => {
  it('brings nobody back: on every open surface and both sides it stays beside the road until it is steered, and then it finds its way', () => {
    const out = [row('surface', 'side', 'offs', 'back', 'put back', 'back in s')], open = p.surfaces.filter(s => !p.wall[s.i0]);
    for (const s of open) for (const side of [-1, 1]) {
      let offs = 0, home = 0, put = 0, took = 0;
      for (let i = s.i0; i < s.i1; i += 6) for (const v of [18, 36, 46]) {
        let bends = 0; for (let k = 0; k < 45; k++) bends += Math.max(0, p.k[(i + k) % p.n] * side) * p.ds; // where it bends that way it may come back under the wheels by itself
        const c = new PlayerCar(cars[0], w, true), ev: string[] = []; c.onEvent = e => ev.push(e); c.progress = c.safe = i * p.ds; c.lateral = side * 4.6; c.h = side * .45; c.v = v; let t = 0; while (!c.offRoad && !c.lost && t < 1) c.update(DT, t += DT, GAS); if (!c.offRoad) continue; offs++; const left = c.progress;
        for (const end = t + .5; t < end && c.offRoad;) { c.update(DT, t += DT, steer(0, { brake: c.v > 1 })); if (c.offRoad) expect(c.surface).toBe('table'); expect(c.wrongWay).toBe(false); }
        if (!c.lost && bends < .12) expect(ev, `${s.id} ${i}`).not.toContain('back'); const from = t; while (t < from + 42 && (c.offRoad || c.lost)) c.update(DT, t += DT, drive(c)); // now somebody drives
        expect(c.offRoad || !!c.lost, `${s.id} ${i} ${side} ${v}: on the road again`).toBe(false); if (ev.includes('respawn')) put++; else { home++; took += t - from; } expect(Math.abs(c.progress - left), 'nothing gained by it').toBeLessThan(75);
      }
      out.push(row(s.id, side < 0 ? 'left' : 'right', offs, home, put, n1(took / home))); expect(offs, s.id).toBeGreaterThan(0);
    }
    console.log(out.join('\n'));
  });
  it('keeps the shoulder clear of the rest of the road', () => {
    for (let i = 0; i < p.n; i += 4) if (!p.wall[i]) for (const side of [-1, 1]) {
      const q = p.pos[i].clone().addScaledVector(p.right[i], side * (p.halfWidth + 5));
      for (let j = 0; j < p.n; j += 2) if (Math.min(Math.abs(i - j), p.n - Math.abs(i - j)) > 30) expect(Math.hypot(q.x - p.pos[j].x, q.z - p.pos[j].z), `${i} by ${j}`).toBeGreaterThan(p.halfWidth);
    }
  });
  it('is put back on the road standing still, a little before where it left, and drives on from there', () => {
    const c = new PlayerCar(cars[1], w, true); c.progress = 50; c.v = 36; let t = 0; while (!c.offRoad && t < 3) c.update(DT, t += DT, steer(1)); for (let k = 0; k < 20; k++) c.update(DT, t += DT, GAS);
    const s = c.progress; c.respawn(); expect(c.offRoad).toBe(false); expect(s - c.progress).toBeGreaterThan(0); expect(s - c.progress).toBeLessThan(45); expect([c.v, c.h, c.lateral, c.ghost]).toEqual([0, 0, 0, 1.5]);
    const quick = (c: PlayerCar) => { let n = 0; while (c.v < 34 && n < 400) { c.update(DT, t += DT, GAS); n++; } return n * DT; }, start = new PlayerCar(cars[1], w, true); start.progress = 50; const first = quick(start), again = new PlayerCar(cars[1], w, true); again.progress = again.safe = 60; again.respawn(); const then = quick(again); console.log('0 to 34: from the line', first.toFixed(2), 'after being put back', then.toFixed(2)); expect(then).toBeLessThan(first * .75); // a mistake costs enough as it is
    const at = c.progress; for (let k = 0; k < 60; k++) c.update(DT, t += DT, noControls()); expect(c.progress).toBe(at); const was = c.pos.clone(); let jump = 0; for (let k = 0; k < 60; k++) { c.update(DT, t += DT, GAS); jump = Math.max(jump, c.pos.distanceTo(was)); was.copy(c.pos); } expect(c.v).toBeGreaterThan(20); expect(jump).toBeLessThan(.7);
  });
});

describe('racing the others', () => {
  it('keeps knocks rare, cars apart and the finish close', () => {
    const out = [row('car', 'driver', 'race s', 'place', 'bump/lap', 'overlap', 'off/lap', 'rivals ahead by, cm')], sum: Record<string, { bumps: number[]; place: number[]; longest: number }> = {};
    for (let i = 0; i < 4; i++) for (const who of ['bot', 'average', 'clumsy'] as const) for (const seed of who === 'clumsy' || who === 'average' ? Array.from({ length: 10 }, (_, i) => i + 1) : [1]) {
      const r = race(all, i, who === 'bot' ? drive : who === 'clumsy' ? clumsy(seed + i * 10) : average(seed + i * 10));
      out.push(row(cars[i].name, who, n1(r.t), r.place, n1(r.bumps / 3), r.longest.toFixed(2), n1(r.offs / 3), r.gaps.map(g => g.toFixed(0)).join(' ')));
      const a = sum[who] ??= { bumps: [], place: [], longest: 0 }; a.bumps.push(r.bumps / 3); a.place.push(r.place); a.longest = Math.max(a.longest, r.longest);
    }
    console.log(out.join('\n'));
    for (const [who, { bumps: b }] of Object.entries(sum)) { expect(b.reduce((p, q) => p + q, 0) / b.length, who).toBeLessThan(2); expect(b.filter(x => x > 3).length / b.length, `${who}: races full of knocks`).toBeLessThan(.1); } expect(Math.max(...Object.values(sum).map(a => a.longest))).toBeLessThan(.6);
    expect(sum.bot.place).toEqual([1, 1, 1, 1]); expect(new Set(sum.average.place).size).toBeGreaterThan(1); expect(Math.min(...sum.average.place)).toBeLessThan(3); // one who is halfway to a beginner gets among them; who wins how often is measured on the real courses, by balance.ts
  });
});

/** Hands that hold a line so far to the right, and look no further. */
const keep = (c: PlayerCar, lat: number) => { const q = c.world.path; return clamp((clamp((lat - c.lateral) * .07, -.35, .35) - c.h) * 2.2 + q.k[q.index(c.progress + c.v * .15)] * 12, -1, 1); };
/** A car on the road at x, z with speed v, plus everything it reports. */
function put(world: World, x: number, z: number, v: number, lateral = 0, spec = cars[1]) {
  const c = new PlayerCar(spec, world, true), ev: RaceEvent[] = []; c.progress = mark(world, x, z); c.lateral = lateral; c.v = v; c.boost = 0; c.onEvent = e => ev.push(e); let t = 1;
  const go = (secs: number, d: Controls | ((c: PlayerCar) => Controls) = GAS, each?: () => void) => { for (const end = t + secs - 1e-6; t < end;) { t += DT; c.update(DT, t, typeof d === 'function' ? d(c) : d); expect(Number.isFinite(c.pos.x + c.pos.y + c.v + c.h)).toBe(true); each?.(); } };
  return { c, ev, go };
}
const BOOST = steer(0, { boost: true }), count = (ev: RaceEvent[], e: RaceEvent) => ev.filter(x => x === e).length;

describe('boost', () => {
  it('starts with a kick and eases out', () => {
    const a = put(w, -50, 60, 36), b = put(w, -50, 60, 36); a.c.boost = 1; a.go(.25, BOOST); b.go(.25); const kick = a.c.v - b.c.v;
    a.go(.8, BOOST); const top = a.c.v; let worst = 0, last = top, slow = 0; a.go(2.4, GAS, () => { worst = Math.max(worst, (last - a.c.v) / DT); last = a.c.v; if (a.c.v > a.c.tune.top * 1.04) slow += DT; });
    console.log('kick', n1(kick), 'top', n1(top), 'hardest slow-down', n1(worst), 'afterglow s', n1(slow));
    expect(kick).toBeGreaterThan(3); expect(top).toBeGreaterThan(a.c.tune.top * 1.13); expect(worst).toBeLessThan(12); expect(slow).toBeGreaterThan(.4); expect(count(a.ev, 'boost')).toBe(1);
  });
  it('blends with pads and drift pushes instead of piling up', () => {
    const { c, go } = put(w, -50, 60, 36); c.boost = 1; let top = 0; go(1.6, BOOST, () => { c.padTime = 1; top = Math.max(top, c.v); });
    console.log('tank and pad together', n1(top)); expect(top).toBeGreaterThan(c.tune.top * c.tune.boostTop); expect(top).toBeLessThan(c.tune.top * (1 + (c.tune.boostTop - 1) * 1.45));
  });
  it('is not better tapped than held, and does not stutter when held on empty', () => {
    const far = (d: (c: PlayerCar) => Controls) => { const r = put(w, -60, 60, 36); r.c.boost = .6; let n = 0; const from = r.c.progress; r.go(3.4, c => (n++, d(c))); return { far: r.c.progress - from, left: r.c.boost, n: count(r.ev, 'boost') }; };
    let n = 0; const held = far(() => BOOST), tapped = far(() => steer(0, { boost: n++ % 12 < 3 })); console.log('held', n1(held.far), held.n, 'tapped', n1(tapped.far), tapped.n);
    expect(held.far).toBeGreaterThan(tapped.far - 1); expect(held.n).toBe(1);
  });
  it('never throws anyone off a bend by surprise', () => {
    for (const s of cars) { const c = new PlayerCar(s, w, true); c.progress = -8; const r = solo(c, c => ({ ...drive(c), boost: true })); expect(r.ev.off ?? 0, s.name).toBe(0); expect(r.ev.hit ?? 0, s.name).toBe(0); }
    for (const [x, z] of [[24, 14.5], [112, 57], [118, -24], [-112, -61], [-116, -25]]) { // boost pressed halfway into a bend, with the steering held
      const run = (boost: boolean) => { const { c, go } = put(w, x, z, 35), k = Math.sign(p.k[p.index(c.progress)]); let far = 0; c.boost = boost ? 1 : 0; go(.9, c => steer(Math.sign(p.k[p.index(c.progress)]) === k ? k * .6 : 0, { boost }), () => { far = Math.max(far, Math.abs(c.lateral)); }); return far; };
      expect(run(true) - run(false), `${x},${z}`).toBeLessThan(2);
    }
  });
});

describe('drifting', () => {
  /** Someone who can drift: holds a line a little inside the bend, looking at the road rather than the bonnet. */
  const line = keep;
  const bend = (secs: number, d: Partial<Controls> = {}) => { const r = put(w, 30, 16, 35); r.go(.12); const k = Math.sign(p.k[p.index(r.c.progress + 14)]); let seen = 0; r.go(secs, c => ({ ...steer(line(c, k * 2), { drift: true }), ...d }), () => { seen = Math.max(seen, r.c.stage); }); return { ...r, k, seen }; };
  it('earns more the longer it is held, in three stages', () => {
    const got = [.35, .8, 1.5].map(s => { const r = bend(s), before = r.c.boost; const stage = r.c.stage; r.go(.05); return { stage, fill: r.c.boost - before, ev: count(r.ev, 'drift'), push: r.c.boosting }; });
    console.log('drift', JSON.stringify(got)); expect(got[0]).toMatchObject({ stage: 0, ev: 0, push: false }); expect(got[1].stage).toBeGreaterThan(0); expect(got[2].stage).toBeGreaterThan(got[1].stage);
    expect(got[2].fill).toBeGreaterThan(got[1].fill + .05); expect(got[1]).toMatchObject({ ev: 1, push: true });
  });
  it('fills all three stages when held long enough, and leaves nothing of the slide behind', () => {
    const r = put(w, 98, 60, 33), k = Math.sign(p.k[p.index(r.c.progress + 14)]); r.go(2.2, c => steer(line(c, k * 2), { drift: true })); expect(r.c.stage).toBe(3); expect(r.c.offRoad).toBe(false); r.go(.05); expect(r.ev).toContain('drift'); expect(r.c.stage).toBe(0); r.go(.7, c => drive(c)); expect(Math.abs(r.c.h)).toBeLessThan(.2); expect(r.c.drifting).toBe(0);
  });
  it('opens the line when steered against, and ends if that is held', () => {
    const at = (s: number) => { const r = bend(.6); r.go(.25, steer(s * r.k, { drift: true })); return r.c.h * r.k; }; expect(at(.75)).toBeGreaterThan(at(-.4) + .08);
    const r = bend(.7); expect(r.c.drifting).not.toBe(0); r.go(.8, steer(-r.k, { drift: true })); expect(Math.sign(r.c.drifting || -r.k)).toBe(-r.k);
  });
  it('is worth doing: the same driver is quicker with it', () => {
    const out = cars.map(s => [false, true].map(on => { const c = new PlayerCar(s, w, true); c.progress = -8; let sum = 0; const r = solo(c, c => {
      const i = p.index(c.progress), ahead = p.k[p.index(c.progress + c.v * .25)], k = Math.abs(p.k[i]) > Math.abs(ahead) ? p.k[i] : ahead; sum += c.drifting ? DT : 0;
      return steer(line(c, clamp(k * 60, -2, 2)), { drift: on && Math.abs(k) > .025 && !p.loop[i], boost: Math.abs(k) < .015 && c.boost > (c.boosting ? .02 : .3) }); });
      if (on) console.log(s.name, 'drifts/lap', n1((r.ev.drift ?? 0) / 3), 's/lap', n1(sum / 3), 'off', r.ev.off ?? 0, 'hit', r.ev.hit ?? 0); return r.t / 3; }));
    console.log('lap without and with drift', out.map(o => o.map(x => x.toFixed(2)).join('/')).join('  ')); for (const [no, yes] of out) expect(yes).toBeLessThan(no);
  });
});

describe('turning', () => {
  const nose = (v: number, secs: number, d: Partial<Controls> = {}) => { const r = put(w, 0, 60, v, -4); let jerk = 0, last = 0, h = 0; r.go(secs, steer(1, d), () => { const rate = (r.c.h - h) / DT; jerk = Math.max(jerk, Math.abs(rate - last)); last = rate; h = r.c.h; }); return { h: r.c.h, jerk, r }; };
  it('answers fast, without a jolt, and gets heavier with speed', () => {
    const quick = nose(36, .15), full = nose(36, .5), slow = nose(17, .3), fast = nose(37, .3); console.log('nose after .15 s', quick.h.toFixed(3), 'after .5 s', full.h.toFixed(3), 'at 17 / 37:', slow.h.toFixed(3), fast.h.toFixed(3), 'jerk', full.jerk.toFixed(2));
    expect(quick.h).toBeGreaterThan(.05); expect(full.jerk).toBeLessThan(.6); expect(slow.h).toBeGreaterThan(fast.h * 1.1);
  });
  it('tightens under braking', () => {
    const a = nose(36, .4), b = nose(36, .4, brakes); expect(b.h).toBeGreaterThan(a.h * 1.08);
    const tap = put(w, 0, 60, 36); tap.go(.12, steer(0, brakes)); expect(36 - tap.c.v).toBeLessThan(4); // a tap only lifts
  });
  it('settles along the road for a moment after letting go, if it points nearly that way; turned across it, it stays so until a hand straightens it', () => { const { r } = nose(36, .12); r.go(.1); const h = r.c.h; expect(h).toBeGreaterThan(.04); r.go(.7); expect(r.c.h).toBeGreaterThan(0); expect(r.c.h).toBeLessThan(h * .5); const far = put(w, 0, 60, 12, -4); far.c.h = .7; far.go(.15, steer(1)); far.go(.1); const wide = far.c.h; expect(wide).toBeGreaterThan(.7); far.go(.5); expect(Math.abs(far.c.h - wide)).toBeLessThan(.012); r.go(.2, steer(1)); r.go(.4, c => steer(-Math.sign(c.h) * +(Math.abs(c.h) > .03))); r.go(.2); expect(Math.abs(r.c.h)).toBeLessThan(.06); });
});

describe('spills', () => {
  for (const q of all.path.patches) {
    const only = practice(true, { patches: all.path.def.patches!.filter(x => x.kind === q.kind), hops: [] }, []), { safe, drag, slip } = PATCHES[q.kind], start = (v: number) => { const r = put(only, 0, 0, v, q.d); r.c.progress = q.s - q.len / 2 - 5; return r; }, name = q.kind === 'honey' ? 'stick' : q.kind === 'crumbs' ? 'rattle' : 'slip';
    it(`${q.kind}: nothing when slow, a scare when fast, and always over in a moment`, () => {
      if (safe) { const r = start(safe - 3); r.go(1.6, c => steer(0, { gas: c.v < safe - 3 })); expect(r.c.slick).toBe(0); expect(count(r.ev, name)).toBe(0); }
      const r = start(38); let least = 99, slick = 0; r.go(1.2, c => steer(keep(c, q.d)), () => { least = Math.min(least, r.c.v); slick = Math.max(slick, r.c.slick); });
      console.log(q.kind.padEnd(7), 'slowest', n1(least), 'grip lost', slick.toFixed(2), 'at', n1(r.c.lateral)); expect(count(r.ev, name)).toBe(1); if (slip > .3) expect(slick).toBeGreaterThan(.25); if (drag > .3) expect(least).toBeLessThan(30); expect(least).toBeGreaterThan(16);
      r.go(2, c => ({ ...drive(c), boost: false })); expect(r.c.slick).toBeLessThan(.02); expect(r.c.offRoad).toBe(false); expect(r.c.v).toBeGreaterThan(24); expect(r.ev).not.toContain('respawn');
      for (const s of [-1, 1]) for (const drift of [false, true]) { // a key held down through it runs off the road, as it would anywhere; let go and drive, and all is well again
        const r = start(42); r.go(1.5, () => steer(s, { drift })); expect(count(r.ev, name)).toBeLessThan(2); r.go(12, c => drive(c)); expect(r.c.offRoad || !!r.c.lost).toBe(false); expect(r.c.v).toBeGreaterThan(20); expect(Math.abs(r.c.lateral)).toBeLessThan(only.path.widthAt(r.c.progress));
      }
    });
  }
  it('carries the car on where it was going, and lets go sooner if you steer into the slide', () => {
    const one = practice(true, { patches: [{ kind: 'butter', at: [0, 60], d: 0, w: 6, len: 12 }], hops: [] }, []);
    /** Turned across the road before the spill, and back again on it: how far it still slides that way, and how much grip it has got back. */
    const slide = (world: World, back: number) => { const r = put(world, -12, 60, 37, -4); r.c.h = .3; r.go(.25); let far = -9; r.go(.4, steer(back), () => { far = Math.max(far, r.c.lateral); }); return { far, slick: r.c.slick }; };
    const dry = slide(w, -1), wet = slide(one, -1), left = slide(one, 0); console.log('drifted to: dry', n1(dry.far), 'butter', n1(wet.far), 'left alone', n1(left.far), 'grip lost', wet.slick.toFixed(2), left.slick.toFixed(2)); expect(wet.far).toBeGreaterThan(dry.far + .4); expect(wet.far).toBeLessThan(left.far); expect(wet.slick).toBeLessThan(left.slick);
  });
});

describe('spring pads', () => {
  const fly = (world: World, x: number, z: number, v: number, d: number, how: Controls) => { const r = put(world, x, z, v, d); let up = 0, from = 0, len = 0, was = 0; r.go(2.6, how, () => { if (r.c.alt > 0 && !was) from = r.c.progress; if (!r.c.alt && was && !len) len = r.c.progress - from; up = Math.max(up, r.c.alt); was = r.c.alt; }); return { ...r, up, len }; };
  it('throws the car up and brings it down once, on the road', () => {
    const { ev, up, len, c } = fly(all, -8, 60, 37, -3.2, GAS); console.log('hop', n1(up), 'high', n1(len), 'long'); expect(ev.slice(0, 2)).toEqual(['hop', 'land']); const vy = 11.6 * 1.2; expect(up).toBeCloseTo(vy * vy / 2 / GRAVITY, 0); expect(len / 37).toBeGreaterThan(2 * vy / GRAVITY * .93); expect(len / 37).toBeLessThan(2 * vy / GRAVITY * 1.12); expect(c.awards).toBeGreaterThan(0);
  });
  it('is safe from any angle, at any speed, over the gap, before the loop and past the bends', () => {
    for (const h of all.path.hops) for (const v of [10, 24, 37, 47]) for (const d of [-1.5, 0, 1.5]) for (const how of [GAS, steer(1), steer(-1, { drift: true }), steer(1, brakes)]) {
      if (v < 20 && how.brake) continue; // stops short of it
      const c = new PlayerCar(cars[0], all, true), ev: RaceEvent[] = []; c.onEvent = e => ev.push(e); c.progress = h.s - 3; c.lateral = h.d + d; c.v = v; let t = 1, air = 0;
      for (; t < 5; t += DT) { c.update(DT, t, how); air = c.alt > 0 ? air + DT : 0; expect(air).toBeLessThan(1.6); expect(c.pos.y).toBeGreaterThan(-.3); }
      expect(ev[0] === 'pad' ? ev[1] : ev[0]).toBe('hop'); expect(ev.some(e => e === 'land' || e === 'off')).toBe(true); expect(ev).not.toContain('fall'); let up = false; for (const e of ev) { if (e === 'off' || e === 'over' || e === 'respawn') break; // thrown out over a bend it comes down beside the road
        if (e === 'hop' || e === 'jump') { expect(up).toBe(false); up = true; } if (e === 'land') { expect(up).toBe(true); up = false; } }
    }
  });
  it('sails off a drop no higher and no longer than a stone would', () => {
    const drop = practice(true, { surfaces: [{ id: 'shelf', kind: 'wood', from: [40, -16], to: [70, -16], y: 8 }], patches: [], hops: [{ at: [68, -16], d: 0, w: 2, power: 1.2 }] }, []); let up = 0, air = 0, dip = 0;
    for (const v of [24, 37, 47]) { const r = put(drop, 58, -16, v); let last = 0; r.go(3, GAS, () => { up = Math.max(up, r.c.alt); if (r.c.alt > 0) air = Math.max(air, r.c['airTime']); if (!r.c.offRoad) dip = Math.max(dip, Math.abs(r.c.alt - last)); last = r.c.alt; }); expect(count(r.ev, 'hop')).toBe(1); expect(r.ev).toContain('land'); }
    console.log('off a drop: highest', n1(up), 'in the air s', air.toFixed(2)); const vy = 11.6 * 1.2; expect(up).toBeLessThan(8 + vy * vy / 2 / GRAVITY + .1); expect(air).toBeLessThan((vy + Math.sqrt(vy * vy + 2 * GRAVITY * 8)) / GRAVITY + .02); expect(dip).toBeLessThan(1); // the road falls away at up to 35 a second, and it at 26
  });
  it('gives next to no steering in the air', () => { const at = (s: number) => { const r = put(all, 104, -66.8, 37, 0); while (!r.c.alt) r.go(DT); r.go(.55, steer(s)); return r.c.lateral; }; const d = at(1) - at(-1); expect(d).toBeGreaterThan(.4); expect(d).toBeLessThan(2); });
});

describe('weight', () => {
  type Any = PlayerCar | AiCar; const makers = { me: (world: World) => new PlayerCar(cars[0], world, true), rival: (world: World) => new AiCar(cars[0], world, .94, 0) };
  const each = (world: World, see: (make: (s: number, v: number) => Any, who: string) => void) => { for (const [who, make] of Object.entries(makers)) see((s, v) => { const c = make(world); c.progress = s; c.v = v; return c; }, who); };
  const go = (c: Any, secs: number, see: () => void, dt = DT) => { for (let t = 9; t < 9 + secs;) { t += dt; c.update(dt, t, GAS, c.progress); see(); } };
  /** The first straight with a hump on it: so high, and so long from its foot to its top. */
  const hump = (high: number, long: number) => { const q = p.def.points; return practice(false, { surfaces: [], points: [...q.slice(0, 2), [20 - long * 2, .1, 60], [20 - long, .1, 60], [20, high, 60], [20 + long, .1, 60], [20 + long * 2, .1, 60], ...q.slice(4)] }); };
  it('slows on the way up a loop, comes out about as fast as it went in, and is pressed to the road at the top', () => {
    const a = p.loop.indexOf(1), b = p.loop.lastIndexOf(1); let top = a; for (let i = a; i <= b; i++) if (p.pos[i].y > p.pos[top].y) top = i;
    each(w, (make, who) => { for (const v of [0, 26, 44]) { const c = make((a - 30) * p.ds, v), at: number[] = []; go(c, 8, () => { at[p.index(c.progress)] ||= c.v; }); const near = (i: number) => at.slice(i, i + 4).find(x => x)!, into = near(a), over = near(top), out = near(b - 1);
      console.log('loop,', who, 'from', v, 'in', n1(into), 'top', n1(over), 'out', n1(out)); expect(over).toBeLessThan(into - 7); expect(out).toBeGreaterThan(over + 8); expect(Math.abs(out - into)).toBeLessThan(9); expect(over * over * Math.abs(p.up[top].distanceTo(p.up[top + 2]) / p.ds / 2)).toBeGreaterThan(GRAVITY); } });
  });
  it('is pulled evenly by a launcher, however slowly it comes', () => {
    const { launchers, lead } = limits(w); expect(launchers.length).toBe(2);
    each(w, (make, who) => { for (const l of launchers) for (const v of [1, 15, 30]) { const c = make(l.a * p.ds - .5, v); let was = v, most = 0, least = 99; go(c, 3, () => { if (!c.flying && lead[p.index(c.progress)] && c.progress < l.b * p.ds) { most = Math.max(most, (c.v - was) / DT); if (was < l.v - 2) least = Math.min(least, (c.v - was) / DT); } was = c.v; });
      console.log('launcher,', who, 'from', v, 'pull', n1(least), 'to', n1(most)); expect(most, `${who} at ${l.a} from ${v}`).toBeLessThan(75); } });
  });
  it('feels a slope by its steepness and nothing else, up and down, whoever drives', () => {
    const hill = hump(4, 26), q = hill.path, flat = mark(hill, -58, 60); let n = 0;
    each(hill, make => { const gain = (s: number) => { const c = make(s, 30); c.update(DT, 9, GAS, s); return c.v - 30; }, level = gain(flat);
      for (let i = q.index(flat); i < q.index(mark(hill, 60, 60)); i += 3) { const y = q.tan[i].y; if (Math.abs(y) < .04) continue; n++; expect(gain(i * q.ds) - level, 'at ' + i).toBeCloseTo(-y * GRAVITY * DT, 1); } }); expect(n).toBeGreaterThan(10);
  });
  it('leaves the road over a sharp crest when it is fast, stays on it when it is slow, and makes no fuss of a small hop', () => {
    const sharp = hump(2.6, 13), from = mark(sharp, 8, 60);
    each(sharp, (make, who) => { const over = (v: number) => { const c = make(from, v), ev: RaceEvent[] = []; let air = 0; c.onEvent = e => ev.push(e); go(c, 1.2, () => { if (c.flying) air += DT; else c.v = Math.min(c.v, v); }); return { air, ev, hits: c.landings }; }, slow = over(18), fast = over(42), quick = over(34);
      console.log('crest,', who, slow.air.toFixed(2), quick.air.toFixed(2), fast.air.toFixed(2), fast.ev.join()); expect(slow.air).toBe(0); expect(fast.air).toBeGreaterThan(.25); expect(fast.hits).toBeGreaterThan(0); for (const r of [slow, quick, fast]) if (r.air < .33) expect(r.ev).not.toContain('jump'); });
  });
  it('flies the same at 30, 90 and 144 frames a second', () => {
    const j = limits(w).jumps[0]; each(w, (make, who) => { for (const v of [20, 37, 46]) { const at = [1 / 30, 1 / 90, 1 / 144].map(dt => { const c = make((j.a - 24) * p.ds, v); let down = 0; go(c, 3, () => { if (c.landings && !down) down = c.progress; }, dt); return down; }); console.log('down at,', who, v, at.map(n1).join(' ')); expect(Math.max(...at) - Math.min(...at), who + v).toBeLessThan(2); expect(Math.abs(at[1] - at[2])).toBeLessThan(.9); } });
  });
  it('is shared out in a knock: nobody gains by it, and who is hit moves away', () => {
    const s = mark(w, 60, -16); for (const swap of [false, true]) for (const [ds, dl, va, vb] of [[2.8, 0, 42, 24], [2.8, .5, 42, 24], [.4, 1.7, 36, 36]] as const) {
      const me = makers.me(w), r = makers.rival(w), [a, b] = swap ? [r, me] : [me, r]; a.progress = s; b.progress = s + ds; b.lateral = dl; a.v = va; b.v = vb; for (const c of [a, b]) c.update(1e-4, 9, noControls(), s); a.v = va; b.v = vb; a.lateral = 0; b.lateral = dl; if (!ds || dl > 1) a.slide = 8;
      const before = b.lateral; bumpCars([a, b], () => {}); const heavy = (x: number, y: number) => swap ? x + y * 6.6923 : x * 6.6923 + y; expect(heavy(a.v, b.v), 'the player weighs more, and nothing comes from nowhere').toBeLessThanOrEqual(heavy(va, vb) + .01); expect(Math.max(a.v, b.v)).toBeLessThanOrEqual(Math.max(va, vb)); if (dl > 1) expect(b.lateral).toBeGreaterThan(before); else expect(b.v).toBeGreaterThanOrEqual(swap ? vb - 1 : vb + 5); }
  });
});

describe('moving obstacles', () => {
  it('knock the car aside but never stop, trap or swallow it', () => {
    const by: Record<string, number> = {}; let hits = 0, deepest = 9, slowest = 99, longest = 0, flung = 0; const q = V(), tip = V(), r4 = V(0, 0, 0), quat = new PlayerCar(cars[0], all, true).quat;
    for (const m of all.movers) if (m.r) { moverPose(m, 0, q, quat, tip); const near = p.nearest(tip).s; for (let phase = 0; phase < 6; phase += .5) for (const d of [-3, -1, 0, 1, 3]) for (const how of [0, 1, 2]) {
      const c = new PlayerCar(cars[1], all, true); c.progress = near - 26; c.lateral = d; c.v = 36; c.boost = 1; let t = phase, back = c.progress, run = 0, gone = false; const ev: RaceEvent[] = []; c.onEvent = e => ev.push(e);
      for (const end = phase + 3.4; t < end;) { t += DT; const was = c.lateral; c.update(DT, t, how === 2 ? steer(.5 * +(t < phase + .4)) : steer(keep(c, d), { boost: how === 1 })); if (how < 2) flung = Math.max(flung, Math.abs(c.lateral - was) / DT); expect(Number.isFinite(c.pos.x)).toBe(true); if (c.offRoad) { gone = true; break; } expect(c.progress, 'never thrown back, only a little off a barrier').toBeGreaterThanOrEqual(back - .5); back = Math.max(back, c.progress); if (how < 2) slowest = Math.min(slowest, c.v); /* who does not steer may run nose first into a barrier: test/offroad */
        moverPose(m, t, r4, quat, tip); const gap = Math.hypot(tip.x - c.pos.x, tip.z - c.pos.z) - m.r; if (!c.ghost && c.pos.y < tip.y + m.h) { deepest = Math.min(deepest, gap); by[m.id] = Math.min(by[m.id] ?? 9, +gap.toFixed(2)); } run = gap < 1 ? run + DT : 0; longest = Math.max(longest, run); }
      hits += count(ev, 'hit'); expect(count(ev, 'hit'), m.id).toBeLessThan(4); if (!gone) expect(c.progress - near, m.id).toBeGreaterThan(8); else expect(how, 'who steers and does not boost stays on').toBeGreaterThan(0); expect(ev).not.toContain('respawn');
    } }
    console.log('knocks', hits, 'per mover', JSON.stringify(by), 'deepest', n1(deepest), 'slowest', n1(slowest), 'longest touch', longest.toFixed(2), 'fastest aside', n1(flung)); expect(flung).toBeLessThan(28); expect(hits).toBeGreaterThan(20); expect(slowest).toBeGreaterThan(5); expect(longest).toBeLessThan(1); expect(deepest).toBeGreaterThan(-.1);
  });
  it('are not hit twice for one that is only for show', () => { const r = put(all, -8, 60, 36); r.go(.6); expect(r.ev).not.toContain('hit'); });
});

describe('small rewards', () => {
  it('come from slipstreaming and close passes', () => {
    const front = new AiCar(cars[0], w, .9, 0), r = put(w, -60, 60, 36); front.progress = r.c.progress + 9; r.c.pack = [r.c, front]; let t = 1; r.go(1.6, GAS, () => { front.progress = r.c.progress + 9; front.lateral = r.c.lateral; front.v = 36; t += DT; });
    expect(r.c.draft).toBeGreaterThan(.8); expect(r.c.award).toBe('draft'); expect(r.c.awards).toBe(1); expect(r.c.boost).toBeGreaterThan(.1);
    const s = put(w, -60, 60, 38); front.progress = s.c.progress + 8; front.lateral = s.c.lateral + 2.6; front.v = 25; s.c.pack = [s.c, front]; s.go(1.2, GAS, () => { front.progress += 25 * DT; front.lateral = s.c.lateral + 2.6; }); expect(s.c.award).toBe('near'); expect(s.c.awards).toBe(1);
  });
});

describe('rivals', () => {
  it('stay on the road, go single file over the bridge and get through everything', () => {
    let wide = -9, crawl = 0, worst = 0, spilt = 0, knocks = 0, hops = 0;
    for (let mine = 0; mine < cars.length; mine++) {
      const me = new PlayerCar(cars[mine], all, true), rs: Racer[] = [me, ...others(mine).map((s, i) => new AiCar(s, all, SKILLS[i], LANES[i]))], P = all.path; let t = 0; rs.forEach((r, i) => { r.progress = -5 - (i ? i - 1 : 3) * SLOT; r.lateral = i % 2 ? SIDE : -SIDE; }); me.safe = me.progress;
      const slow = [0, 0, 0, 0], up = [0, 0, 0, 0];
      while (rs.some(r => !r.finish) && t < 200) {
        t += DT; const c = drive(me); for (const r of rs) r.update(DT, t, c, me.progress); bumpCars(rs, () => {});
        rs.forEach((r, i) => { if (!i) return; const a = r as AiCar; expect(Number.isFinite(a.pos.x + a.v)).toBe(true); wide = Math.max(wide, Math.abs(a.lateral) - P.widthAt(a.progress)); slow[i] = a.v < 9 && t > 3 && !a.finish ? slow[i] + DT : 0; crawl = Math.max(crawl, slow[i]); if (a.slick > .1) spilt += DT; if (a.alt > 0 && !up[i]) hops++; up[i] = a.alt; if ((a as unknown as { hitWait: number }).hitWait > .7 - DT / 2) knocks++; });
      }
      const times = rs.slice(1).map(r => r.finish); expect(Math.min(...times)).toBeGreaterThan(0); worst = Math.max(worst, Math.max(...times) - Math.min(...times));
    }
    console.log('widest past the edge', n1(wide), 'longest crawl', n1(crawl), 'finish spread', n1(worst), 'on spills s', n1(spilt), 'knocks', knocks, 'hops', hops); expect(wide).toBeLessThan(-.3); expect(crawl).toBeLessThan(1.5); expect(worst).toBeLessThan(12); expect(knocks).toBeLessThan(40);
  });
  it('get past a car parked on the bridge', () => {
    const me = new PlayerCar(cars[0], all, true), rs: Racer[] = [me, ...others(0).map((s, i) => new AiCar(s, all, SKILLS[i], LANES[i]))]; const at = mark(all, 68, 16, 3); me.progress = at; rs.slice(1).forEach((r, i) => { r.progress = at - 20 - i * 6; r.lateral = 0; r.v = 30; });
    for (let t = 5; t < 15; t += DT) { me.v = 0; for (const r of rs) r.update(DT, t, steer(0, { brake: true }), me.progress); me.progress = at; bumpCars(rs, () => {}); } for (const r of rs.slice(1)) expect(r.progress - at).toBeGreaterThan(60);
  });
  it('queue rather than sit side by side where it is narrow', () => {
    const rs: Racer[] = cars.slice(0, 4).map((s, i) => new AiCar(s, all, .93, [-3, 3, 0, 1][i])), at = mark(all, 104, 16.3, 2.2); rs.forEach((r, i) => { r.progress = at - 24 - (i >> 1) * 5; r.lateral = i % 2 ? 2 : -2; r.v = 28; }); let beside = 0;
    for (let t = 5; t < 9; t += DT) { for (const r of rs) r.update(DT, t, noControls(), rs[0].progress); bumpCars(rs, () => {}); for (let i = 0; i < 4; i++) for (let j = 0; j < i; j++) if (Math.abs(rs[i].progress - rs[j].progress) < 2.4 && all.path.widthAt(rs[i].progress) < 3.3) beside += DT; }
    console.log('side by side on the bridge', beside.toFixed(2), 's'); expect(beside).toBeLessThan(.5); for (const r of rs) expect(r.progress - at).toBeGreaterThan(55);
  });
});

describe('a crowded road', () => {
  it('never pins a car against a rolling ball, lets it through, or shoots it forward', async () => {
    const all = [(await import('../src/races/pool')).layout().world, (await import('../src/races/kitchen')).layout().world]; let through = 0, longest = 0, fastest = 0;
    for (const w of all) for (let seed = 0; seed < 16; seed++) {
      const mine = cars[seed % cars.length], { player: me, racers: rs } = makeField(mine, rivalsFor(mine, dice(seed)), w), hands = human(seed + 1, .7), held = rs.map(() => 0), on = rs.map(() => 0), was = rs.map(r => r.pos.clone()), had = rs.map(() => 0);
      for (let t = DT; !me.finish && t < 200; t += DT) {
        const c = hands(me as PlayerCar, t), v = rs.map(r => r.v); for (const r of rs) r.update(DT, t, c, me.progress); bumpCars(rs, () => {});
        rs.forEach((r, i) => { const touch = (r as unknown as { contact: number }).contact; held[i] = touch > on[i] ? held[i] + DT : touch ? held[i] : 0; on[i] = touch; longest = Math.max(longest, held[i]); if (r.ghost && !had[i] && (touch > 0 || !r.isPlayer && r.v < 8)) through++; // a player who was put back on the road is not meant
          had[i] = r.ghost; if (t > 1 && !r.ghost) fastest = Math.max(fastest, r.pos.distanceTo(was[i]) / DT - Math.max(v[i], r.v)); was[i].copy(r.pos); });
      }
    }
    console.log('let through', through, 'longest touch', longest.toFixed(2), 'faster than it drives by', n1(fastest)); expect(through).toBe(0); expect(longest).toBeLessThan(1.6); expect(fastest).toBeLessThan(28);
  });
});

describe('anything at all', () => {
  it('survives random hands, odd frame times and broken input', () => {
    for (let seed = 1; seed < 7; seed++) {
      const r = dice(seed), c = new PlayerCar(cars[seed % cars.length], all, true); let t = 0, d = noControls(), resets = 0; c.onEvent = e => { if (e === 'respawn') resets++; }; c.progress = -8;
      for (let n = 0; n < 9000; n++) { if (r() < .06) d = { steer: r() < .03 ? NaN : r() * 2.4 - 1.2, pitch: 0, gas: r() < .85, brake: r() < .15, drift: r() < .4, boost: r() < .4 }; if (r() < .0005) c.respawn(); const dt = r() < .02 ? .05 : r() < .02 ? 1e-5 : 1 / 60; t += dt; c.update(dt, t, d);
        if (!Number.isFinite(c.pos.x + c.pos.y + c.pos.z + c.v + c.h + c.lateral + c.boost + c.quat.w)) throw new Error('broken at ' + n); expect(c.boost).toBeGreaterThanOrEqual(0); expect(c.boost).toBeLessThanOrEqual(1); expect(c.v).toBeLessThan(56); }
      for (let n = 0; n < 1500; n++) c.update(DT, t += DT, drive(c)); expect(c.offRoad || !!c.lost, 'whatever was done to it, it can be driven on').toBe(false); const s = c.progress; for (let n = 0; n < 300; n++) c.update(DT, t += DT, drive(c)); expect(c.progress - s).toBeGreaterThan(100);
    }
  });
});
