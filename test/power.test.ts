import * as THREE from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GALE, GLUE, POWERS, Pocket, type PowerId, RAM, SPUR, SUITS, TURBO, suited } from '../src/power';
import type { Locks } from '../src/purse';
import { type Racer, SPUR_FADE, SPUR_FULL } from '../src/racers';
import { makeField } from '../src/field';
import { layout } from '../src/races/dining';
import { type Kind, SPECS } from '../src/specs';

const WORLD = layout().world;
const KINDS: Kind[] = ['car', 'bike', 'plane', 'copter', 'paper'];
/** As much of a racer as the rules ask for. */
function rival(at: number, kind: Kind = 'car') { const r = { pos: new THREE.Vector3(at, 0, 0), reached: at, finish: 0, rush: 0, ram: 0, spur: 0, keen: 1, world: { kind }, woe: undefined as object | undefined, hits: [] as string[], deaf: false, struck(k: string) { if (this.deaf || this.woe) return false; this.woe = { kind: k, t: 0, side: 1 }; this.hits.push(k); return true; } }; return r; }
type Fake = ReturnType<typeof rival>;
const pocket = (me: Fake, others: Fake[], slot?: PowerId) => new Pocket(me as unknown as Racer, [me, ...others] as unknown as Racer[], slot);

describe('the slot', () => {
  it('has three that suit every vehicle, with a name, a price and a line about each', () => {
    for (const k of KINDS) { expect(new Set(SUITS[k]).size, k).toBe(3); expect(SUITS[k].includes('ram')).toBe(['car', 'bike', 'plane'].includes(k)); expect(SUITS[k].includes('gale')).toBe(['copter', 'paper'].includes(k)); }
    for (const [id, p] of Object.entries(POWERS)) { expect(p.id).toBe(id); expect(Number.isInteger(p.price) && p.price > 0).toBe(true); expect(p.does.length).toBeLessThan(28); }
  });
  it('holds one, and leaves a second one on the course', () => { const p = pocket(rival(0), []); expect(p.take('glue')).toBe(true); expect(p.take('turbo')).toBe(false); expect(p.slot).toBe('glue'); });
  it('changes ram and gale into each other with the vehicle, and nothing else', () => {
    for (const k of KINDS) for (const id of Object.keys(POWERS) as PowerId[]) { const s = suited(id, k); expect(SUITS[k]).toContain(s); if (SUITS[k].includes(id)) expect(s).toBe(id); }
    expect(pocket(rival(0, 'copter'), [], 'ram').slot).toBe('gale'); expect(pocket(rival(0, 'plane'), [], 'glue').slot).toBe('glue'); expect(pocket(rival(0), []).slot).toBeUndefined();
  });
  it('does nothing when it is empty, or after the flag', () => { const me = rival(0), p = pocket(me, []); expect(p.use()).toEqual([]); p.take('turbo'); me.finish = 60; expect(p.use()).toEqual([]); expect(p.slot).toBe('turbo'); expect(me.rush).toBe(0); });
});

