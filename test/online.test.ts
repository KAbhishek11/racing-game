import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('cloudflare:workers', () => ({ DurableObject: class { constructor(public ctx: unknown) {} } }));
// @ts-expect-error plain JavaScript
import online, { FriendsRoom } from '../server/online.mjs';
import type { FromRoom } from '../src/net/talk';

/** Stand-ins for the few things that only Cloudflare has. */
class Socket extends EventTarget { got: FromRoom[] = []; shut = false; accept() {} send(t: string) { if (this.shut) throw 0; this.got.push(JSON.parse(t)); } close() { this.shut = true; } say(m: unknown) { this.dispatchEvent(Object.assign(new Event('message'), { data: JSON.stringify(m) })); } drop() { this.dispatchEvent(new Event('close')); } }
let made: Socket[] = [];
class Answer { status: number; constructor(_: unknown, o: { status: number }) { this.status = o.status; } }
beforeEach(() => { made = []; vi.useFakeTimers(); vi.stubGlobal('Response', Answer); vi.stubGlobal('WebSocketPair', class { 0 = new Socket(); 1 = new Socket(); constructor() { made.push(this[1]); } }); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

function world() {
  const all = new Map<string, InstanceType<typeof FriendsRoom>>(), env = { ROOMS: { idFromName: (n: string) => n, get: (n: string) => { if (!all.has(n)) all.set(n, new FriendsRoom()); return all.get(n); } } };
  const open = async (code: string, head: Record<string, string> = {}, path = '/room/') => { const r = await online.fetch(new Request(`https://game.test${path}${code}`, { headers: { upgrade: 'websocket', origin: 'https://game.test', ...head } }), env) as Answer; return { status: r.status, line: made.at(-1)! }; };
  const enter = async (code: string, name: string) => { const { line } = await open(code); line.say({ t: 'hi', name, rides: {} }); return line; };
  return { open, enter, code: (s: Socket) => (s.got.filter(m => m.t === 'room').at(-1) as Extract<FromRoom, { t: 'room' }>).room.code, friends: (s: Socket) => (s.got.filter(m => m.t === 'room').at(-1) as Extract<FromRoom, { t: 'room' }>).room.friends.length };
}
describe('rooms on the internet', () => {
  it('lets a friend in by the code, and keeps other rooms apart', async () => { const w = world(), a = await w.enter('new', 'Ann'), b = await w.enter(w.code(a).toLowerCase(), 'Bo'), c = await w.enter('new', 'Cy'); expect(w.code(b)).toBe(w.code(a)); expect(w.friends(a)).toBe(2); expect(w.code(c)).not.toBe(w.code(a)); expect(w.friends(c)).toBe(1); });
  it('says so when there is no such room', async () => { const w = world(); for (const code of ['KXQTV', 'nonsense']) { const { line } = await w.open(code); expect(line.got).toEqual([{ t: 'no', why: 'none' }]); expect(line.shut).toBe(true); } });
  it('is only for the game itself', async () => { const w = world(); expect((await w.open('new', { origin: 'https://other.test' })).status).toBe(400); expect((await w.open('new', { upgrade: '' })).status).toBe(400); expect((await w.open('x', {}, '/other/')).status).toBe(404); expect(made).toHaveLength(0); });
  it('stays a minute for somebody who reloads, and is then gone', async () => { const w = world(), a = await w.enter('new', 'Ann'), code = w.code(a); a.drop(); await vi.advanceTimersByTimeAsync(40_000); const b = await w.enter(code, 'Ann'); expect(w.friends(b)).toBe(1); b.drop(); await vi.advanceTimersByTimeAsync(61_000); expect((await w.open(code)).line.got).toEqual([{ t: 'no', why: 'none' }]); });
  it('lets go of a line that has gone dead, not of one that still says something', async () => { const w = world(), a = await w.enter('new', 'Ann'), b = await w.enter(w.code(a), 'Bo'); for (let i = 0; i < 12; i++) { await vi.advanceTimersByTimeAsync(10_000); a.say({ t: 'ping', at: 0 }); } expect(b.shut).toBe(true); expect(a.shut).toBe(false); expect(w.friends(a)).toBe(1); });
  it('closes when it is only left open', async () => { const w = world(), a = await w.enter('new', 'Ann'); const wait = async (min: number) => { for (let i = 0; i < min * 2; i++) { await vi.advanceTimersByTimeAsync(30_000); a.say({ t: 'ping', at: 0 }); } }; await wait(25); a.say({ t: 'me', name: 'Anna' }); await wait(25); expect(a.shut).toBe(false); await wait(7); expect(a.shut).toBe(true); expect(vi.getTimerCount()).toBeLessThan(2); });
  it('gets a race going by itself when somebody is slow', async () => { const w = world(), a = await w.enter('new', 'Ann'); await w.enter(w.code(a), 'Bo'); a.say({ t: 'start' }); await vi.advanceTimersByTimeAsync(46_000); expect((a.got.at(-1) as Extract<FromRoom, { t: 'room' }>).room.phase).toBe('race'); });
});
