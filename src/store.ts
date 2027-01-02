/** What is kept between visits. With ?save=dining:1,living:2 in the address, progress is made up for a look at a screen and nothing real is touched. */
const q = typeof location === 'undefined' ? new URLSearchParams() : new URLSearchParams(location.search);
const made = ['save', 'purse', 'own', 'gear', 'look'].some(k => q.has(k)) ? new Map<string, string>() : undefined;
for (const s of q.get('save')?.split(',') ?? []) { const [id, at] = s.split(':'); if (id && at) { made!.set(`place:${id}`, at); made!.set(`best:${id}:0`, String(70 + id.length * 3.17)); } }
// ?purse=80 and ?own=mudpup,puddle make up the stars to spend and the vehicles unlocked, also without touching anything real.
if (q.has('purse')) made!.set('purse', String(Number(q.get('purse')) || 0)); if (q.has('own')) made!.set('own', JSON.stringify(q.get('own')!.split(',')));
// ?gear=gold,crown unlocks items for vehicles, and ?look=tigertail:body=gold;top=duck,wasp:side=star says what they wear; what costs stars also needs gear= or all.
if (q.has('gear')) made!.set('gear', JSON.stringify(q.get('gear')!.split(',')));
if (q.has('look')) made!.set('looks', JSON.stringify(Object.fromEntries(q.get('look')!.split(',').map(v => { const [id, l = ''] = v.split(':'); return [id, Object.fromEntries(l.split(';').map(x => x.split('=')))]; }))));
/** Everything open, for testing. */
export const everything = q.has('all');
/** The browser's own memory, or nothing where it is switched off: asking for it can already fail. */
const disk = () => { try { return typeof localStorage === 'undefined' ? undefined : localStorage; } catch { return undefined; } };
/** What could not be written down, in a private window or when the disk is full. It lasts until the page is closed. */
const kept = new Map<string, string>();
/** Told of every change to a real save (cloud.ts). */ let changed: (k: string) => void = () => {}; export const onStore = (f: (k: string) => void) => { changed = f; };
export const store = {
  get(k: string): string | null {
    if (made) return made.get(k) ?? (k.startsWith('best:') ? made.get(k.replace(/:\d+$/, ':0')) ?? null : null);
    try { return kept.get(k) ?? disk()?.getItem(k) ?? null; } catch { return null; }
  },
  set(k: string, v: string) { if (made) { made.set(k, v); return; } try { const d = disk(); if (!d) throw 0; d.setItem(k, v); kept.delete(k); } catch { kept.set(k, v); } changed(k); },
  drop(k: string) { (made ?? kept).delete(k); if (!made) try { disk()?.removeItem(k); } catch { /* it was never written down */ } },
  /** All there is, by name. */ keys(): string[] { if (made) return [...made.keys()]; let d: string[] = []; try { d = Object.keys(disk() ?? {}); } catch { /* switched off */ } return [...new Set([...d, ...kept.keys()])]; },
  /** Progress is only made up. */ made: !!made,
};
export const read = <T>(k: string, or: T): T => { try { const v = store.get(k); return v === null ? or : JSON.parse(v) as T; } catch { return or; } };