describe('what they do', () => {
  it('turbo and ram work at once and are gone', () => { const me = rival(0), p = pocket(me, [], 'turbo'); expect(p.use()).toEqual([{ what: 'use', id: 'turbo' }]); expect(me.rush).toBe(TURBO); expect(p.slot).toBeUndefined(); expect(p.use()).toEqual([]); p.take('ram'); p.use(); expect(me.ram).toBe(RAM); });
  it('glue goes for the nearest ahead, and for the nearest behind only if nobody is', () => {
    const me = rival(200), far = rival(260), near = rival(230), back = rival(195), p = pocket(me, [far, near, back], 'glue'); expect(p.aim()).toBe(near); near.woe = {}; expect(p.aim()).toBe(far); far.finish = 1; expect(p.aim()).toBe(back); back.reached = 200 - GLUE.behind - 1; expect(p.aim()).toBeUndefined();
  });
  it('glue takes a moment to get there and hits once', () => {
    const me = rival(0), on = rival(60), p = pocket(me, [on], 'glue'); expect(p.use()).toEqual([{ what: 'use', id: 'glue' }]); expect(on.hits).toEqual([]); let t = 0; const hits = []; for (let i = 0; i < 200; i++) { const l = p.tick(1 / 60); if (l.length && !t) t = i / 60; hits.push(...l); }
    expect(hits).toEqual([{ what: 'hit', id: 'glue', on }]); expect(on.hits).toEqual(['glue']); expect(t).toBeGreaterThan(.4); expect(t).toBeLessThan(.9);
  });
  it('glue and a gale with nobody in reach stay in the slot', () => { for (const id of ['glue', 'gale'] as const) { const p = pocket(rival(0, 'copter'), [rival(500, 'copter')], id); expect(p.use()).toEqual([{ what: 'none', id }]); expect(p.slot).toBe(id); } });
  it('a second glue waits until the first has landed', () => { const p = pocket(rival(0), [rival(50), rival(70)], 'glue'); p.use(); p.take('glue'); expect(p.use()).toEqual([{ what: 'none', id: 'glue' }]); expect(p.slot).toBe('glue'); });
  /** Until nothing is in the air any more. */
  const land = (p: Pocket) => { const l = []; for (let i = 0; i < 400 && p.shot; i++) l.push(...p.tick(1 / 60)); expect(p.shot).toBeUndefined(); return l; };
  it('glue whose rival is knocked or home when it lands goes on to the next in reach', () => {
    for (const why of ['woe', 'finish'] as const) { const on = rival(20), next = rival(60), p = pocket(rival(0), [on, next], 'glue'); p.use(); expect(p.shot!.to).toBe(on); if (why === 'woe') on.woe = {}; else { on.finish = 9; on.deaf = true; } expect(land(p)).toEqual([{ what: 'hit', id: 'glue', on: next }]); expect(on.hits).toEqual([]); expect(next.hits).toEqual(['glue']); expect(p.slot).toBeUndefined(); expect(next.spur).toBeCloseTo(SPUR.car, 5); }
  });
  it('or back into the slot when there is nobody else, and then nothing was used', () => {
    const on = rival(20), far = rival(500), p = pocket(rival(0), [on, far], 'glue'); p.use(); on.woe = {}; expect(land(p)).toEqual([]); expect(p.slot).toBe('glue'); expect(on.spur).toBeCloseTo(0, 9); expect(far.spur).toBeCloseTo(0, 9);
  });
  it('and if the slot is taken by then, it follows when that is used', () => {
    const on = rival(20), p = pocket(rival(0), [on], 'glue'); p.use(); p.take('turbo'); on.woe = {}; land(p); expect(p.slot).toBe('turbo'); p.use(); expect(p.slot).toBe('glue'); on.woe = undefined; p.use(); expect(p.slot).toBeUndefined(); expect(land(p)).toHaveLength(1);
  });
  it('a new leg keeps the slot, and what is left of a turbo and a ram', () => {
    const me = rival(0), old = pocket(me, []); me.rush = 1.2; me.ram = 3; old.take('glue'); const now = rival(0, 'plane'), p = pocket(now, []); p.carry(old); expect([now.rush, now.ram, p.slot]).toEqual([1.2, 3, 'glue']);
    const none = rival(0, 'plane'), q = pocket(none, []); q.carry(pocket(rival(0), [])); expect([none.rush, none.ram, q.slot]).toEqual([0, 0, undefined]);
  });
  it('glue in the air at the change is handed back, behind what is in the slot', () => {
    for (const full of [false, true]) { const old = pocket(rival(0), [rival(50)], 'glue'); old.use(); if (full) old.take('ram'); const p = pocket(rival(0, 'plane'), []); p.carry(old); expect(p.shot).toBeUndefined(); if (full) { expect(p.slot).toBe('ram'); p.use(); } expect(p.slot).toBe('glue'); }
  });
  it('a ram that the next vehicle cannot use is handed back as a gale', () => { const me = rival(0), old = pocket(me, []); me.ram = 3; const now = rival(0, 'paper'), p = pocket(now, []); p.carry(old); expect(now.ram).toBe(0); expect(p.slot).toBe('gale'); });
  it('a gale takes everybody near, and nobody else', () => {
    const me = rival(0, 'paper'), a = rival(GALE - 1, 'paper'), b = rival(-8, 'paper'), c = rival(GALE + 1, 'paper'), home = rival(3, 'paper'); home.finish = 1; const l = pocket(me, [a, b, c, home], 'gale').use();
    expect(l.map(x => [x.what, x.on])).toEqual([['use', undefined], ['hit', a], ['hit', b]]); expect([me, c, home].flatMap(x => x.hits)).toEqual([]);
  });
});

