import { afterEach, describe, expect, it, vi } from 'vitest';
import { type Data, isData, merge, readSaveCode, showCode, worth } from '../src/net/save';
vi.mock('cloudflare:workers', () => ({ DurableObject: class { constructor(public ctx: unknown) {} } }));
// @ts-expect-error plain JavaScript
import online, { PlayerSave } from '../server/online.mjs';

/** The real server over a made-up disk. `cut`: what happens to the next request: it never gets there, or only its answer is lost. */
function server() {
  const disks = new Map<string, Map<string, unknown>>(), all = new Map<string, unknown>(), s = { cut: undefined as 'there' | 'back' | undefined, asked: 0, disks };
  const env = { SAVES: { idFromName: (n: string) => n, get: (n: string) => { if (!all.has(n)) { const d = new Map<string, unknown>(); disks.set(n, d); all.set(n, new PlayerSave({ storage: { get: async (k: string) => structuredClone(d.get(k)), put: async (k: string, v: unknown) => void d.set(k, structuredClone(v)) } })); } return all.get(n); } } };
  const fetch = async (jar: { cookie?: string }, body: string, head: Record<string, string> = {}) => {
    s.asked++; const cut = s.cut; s.cut = undefined; if (cut === 'there') throw new TypeError('offline');
    const q = new Request('https://game.test/save', { method: 'POST', body }); const h = new Map(Object.entries({ origin: 'https://game.test', ...jar.cookie && { cookie: jar.cookie }, ...head })); const r: Response = await online.fetch({ url: q.url, method: 'POST', headers: { get: (k: string) => h.get(k) ?? null }, text: () => q.text() }, env);
    if (cut === 'back') throw new TypeError('offline'); const c = r.headers.get('set-cookie'); if (c) jar.cookie = c.split(';')[0]; return r;
  };
  return Object.assign(s, { fetch });
}
type Server = ReturnType<typeof server>;
/** A browser with its own memory and cookies; `open` is a visit. */
function browser(s: Server) {
  const disk: Record<string, string> = {}, jar: { cookie?: string } = {};
  const ls = new Proxy(disk, { get: (d, k: string) => k === 'getItem' ? (x: string) => d[x] ?? null : k === 'setItem' ? (x: string, v: string) => { d[x] = v; } : k === 'removeItem' ? (x: string) => { delete d[x]; } : d[k] });
  const on = () => { vi.stubGlobal('localStorage', ls); vi.stubGlobal('location', { search: '' }); vi.stubGlobal('document', { hidden: false, addEventListener() {} }); vi.stubGlobal('addEventListener', () => {}); vi.stubGlobal('navigator', {}); vi.stubGlobal('fetch', (_: string, o: { body: string }) => s.fetch(jar, o.body)); };
  const visit = async () => { on(); vi.resetModules(); const c = await import('../src/cloud'), p = await import('../src/purse'), g = await import('../src/progress'), { RACES } = await import('../src/races'), { spec } = await import('../src/specs'); await c.openCloud(5000);
    return { ...c, ...p, on, wait: async (ms = 5000) => { on(); await vi.advanceTimersByTimeAsync(ms); }, win: (id: string, at: number, time = 60) => { on(); g.record(RACES.find(r => r.id === id)!, time, at); return p.earn(p.prize(at)); }, place: (id: string) => { on(); return g.place(RACES.find(r => r.id === id)!); }, buy: (id: string) => { on(); return p.buy(spec(id)); } }; };
  return { disk, jar, visit, /** What Safari does after a week. */ forget() { for (const k in disk) delete disk[k]; }, clear() { this.forget(); delete jar.cookie; } };
}
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
const world = () => { vi.useFakeTimers(); const s = server(); return { s, a: browser(s), b: browser(s) }; };

