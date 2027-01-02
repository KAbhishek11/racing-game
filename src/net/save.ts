import { CODE, LETTERS } from './talk.ts';

/** What of a player's progress is also kept online, under a code and without a name. Used by the browser (cloud.ts) and by the server (server/online.mjs), so it is kept free of anything only one of them has. */

/** What was written under each key of store.ts, as it was written. */ export type Data = Record<string, string>;
/** One kept save. `v` counts the changes, and `marks` are the last few that were written, so that a browser that never got the answer can tell whether its own one arrived. */ export interface Save { code: string; v: number; data: Data; marks: string[] }
export type ToSave = { do: 'open'; /** Nothing: the one this browser was last given, as the server's cookie says. */ code?: string } | { do: 'put'; /** Nothing for a new one. */ code?: string; v: number; data: Data; mark: string };

/** Stars, results, vehicles and their looks, and what has been explained already. Not the name, the sound or anything about friends. */
const KEPT = /^(purse|own|gear|looks|driven|seen|coach|(best|place|splits):[a-z0-9:_-]{1,40})$/;
/** Letters in all of a save at most; a finished game needs about a fifth of it. */ export const MOST = 40_000;
export const isKept = (k: string) => KEPT.test(k);
export const isData = (d: unknown): d is Data => !!d && typeof d === 'object' && !Array.isArray(d) && Object.entries(d).every(([k, v]) => isKept(k) && typeof v === 'string') && JSON.stringify(d).length <= MOST;
/** Twice as long as the code of a room, as it has to keep others out: there are ten million million of them. */
export const readSaveCode = (s: unknown) => { const c = typeof s === 'string' ? s.toUpperCase().replace(/[^A-Z]/g, '') : ''; return c.length === CODE * 2 && [...c].every(l => LETTERS.includes(l)) ? c : undefined; };
export const showCode = (c: string) => `${c.slice(0, CODE)}-${c.slice(CODE)}`;
/** Whether there is anything in it that somebody would miss. */
export const worth = (d: Data) => number(d.purse) > 0 || Object.keys(d).some(k => k.startsWith('place:') || k.startsWith('best:')) || list(d.own).length > 0;
export const same = (a: Data, b: Data) => { const k = Object.keys(a); return k.length === Object.keys(b).length && k.every(x => a[x] === b[x]); };

const parse = (s: string | undefined): unknown => { try { return s === undefined ? undefined : JSON.parse(s); } catch { return undefined; } };
const number = (s: string | undefined) => { const n = parse(s); return typeof n === 'number' && Number.isFinite(n) ? n : 0; }, list = (s: string | undefined) => { const l = parse(s); return Array.isArray(l) ? l as unknown[] : []; };
const lower = (a: number, b: number) => a > 0 && b > 0 ? Math.min(a, b) : Math.max(a, b);
/** One save out of two that have both gone on since `base`, as when somebody plays on a phone and a laptop: every star earned or spent on either counts once, the better result stays, and all that was unlocked stays unlocked. */
export function merge(base: Data, mine: Data, theirs: Data): Data {
  const out: Data = {};
  for (const k of new Set([...Object.keys(theirs), ...Object.keys(mine)])) {
    const a = mine[k], b = theirs[k]; if (a === b) { out[k] = a; continue; }
    if (k === 'purse') out[k] = String(Math.max(0, number(b) + number(a) - number(base[k])));
    else if (a === undefined || b === undefined) out[k] = a ?? b;
    else if (/^(place|best):/.test(k)) out[k] = String(lower(number(a), number(b)));
    else if (k.startsWith('splits:')) { const x = list(a), y = list(b); out[k] = JSON.stringify(Array.from({ length: Math.max(x.length, y.length) }, (_, i) => lower(Number(x[i]) || 0, Number(y[i]) || 0))); }
    else if (k === 'own' || k === 'gear' || k === 'seen') out[k] = JSON.stringify([...new Set([...list(b), ...list(a)])]);
    else out[k] = a === base[k] ? b : a;
  }
  return out;
}
