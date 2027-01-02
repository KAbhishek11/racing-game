import { describe, expect, it } from 'vitest';
import { LAST_CALL, LOADING, type Line, Room, TO_GO, newCode } from '../src/net/room';
import { CODE, type FromRoom, LONGEST, type RoomState, SEATS, WORD, readCode } from '../src/net/talk';

const RIDES = { car: { id: 'mudpup', look: {} } };
/** A browser that only listens. */
function guest(room: Room, name?: string, now = 0) {
  const got: FromRoom[] = [], line: Line & { shut?: boolean } = { send: t => { got.push(JSON.parse(t)); }, close: () => { line.shut = true; } };
  const say = (m: unknown, at = now) => room.take(line, typeof m === 'string' ? m : JSON.stringify(m), at); if (name !== undefined) say({ t: 'hi', name, rides: RIDES });
  return { got, line, say, get you() { return (got.filter(m => m.t === 'room').at(-1) as { you: number }).you; }, get room() { return (got.filter(m => m.t === 'room').at(-1) as { room: RoomState }).room; }, words: () => got.filter(m => m.t === 'at') };
}
const word = (t = 1) => Array.from({ length: WORD }, (_, i) => i ? 0 : t);
/** Two in a race that has begun at 10 s. */
function racing() { const room = new Room('KXQTV'), a = guest(room, 'Ann'), b = guest(room, 'Bo'); a.say({ t: 'start' }); a.say({ t: 'ready', round: 1 }); b.say({ t: 'ready', round: 1 }, 10_000 - TO_GO * 1000); return { room, a, b }; }

