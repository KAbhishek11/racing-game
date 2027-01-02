/**
 * Keeps the player's progress online as well, for when the browser forgets it or they play on another device. No name and no password: a save has a code, and the server also leaves it in a cookie, which lasts longer than what a page writes itself.
 * The game never waits for any of this, except for a moment when it opens. It reads and writes its own memory as always (store.ts); this compares the two now and then. Where there is no server for it, as on a computer at home, nothing happens.
 */
import { type Data, type Save, type ToSave, isKept, merge, readSaveCode, same, worth } from './net/save';
import { onStore, read, store } from './store';

/** What this browser knows of its save: how it was when the two last agreed, and a change that was sent but not answered yet. */
interface Link { code?: string; v: number; base: Data; sent?: { mark: string; data: Data } }
const KEY = 'cloud', SOON = 4000, LATER = 60_000, PATIENCE = 8000;
const link = () => { const l = read<Link | null>(KEY, null); return l && typeof l === 'object' && typeof l.v === 'number' && l.base ? l : undefined; }, keep = (l: Link) => store.set(KEY, JSON.stringify(l));
const here = (): Data => Object.fromEntries(store.keys().filter(isKept).map(k => [k, store.get(k)!]));
const write = (d: Data) => { const was = here(); for (const k in d) if (d[k] !== was[k]) store.set(k, d[k]); };

/** here: this page was opened from a server that keeps saves. kept: all of it is there. wait: not all, or nobody has answered yet. */
let served: boolean | undefined = store.made || typeof location === 'undefined' ? false : undefined, opened = false, busy: Promise<boolean> | undefined, timer: ReturnType<typeof setTimeout> | undefined;
const heard = new Set<() => void>(), tell = () => heard.forEach(f => f());
export const onCloud = (f: () => void) => { heard.add(f); return () => { heard.delete(f); }; };
export const cloud = { get here() { return served === true; }, get code() { return link()?.code; }, get kept() { const l = link(); return !!l?.code && !l.sent && same(l.base, here()); }, /** There is something to lose. */ get any() { return worth(here()); } };

async function ask(m: ToSave): Promise<{ status: number; save?: Save } | undefined> {
  try {
    const r = await fetch('/save', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(m), keepalive: true, signal: AbortSignal.timeout?.(PATIENCE) }), json = r.headers.get('content-type')?.includes('json');
    if (!json) { if (r.status === 404 || r.ok) served ??= false; return; } served = true; return r.status < 500 ? { status: r.status, ...await r.json() } : undefined;
  } catch { return; }
}
/** Brings together what is kept there and what is here. All in one go, so that nothing can change in between. */
function take(s: Save) {
  const l = link(), base = l?.sent && s.marks.includes(l.sent.mark) ? l.sent.data : l && (!l.code || l.code === s.code) ? l.base : {};
  write(merge(base, here(), s.data)); keep({ code: s.code, v: s.v, base: s.data });
}
/** True once both are the same, or there is nothing to keep. */
async function agree(): Promise<boolean> {
  for (let i = 0; i < 5; i++) {
    let l = link();
    if (!opened || l?.sent) { const r = await ask({ do: 'open', code: l?.code }); if (r?.status !== 200) return false; opened = true; if (r.save) take(r.save); else store.drop(KEY); }
    l = link(); const data = here(); if (l ? same(data, l.base) : !worth(data)) return true;
    const mark = Array.from({ length: 2 }, () => Math.random().toString(36).slice(2, 10)).join('').padEnd(6, '0'); keep({ ...l ?? { v: 0, base: {} }, sent: { mark, data } });
    const r = await ask({ do: 'put', code: l?.code, v: l?.v ?? 0, data, mark }); if (!r) return false;
    if (r.status === 200 && r.save) keep({ code: r.save.code, v: r.save.v, base: data }); else if (r.status === 409 && r.save) take(r.save); else if (r.status === 404) store.drop(KEY); else return false;
  }
  return false;
}
/** One at a time, also where the game is open twice. */
function sync(): Promise<boolean> {
  clearTimeout(timer); timer = undefined; if (served === false) return Promise.resolve(false);
  return busy ??= (async () => { const locks = typeof navigator === 'undefined' ? undefined : navigator.locks; return locks ? await locks.request('cloud', agree) : await agree(); })().catch(() => false).then(ok => { busy = undefined; if (!ok) plan(LATER); else if (!cloud.kept && cloud.any) plan(SOON); tell(); return ok; });
}
function plan(ms: number) { if (served !== false) timer ??= setTimeout(() => void sync(), ms); }

/** At the start: brings back what the browser has lost. Resolves when that is done, and in any case after `most` ms. */
export function openCloud(most: number): Promise<void> {
  if (served === false) return Promise.resolve();
  onStore(k => { if (isKept(k)) { if (timer && !busy) { clearTimeout(timer); timer = undefined; } plan(SOON); } });
  addEventListener('online', () => { if (timer) void sync(); }); document.addEventListener('visibilitychange', () => { if (document.hidden && timer && !busy) void sync(); });
  return Promise.race([sync().then(() => {}), new Promise<void>(r => setTimeout(r, most))]);
}
/** Goes on with the save of this code, in place of the one here, which stays under its own code. The game has to start again afterwards. */
export async function useCode(text: string): Promise<'ok' | 'odd' | 'own' | 'none' | 'off'> {
  const code = readSaveCode(text); if (!code) return 'odd'; if (code === cloud.code) return 'own';
  while (busy) await busy; if (cloud.any && !await sync()) return 'off'; // first puts away what is here
  const r = await ask({ do: 'open', code }); if (r?.status !== 200) return 'off'; if (!r.save) return 'none';
  clearTimeout(timer); timer = undefined; for (const k of store.keys()) if (isKept(k) || k === 'packed') store.drop(k); write(r.save.data); keep({ code, v: r.save.v, base: r.save.data }); clearTimeout(timer); timer = undefined; return 'ok';
}
