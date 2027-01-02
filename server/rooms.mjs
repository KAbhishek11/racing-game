// The rooms where friends meet, on this computer: a small WebSocket server that is part of `npm run dev` and `npm run preview` (vite.config.ts). What a room does is in src/net/room.ts; this only carries the messages.
import { createHash } from 'node:crypto';
import { networkInterfaces } from 'node:os';
import { Room, newCode } from '../src/net/room.ts';
import { LONGEST, readCode } from '../src/net/talk.ts';

/** Most rooms at once, how long an empty one stays for somebody who reloads the page, and how long a line may say nothing at all, in ms. */
const MOST = 200, EMPTY = 60_000, QUIET = 45_000;
/** The address of this computer for the others on the same Wi-Fi. */
const athome = () => Object.values(networkInterfaces()).flat().find(a => a && a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.'))?.address;

/** One message as it goes over the wire. kind: 1 text, 8 close, 9 ping, 10 pong. */
function frame(kind, data) {
  const n = data.length, head = n < 126 ? Buffer.from([0x80 | kind, n]) : n < 65536 ? Buffer.from([0x80 | kind, 126, n >> 8, n & 255]) : undefined; if (!head) throw new Error('Too long'); return Buffer.concat([head, data]);
}
/** Reads what a browser sends: calls `got` for each whole text, and answers pings. Anything out of order closes the line. */
export function wire(socket, got, gone) {
  let buf = Buffer.alloc(0), parts = [], open = true, heard = Date.now();
  const end = () => { if (!open) return; open = false; clearInterval(beat); gone(); socket.destroy(); }, send = (kind, data) => { if (open && socket.writable && socket.writableLength < 1 << 20) socket.write(frame(kind, data)); };
  const beat = setInterval(() => { if (Date.now() - heard > QUIET) end(); else send(9, Buffer.alloc(0)); }, 15_000); beat.unref();
  const close = () => { send(8, Buffer.from([0x03, 0xe8])); setTimeout(end, 200).unref(); };
  const read = d => {
    heard = Date.now(); buf = buf.length ? Buffer.concat([buf, d]) : d;
    while (open && buf.length >= 2) {
      const fin = buf[0] & 0x80, kind = buf[0] & 15, masked = buf[1] & 0x80; let n = buf[1] & 127, at = 2; if (buf[0] & 0x70 || !masked || n === 127) return end(); // a browser always masks, and nothing we read is this long
      if (n === 126) { if (buf.length < 4) return; n = buf.readUInt16BE(2); at = 4; } if (n > LONGEST * 4) return end(); if (buf.length < at + 4 + n) return;
      const key = buf.subarray(at, at + 4), data = Buffer.from(buf.subarray(at + 4, at + 4 + n)); for (let i = 0; i < n; i++) data[i] ^= key[i & 3]; buf = buf.subarray(at + 4 + n);
      if (kind === 8) { send(8, data.subarray(0, 2)); return end(); } if (kind === 9) { send(10, data); continue; } if (kind === 10) continue; if (kind === 1 ? parts.length : kind !== 0 || !parts.length) return end();
      parts.push(data); if (parts.reduce((a, p) => a + p.length, 0) > LONGEST * 4) return end(); if (fin) { const text = Buffer.concat(parts).toString('utf8'); parts = []; got(text); }
    }
  };
  socket.on('data', read); socket.on('error', end); socket.on('close', end); socket.setNoDelay?.(true); socket.setTimeout?.(0);
  return { send: text => send(1, Buffer.from(text)), close };
}

/** Takes the lines to /room/new and /room/<code> of a web server, and leaves all others alone. */
export function rooms(server) {
  const all = new Map(), timers = new Map();
  /** Asks the room again when it wants to be, and clears it away once nobody has been in it for a while. */
  const plan = r => {
    clearTimeout(timers.get(r)); const now = Date.now(), at = r.empty ? now + EMPTY : r.wake; if (at === undefined) { timers.delete(r); return; }
    timers.set(r, setTimeout(() => { if (r.empty) { all.delete(r.code); timers.delete(r); return; } r.tick(Date.now()); plan(r); }, Math.max(5, at - now)).unref());
  };
  server.on('upgrade', (req, socket, head) => {
    const ask = /^\/room\/([a-z]{1,12})(?:\?|$)/i.exec(req.url ?? ''); if (!ask) return; const key = req.headers['sec-websocket-key'], from = req.headers.origin; let same = true; try { same = !from || new URL(from).host === req.headers.host; } catch { same = false; }
    if (!key || !same) { socket.end('HTTP/1.1 400 Bad Request\r\n\r\n'); return; } // only the game itself, never some other page that is open
    socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64')}\r\n\r\n`);
    let room; if (ask[1].toLowerCase() === 'new') { if (all.size < MOST) { let code; do code = newCode(); while (all.has(code)); all.set(code, room = new Room(code)); } } else room = all.get(readCode(ask[1]) ?? '');
    const line = wire(socket, text => { if (!room) return; room.take(line, text, Date.now()); plan(room); }, () => { if (!room) return; room.gone(line, Date.now()); plan(room); });
    if (!room) { line.send(JSON.stringify({ t: 'no', why: 'none' })); line.close(); return; }
    const host = req.headers.host ?? '', ip = athome(); if (/^(localhost|127\.|\[::1\])/.test(host) && ip) line.send(JSON.stringify({ t: 'where', base: `http://${ip}:${host.split(':').at(-1)}/` })); plan(room); if (head.length) socket.emit('data', head);
  });
}
/** For vite.config.ts. */
export const friends = () => ({ name: 'rooms', configureServer: s => { if (s.httpServer) rooms(s.httpServer); }, configurePreviewServer: s => rooms(s.httpServer) });