describe('the answer of the rivals', () => {
  it('comes with every one that is used, and only then', () => {
    for (const k of KINDS) { const me = rival(0, k), on = rival(20, k), p = pocket(me, [on]); expect(SPUR[k]).toBeGreaterThan(0); expect(p.take('turbo')).toBe(true); expect(on.spur).toBe(0); p.use(); expect(on.spur).toBeCloseTo(SPUR[k]); p.use(); expect(on.spur).toBeCloseTo(SPUR[k]); p.take(SUITS[k][2]); p.use(); expect(on.spur).toBeCloseTo(SPUR[k] * 2, 5); expect(me.spur).toBe(0); }
    const far = rival(500, 'copter'), p = pocket(rival(0, 'copter'), [far], 'gale'); p.use(); expect(far.spur).toBe(0);
    const mild = rival(20), q = pocket(rival(0), [mild], 'turbo'); mild.keen = 0; q.use(); expect(mild.spur, 'the first house').toBeCloseTo(SPUR.car / 3, 5);
  });
  it('is for those behind, not for one who is ahead', () => { const { racers: [, r] } = makeField(SPECS[0], [SPECS[1]], WORLD); r.spur = .1; for (const [at, want] of [[-300, .1], [SPUR_FULL, .1], [SPUR_FULL + SPUR_FADE / 2, .05], [SPUR_FULL + SPUR_FADE, 0], [10, 0], [900, 0]]) { r.progress = 1000 + at; expect(r.spurred(1000), String(at)).toBeCloseTo(want); } });
});

describe('taking one along', () => {
  let keep: Map<string, string>;
  const visit = async (stars: number) => { keep = new Map([['purse', String(stars)]]); vi.resetModules(); vi.stubGlobal('localStorage', { getItem: (k: string) => keep.get(k) ?? null, setItem: (k: string, v: string) => { keep.set(k, v); } }); const m = await import('../src/purse'); return { ...m, packed: new m.Packed() }; };
  beforeEach(() => { vi.unstubAllGlobals(); });
  it('costs nothing until the race starts, and then once, however often that race is started again', async () => {
    const { packed, purse } = await visit(20); expect(packed.toggle('glue')).toBe('in'); expect(purse()).toBe(20); for (let i = 0; i < 4; i++) { expect(packed.start()).toBe('glue'); expect(purse()).toBe(20 - POWERS.glue.price); }
  });
  it('goes in and out with a tap, one at a time', async () => { const { packed, purse } = await visit(20); packed.toggle('glue'); expect(packed.toggle('ram')).toBe('in'); expect(packed.id).toBe('ram'); expect(packed.toggle('ram')).toBe('out'); expect(packed.start()).toBeUndefined(); expect(purse()).toBe(20); });
  it('is gone once it has been used: the next race starts without and costs nothing', async () => { const { packed, purse } = await visit(20); packed.toggle('turbo'); packed.start(); packed.used(); expect(packed.start()).toBeUndefined(); packed.leave(); expect(purse()).toBe(20 - POWERS.turbo.price); });
  it('gives the stars back, once, to whoever leaves the race without having used it', async () => { const { packed, purse } = await visit(20); packed.toggle('turbo'); packed.start(); packed.leave(); expect(purse()).toBe(20); packed.leave(); expect(purse()).toBe(20); expect(packed.id).toBeUndefined(); packed.toggle('ram'); packed.leave(); expect(purse()).toBe(20); });
  it('is not sold on credit, not even if the stars went elsewhere in the meantime', async () => {
    const { packed, purse, spend } = await visit(5); expect(packed.toggle('ram')).toBe('short'); expect(packed.id).toBeUndefined(); expect(packed.toggle('glue')).toBe('in'); expect(packed.toggle('ram')).toBe('short'); expect(packed.id).toBe('glue'); spend(3); expect(packed.start()).toBeUndefined(); expect(purse()).toBe(2); packed.leave(); expect(purse()).toBe(2);
    const b = await visit(6); b.packed.toggle('ram'); b.spend(1); b.packed.check(); expect(b.packed.id).toBeUndefined();
  });
  it('never makes or loses a star it should not, whatever is pressed in whatever order', async () => {
    const { packed, purse } = await visit(23); let spent = 0, seed = 7; const dice = (n: number) => { seed = seed * 48271 % 2147483647; return seed % n; }, ids = Object.keys(POWERS) as PowerId[];
    for (let i = 0; i < 4000; i++) { const id = packed.id; switch (dice(5)) { case 0: packed.toggle(ids[dice(4)]); break; case 1: packed.start(); break; case 2: { const paid = packed.start(); if (paid) spent += POWERS[paid].price; packed.used(); break; } case 3: packed.leave(); break; default: packed.check(); } expect(purse(), `${i} ${id}`).toBeGreaterThanOrEqual(0); if (!packed.id) expect(purse()).toBe(23 - spent); }
    expect(spent).toBeGreaterThan(0);
  });
});

