import { type Deed, type Friend, type FromRoom, LETTERS, CODE, LONGEST, type Phase, type Rides, type RoomState, SEATS, type ToRoom, WORD } from './talk.ts';

/** One open line to a browser. Whoever runs the room gives it these, and nothing else: on this computer that is server/rooms.mjs. */
export interface Line { send: (text: string) => void; close: () => void }
interface Seat { line: Line; me: Friend; /** Messages it may still send right now, and when that was worked out. */ left: number; at: number }

/** Seconds: how long the slowest may take to get ready, from there to Go, how long the others may still race once the first is home, and how long any race lasts at most. */
export const LOADING = 45, TO_GO = 4.4, LAST_CALL = 60, LONGEST_RACE = 600;
/** Messages a second from one browser, and how many at once. A race sends about 20. */ const RATE = 40, BURST = 80;

const plain = (s: unknown, or: string) => typeof s === 'string' ? s.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069<>&"]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 12).trim() || or : or;
const word = (s: unknown) => typeof s === 'string' && /^[a-z0-9_-]{1,24}$/i.test(s);
const dress = (l: unknown): Record<string, string> => l && typeof l === 'object' && !Array.isArray(l) ? Object.fromEntries(Object.entries(l).slice(0, 8).filter(([k, v]) => word(k) && word(v))) as Record<string, string> : {};
/** Kinds of vehicle that somebody may have one of. */ const KINDS = 5;
const garage = (r: unknown): Rides => r && typeof r === 'object' && !Array.isArray(r) ? Object.fromEntries(Object.entries(r).slice(0, KINDS).filter(([k, v]) => word(k) && v && word(v.id)).map(([k, v]) => [k, { id: v.id, look: dress(v.look) }])) : {};
export const newCode = (random: () => number = Math.random) => Array.from({ length: CODE }, () => LETTERS[Math.floor(random() * LETTERS.length)]).join('');

/**
 * A room for a few friends. It decides who is in, when a race starts and in which order they came home, and passes on where everybody is. It does not drive: every browser does that for its own car.
 * It knows no clock and no network of its own. `now` is always the time in ms, and after every call `wake` says when it wants to be asked again with `tick`.
 */
export class Room {
  code: string; race: string; private seed = 0; wake: number | undefined = undefined;
  private seats = new Map<Line, Seat>(); private phase: Phase = 'wait'; private round = 0; private go: number | undefined = undefined; private ids = 0; private until = 0; /** Those who raced and have left since: the results still name them if they got home. */ private left: Friend[] = [];
  constructor(code: string, race = 'dining') { this.code = code; this.race = race; }
  get empty() { return !this.seats.size; }
  get state(): RoomState { const all = [...this.seats.values()].map(s => s.me); return { code: this.code, host: all[0]?.id ?? 0, phase: this.phase, race: this.race, seed: this.seed, round: this.round, go: this.go, friends: [...all, ...this.left] }; }

