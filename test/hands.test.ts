/** Cars and bikes are driven by hand: nothing moves by itself, nobody steers but the player, and the road takes nobody round: with only the gas down they leave it where it is open, or end up all but standing against a barrier where it is not. Checked on every car and bike course. `HANDS=1` prints what happened where. */
import { describe, expect, it } from 'vitest';
import type { PlayerCar } from '../src/car';
import { makeField } from '../src/field';
import { type Controls, type RaceEvent, type World, noControls } from '../src/racers';
import { RACES } from '../src/races';
import { type Spec, flies, vehiclesFor } from '../src/specs';

declare const process: { env: Record<string, string | undefined> };
const DT = 1 / 60, legs: { id: string; w: World }[] = [];
for (const r of RACES) if (!flies(r.kind)) legs.push({ id: r.id, w: (await r.load()).layout().world });
type Hands = (c: PlayerCar, t: number) => Partial<Controls>;
/** Drives for so many seconds, alone, from the grid or from `s` on the lap at speed v. */
function go(w: World, spec: Spec, secs: number, hands: Hands, s?: number, v = 0, each?: (c: PlayerCar, t: number) => boolean | void) {
  const c = makeField(spec, [], w).player as PlayerCar, ev: { e: RaceEvent; s: number; t: number }[] = []; let t = 0; if (s !== undefined) { c.progress = c.safe = s; c.lateral = 0; c.v = v; c.update(1e-5, 0, { ...noControls(), gas: true }); }
  c.onEvent = e => ev.push({ e, s: c.progress, t }); const from = c.progress; while (t < secs && !each?.(c, t)) { t += DT; c.update(DT, t, { ...noControls(), ...hands(c, t) }); if (!Number.isFinite(c.pos.x + c.v + c.progress)) throw new Error('NaN at ' + t); }
  return { c, ev, t, far: c.progress - from };
}
/** Off the road, in whichever way. */
const gone = (c: PlayerCar) => c.offRoad || c.lost > 0 || Math.abs(c.lateral) > c.world.path.widthAt(c.progress) + .2;
/** Tells whether it has been all but standing for a second with the gas down, as against a barrier. */
const stuck = () => { let still = 0; return (c: PlayerCar) => (still = Math.abs(c.v) < 5 ? still + DT : 0) > 1; };
/** The real bends of a lap: where the road turns by a radian or more in one go, tighter than a radius of 45, with no loop or jump in it or just before. Which way: 1 is right. */
function bends(w: World) {
  const p = w.path, out: { a: number; b: number; way: number; turn: number }[] = []; let i = 0;
  while (i < p.n) { const way = Math.sign(p.k[i]); let j = i, turn = 0; while (j < i + p.n && Math.abs(p.k[j % p.n]) > 1 / 45 && Math.sign(p.k[j % p.n]) === way) turn += Math.abs(p.k[j++ % p.n]) * p.ds; if (turn > 1 && ![...Array(j - i + 30).keys()].some(o => { const x = (i - 30 + o + p.n) % p.n; return p.loop[x] || p.gap[x]; })) out.push({ a: i * p.ds, b: j * p.ds, way, turn }); i = Math.max(j, i + 1); }
  return out;
}
/** How far down the road from the start it first points a radian away from where it pointed at the start: nobody gets there by going straight on. */
const firstBend = (w: World) => { const p = w.path, a = p.tan[0]; let i = 1; for (; i < p.n; i++) { const t = p.tan[i]; if (!p.loop[i] && Math.abs(Math.atan2(a.x * t.z - a.z * t.x, a.x * t.x + a.z * t.z)) > 1) break; } return i * p.ds; };

describe.each(legs)('driving $id by hand', ({ id, w }) => {
  const list = vehiclesFor(w.kind), some = [list[0], list[2], list.at(-1)!];
  it('has bends to steer round', () => { expect(bends(w).length, id).toBeGreaterThan(1); });
  it('stands still on the grid while no key is down', () => {
    for (const s of list) { const r = go(w, s, 12, () => ({})); expect(Math.abs(r.far), s.id).toBeLessThan(.5); expect(Math.abs(r.c.v), s.id).toBeLessThan(.5); expect(r.ev.map(x => x.e), s.id).toEqual([]); }
  });
  it('goes nowhere for steering, drifting or looking about without gas', () => {
    for (const s of some) for (const keys of [{ steer: 1 }, { steer: -1 }, { steer: 1, drift: true }]) { const r = go(w, s, 8, () => keys); expect(Math.abs(r.far), s.id).toBeLessThan(1); expect(Math.abs(r.c.v), s.id).toBeLessThan(.6); expect(gone(r.c)).toBe(false); }
  });
  it('rolls out and stops once the gas is let go', () => {
    const p = w.path, straight = [...Array(p.n).keys()].reduce((a, i) => { let j = 0; while (j < 160 && Math.abs(p.k[(i + j) % p.n]) < .008 && !p.loop[(i + j) % p.n] && !p.gap[(i + j) % p.n] && Math.abs(p.tan[(i + j) % p.n].y) < .03) j++; return j > a.n ? { i, n: j } : a; }, { i: 0, n: 0 });
    for (const s of some) { let v2 = 0; const r = go(w, s, 9, () => ({}), straight.i * p.ds, 20, (c, t) => { if (t < .5) v2 = c.v; return c.v < .3; }); if (process.env.HANDS) console.log(id, s.id, 'rolls out from 20 in', r.t.toFixed(1), 's'); expect(v2).toBeLessThan(20); expect(r.t, s.id).toBeLessThan(6); }
  });
  // Four minutes, longer than any race: being put back must not carry anybody round either.
  it('gets no further than the first real bend with nothing but gas: off the road or stuck at a barrier, and never round a lap', () => {
    const by = firstBend(w); let farthest = 0;
    for (const s of some) {
      let first = NaN, how = ''; const held = stuck(), r = go(w, s, 240, () => ({ gas: true }), undefined, 0, (c, t) => { if (first === first) return; if (gone(c)) { first = c.progress; how = 'off'; } else if (t > 4 && held(c)) { first = c.progress; how = 'against the barrier'; } }); farthest = Math.max(farthest, r.far);
      if (process.env.HANDS) console.log(id, s.id, `gas only: ${how} at ${first.toFixed(0)}, first bend done by ${by.toFixed(0)}; after 240 s ${r.far.toFixed(0)} of ${w.path.length.toFixed(0)}, put back ${r.ev.filter(x => x.e === 'respawn').length} times`);
      expect(first, `${s.id}: where it first left the road or stopped`).toBeLessThan(by + 12); expect(r.c.lap, s.id).toBe(0);
    }
  });
  it('does not get through any real bend that is not steered, or steered the wrong way', () => {
    const kept: string[] = []; for (const b of bends(w)) for (const [how, steer] of [['no hands', 0], ['wrong way', -b.way]] as const) for (const v of [20, 34]) {
      const held = stuck(), r = go(w, list[0], 12, () => ({ gas: true, steer }), b.a - 6, v, c => gone(c) || held(c) || c.progress > b.b + 8); if (r.c.progress > b.b + 8 && !gone(r.c)) kept.push(`${how} at ${v}: round the bend at ${b.a.toFixed(0)} (${(b.turn * 57.3).toFixed(0)} degrees)`);
    }
    expect(kept).toEqual([]);
  });
});