describe('a page closed in the middle of a race', () => {
  /** The browser's locks: each belongs to a page and is let go when that page closes. */
  class Browser { held = new Map<string, object>(); page(): Locks & { close(): void } { const own: object = {}, { held } = this; return { async request(name, o, f) { if (held.has(name)) { if (o.ifAvailable) return f(null); throw new Error('waits for ever'); } held.set(name, own); try { return await f({ name }); } finally { if (held.get(name) === own) held.delete(name); } }, close() { for (const [k, v] of held) if (v === own) held.delete(k); } }; } }
  const visit = async (stars: number, keep = new Map([['purse', String(stars)]])) => {
    vi.resetModules(); vi.unstubAllGlobals(); vi.stubGlobal('localStorage', { getItem: (k: string) => keep.get(k) ?? null, setItem: (k: string, v: string) => { keep.set(k, v); } }); const m = await import('../src/purse'), b = new Browser();
    return { ...m, keep, open() { const l = b.page(), packed = new m.Packed(l); return { packed, close: () => l.close() }; } };
  };
  it('gives the stars back on the next visit, and only once', async () => {
    const g = await visit(20), a = g.open(); a.packed.toggle('glue'); a.packed.start(); a.packed.start(); expect(g.purse()).toBe(15); a.close();
    for (let i = 0; i < 3; i++) { const b = g.open(); await b.packed.settle(); expect(g.purse()).toBe(20); expect(b.packed.start()).toBeUndefined(); b.close(); }
  });
  it('gives nothing back for one that was used, unpacked, never paid or already given back', async () => {
    const g = await visit(20), a = g.open(); a.packed.toggle('glue'); a.packed.start(); a.packed.used(); a.packed.toggle('ram'); a.packed.start(); a.packed.leave(); a.packed.toggle('turbo'); a.close(); const b = g.open(); await b.packed.settle(); expect(g.purse()).toBe(15);
  });
  it('leaves a race in another tab alone, and settles it once that tab is closed', async () => {
    const g = await visit(20), a = g.open(); a.packed.toggle('glue'); a.packed.start(); const b = g.open(); await b.packed.settle(); expect(g.purse()).toBe(15); b.packed.toggle('ram'); b.packed.start(); expect(g.purse()).toBe(9);
    a.close(); const c = g.open(); await c.packed.settle(); expect(g.purse()).toBe(14); b.packed.used(); b.close(); await g.open().packed.settle(); expect(g.purse()).toBe(14);
  });
  it('gives back once to two tabs opened at the same moment', async () => { const g = await visit(20), a = g.open(); a.packed.toggle('ram'); a.packed.start(); a.close(); const l = [g.open(), g.open(), g.open()]; await Promise.all(l.map(x => x.packed.settle())); expect(g.purse()).toBe(20); });
  it('takes the stars again if they were given back too early and it is then used, and does not give them twice', async () => {
    const g = await visit(20), a = g.open(); a.packed.toggle('glue'); a.packed.start(); a.close(); await g.open().packed.settle(); expect(g.purse()).toBe(20); a.packed.used(); expect(g.purse()).toBe(15);
    const c = g.open(); c.packed.toggle('glue'); c.packed.start(); c.close(); await g.open().packed.settle(); expect(g.purse()).toBe(15); c.packed.leave(); expect(g.purse()).toBe(15);
    const d = g.open(); d.packed.toggle('glue'); d.packed.start(); d.close(); await g.open().packed.settle(); g.spend(13); d.packed.used(); expect(g.purse()).toBe(0);
  });
  it('waits for a while where the browser has no locks', async () => {
    const g = await visit(20), none = null as unknown as undefined, a = new g.Packed(none); a.toggle('glue'); a.start(); await new g.Packed(none).settle(); expect(g.purse()).toBe(15);
    const now = Date.now(); vi.spyOn(Date, 'now').mockReturnValue(now + 36e5); await new g.Packed(none).settle(); expect(g.purse()).toBe(20); await new g.Packed(none).settle(); expect(g.purse()).toBe(20); vi.restoreAllMocks();
  });
  it('survives nonsense in the store', async () => { for (const bad of ['x', 'null', '[]', '{"a":1}', '{"a":["gold",1]}', '{"a":["toString",1]}', '{"a":["glue","x"]}']) { const g = await visit(7, new Map([['purse', '7'], ['packed', bad]])); await g.open().packed.settle(); expect(g.purse(), bad).toBe(7); } });
});