  take(line: Line, text: string, now: number) {
    let m: ToRoom; if (text.length > LONGEST) { line.close(); return; } try { m = JSON.parse(text); } catch { return; } if (!m || typeof m !== 'object') return;
    const seat = this.seats.get(line); if (!seat) { if (m.t === 'hi') this.join(line, m, now); return; }
    seat.left = Math.min(BURST, seat.left + (now - seat.at) / 1000 * RATE); seat.at = now; if (seat.left < 1) return; seat.left--;
    const { me } = seat, racing = me.grid !== undefined;
    if (m.t === 'at') {
      if (this.phase !== 'race' && this.phase !== 'over' || !racing || !Array.isArray(m.s) || m.s.length !== WORD || !m.s.every(x => typeof x === 'number' && Math.abs(x) < 1e5)) return;
      const out = JSON.stringify({ t: 'at', id: me.id, s: m.s } satisfies FromRoom); for (const [l, s] of this.seats) if (s !== seat && s.me.grid !== undefined) l.send(out);
    } else if (m.t === 'ping') { if (typeof m.at === 'number') this.say(line, { t: 'pong', at: m.at, now }); }
    else if (m.t === 'me') { if (this.phase === 'load' || this.phase === 'race' && racing) return; /* too late to change */ if (m.name !== undefined) me.name = this.own(plain(m.name, me.name), me); if (m.rides !== undefined) me.rides = { ...me.rides, ...garage(m.rides) }; this.tell(); }
    else if (m.t === 'race') { if (me.id === this.state.host && (this.phase === 'wait' || this.phase === 'over') && word(m.race) && m.race !== this.race) { this.race = m.race; this.tell(); } }
    else if (m.t === 'do') {
      const { what, power, to, side } = m as Deed; if (this.phase !== 'race' || !racing || what !== 'use' && what !== 'hit' || !word(power) || what === 'hit' && to === undefined || to !== undefined && !(to !== me.id && [...this.seats.values()].some(s => s.me.id === to && s.me.grid !== undefined))) return;
      const out = JSON.stringify({ t: 'do', id: me.id, what, power, ...to !== undefined && { to }, ...side !== undefined && { side: side < 0 ? -1 : 1 } } satisfies FromRoom); for (const [l, s] of this.seats) if (s !== seat && s.me.grid !== undefined) l.send(out);
    }
    else if (m.t === 'start') { if (me.id === this.state.host && (this.phase === 'wait' || this.phase === 'over')) this.start(now); }
    else if (m.t === 'ready') { if (this.phase === 'load' && m.round === this.round && racing && !me.ready) { me.ready = true; this.check(now); this.tell(); } }
    else if (m.t === 'home') {
      if (this.phase !== 'race' || m.round !== this.round || !racing || me.home !== undefined || typeof m.time !== 'number' || !(m.time > 5) || m.time > (now - this.go!) / 1000 + 1) return;
      me.home = Math.round(m.time * 1000) / 1000; this.until = Math.min(this.until, now + LAST_CALL * 1000); this.check(now); this.tell();
    }
  }
  gone(line: Line, now: number) {
    const s = this.seats.get(line); if (!s) return; this.seats.delete(line); if (s.me.home !== undefined) this.left.push({ ...s.me, away: true }); this.check(now); this.tell();
  }
  tick(now: number) { if (this.wake === undefined || now < this.wake) return; if (this.phase === 'load') this.set(now); else if (this.phase === 'race') this.end(); this.tell(); }

  private join(line: Line, m: Extract<ToRoom, { t: 'hi' }>, now: number) {
    if (this.seats.size >= SEATS) { this.say(line, { t: 'no', why: 'full' }); line.close(); return; }
    const me: Friend = { id: ++this.ids, name: '', rides: garage(m.rides) }; if (!this.seats.size && !this.round && word(m.race)) this.race = m.race!; me.name = this.own(plain(m.name, `Player ${me.id}`), me); this.seats.set(line, { line, me, left: BURST, at: now }); this.tell();
  }
  /** Two friends with the same name get a number each. */
  private own(name: string, me: Friend) { const taken = [...this.seats.values()].filter(s => s.me !== me).map(s => s.me.name.toLowerCase()); if (!taken.includes(name.toLowerCase())) return name; for (let n = 2; ; n++) { const t = `${name.slice(0, 10).trim()} ${n}`; if (!taken.includes(t.toLowerCase())) return t; } }
  private start(now: number) {
    this.phase = 'load'; this.round++; this.seed = (Math.floor(now) * 31 + this.round * 7919) % 1e9; this.go = undefined; this.left = []; this.until = now + LOADING * 1000; this.wake = this.until; let i = 0;
    for (const { me } of this.seats.values()) { me.grid = i++; me.ready = false; me.home = undefined; } this.tell();
  }
  /** Goes on as soon as nobody has to be waited for any more. */
  private check(now: number) {
    const all = [...this.seats.values()].filter(s => s.me.grid !== undefined).map(s => s.me);
    if (this.phase === 'load') { if (!all.length) { this.phase = 'wait'; this.wake = undefined; } else if (all.every(f => f.ready)) this.set(now); } else if (this.phase === 'race') { if (all.every(f => f.home !== undefined)) this.end(); else this.wake = this.until; }
  }
  /** Everybody is ready, or has had time enough: the lights go on. */
  private set(now: number) { this.phase = 'race'; this.go = now + TO_GO * 1000; this.until = this.wake = this.go + LONGEST_RACE * 1000; }
  private end() { this.phase = 'over'; this.wake = undefined; }
  private say(line: Line, m: FromRoom) { line.send(JSON.stringify(m)); }
  private tell() { const room = this.state; for (const [line, s] of this.seats) this.say(line, { t: 'room', you: s.me.id, room }); }
}
