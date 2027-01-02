// The rooms where friends meet, on the internet: the same as rooms.mjs, for Cloudflare's free plan (wrangler.jsonc). Every room is an object of its own there, found by its code. What a room does is in src/net/room.ts; this only carries the messages.
// Progress is kept here too, for whoever comes back to an emptied browser or plays on another device: under a code, without a name, and nothing from races with friends. What is kept is in src/net/save.ts.
// The game's files never come through here: they are served directly, which is free without limit. Only opening a room, what is said in it, and saving count.
import { DurableObject } from 'cloudflare:workers';
import { Room, newCode } from '../src/net/room.ts';
import { MOST, isData, readSaveCode } from '../src/net/save.ts';
import { LETTERS, CODE, readCode } from '../src/net/talk.ts';

/** In ms: how long an empty room stays for somebody who reloads the page, how long a line may say nothing at all (a hidden page is only let speak once a minute), and how long a room stays open while nobody does anything in it. A page left open overnight would otherwise use up the free hours of the day. */
const EMPTY = 60_000, QUIET = 100_000, IDLE = 30 * 60_000, LOOK = 15_000;
/** Seconds that a browser remembers its code: as long as browsers allow. They forget what a page wrote itself much sooner, which is what this is for. */ const LONG = 400 * 86400;
/** Changes a save remembers by their mark. */ const MARKS = 8;
const no = (status, text) => new Response(text, { status });

const ours = (req, url) => { try { return new URL(req.headers.get('origin') ?? '').host === url.host; } catch { return false; } };
/** A code nobody can guess. 240 is the last multiple of the 20 letters in a byte: above it some would come up more often. */
const secret = () => { let s = ''; while (s.length < CODE * 2) for (const b of crypto.getRandomValues(new Uint8Array(32))) if (b < 240 && s.length < CODE * 2) s += LETTERS[b % LETTERS.length]; return s; };

/** Opens or changes a save. Always answers with JSON: `save` is how it is kept now, and nothing if there is none. 409: somebody else has changed it since. */
async function save(req, env, url) {
  const say = (status, body, code) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...code && { 'set-cookie': `save=${code}; Path=/save; Max-Age=${LONG}; HttpOnly; Secure; SameSite=Strict` } } });
  if (req.method !== 'POST' || !ours(req, url)) return say(400, {}); let m; try { const text = await req.text(); if (text.length > MOST * 2) return say(413, {}); m = JSON.parse(text); } catch { return say(400, {}); } if (!m || typeof m !== 'object') return say(400, {});
  const at = code => env.SAVES.get(env.SAVES.idFromName(code)), given = m.code !== undefined, code = readSaveCode(given ? m.code : /(?:^|;\s*)save=([A-Z]+)/.exec(req.headers.get('cookie') ?? '')?.[1]);
  if (m.do === 'open') { const s = code && await at(code).open(); return say(200, s ? { save: { code, ...s } } : {}, s && code); }
  if (m.do !== 'put' || !isData(m.data) || typeof m.mark !== 'string' || !/^[a-z0-9]{6,24}$/.test(m.mark) || given && !code) return say(400, {});
  if (given) { const { ok, now } = await at(code).put(m.v, m.data, m.mark); return say(ok ? 200 : now ? 409 : 404, now ? { save: { code, ...now } } : {}, now && code); }
  for (let i = 0; i < 5; i++) { const c = secret(), { ok, now } = await at(c).put(0, m.data, m.mark, true); if (ok) return say(200, { save: { code: c, ...now } }, c); } return say(503, {});
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url); if (url.pathname === '/save') return save(req, env, url); const ask = /^\/room\/([a-z]{1,12})$/i.exec(url.pathname); if (!ask) return no(404, 'Not found');
    if (req.headers.get('upgrade')?.toLowerCase() !== 'websocket' || !ours(req, url)) return no(400, 'Only for the game'); // only the game itself, never some other page that is open
    const enter = (code, how) => { const r = new Request(req); r.headers.set('x-room', code); r.headers.set('x-how', how); return env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(r); };
    if (ask[1].toLowerCase() !== 'new') return enter(readCode(ask[1]) ?? 'none', 'join');
    for (let i = 0; i < 5; i++) { const r = await enter(newCode(), 'new'); if (r.status !== 409) return r; } return no(503, 'No room');
  },
};

/** One room. It lives in memory only, and is gone once it has been empty for a while: nothing about the friends is kept. */
export class FriendsRoom {
  room = undefined; timer = undefined; beat = undefined; lines = new Map(); /** When somebody last did something. */ last = 0;
  async fetch(req) {
    const code = req.headers.get('x-room'), fresh = req.headers.get('x-how') === 'new'; if (fresh && this.room) return no(409, 'Taken');
    const [theirs, ours] = Object.values(new WebSocketPair()); ours.accept(); const answer = new Response(null, { status: 101, webSocket: theirs });
    if (fresh) this.room = new Room(code); const room = this.room; if (!room) { ours.send(JSON.stringify({ t: 'no', why: 'none' })); ours.close(1000); return answer; }
    const line = { send: text => { try { ours.send(text); } catch { /* just closed */ } }, close: () => { try { ours.close(1000); } catch { /* closed already */ } gone(); } };
    const gone = () => { if (!this.lines.delete(line)) return; room.gone(line, Date.now()); this.plan(); };
    ours.addEventListener('message', e => { if (typeof e.data !== 'string' || !this.lines.has(line)) return; const now = Date.now(); this.lines.set(line, now); if (!e.data.startsWith('{"t":"ping"')) this.last = now; room.take(line, e.data, now); this.plan(); });
    ours.addEventListener('close', () => line.close()); ours.addEventListener('error', () => line.close());
    this.lines.set(line, this.last = Date.now()); this.beat ??= setInterval(() => this.look(), LOOK); this.plan(); return answer;
  }
  /** Lets go of lines that have gone dead, and of everybody once the room is only left open. */
  look() { const now = Date.now(), idle = now - this.last > IDLE; for (const [line, heard] of [...this.lines]) if (idle || now - heard > QUIET) line.close(); }
  /** Asks the room again when it wants to be, and clears it away once nobody has been in it for a while. */
  plan() {
    clearTimeout(this.timer); this.timer = undefined; const { room } = this, now = Date.now(), empty = !this.lines.size, at = empty ? now + EMPTY : room.wake; if (empty) { clearInterval(this.beat); this.beat = undefined; } if (at === undefined) return;
    this.timer = setTimeout(() => { if (!this.lines.size) { this.room = undefined; return; } room.tick(Date.now()); this.plan(); }, Math.max(5, at - now));
  }
}

/** The progress of one player. */
export class PlayerSave extends DurableObject {
  async open() { return await this.ctx.storage.get('save'); }
  /** Changes it, if the browser knew how it was: `v` is the count it had then. */
  async put(v, data, mark, fresh = false) {
    const was = await this.open(); if (fresh ? was : !was || was.v !== v) return { ok: false, now: was };
    const now = { v: (was?.v ?? 0) + 1, data, marks: [...was?.marks ?? [], mark].slice(-MARKS), at: Date.now() }; await this.ctx.storage.put('save', now); return { ok: true, now };
  }
}
