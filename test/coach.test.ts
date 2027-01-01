import { describe, expect, it } from 'vitest';
import type { Corner } from '../src/ui/corners';
import type { Kind } from '../src/specs';
import { type Memory, Lessons, type Sight } from '../src/ui/lessons';

const bend = { from: 100, to: 130, dir: 1, grade: 3, angle: 90 } as Corner;
const HANDS = { steer: 0, pitch: 0, gas: true, drift: false, boost: false, brake: false, reset: false };
const ROAD: Sight = { count: 0, time: 10, finish: false, ask: HANDS, v: 30, steer: 0, drifting: 0, stage: 0, boost: 0, boosting: false, offRoad: false, lost: false, wrongWay: false, progress: 0, ghost: 0, wide: false, dist: Infinity, gate: 0, missed: 0, ring: Infinity, rise: 0, off: 0, lined: false, droop: 0, jump: Infinity, air: 0, thumbs: false };

/** Somebody who has never played: everybody else in these tests knows the gas. */
const NOBODY: Memory['done'] = [];
/** A race in which the player drives on at 30 m/s with the gas down unless told otherwise. */
function race(kind: Kind, known: Partial<Memory> = {}) {
  const memory: Memory = { again: [], shown: {}, ...known, done: ['gas', ...known.done ?? []] }; if (known.done === NOBODY) memory.done = []; let saved = 0, at = 0; const l = new Lessons(kind, memory, () => { saved++; });
  return { memory, get saved() { return saved; }, get now() { return l.now; }, run(seconds: number, s: Partial<Omit<Sight, 'ask'>> & { ask?: Partial<Sight['ask']> } = {}) { const seen: string[] = []; for (let t = 0; t < seconds - 1e-6; t += .05) { at += (s.v ?? 30) * .05; const n = l.tick(.05, { ...ROAD, progress: at, ...s, ask: { ...HANDS, ...s.ask } }); if (n && seen.at(-1) !== n.id) seen.push(n.id); } return seen; } };
}