describe('a save code', () => {
  it('is read however it is written', () => { expect(readSaveCode(' kxqtv-bcdfg ')).toBe('KXQTVBCDFG'); expect(showCode('KXQTVBCDFG')).toBe('KXQTV-BCDFG'); for (const x of ['KXQTV', 'KXQTVBCDFGH', 'AEIOUAEIOU', undefined, 7]) expect(readSaveCode(x)).toBeUndefined(); });
});
describe('two saves of one player', () => {
  const was: Data = { purse: '50', own: '["a"]', 'place:dining': '3', 'best:dining:1': '70', looks: '{"x":1}' };
  it('counts what was earned and spent on both, once', () => { expect(merge(was, { ...was, purse: '65' }, { ...was, purse: '20' }).purse).toBe('35'); expect(merge(was, { ...was, purse: '0' }, { ...was, purse: '0' }).purse).toBe('0'); });
  it('keeps the better result and everything unlocked', () => { const m = merge(was, { ...was, own: '["a","b"]', 'place:dining': '1', 'splits:dining:1:car': '[3,0,9]' }, { ...was, own: '["a","c"]', 'place:dining': '2', 'best:dining:1': '61.5', 'splits:dining:1:car': '[4,5,0]', 'place:attic': '2' }); expect(JSON.parse(m.own).sort()).toEqual(['a', 'b', 'c']); expect(m['place:dining']).toBe('1'); expect(m['best:dining:1']).toBe('61.5'); expect(m['splits:dining:1:car']).toBe('[3,5,9]'); expect(m['place:attic']).toBe('2'); });
  it('takes the look that was changed, here if both were', () => { expect(merge(was, was, { ...was, looks: '{"x":2}' }).looks).toBe('{"x":2}'); expect(merge(was, { ...was, looks: '{"x":3}' }, { ...was, looks: '{"x":2}' }).looks).toBe('{"x":3}'); });
  it('survives nonsense', () => { expect(merge({}, { purse: 'x', own: '7' }, { purse: '4', own: '{' })).toEqual({ purse: '4', own: '[]' }); expect(isData({ purse: '1', evil: '1' })).toBe(false); expect(isData({ purse: 1 })).toBe(false); expect(isData({ looks: 'x'.repeat(50_000) })).toBe(false); expect(worth({ purse: '0', seen: '["x"]', driven: '{}' })).toBe(false); });
});
describe('progress online', () => {
  it('makes no save for somebody who only looks in', async () => { const { s, a } = world(), g = await a.visit(); g.purse(); await g.wait(); expect(g.cloud.code).toBeUndefined(); expect(s.disks.size).toBe(0); expect(g.cloud.here).toBe(true); });
  it('saves after a race, and brings it back when the browser forgets', async () => {
    const { a } = world(), g = await a.visit(); g.win('dining', 1); await g.wait(); const code = g.cloud.code!; expect(code).toMatch(/^[A-Z]{10}$/); expect(g.cloud.kept).toBe(true); expect(a.jar.cookie).toBe(`save=${code}`);
    a.forget(); const h = await a.visit(); expect(h.purse()).toBe(10); expect(h.place('dining')).toBe(1); expect(h.cloud.code).toBe(code); await h.wait(); expect(h.purse()).toBe(10);
  });
  it('comes back by its code on another device, and by typing it after everything was cleared', async () => {
    const { a, b } = world(), g = await a.visit(); g.win('dining', 1); await g.wait(); const code = g.cloud.code!;
    const h = await b.visit(); expect(h.purse()).toBe(0); expect(await h.useCode('nope')).toBe('odd'); expect(await h.useCode('KXQTV-BCDFG')).toBe('none'); expect(await h.useCode(showCode(code).toLowerCase())).toBe('ok'); expect((await b.visit()).purse()).toBe(10);
    a.clear(); const i = await a.visit(); expect(i.purse()).toBe(0); expect(await i.useCode(code)).toBe('ok'); const k = await a.visit(); expect(k.purse()).toBe(10); expect(await k.useCode(code)).toBe('own');
  });
  it('puts two devices together that were both played on', async () => {
    const { a, b } = world(), g = await a.visit(); g.win('dining', 1); await g.wait(); const code = g.cloud.code!, h = await b.visit(); expect(await h.useCode(code)).toBe('ok'); const b2 = await b.visit();
    b2.win('living', 2); await b2.wait(); g.on(); g.win('kitchen', 3); await g.wait(); expect(g.purse()).toBe(19); expect(g.place('living')).toBe(2); await g.wait();
    const b3 = await b.visit(); expect(b3.purse()).toBe(19); expect(b3.place('kitchen')).toBe(3);
  });
  it('never counts stars twice when an answer is lost', async () => {
    const { s, a } = world(), g = await a.visit(); g.win('dining', 1); await g.wait(); s.cut = 'back'; g.win('living', 1); await g.wait(); expect(g.cloud.kept).toBe(false); g.win('kitchen', 1); await g.wait(); expect(g.purse()).toBe(30); expect(g.cloud.kept).toBe(true); expect((await a.visit()).purse()).toBe(30);
  });
  it('nor when that was the very first one', async () => { const { s, a } = world(), g = await a.visit(); s.cut = 'back'; g.win('dining', 1); await g.wait(); expect((await a.visit()).purse()).toBe(10); });
  it('goes on without a connection, and catches up later', async () => { const { s, a } = world(); s.cut = 'there'; const g = await a.visit(); g.win('dining', 1); s.cut = 'there'; await g.wait(); expect(g.purse()).toBe(10); expect(g.cloud.code).toBeUndefined(); await g.wait(61_000); expect(g.cloud.kept).toBe(true); });
  it('does not lose what is here when another code is used', async () => {
    const { a, b } = world(), g = await a.visit(); g.win('dining', 1); await g.wait(); const first = g.cloud.code!, h = await b.visit(); h.win('dining', 2); h.win('living', 3); expect(await h.useCode(first)).toBe('ok'); const b2 = await b.visit(); expect(b2.purse()).toBe(10); expect(b2.place('living')).toBe(0);
  });
  it('keeps the old progress when the one here cannot be put away first', async () => { const { s, a, b } = world(), g = await a.visit(); g.win('dining', 1); await g.wait(); const code = g.cloud.code!, h = await b.visit(); h.win('living', 2); s.cut = 'there'; expect(await h.useCode(code)).toBe('off'); expect(h.purse()).toBe(6); });
  it('is quiet once all is kept', async () => { const { s, a } = world(), g = await a.visit(); g.win('dining', 1); await g.wait(); const n = s.asked; await g.wait(600_000); expect(s.asked).toBe(n); });
  it('answers only the game, and only sense', async () => {
    const { s } = world(), ask = async (m: unknown, head = {}) => (await s.fetch({}, typeof m === 'string' ? m : JSON.stringify(m), head)).status;
    expect(await ask({ do: 'open' }, { origin: 'https://other.test' })).toBe(400); for (const m of ['', 'null', '[]', { do: 'x' }, { do: 'put', data: { evil: '1' }, mark: 'abcdef', v: 0 }, { do: 'put', code: 'x', data: {}, mark: 'abcdef', v: 0 }, { do: 'put', data: {}, mark: '<' }]) expect(await ask(m)).toBe(400); expect(await ask({ do: 'put', code: 'KXQTVBCDFG', data: {}, mark: 'abcdef', v: 0 })).toBe(404); expect(await ask('x'.repeat(90_000))).toBe(413);
  });
});