describe('a code', () => {
  it('has no vowels, and is read however it is written', () => { for (let i = 0; i < 200; i++) expect(newCode()).toMatch(new RegExp(`^[BCDFGHJKLMNPQRSTVWXZ]{${CODE}}$`)); expect(readCode(' kx-qtv ')).toBe('KXQTV'); for (const s of ['', 'KXQT', 'KXQTVV', 'AEIOU']) expect(readCode(s)).toBeUndefined(); });
});
describe('a room', () => {
  it('takes four, and turns the fifth away', () => { const r = new Room('KXQTV'), all = Array.from({ length: SEATS }, (_, i) => guest(r, `P${i}`)), late = guest(r, 'Late'); expect(all[0].room.friends).toHaveLength(SEATS); expect(late.got).toEqual([{ t: 'no', why: 'full' }]); expect(late.line.shut).toBe(true); });
  it('cleans names up, and keeps them apart', () => { const r = new Room('KXQTV'); guest(r, ' <b>Zed\n</b> with a long name'); guest(r, 'Bo'); guest(r, 'bo'); const d = guest(r, '  '); expect(d.room.friends.map(f => f.name)).toEqual(['b Zed /b wit', 'Bo', 'bo 2', 'Player 4']); });
  it('lets only the host start, and the next one when that one leaves', () => { const r = new Room('KXQTV'), a = guest(r, 'Ann'), b = guest(r, 'Bo'); b.say({ t: 'start' }); expect(b.room.phase).toBe('wait'); r.gone(a.line, 0); expect(b.room.host).toBe(b.you); b.say({ t: 'start' }); expect(b.room.phase).toBe('load'); });
  it('sets one Go for everybody once all are ready', () => { const { a, b } = racing(); expect(a.room).toMatchObject({ phase: 'race', go: 10_000 }); expect(b.room.go).toBe(a.room.go); expect(a.room.friends.map(f => f.grid)).toEqual([0, 1]); });
  it('does not wait for ever for a slow one', () => { const r = new Room('KXQTV'), a = guest(r, 'Ann'); guest(r, 'Bo'); a.say({ t: 'start' }); a.say({ t: 'ready', round: 1 }); r.tick(LOADING * 1000 - 1); expect(a.room.phase).toBe('load'); r.tick(r.wake!); expect(a.room.phase).toBe('race'); });
  it('starts without one who leaves while it loads', () => { const r = new Room('KXQTV'), a = guest(r, 'Ann'), b = guest(r, 'Bo'); a.say({ t: 'start' }); a.say({ t: 'ready', round: 1 }); r.gone(b.line, 0); expect(a.room.phase).toBe('race'); });
  it('passes places on to the others, never back', () => { const { a, b } = racing(); a.say({ t: 'at', s: word() }, 11_000); expect(b.words()).toEqual([{ t: 'at', id: a.you, s: word() }]); expect(a.words()).toEqual([]); });
  it('judges by times, not by who is heard first', () => { const { a, b } = racing(); a.say({ t: 'home', round: 1, time: 50.2 }, 60_300); expect(a.room.phase).toBe('race'); b.say({ t: 'home', round: 1, time: 50.1 }, 60_400); expect(b.room.phase).toBe('over'); expect(b.room.friends.map(f => f.home)).toEqual([50.2, 50.1]); });
  it('does not believe a time that has not come yet, a second one, or one from the last race', () => { const { a } = racing(); a.say({ t: 'home', round: 1, time: 50 }, 20_000); a.say({ t: 'home', round: 0, time: 30 }, 60_000); expect(a.room.friends[0].home).toBeUndefined(); a.say({ t: 'home', round: 1, time: 50 }, 60_000); a.say({ t: 'home', round: 1, time: 20 }, 60_000); expect(a.room.friends[0].home).toBe(50); });
  it('ends a while after the first is home, and can then race again', () => { const { room, a } = racing(); a.say({ t: 'home', round: 1, time: 50 }, 60_000); expect(room.wake).toBe(60_000 + LAST_CALL * 1000); room.tick(room.wake!); expect(a.room.phase).toBe('over'); a.say({ t: 'start' }, 130_000); expect(a.room).toMatchObject({ phase: 'load', round: 2 }); expect(a.room.friends.every(f => f.home === undefined && !f.ready)).toBe(true); });
  it('goes on when one leaves, and remembers the time of one who was home', () => { const { room, a, b } = racing(); b.say({ t: 'home', round: 1, time: 50 }, 60_000); room.gone(b.line, 61_000); expect(a.room.friends.find(f => f.id !== a.you)).toMatchObject({ home: 50, away: true }); a.say({ t: 'home', round: 1, time: 55 }, 65_000); expect(a.room.phase).toBe('over'); });
  it('lets a late friend wait for the next race', () => { const { room, a } = racing(), c = guest(room, 'Cy', 20_000); expect(c.room.friends[2].grid).toBeUndefined(); a.say({ t: 'at', s: word() }, 21_000); expect(c.words()).toEqual([]); });
  it('lets the host choose the race, while none is on', () => {
    const r = new Room('KXQTV'), a = guest(r, 'Ann'), b = guest(r, 'Bo'); b.say({ t: 'race', race: 'attic' }); expect(a.room.race).toBe('dining'); a.say({ t: 'race', race: 'attic' }); expect(b.room.race).toBe('attic'); a.say({ t: 'race', race: '<x>' }); expect(b.room.race).toBe('attic'); a.say({ t: 'start' }); a.say({ t: 'race', race: 'pool' }); expect(b.room.race).toBe('attic');
    const n = new Room('KXQTV'), c = guest(n); c.say({ t: 'hi', name: 'Cy', rides: RIDES, race: 'pool' }); const d = guest(n); d.say({ t: 'hi', name: 'Di', rides: RIDES, race: 'attic' }); expect(d.room.race).toBe('pool');
  });
  it('gives every race a seed of its own, the same for all', () => { const { room, a, b } = racing(), was = a.room.seed; expect(b.room.seed).toBe(was); a.say({ t: 'home', round: 1, time: 50 }, 60_000); b.say({ t: 'home', round: 1, time: 50 }, 60_000); expect(a.room.phase).toBe('over'); a.say({ t: 'start' }, 70_000); expect(a.room.seed).not.toBe(was); expect(room.race).toBe('dining'); });
  it('passes power-ups on to everybody else in the race', () => { const { a, b } = racing(), d = { t: 'do', what: 'hit', power: 'ram', to: b.you, side: -7 }; a.say(d, 11_000); expect(b.got.at(-1)).toEqual({ ...d, side: -1, id: a.you }); expect(a.got.some(m => m.t === 'do')).toBe(false); });
  it('drops nonsense, and too much of anything', () => {
    const { room, a, b } = racing(); for (const m of ['', '{', 'null', '[]', '7', { t: 'at', s: [1, 2] }, { t: 'at', s: word().fill(null as never) }, { t: 'at', s: word(1e9) }, { t: 'at' }, { t: 'me', rides: { car: { id: '../x' } }, name: 7 }, { t: 'do', what: 'hit', power: 'ram' }, { t: 'do', what: 'hit', power: 'ram', to: 99 }, { t: 'do', what: 'x', power: 'ram' }, { t: 'what' }]) a.say(m, 11_000); expect(b.words()).toEqual([]); expect(a.room.friends[0]).toMatchObject({ name: 'Ann', rides: RIDES });
    for (let i = 0; i < 500; i++) a.say({ t: 'at', s: word(i) }, 30_000); expect(b.words().length).toBeLessThan(100); a.say('x'.repeat(LONGEST + 1)); expect(a.line.shut).toBe(true); expect(room.empty).toBe(false);
  });
});