describe('coach', () => {
  const parked = { v: 0, progress: -8, ask: { gas: false } };
  it('shows the gas in the countdown until the car has gone, then steering, one straight after the other', () => {
    const r = race('car', { done: NOBODY }); expect(r.run(1, { count: 2, time: 0, ...parked })).toEqual(['gas']); r.run(1, { count: 1, time: 0, ...parked, ask: { gas: true } }); expect(r.memory.done).toEqual([]); // nothing goes yet
    r.run(.2, { ...parked, time: .3, ask: { gas: true } }); r.run(.4, { time: .5, v: 6 }); expect(r.now).toMatchObject({ id: 'gas', good: true }); expect(r.memory.done).toEqual(['gas']);
    expect(r.run(1.6, { time: 2, v: 15 })).toEqual(['gas', 'steer']); r.run(.6, { time: 3, steer: .6, ask: { steer: 1 } }); expect(r.now?.good).toBe(true); expect(r.memory.done).toEqual(['gas', 'steer']);
  });
  it('leaves it up for as long as somebody new stands there, and never lets it run out', () => { const r = race('bike', { done: NOBODY }); r.run(3, { count: 2, time: 0, ...parked }); expect(r.run(40, parked)).toEqual(['gas']); expect(r.now?.id).toBe('gas'); expect(r.memory.shown.gas).toBeUndefined(); });
  it('tells players from before there was a gas about it, and nobody who knows it', () => {
    const old = race('car'); old.memory.done = ['steer', 'brake' as 'steer', 'drift', 'boost']; expect(old.run(1, { count: 2, time: 0, ...parked })).toEqual(['gas']);
    expect(race('car').run(2, { count: 2, time: 0, ...parked })).toEqual([]); expect(race('plane', { done: ['fly'] }).run(2, { count: 2, time: 0, ask: { gas: false } })).toEqual([]);
  });
  it('comes back to it when a car that knows better is left standing, but only a few times', () => {
    const r = race('car', { done: ['steer'] }); expect(r.run(1.5, { ...parked, time: 1 })).toEqual([]); expect(r.run(1, parked)).toEqual(['gas']); r.run(.5, { v: 2, progress: -7 }); r.run(.5, { v: 8 }); expect(r.now?.good).toBe(true);
    let n = 0; for (let i = 0; i < 6; i++) { if (r.run(8, { ...parked, progress: 300 }).includes('gas')) n++; r.run(3); } expect(n).toBe(2);
  });
  it('does not call a car stuck that is only standing, and keeps quiet while one is put back', () => {
    const r = race('car', { done: ['steer', 'ease', 'drift', 'boost'] }); expect(r.run(12, { ...parked, progress: 300 })).not.toContain('reset'); expect(race('car', { done: NOBODY }).run(5, { lost: true, v: 0 })).toEqual([]);
  });
  it('teaches steering only on the move, and not to somebody who does it already', () => {
    expect(race('car').run(2, { count: 2, time: 0, ...parked })).toEqual([]); expect(race('car', { done: ['steer'] }).run(2, { time: 1 })).toEqual([]);
    const r = race('car'); r.run(.6, { v: 7, steer: .6, ask: { steer: 1 } }); expect(r.memory.done).toContain('steer'); expect(r.run(2)).toEqual([]);
  });
  it('takes a drift step by step, and praises only one that ends in a boost', () => {
    const r = race('car', { done: ['steer'] }), hold = { ask: { steer: 1, drift: true }, steer: .8, drifting: 1, here: bend }; r.run(.1, { next: bend, dist: 35 }); expect(r.now).toMatchObject({ id: 'drift', dir: 1, step: 'start' });
    r.run(.4, hold); expect(r.now?.step).toBe('hold'); r.run(.2, { here: bend }); expect(r.now).toMatchObject({ step: 'early', good: false });
    r.run(.8, { ...hold, stage: 1 }); expect(r.now?.step).toBe('go'); r.run(.05, { here: bend, drifting: .6, boosting: true }); expect(r.now?.good).toBe(true); expect(r.memory.done).toContain('drift');
  });
  it('lets a helicopter hang still for a while before it calls that stuck, and a car not', () => {
    const known = { done: ['steer', 'lift', 'rings', 'line', 'bend', 'climb', 'hover', 'boost', 'turn'] as Memory['done'] }, still = { v: 0, progress: 50 };
    expect(race('copter', known).run(4, still)).toEqual([]); expect(race('copter', known).run(7, still)).toEqual(['reset']); expect(race('car', known).run(4, still)).toEqual(['reset']);
  });
  it('waits for a straight before offering the boost, and makes way for a bend', () => {
    const r = race('car', { done: ['steer'] }); expect(r.run(1, { boost: .8, next: { ...bend, grade: 5 }, dist: 30 })).toEqual([]); expect(r.run(1, { boost: .8 })).toEqual(['boost']);
    r.run(.1, { boost: .8, next: bend, dist: 36 }); expect(r.now?.id).toBe('drift');
  });
  it('gives up after a few offers in vain, and never talks over the finish', () => {
    const r = race('car', { done: ['steer', 'drift'] }); let n = 0; for (let i = 0; i < 6; i++) if (r.run(12, { boost: .8 }).length) n++; expect(n).toBeLessThanOrEqual(3); expect(r.memory.shown.boost).toBe(3);
    expect(race('car').run(2, { finish: true, boost: 1 })).toEqual([]);
  });
  it('tells of the power-up button the first time there is something to use it for, and never again once it was pressed', () => {
    for (const kind of ['car', 'bike', 'plane', 'copter', 'paper'] as const) {
      const r = race(kind, { done: ['steer', 'fly', 'lift'] }); expect(r.run(4)).not.toContain('power'); expect(r.run(1.5, { power: true })).toContain('power'); expect(r.now?.id, kind).toBe('power');
      r.run(.05, { power: false, ask: { use: true } }); expect(r.now?.good, kind).toBe(true); expect(r.memory.done).toContain('power'); r.run(2); expect(r.run(12, { power: true })).not.toContain('power');
    }
    const lost = race('car', { done: ['steer'] }); lost.run(1.5, { power: true }); lost.run(1.5, { power: false }); expect(lost.now?.id).not.toBe('power'); expect(lost.memory.done).not.toContain('power'); // it went without the button
    expect(race('car', { done: ['steer'] }).run(3, { power: true, count: 2, time: 0 })).toEqual([]);
  });
  it('reminds once of a full tank that is not being used', () => {
    const r = race('car', { done: ['steer', 'boost', 'drift'] }); expect(r.run(11, { boost: 1 })).toEqual([]); expect(r.run(3, { boost: 1 })).toEqual(['boost']); r.run(20, { boost: 1 }); expect(r.memory.again).toEqual(['boost']); expect(r.run(30, { boost: 1 })).toEqual([]);
  });
  it('speaks of letting go before a sharp bend to somebody who ran wide in one, and takes the brake for it too', () => {
    const near = { next: bend, dist: 40 }, wide = () => { const r = race('car', { done: ['steer', 'drift', 'boost'] }); expect(r.run(1, near)).toEqual([]); r.run(.3, { here: { ...bend }, wide: true }); r.run(.5); expect(r.run(.5, near)).toEqual(['ease']); return r; };
    for (const ask of [{ gas: false }, { brake: true }]) { const r = wide(); let v = 30; for (let i = 0; i < 6; i++) r.run(.05, { ...near, v: v -= 1, ask }); expect(r.now?.good).toBe(true); expect(r.memory.done).toContain('ease'); }
    const gentle = race('car', { done: ['steer', 'drift', 'boost'] }); gentle.run(.3, { here: { ...bend }, wide: true }); gentle.run(.5); expect(gentle.run(1, { next: { ...bend, grade: 5 }, dist: 40 })).toEqual([]);
  });
  it('puts being stuck before everything, unless the button on screen says so itself', () => {
    const r = race('car', { done: ['steer'] }); r.run(1, { boost: .8 }); r.run(2, { boost: .8, wrongWay: true }); r.run(1.5, { boost: .8, wrongWay: true }); expect(r.now?.id).toBe('reset'); r.run(.05, { wrongWay: true, ask: { reset: true } }); expect(r.now?.good).toBe(true);
    expect(race('car', { done: ['steer'] }).run(5, { wrongWay: true, thumbs: true })).toEqual([]); expect(race('car', { done: ['steer'] }).run(5, { offRoad: true })).toEqual([]); // beside the road the screen says it
  });
  it('teaches planes both pairs of keys, then rings, and paper planes the way out of a stall', () => {
    const r = race('plane'); expect(r.run(1, { count: 2, time: 0 })).toEqual(['fly']); r.run(.6, { time: 1, steer: .6, ask: { steer: 1 } }); expect(r.now?.parts).toEqual({ steer: true, climb: false }); r.run(.5, { time: 1, ask: { pitch: 1 } }); expect(r.now?.good).toBe(true);
    r.run(3, { ring: Infinity }); expect(r.run(1, { ring: 40 })).toEqual(['rings']); r.run(.05, { gate: 1, ring: 40 }); r.run(.05, { gate: 2, ring: 40 }); expect(r.now?.good).toBe(true);
    const p = race('paper', { done: ['fly', 'rings'] }); expect(p.run(.2, { droop: .4 })).toEqual(['stall']); p.run(.5, { droop: .3, ask: { pitch: -1 } }); expect(p.memory.done).toContain('stall');
  });
  it('teaches small taps to line up and holding on to turn, and the tight turn only after both', () => {
    const r = race('plane', { done: ['fly', 'rings'] }); expect(r.run(.5, { ring: 60, off: .2 })).toEqual(['line']); expect(r.now?.dir).toBe(1);
    r.run(.15, { ring: 50, off: .15, ask: { steer: 1 } }); r.run(.1, { ring: 48, off: .1 }); expect(r.now?.good).toBe(false); r.run(.1, { ring: 46, off: .05, lined: true }); expect(r.now?.good).toBe(true); expect(r.memory.done).toContain('line');
    r.run(3); expect(r.run(.3, { gate: 1, ring: 90, off: -1 })).toEqual(['bend']); expect(r.now?.dir).toBe(-1); r.run(.6, { gate: 1, ring: 80, off: -.6, ask: { steer: -1 } }); r.run(.1, { gate: 1, ring: 70, off: -.1, ask: { steer: -1 } }); expect(r.now?.good).toBe(true);
    r.run(3, { gate: 1 }); expect(r.run(.3, { gate: 2, ring: 90, off: 1 })).toEqual(['turn']); expect(race('plane', { done: ['fly', 'rings', 'line'] }).run(1, { ring: 90, off: 1 })).toEqual(['bend']);
  });
  it('says nothing about lining up to somebody who already is, or to a car', () => { const near = { ring: 60, off: .1 }; expect(race('plane', { done: ['fly', 'rings'] }).run(1, { ...near, lined: true })).toEqual([]); expect(race('car', { done: ['steer'] }).run(1, near)).toEqual([]); });
  it('shows the way up or down to a ring that is higher or lower, on a phone too', () => {
    const high = { ring: 40, rise: 9 }; for (const thumbs of [false, true]) { expect(race('plane', { done: ['fly', 'rings'] }).run(1, { ...high, thumbs })).toEqual(['climb']); expect(race('plane', { done: ['fly', 'rings'] }).run(1, { ring: 40, rise: 1, thumbs })).toEqual([]); }
  });
  it('tells a bike to land straight, just before a jump, and praises only a landing that gave a push', () => {
    const r = race('bike', { done: ['steer', 'drift', 'boost'] }); expect(r.run(1, { jump: 3 })).toEqual([]); expect(r.run(.5, { jump: 1.4 })).toEqual(['land']);
    r.run(.6, { jump: 0, air: .6 }); r.run(.5); expect(r.now?.good).not.toBe(true); expect(r.memory.done).not.toContain('land');
    r.run(3); r.run(.5, { jump: 1.4 }); r.run(.6, { jump: 0, air: .6 }); r.run(.05); r.run(.05, { boosting: true }); expect(r.now?.good).toBe(true); expect(r.memory.done).toContain('land');
    expect(race('bike', { done: ['steer', 'drift', 'boost', 'land'] }).run(1, { jump: 1.4 })).toEqual([]); expect(race('car', { done: ['steer'] }).run(1, { jump: 1.4 })).toEqual([]);
  });
  it('does not take a held boost in the air for a good landing', () => { const r = race('bike', { done: ['steer', 'drift', 'boost'] }); r.run(.6, { air: .6, boosting: true, ask: { boost: true } }); r.run(.3, { boosting: true, ask: { boost: true } }); expect(r.memory.done).not.toContain('land'); });
  it('teaches up and down in a helicopter even to somebody who can fly a plane', () => {
    const r = race('copter', { done: ['fly', 'climb', 'rings', 'line', 'bend'] }); expect(r.run(1, { count: 2, time: 0 })).toEqual(['lift']); r.run(.6, { time: 1, steer: .6, ask: { steer: 1 } }); expect(r.now?.parts).toEqual({ steer: true, climb: false }); r.run(.5, { time: 1, ask: { pitch: 1 } }); expect(r.now?.good).toBe(true); expect(r.memory.done).toContain('lift');
  });
  it('speaks of hovering when flying on would only lead past the ring', () => {
    const known = () => ({ done: ['lift', 'rings', 'line', 'bend', 'climb', 'turn'] as Memory['done'] }); expect(race('copter', known()).run(1, { ring: 40, off: .5 })).toEqual([]);
    for (const past of [{ ring: 30, off: 1.2, missed: 1 }, { ring: 10, rise: 12 }]) { const r = race('copter', known()); expect(r.run(.3, past)).toEqual(['hover']); let v = 30; for (let i = 0; i < 12; i++) r.run(.05, { ...past, v: v -= 2, ask: { brake: true } }); expect(r.now?.good).toBe(true); expect(r.memory.done).toContain('hover'); }
    expect(race('plane', { done: ['fly', 'rings', 'line', 'bend', 'climb', 'turn'] }).run(1, { ring: 10, rise: 12 })).toEqual([]);
  });
});
