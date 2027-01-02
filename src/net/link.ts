import type { Deed, FromRoom, RoomState, ToRoom } from './talk';

/** A line to a room, from the browser's side. */
export class Link {
  room?: RoomState; you = 0; /** Address of the game for others at home, if this page was opened under a name only this computer knows. */ base?: string;
  onRoom: (r: RoomState, was?: RoomState) => void = () => {}; onWord: (id: number, s: number[]) => void = () => {}; /** Somebody else's power-up. */ onDeed: (id: number, d: Deed) => void = () => {};
  /** It is over: no such room, no place left, or the line broke. Never after `close`. */ onEnd: (why: 'none' | 'full' | 'lost') => void = () => {};
  private ws: WebSocket; private done = false; private timer = 0; /** Quickest answer so far, and how far the room's clock is ahead of ours by it, both in ms. */ private best = Infinity; private ahead = 0; private asked = 0;
  constructor(code: string | 'new', hi: Omit<Extract<ToRoom, { t: 'hi' }>, 't'>) {
    const { protocol, host } = location; this.ws = new WebSocket(`${protocol === 'https:' ? 'wss' : 'ws'}://${host}/room/${code}`);
    this.ws.onopen = () => { this.say({ t: 'hi', ...hi }); this.ping(); };
    this.ws.onmessage = e => { let m: FromRoom; try { m = JSON.parse(String(e.data)); } catch { return; } if (!this.done) this.hear(m); };
    this.ws.onclose = this.ws.onerror = () => this.end('lost');
  }
  get me() { return this.room?.friends.find(f => f.id === this.you); }
  get hosts() { return !!this.room && this.room.host === this.you; }
  /** Seconds since Go by the room's clock, below 0 before it; nothing until Go is set. Everybody's race runs on this, so that it is the same race. */
  get time() { const go = this.room?.go; return go === undefined ? undefined : (performance.now() + this.ahead - go) / 1000; }
  say(m: ToRoom) { if (this.ws.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(m)); }
  /** Where the car is. Left out while the line is still busy with older ones: news that waits is no news. */
  word(s: number[]) { if (this.ws.bufferedAmount < 2000) this.say({ t: 'at', s }); }
  close() { this.done = true; clearTimeout(this.timer); this.ws.close(); }

  private end(why: 'none' | 'full' | 'lost') { if (this.done) return; this.close(); this.onEnd(why); }
  /** Sets our clock by the room's: a few times quickly, then now and then. During a race the answer is not used, as the clock must not jump, but the room hears that we are still here. The quickest answer tells it best. */
  private ping() { this.say({ t: 'ping', at: performance.now() }); this.timer = window.setTimeout(() => this.ping(), this.asked++ < 8 ? 150 : 3000); }
  private hear(m: FromRoom) {
    if (m.t === 'room') { const was = this.room; this.you = m.you; this.room = m.room; this.onRoom(m.room, was); }
    else if (m.t === 'at') this.onWord(m.id, m.s);
    else if (m.t === 'do') this.onDeed(m.id, m); else if (m.t === 'pong') { const now = performance.now(), trip = now - m.at; if (this.room?.phase === 'race' && this.best < Infinity) return; if (trip <= this.best) { this.best = trip; this.ahead = m.now + trip / 2 - now; } }
    else if (m.t === 'where') { this.base = m.base; if (this.room) this.onRoom(this.room, this.room); } else if (m.t === 'no') this.end(m.why);
  }
}
