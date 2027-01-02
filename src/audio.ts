/**
 * Real recordings, prepared by tools/sounds/build.py and credited in public/sounds/CREDITS.md.
 * If a file cannot be loaded, that sound falls back to a simple synthesised one, or to silence.
 */
import type { SurfaceKind } from './path';
import type { PowerId } from './power';
import { onSettings, settings } from './settings';
import { read, store } from './store';

/** Everything but music runs through `effects`: sounds by way of `sfx`, which has the room's echo, or `dry`, which has none. `ride`, `air` and `score` are what a pause turns down. */
let ctx: AudioContext | undefined, master: GainNode, effects: GainNode, sfx: GainNode, dry: GainNode, music: GainNode, ride: GainNode, air: GainNode, score: GainNode, wet: GainNode, noise: AudioBuffer, muted = read<number>('mute', 0) === 1;
/** ?mute keeps the page silent for testing: nothing can turn it up, and the player's saved setting is left alone. */
const silent = new URLSearchParams(location.search).has('mute');

export type Surface = SurfaceKind | 'none';
export type EngineKind = 'car' | 'bike' | 'plane' | 'copter' | 'paper';
/** Optional detail for engineTick; every field has a sensible fallback. */
export interface Ride {
  /** What the wheels are on. */ surface?: Surface;
  /** 0..1, how hard the motor is working (accelerating or climbing). Estimated from speed changes when omitted. */ load?: number;
  /** 0..1, rubbing along a wall or lip. */ scrape?: number;
  /** Cars and bikes, 0..1: how far the gas is down. The motor idles without it and comes up with it, also standing still. Left out, it is taken to be down. */ throttle?: number;
  /** Distance along the track, so clicks land on the moulded joints. */ s?: number;
  /** Planes, -1 climbing hard to 1 diving hard. */ dive?: number;
  /** Helicopters, -1 sinking fast to 1 climbing hard. Taken from `dive` when omitted. */ climb?: number;
  /** Bikes, 0..1, how far the front wheel is up. */ wheelie?: number;
  /** Planes, 0..1, how tightly it is turning. The skid setting is used when omitted. */ turn?: number;
  /** Paper planes, 0..1, how far into a stall. Estimated from the speed when omitted. */ stall?: number;
}

/** Loops and the length in seconds of one turn. Each file repeats a little of itself at both ends; see build.py. */
export const LOOPS = {
  motor_low: 1.22408, motor_high: 5.1966, wheels_spin: 2.24048, buzz: 2.153832, rotor: 3.272721, prop: 4.2749, whir: 3.1032, rush: 4.59814, flutter: 3.4766, rustle: 3.5881, wind: 5.32027, skid: 1.19884, scrape: 2.1334,
  roll_track: 2.15646, roll_table: 2.15646, roll_wood: 2.69619, roll_metal: 2.69619, roll_card: 2.69619, roll_soft: 2.4, roll_paper: 2.4, roll_stone: 2.1, roll_felt: 2.4,
  room_kitchen: 14, room_cosy: 9.36157, room_attic: 14, room_garden: 14, room_seaside: 14, room_games: 14, room_garage: 11, room_van: 14, room_sky: 14,
  music_car: 67.764694, music_bike: 64.719161, music_plane: 66.980998, music_paper: 82.299161, music_copter: 52.0, music_menu: 54.857143,
};
export const SHOTS = [
  'knock1', 'knock2', 'knock3', 'knock4', 'slam1', 'slam2', 'wood1', 'wood2', 'wood3', 'table', 'tray', 'card1', 'card2', 'paper', 'cloth', 'joint1', 'joint2', 'clatter',
  'boost1', 'boost2', 'pad1', 'pad2', 'jump1', 'jump2', 'fall', 'chirp1', 'chirp2', 'chirp3',
  'spring1', 'spring2', 'slip1', 'slip2', 'stick1', 'stick2', 'crumbs1', 'crumbs2', 'gust1', 'gust2', 'glock_low', 'bell', 'bar_f4', 'bar_c5', 'bar_g5', 'bar_f6',
  'tap1', 'tap2', 'tap3', 'tick1', 'tick2', 'tick3', 'press1', 'press2', 'let_go', 'step', 'toy1', 'toy2', 'drawer_out', 'drawer_in', 'thump', 'latch1', 'latch2', 'dull1', 'dull2', 'bead1', 'bead2', 'van_chime', 'van_far', 'hatch',
] as const;
type LoopName = keyof typeof LOOPS; type ShotName = typeof SHOTS[number]; type Name = LoopName | ShotName;

// ---- Loading ------------------------------------------------------------------------------------------------------
interface Clip { buf: AudioBuffer; /** Where the sound itself begins; browsers leave different amounts of encoder silence. */ at: number }
const bank = new Map<Name, Clip>(), asked = new Map<Name, Promise<void>>(), failed: Name[] = [];
/** For checking a build: how many sounds are ready, and any that did not load. */
export const loaded = () => ({ ready: bank.size - failed.filter(n => bank.has(n)).length, failed: [...failed] });

const get = (name: Name) => fetch(`${import.meta.env.BASE_URL}sounds/${name}.m4a`, { priority: ctx ? 'auto' : 'low' }).then(r => { if (!r.ok) throw r.status; return r.arrayBuffer(); });
/** What the very first press needs, fetched before it comes: a browser lets nothing sound until then, and a flourish that has to be downloaded first would be late. */
const early = new Map<Name, Promise<ArrayBuffer | undefined>>(); if (typeof document !== 'undefined' && !silent) for (const n of ['press1', 'press2', 'tick1', 'tick2', 'tick3', 'tap1', 'tap2', 'tap3', 'toy1', 'toy2', 'thump', 'bar_f4', 'bar_c5', 'bar_g5', 'bar_f6', 'glock_low'] as const) early.set(n, get(n).catch(() => undefined));
function load(name: Name) {
  let p = asked.get(name); if (p || !ctx) return p ?? Promise.resolve(); const c = ctx;
  p = (early.get(name) ?? Promise.resolve(undefined)).then(b => b ?? get(name)).then(b => c.decodeAudioData(b)).then(buf => {
    let at = 0; if (!(name in LOOPS)) { const d = buf.getChannelData(0), n = Math.min(d.length, buf.sampleRate * .15); let top = 0, i = 0; for (const v of d) top = Math.max(top, Math.abs(v)); while (i < n && Math.abs(d[i]) < top * .02) i++; at = i < n ? Math.max(0, i / buf.sampleRate - .001) : 0; }
    bank.set(name, { buf, at });
  }).catch(() => { failed.push(name); if (name in LOOPS && !name.startsWith('music')) bank.set(name, { buf: standIn(c, name as LoopName), at: 0 }); });
  asked.set(name, p); return p;
}
/** A plain loop for one that did not load: a soft buzz for motors, filtered noise for everything else. */
function standIn(c: AudioContext, name: LoopName) {
  const n = Math.ceil(c.sampleRate * (LOOPS[name] + .25)), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0), hz = { motor_low: 700, motor_high: 1500, buzz: 208, prop: 262, whir: 786 }[name as string], dull = name.startsWith('room') ? .02 : /^(wind|roll_soft|roll_felt)$/.test(name) ? .05 : .2, vol = name.startsWith('room') ? .03 : .1; let low = 0;
  const turn = LOOPS[name], tuned = hz && Math.round(hz * turn) / turn; for (let i = 0; i < n; i++) { low += (noise.getChannelData(0)[Math.floor(i % (turn * c.sampleRate))] - low) * dull; const w = tuned ? 2 * Math.PI * tuned * i / c.sampleRate : 0; d[i] = tuned ? (Math.sin(w) + .4 * Math.sin(2 * w) + .2 * Math.sin(3 * w)) * .05 : low * vol; }
  return buf;
}

/** Slider to gain. Ears judge loudness by ratios, so half way is a quarter of the power's amplitude (-12 dB) and sounds about half as loud. Music was balanced with its slider at .8. */
const curve = (x: number, full = 1) => { const v = Math.min(1, Math.max(0, Number.isFinite(x) ? x : full)) / full; return v * v; };
const MUSIC = .8, glide = (g: GainNode, v: number, tc = .02) => g.gain.setTargetAtTime(v, ctx!.currentTime, tc);
onSettings(s => { if (ctx) { glide(music, curve(s.music, MUSIC)); glide(effects, curve(s.effects)); } });

export function unlock() {
  if (!ctx) {
    ctx = new AudioContext(); master = ctx.createGain(); master.gain.value = silent || muted ? 0 : .8;
    const comp = ctx.createDynamicsCompressor(); master.connect(comp).connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 6, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const bus = (v: number, to: AudioNode) => { const g = ctx!.createGain(); g.gain.value = v; g.connect(to); return g; };
    effects = bus(curve(settings.effects), master); sfx = bus(.9, effects); dry = bus(.9, effects); ride = bus(1, sfx); air = bus(1, effects); music = bus(curve(settings.music, MUSIC), master); score = bus(1, music);
    // A short furnished-room echo, so everything sounds like it is happening indoors.
    const len = Math.floor(ctx.sampleRate * .38), ir = ctx.createBuffer(2, len, ctx.sampleRate), conv = ctx.createConvolver();
    for (let ch = 0; ch < 2; ch++) { const x = ir.getChannelData(ch); let low = 0; for (let i = 0; i < len; i++) { low += ((Math.random() * 2 - 1) - low) * (.55 - .4 * i / len); x[i] = low * Math.exp(-i / len * 6.5) * (i < 90 ? 0 : 1); } }
    conv.buffer = ir; wet = ctx.createGain(); wet.gain.value = INDOORS; sfx.connect(conv).connect(wet).connect(effects);
    // Buttons first, as those are heard first. Rooms and music wait for a race.
    void Promise.all([...PRESS, ...TICK, ...TAP].map(load)).then(() => { for (const n of [...MENU, 'rush', 'roll_track', ...SHOTS] as const) void load(n); for (const n in LOOPS) if (!/^(room|music)/.test(n)) void load(n as LoopName); });
  }
  if (ctx.state !== 'running') void ctx.resume();
  menu();
}
// Nothing plays on from a tab or an app that has been put away.
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (ctx) void (document.hidden ? ctx.suspend() : ctx.resume()); });
// A call or an alarm on a phone stops the sound for good: the next touch or key brings it back.
if (typeof document !== 'undefined') for (const e of ['pointerup', 'touchend', 'keydown']) document.addEventListener(e, () => { if (ctx && ctx.state !== 'running' && !document.hidden) void ctx.resume(); }, true);
export const isMuted = () => silent || muted;
export function toggleMute() { if (silent) return true; muted = !muted; store.set('mute', muted ? '1' : '0'); if (ctx) glide(master, muted ? 0 : .8); return muted; }
/** Pausing: the vehicle and the room fall silent and the tune steps back, but buttons and the volume sliders can still be heard. */
export function suspend(on: boolean) { if (!ctx) return; glide(ride, on ? 0 : 1, on ? .03 : .12); glide(air, on ? 0 : 1, .12); glide(score, on ? .5 : 1, .12); }

// ---- Synthesised stand-ins ----------------------------------------------------------------------------------------
function tone(type: OscillatorType, f0: number, f1: number, dur: number, vol: number, when = 0) {
  if (!ctx) return; const t = ctx.currentTime + when, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g).connect(sfx); o.start(t); o.stop(t + dur + .02);
}
function hiss(f0: number, f1: number, q: number, dur: number, vol: number, when = 0, attack = 0) {
  if (!ctx) return; const t = ctx.currentTime + when, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise; s.loop = true; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  if (attack) { g.gain.setValueAtTime(.001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); } else g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(f).connect(g).connect(sfx); s.start(t, Math.random() * 5); s.stop(t + dur + .02);
}
/** A small hollow knock: a click plus a few short notes. */
function clack(vol: number, when: number, pitch: number) { hiss(3400 * pitch, 1300 * pitch, .9, .028, .75 * vol, when); tone('sine', 760 * pitch, 715 * pitch, .075, .42 * vol, when); tone('sine', 210 * pitch, 95, .07, .5 * vol, when); }
const bar = (f: number, vol: number, when: number) => { tone('sine', f, f, .34, vol, when); tone('sine', f * 3.93, f * 3.93, .07, vol * .35, when); };
function standInShot(name: ShotName, vol: number, when: number, rate: number) {
  const n = name.replace(/\d$/, ''), v = vol * .5;
  if (/^(boost|pad|jump|fall|spring|gust)$/.test(n)) hiss(500 * rate, n === 'fall' ? 380 : 3200 * rate, .9, .55, v, when, .08);
  else if (/^(glock|bar_|bell)/.test(name)) bar((BARS.find(b => b[0] === name)?.[1] ?? (name === 'bell' ? 2640 : 1576)) * rate, v * .7, when);
  else if (/^(chirp|paper|cloth|slip|stick|crumbs)$/.test(n)) hiss(1500 * rate, 1100 * rate, 3, .12, v * .4, when);
  else clack(v * (/^(joint|tick|press|let_go|step|bead|latch)$/.test(n) ? .5 : 1), when, rate * (/^(wood|table|card|thump|dull|drawer)/.test(n) ? .6 : 1));
}

// ---- One-shots ----------------------------------------------------------------------------------------------------
const last: Record<string, number> = {};
/** Heard in the menus, so fetched first. */
const MENU = ['let_go', 'step', 'toy1', 'toy2', 'drawer_out', 'drawer_in', 'dull1', 'dull2', 'latch1', 'latch2', 'bar_f4', 'bar_c5', 'bar_g5', 'bar_f6', 'glock_low', 'paper', 'card1', 'card2', 'thump', 'bead1', 'bead2', 'slam1', 'bell'] as const;
/** Optional tailoring of a take: no echo, filters in Hz, a slower start, an early end (seconds heard, faded out), how far in to begin. */
interface Cut { dry?: boolean; lp?: number; hp?: number; rise?: number; end?: number; from?: number; /** Where it goes instead of the usual way out. */ to?: AudioNode }
/** Plays one of several takes, never the same take twice running, each a touch different in pitch. */
function hit(names: readonly ShotName[], vol: number, when = 0, rate = 1, wander = .05, cut?: Cut) {
  if (!ctx) return; const key = names[0]; let i = Math.floor(Math.random() * names.length); if (names.length > 1 && i === last[key]) i = (i + 1) % names.length; last[key] = i;
  const clip = bank.get(names[i]), r = rate * (1 + (Math.random() - .5) * 2 * wander); const at = ctx.currentTime + when; if (clip) { shot(clip, vol, at, r, cut); return; }
  // Still on its way, as on the very first press: a moment late is better than a beep. If it never comes, the stand-in does.
  const p = load(names[i]); if (failed.includes(names[i])) { standInShot(names[i], vol, when, r); return; }
  void p.then(() => { const c = bank.get(names[i]), late = ctx!.currentTime - at; if (late > .25) return; if (c) shot(c, vol, Math.max(at, ctx!.currentTime), r, cut); else standInShot(names[i], vol, Math.max(0, -late), r); });
}
function shot(clip: Clip, vol: number, at: number, rate: number, cut?: Cut) {
  const c = ctx!, s = c.createBufferSource(), g = c.createGain(); s.buffer = clip.buf; s.playbackRate.value = rate; let n: AudioNode = s;
  if (cut?.hp) { const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = cut.hp; n = n.connect(f); } if (cut?.lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut.lp; n = n.connect(f); }
  if (cut?.rise) { g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + cut.rise); } else g.gain.value = vol;
  n.connect(g).connect(cut?.to ?? (cut?.dry ? dry : sfx)); s.start(at, clip.at + (cut?.from ?? 0));
  if (cut?.end) { g.gain.setTargetAtTime(0, at + cut.end, .025); s.stop(at + cut.end + .2); }
}
/** A few moments of one of the loops, as something passes: it swells to `vol` at `peak` seconds and is gone by `sec`, sliding from one speed to another. It begins anywhere in the loop, so no two are alike. */
function pass(name: LoopName, vol: number, when: number, sec: number, peak: number, r0: number, r1: number, cut: { hp?: number; lp?: number } = {}) {
  const clip = ctx && bank.get(name); if (!ctx || !clip) return; const c = ctx, t = c.currentTime + when, s = c.createBufferSource(), g = c.createGain(), L = LOOPS[name]; s.buffer = clip.buf; s.loop = true; s.loopStart = .1; s.loopEnd = .1 + L; let n: AudioNode = s;
  for (const type of ['highpass', 'lowpass'] as const) { const hz = type === 'highpass' ? cut.hp : cut.lp; if (!hz) continue; const f = c.createBiquadFilter(); f.type = type; f.frequency.value = hz; f.Q.value = .4; n = n.connect(f); }
  s.playbackRate.setValueAtTime(r0, t); s.playbackRate.linearRampToValueAtTime(r1, t + sec); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + peak); g.gain.setTargetAtTime(0, t + peak, (sec - peak) / 4.5);
  n.connect(g).connect(sfx); s.start(t, .1 + Math.random() * L); s.stop(t + sec + .25);
}
const SOFT = ['knock1', 'knock2'] as const, HARD = ['knock3', 'knock4'] as const, SLAM = ['slam1', 'slam2'] as const, WOOD = ['wood1', 'wood2', 'wood3'] as const, CARD = ['card1', 'card2'] as const, JOINT = ['joint1', 'joint2'] as const;
// The interface: knuckles on a table, a radio's button, wooden toys, a drawer, a latch, beads.
const TICK = ['tick1', 'tick2', 'tick3'] as const, TAP = ['tap1', 'tap2', 'tap3'] as const, PRESS = ['press1', 'press2'] as const, TOY = ['toy1', 'toy2'] as const, DULL = ['dull1', 'dull2'] as const, BEAD = ['bead1', 'bead2'] as const;
/** Four bars of a concert marimba, each with the pitch it was recorded at. */
const BARS = [['bar_f4', 349], ['bar_c5', 525], ['bar_g5', 783], ['bar_f6', 1395]] as const;
/** A wooden note, from whichever real bar is nearest. `hold` lays a hand on it after so many seconds, so quick notes stay quick. */
const note = (f: number, vol: number, when = 0, hold?: number) => { const [name, hz] = BARS.reduce((a, b) => Math.abs(Math.log(f / b[1])) < Math.abs(Math.log(f / a[1])) ? b : a); hit([name], vol, when, f / hz, .001, { end: hold }); };
/** A little light on top of a wooden note: a child's glockenspiel, kept low and soft so it never pierces. */
const chime = (f: number, vol: number, when = 0, hold?: number) => hit(['glock_low'], vol, when, f / 1576, .001, { lp: 4500, end: hold });
/** Runs up the bars, growing as it goes. */
const run = (notes: number[], step: number, from: number, vol: number) => notes.forEach((f, i) => note(f, vol * (.75 + .5 * i / notes.length), from + i * step, .4));
/** The steps that caught and counted stars climb: a five-note scale, so any of them sound well together. */
const CLIMB = [784, 880, 1047, 1175, 1319, 1568, 1760];
/** What a small toy sounds like touching down on each thing in the house. */
function touch(on: SurfaceKind, vol: number, when = 0, rate = 1) {
  switch (on) {
    case 'track': hit(SOFT, vol, when, rate * .95); break;
    case 'table': hit(['table'], vol, when, rate); break;
    case 'wood': hit(WOOD, vol * .9, when, rate * .85); break;
    case 'metal': hit(['tray'], vol * 1.1, when, rate); break;
    case 'card': hit(CARD, vol, when, rate); break;
    case 'book': hit(CARD, vol * .6, when, rate * 1.25); hit(['paper'], vol * .8, when, rate); break;
    case 'stone': hit(['table'], vol, when, rate * 1.25); break;
    case 'felt': case 'cloth': hit(['cloth'], vol * 1.2, when, rate); break;
  }
}

const heard: Record<string, number> = {};
/** Seconds since this sound last began, or 0 if that is under `least` and it should be left out, so nothing asked for again and again can pile up. */
function since(what: string, least: number) { if (!ctx) return 0; const gap = ctx.currentTime - (heard[what] ?? -9); if (gap < least) return 0; heard[what] = ctx.currentTime; return gap; }

export const play = {
  // ---- Stars and the garage
  /** A star caught on the track: a bead and two quick notes. n is how many in a row, so the notes climb. */
  pickup: (n = 0) => { const i = Math.min(5, Math.max(0, Math.round(n) || 0)); hit(BEAD, .3, 0, 1.1); note(CLIMB[i], .5, 0, .09); note(CLIMB[i + 1], .5, .06, .2); chime(CLIMB[i + 1] * (i ? 1 : 2), .14, .06, .2); },
  /** One star counted into the purse: beads on a string, n from 0. */
  pay: (n = 0) => { const f = CLIMB[Math.min(6, Math.max(0, Math.round(n) || 0))]; hit(BEAD, .4, 0, f / 1120, .01); note(f, .13, 0, .06); },
  /** A vehicle unlocked: the latch gives, the toy is set down on the table, and the bars run up to a warm chord. */
  bought: () => { quieten(1.8); hit(['latch1'], .5); hit(['latch2'], .6, .11); hit(TOY, .6, .27, .95); hit(['thump'], .35, .272, 1.15); run([523, 659, 784, 1047], .08, .34, .5); [523, 784, 1047, 1319].forEach((f, i) => note(f, .5 - i * .05, .68 + i * .012, .75)); chime(1047, .16, .7); chime(1568, .16, .78); },
  /** Not enough stars yet: two soft notes, down a step. No scolding. */
  short: () => { hit(DULL, .3); note(392, .42, .01, .12); note(330, .42, .13, .22); },
  /** Another vehicle comes on show: a wooden toy set down on the table, one end and then the other. */
  swap: () => { hit(TOY, .5, 0, 1, .04); hit(TAP, .22, .05, .9); },

  // ---- The workshop
  /** Paint goes on: the brush is laid down, one soft sweep, and a drop falls back into the tin. */
  paint: () => { if (!since('paint', .06)) return; hit(['cloth'], .5, 0, 1.15, .06, { lp: 3600 }); hit(['paper'], .2, .03, .75, .06, { lp: 2400, rise: .05, end: .16 }); note(587, .2, .1, .09); note(880, .2, .16, .14); },
  /** A part clicks on: it touches, then snaps home. */
  part: () => { if (!since('part', .06)) return; hit(TICK, .24, 0, .9); hit(TOY, .42, .05, 1.08); hit(PRESS, .3, .052, .92); note(659, .18, .06, .12); },
  /** A sticker is pressed on with a thumb and smoothed flat. */
  sticker: () => { if (!since('sticker', .06)) return; hit(TAP, .34, 0, .85); hit(['paper'], .3, .045, 1.05, .05, { lp: 3800, rise: .03, end: .2 }); hit(TAP, .16, .2, 1); },
  /** Something comes off again and is laid on the table. */
  takeOff: () => { if (!since('takeOff', .06)) return; hit(['let_go'], .24, 0, 1.05); hit(TAP, .26, .07, .85); },

  // ---- Buttons
  click: () => hit(PRESS, .5), pick: () => { hit(PRESS, .5); hit(TAP, .3, .004, .85); note(784, .34, .015, .08); note(1047, .4, .085, .16); },
  /** A switch in the settings: down and a little higher for on, back up and lower for off. */
  toggle: (on: boolean) => { if (on) { hit(PRESS, .5, 0, 1.12, .03); hit(TICK, .2, .035, 1.05); } else hit(['let_go'], .5, 0, .86, .03); },
  /** A panel over the page is a drawer: pulled out to its stop, and pushed home. */
  open: () => { hit(PRESS, .2, 0, 1.05); hit(['drawer_out'], .6, 0, 1.06, .04, { from: .125 }); }, close: () => hit(['drawer_in'], .52, 0, 1, .04),

  // ---- The race
  count: () => { hit(TAP, .25, 0, .85); note(523, .7, 0, .4); note(1047, .16, 0, .3); }, go: () => { hit(TAP, .35); note(523, .4); [1047, 1319, 1568].forEach((f, i) => note(f, .55 - i * .1, i * .015)); chime(1047, .2, .01); },
  boost: () => hit(['boost1', 'boost2'], .8), pad: () => { hit(['pad1', 'pad2'], .8); hit(SOFT, .3, 0, 1.2); },
  /** power 0..1; what sets the timbre: another toy, the table's furniture, or the track wall. */
  hit: (power = 1, what: 'toy' | 'wood' | 'wall' = 'toy') => {
    const p = Math.min(1, Math.max(0, power)), v = .25 + p * .65, heavy = Math.max(0, p - .45) * 1.5;
    hit(p < .4 ? SOFT : HARD, v * .8); if (heavy) hit(SLAM, heavy, .002, what === 'wall' ? 1.1 : 1);
    if (what === 'wood') hit(WOOD, v * .9); else if (what === 'toy') hit(SOFT, v * .45, .05 + Math.random() * .02, 1.15);
  },
  drift: () => { note(784, .3, 0, .1); note(1175, .3, .08, .25); }, gate: () => { note(880, .55, 0, .12); note(1319, .5, .07, .3); chime(1319, .2, .07); }, miss: () => { hit(DULL, .4); note(392, .55, 0, .15); note(311, .55, .13, .35); },
  jump: () => hit(['jump1', 'jump2'], .7),
  /** Pass what the car came down on (card is the cereal-box ramp) and how hard, 0 to 1. A light one is only the tyres; the frame knocks and rattles in a heavy one. */
  land: (on: SurfaceKind = 'card', power = .7) => { const p = Math.min(1, Math.max(0, power)); touch(on, .3 + .6 * p); if (p > .15) { hit(HARD, .65 * p, .004, 1 - .16 * p); hit(SOFT, .45 * p, .075); } if (p > .45) hit(SOFT, .24 * p, .15, 1.12); },
  /** Off the edge of the table, and down after so many seconds: air, a small toy on the floor, and one last knock. */
  fall: (sec = .72) => { const t = Math.min(.8, Math.max(.05, sec)); if (t > .25) hit(['fall'], .6 * Math.min(1, t / .6)); hit(['table'], .55, t, .8); hit(['clatter'], .42, t + .01); hit(SOFT, .2, t + .3, 1.1); },
  /** Into something that stands on the table: a soft knock, and a deeper one if it was fast. */
  bump: (power = .5) => { const p = Math.min(1, Math.max(0, power)); hit(p < .5 ? SOFT : HARD, .3 + .35 * p, 0, .95); hit(WOOD, .18 + .3 * p, .003, .9); if (p > .5) hit(['thump'], .35 * p, .004, 1.2); },
  /** A power-up goes into the slot: heavier than a star. */
  picked: () => { hit(PRESS, .45); hit(TOY, .5, .03, .9); hit(['latch2'], .3, .09, 1.15); note(523, .4, .03, .1); note(784, .45, .11, .22); chime(784, .14, .11); },
  /** The three that are let loose on others, and the horns going up. The turbo is a deep boost with a second one on top. */
  turbo: () => { hit(['boost1', 'boost2'], .9, 0, .8); hit(['pad1', 'pad2'], .6, .06, .9); hit(['thump'], .4, 0, 1.2); }, armed: () => { hit(['latch1'], .5, 0, .8); hit(['latch2'], .6, .09, .85); hit(['thump'], .4, .1, .9); note(262, .4, .1, .16); note(392, .4, .2, .28); },
  glue: () => { hit(['slip2'], .5, 0, 1.3); hit(['spring1', 'spring2'], .4, 0, .8); hit(['jump1', 'jump2'], .4, .02, 1.3); }, gale: () => { quieten(.7); hit(['gust1', 'gust2'], 1, 0, .85); hit(['gust1', 'gust2'], .7, .13, 1.15); hit(['jump1', 'jump2'], .5, .02, .7); },
  /** What they do when they land. */
  glued: () => { hit(['stick1', 'stick2'], .9, 0, .85); hit(['slip2'], .4, .05, .8); hit(['thump'], .3, 0, 1.3); }, knocked: (n = 0) => { const at = n * .07; hit(['slam1'], .55, at, 1.1); hit(['thump'], .75, at, .95); hit(HARD, .6, at); hit(['spring1', 'spring2'], .35, at + .12, 1.2); if (!n) { note(1047, .3, .1, .1); note(1319, .3, .17, .25); } },
  /** One of them lands on the player: right at the ear, and the two wooden notes go down instead of up. Glue is a wet slap and the motor bogging; a knock is the frame taking it, and the spring of being thrown. */
  hurt: (what: 'glue' | 'knock') => {
    if (what === 'glue') { hit(['stick1', 'stick2'], .95, 0, .62, .03); hit(['slip2'], .55, .03, .6); hit(['thump'], .5, 0, .9); note(392, .36, .1, .14); note(294, .4, .24, .3); return; }
    quieten(.8); hit(['slam2'], .75, 0, .85, .03); hit(['thump'], .95, .003, .8); hit(['clatter'], .4, .06, 1.1); hit(['spring1', 'spring2'], .3, .14, .75); note(523, .34, .1, .12); note(349, .42, .22, .32);
  },
  /** A friend uses one, so many units away: the same thing with the air between, duller and quieter until there is nothing left to hear. */
  afar: (id: PowerId, distance: number) => {
    const k = Math.max(0, 1 - Math.max(0, distance || 0) / 130); if (k < .12 || !since(`afar-${id}`, .12)) return; const v = .5 * k ** 1.5, cut = { lp: 900 + 4200 * k * k };
    if (id === 'turbo') { hit(['boost1', 'boost2'], v, 0, .8, .05, cut); hit(['thump'], v * .5, 0, 1.2, .05, cut); } else if (id === 'ram') { hit(['latch2'], v * .9, 0, .85, .05, cut); hit(['thump'], v * .6, .02, .9, .05, cut); }
    else if (id === 'glue') { hit(['slip2'], v * .8, 0, 1.3, .05, cut); hit(['spring1', 'spring2'], v * .6, 0, .8, .05, cut); } else { hit(['gust1', 'gust2'], v * 1.3, 0, .85, .05, cut); hit(['gust1', 'gust2'], v * .7, .13, 1.15, .05, cut); }
  },
  /** Nobody near enough. */
  nobody: () => { if (!since('nobody', .3)) return; hit(['latch1'], .3, 0, 1.1); hit(DULL, .35, .05); note(330, .3, .03, .12); },
  /** Spring pad; wading into honey; crumbs under the wheels; caught by moving air. */
  spring: () => { hit(['spring1', 'spring2'], .85); hit(['jump1', 'jump2'], .35, .03, 1.2); }, stick: () => hit(['stick1', 'stick2'], .85), rattle: () => { hit(['crumbs1', 'crumbs2'], .8); hit(JOINT, .3, .05, .8); }, gust: () => hit(['gust1', 'gust2'], .8),
  /** Losing grip. Pass what was spilt if known: flour is dry, ice squeaks, anything else is wet. */
  slip: (on?: string) => { hit(on === 'flour' ? ['slip1'] : on === 'ice' ? ['chirp1', 'chirp2', 'chirp3'] : on ? ['slip2'] : ['slip1', 'slip2'], .8, 0, on === 'butter' ? .85 : 1); hit(['chirp1', 'chirp2', 'chirp3'], .15, .06, .8); },
  /** A car is put back on the track, as if by hand. */
  back: () => { hit(CARD, .3, 0, 1.2); hit(SOFT, .5, .07); note(392, .35, .1, .12); note(587, .4, .2, .3); },
  lap: () => { hit(['bell'], .6, 0, 1, .001, { lp: 5000 }); note(784, .4, .1, .15); note(1047, .4, .19, .4); },
  win: () => { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => { const t = i * .135 + Math.random() * .008, v = .85 + Math.random() * .15; note(f, .6 * v, t, i < 5 ? .3 : undefined); note(f * 2, .25 * v, t + .004, .25); }); note(1319, .35, .7); note(1568, .3, .72); chime(1047, .2, .7); hit(['bell'], .4, .82, 1, .001, { lp: 5000 }); },
  lose: () => [523, 466, 392, 330].forEach((f, i) => note(f, .6, i * .21, i < 3 ? .22 : .7)),

  // ---- Menus. All small wooden and plastic things, with a marimba for notes, tuned to C as the menu tune is, so any two may overlap.
  /** Focus moves from one thing to another: a fingertip on wood. Quieter still while a key is held down. */
  move: () => { if (!ctx) return; const gap = ctx.currentTime - moved; if (gap < .045) return; moved = ctx.currentTime; hit(TICK, gap < .2 ? .24 : .4, 0, 1, .06, { dry: true }); },
  /** Back out of a screen: the button comes up, and the two notes of `pick` go down instead of up. Light and quick, as it is pressed many times in a row. */
  menuBack: () => { hit(['let_go'], .26, 0, 1.15); hit(['step'], .42, .004, 1, .01); },
  /** Not yet: the latch is tried and holds. */
  locked: () => { hit(['latch1'], .34); hit(DULL, .4, .05); hit(['latch1'], .22, .115, .9); hit(DULL, .34, .15, .85); },
  /** A piece of toy track clicks into place: it touches, then snaps. */
  track: () => { hit(TICK, .26, 0, .9); hit(TOY, .3, .06, 1.1); hit(PRESS, .26, .062, .95); },
  /** The key turns, tick, tick, clunk, and two notes open up. */
  unlock: () => { hit(TICK, .4); hit(TICK, .45, .08, .94); hit(['latch2'], .7, .18); hit(DULL, .35, .185); note(784, .4, .27, .12); note(1047, .45, .35, .4); chime(1047, .1, .35); },
  /** A room lights up: a run up the bars, and a glint at the top. */
  reveal: () => { quieten(1.1); hit(TAP, .25); run([523, 659, 784, 1047, 1319], .07, 0, .5); note(1047, .25, .37, .5); chime(1047, .16, .36); chime(1568, .13, .45); },
  /** One of up to three stars: a stamp and a note. C, then E, then G, each a little bigger. */
  star: (n: 1 | 2 | 3) => { const k = Math.min(3, Math.max(1, Math.round(n) || 1)), f = [1047, 1319, 1568][k - 1]; quieten(.8); hit(['thump'], .3 + k * .06, 0, 1.25); hit(TOY, .22, .002); note(f / 2, .4 + k * .06, .012, .45); note(f, .32 + k * .05, .015, .45); chime(f, .08 + k * .03, .015); if (k === 3) { note(1047, .3, .09, .5); chime(1047, .14, .12); } },
  /** A big rubber stamp: down with all its weight, then the paper lets go. */
  stamp: () => { quieten(.8); hit(['thump'], .85, 0, .95); hit(['slam1'], .22, .002, .9); hit(DULL, .45, .003, .85); hit(['paper'], .3, .16, .9, .05, { lp: 4000 }); },
  /** The page turns between screens: a sheet lifts, sweeps past and lands. */
  page: () => { hit(['paper'], .55, 0, .8, .05, { lp: 3200 }); hit(['paper'], .3, .07, .95, .05, { lp: 3800, rise: .04 }); hit(TAP, .14, .2, .8); },
  /** A whole new house: the lock gives, a long run up, and the bars land together. */
  house: () => { quieten(2.2); play.unlock(); run([392, 523, 659, 784, 1047, 1319], .08, .46, .42); hit(['thump'], .4, 1, 1.1); [392, 523, 784, 1047, 1319].forEach((f, i) => note(f, .42 - i * .03, 1 + i * .012)); chime(1047, .16, 1.01); chime(1568, .15, 1.1); },
  /** 3, 2, 1 after a pause, stepping up; 0 is go. */
  tick: (n: number) => { const f = n > 2 ? 523 : n > 1 ? 587 : n > 0 ? 659 : 1047; hit(TAP, .25, 0, .9, .01); note(f, .55, 0, n > 0 ? .3 : .6); if (n < 1) { note(523, .35, .003, .5); note(1568, .22, .02, .4); chime(1047, .14, .003); } },

  // ---- The ice cream van and the sky over the street
  /** Something rings outside: the van's chime, heard from inside a house. */
  far: () => { if (!since('far', 2)) return; quieten(3); hit(['van_far'], .7, 0, 1, .001, { dry: true }); },
  /** One beep of the van backing up, on a toy's bar. */
  reverse: () => { note(1047, .3, 0, .2); },
  /**
   * The van opens, once it stands in its place. What comes back stops it. Its motor runs up to speed far off and it comes nearer until 2.3 s;
   * at 2.5 the hatch creaks up and holds; the lights flicker at 3.7 and stay on; the last chord comes at 4.2 and has rung out by 7.
   */
  van: (): (() => void) => {
    if (!ctx) return () => {}; quieten(6); const c = ctx, t = c.currentTime, out = c.createGain(), near = c.createGain(), lp = c.createBiquadFilter(); let over = false; out.gain.value = 1; out.connect(sfx); near.connect(lp).connect(out);
    lp.type = 'lowpass'; lp.Q.value = .3; lp.frequency.setValueAtTime(650, t); lp.frequency.setValueAtTime(650, t + .5); lp.frequency.exponentialRampToValueAtTime(7000, t + 2.3); near.gain.setValueAtTime(.2, t); near.gain.setValueAtTime(.2, t + .5); near.gain.linearRampToValueAtTime(.8, t + 2.3);
    void load('van_chime').then(() => { const clip = bank.get('van_chime'), late = c.currentTime - t; if (!clip || over || late > 2) return; const s = c.createBufferSource(); s.buffer = clip.buf; s.playbackRate.setValueAtTime(late > .7 ? 1 : .84, t + late); s.playbackRate.linearRampToValueAtTime(1, t + Math.max(late, .7)); s.connect(near); s.start(t + late, clip.at + late); });
    hit(['hatch'], .8, 2.5, 1, .01, { to: out }); for (const [at, v] of [[3.7, .3], [3.8, .2], [3.96, .42]]) hit(['latch1'], v, at, 1.3, .03, { to: out }); hit(TOY, .3, 4.2, .9, .03, { to: out }); hit(['thump'], .28, 4.2, 1.1, .02, { to: out });
    return () => { if (over) return; over = true; glide(out, 0, .08); quieten(0); };
  },
  /** The hoops come up in the sky one after another, each with a soft pop, and three notes of the van's tune go up after them. */
  sky: () => {
    if (!since('sky', 1)) return; quieten(2.6); pass('wind', .3, 0, 2.4, .9, .9, 1.2, { hp: 200, lp: 2400 }); [523, 659, 784, 880, 1047].forEach((f, i) => { const at = .5 + i * .13; hit(DULL, .34, at, 1.3 + i * .06, .02); hit(BEAD, .2, at + .004, .9 + i * .04, .02); note(f, .24, at + .01, .3); });
    [784, 880, 1319].forEach((f, i) => { const at = 1.42 + i * .15; note(f, .42, at, i < 2 ? .3 : .8); chime(f < 1000 ? f * 2 : f, .1, at); });
  },

  // ---- Openings and the way between screens
  /** The player goes in: a toy is set down, and the bars run up from a deep, warm C. */
  start: () => { if (!since('start', .5)) return; quieten(1.2); hit(TOY, .38, 0, .95); hit(['thump'], .33, .002, 1.05); [262, 392, 523, 659, 784].forEach((f, i) => note(f, .45 - i * .02, .02 + i * .07, i ? .5 : .7)); note(1047, .36, .4, .55); chime(1047, .12, .4, .55); },
  /** From one screen to another: a light panel slides past on its rail, a little lower on the way back. Into a race it is a toy rushing by, over a joint in the track. */
  whoosh: (way: 'on' | 'back' | 'race') => {
    if (way === 'race') { if (!since('race', .5)) return; pass('rush', 1.5, 0, .8, .28, 1.2, .7, { lp: 3400 }); pass('roll_track', 1, .02, .75, .26, 1.25, .75, { lp: 3200 }); hit(JOINT, .4, .24, .95); hit(JOINT, .32, .31, .9); return; }
    if (!since('panel', .12)) return; const r = (way === 'on' ? 1 : .8) * (.95 + Math.random() * .1); pass('rush', .68, 0, .25, .09, r * .9, r * 1.1, { lp: 2600 }); pass('roll_track', .3, .01, .22, .08, r * .85, r, { hp: 250, lp: 2200 });
  },
  /** One peg of a stat bar clicks in, n from 0, or drops out. Many come at once, so they are very quiet and never crowd each other. */
  peg: (n: number, up = true) => { const gap = since('peg', .04); if (!gap) return; const i = Math.min(9, Math.max(0, Math.round(n) || 0)); hit(TICK, (up ? .2 : .14) * (gap < .2 ? .75 : 1), 0, (up ? .95 : .72) + i * .04, .015, { dry: true }); },
  /** A start light comes on, n from 0: the switch behind it. It goes with the note of `count`. */
  lamp: (n: number) => { if (!since('lamp', .1)) return; const r = 1 + .05 * Math.min(2, Math.max(0, Math.round(n) || 0)); hit(['latch1'], .42, 0, r, .01); hit(TICK, .32, .03, r, .02); },
  /** The rig with the start lights drops in and catches. */
  lights: () => { if (!since('lights', .3)) return; hit(['drawer_out'], .35, 0, 1.1); hit(['latch2'], .4, .24, .95); hit(DULL, .25, .245); },
  /** Soft air as the camera flies in on the start, under the music. */
  sweep: () => { if (since('sweep', 1)) { pass('wind', .24, 0, 2, .8, .85, 1.15, { hp: 180, lp: 2200 }); pass('rush', .2, .1, 1.8, .75, .65, .8, { lp: 2000 }); } },
  /** Something with weight lands on a table: the logo, or the number of a place. */
  thud: () => { if (!since('thud', .08)) return; hit(['thump'], .6, 0, 1.05); hit(['table'], .35, .002, .95); hit(TOY, .2, .003, .85); },
  /** A place on the podium: a shaker and a few low bars, in step with `win` and in its chord. */
  cheer: () => { if (!since('cheer', 1)) return; for (let i = 0; i < 11; i++) { const v = i % 2 ? .6 : 1; hit(BEAD, .3 * v, i * .0675, 1.1); hit(['crumbs1', 'crumbs2'], .22 * v, i * .0675, 1, .03, { lp: 6000, from: .1, rise: .008, end: .03 }); } [262, 392, 523].forEach((f, i) => note(f, .35, i * .27, .25)); hit(['thump'], .25, .7, 1.1); note(262, .34, .7, .55); note(392, .26, .712, .55); },
};
let moved = -1;

// ---- Vehicles -----------------------------------------------------------------------------------------------------
/** A setting that is only sent to the audio thread when it has really changed. */
interface Knob { p: AudioParam; v: number }
const knob = (p: AudioParam, v: number): Knob => { p.value = v; return { p, v }; };
function turn(k: Knob, x: number, tc: number, t: number) { if (Math.abs(x - k.v) > .002 + Math.abs(k.v) * .008 || (x === 0 && k.v !== 0)) { k.v = x; k.p.setTargetAtTime(x, t, tc); } }
/** One looping recording. It starts the first time it is turned up, so sounds that never happen cost nothing. */
interface Layer { name: LoopName; g: GainNode; vol: Knob; rate: number; src?: AudioBufferSourceNode; speed?: Knob; out: AudioNode }
function layer(c: AudioContext, name: LoopName, out: AudioNode): Layer { const g = c.createGain(); g.connect(out); return { name, g, vol: knob(g.gain, 0), rate: 1, out }; }
function spin(c: AudioContext, name: LoopName, at: AudioNode, rate = 1, from = Math.random()) {
  const clip = bank.get(name); if (!clip) return; const s = c.createBufferSource(), L = LOOPS[name]; s.buffer = clip.buf; s.loop = true; s.loopStart = .1; s.loopEnd = .1 + L; s.playbackRate.value = rate; s.connect(at); s.start(0, .1 + from * L); return s;
}
function drive(l: Layer, vol: number, rate: number, t: number, tc = .06) {
  if (!l.src) { if (vol < .002 || !ctx) return; l.src = spin(ctx, l.name, l.g, rate); if (!l.src) return; l.speed = knob(l.src.playbackRate, rate); }
  turn(l.vol, vol < .002 ? 0 : vol, tc, t); if (vol >= .002) turn(l.speed!, rate, .05, t);
}
function drop(l: Layer, t: number, tc: number) { l.g.gain.setTargetAtTime(0, t, tc); const s = l.src; if (s) { s.onended = () => l.g.disconnect(); s.stop(t + tc * 7); } else l.g.disconnect(); }

/** Wheels on each surface: the loop, its level, its speed, and a level that suits how noisy the thing is. */
const ROLL: Record<SurfaceKind, { loop: LoopName; vol: number; rate: number }> = {
  track: { loop: 'roll_track', vol: .5, rate: 1.05 }, table: { loop: 'roll_table', vol: .5, rate: .95 }, wood: { loop: 'roll_wood', vol: .6, rate: .85 }, metal: { loop: 'roll_metal', vol: .6, rate: 1 },
  card: { loop: 'roll_card', vol: .62, rate: 1 }, book: { loop: 'roll_paper', vol: .45, rate: .95 }, cloth: { loop: 'roll_soft', vol: .5, rate: .85 }, felt: { loop: 'roll_felt', vol: .5, rate: 1 }, stone: { loop: 'roll_stone', vol: .5, rate: 1 },
};
interface Engine {
  kind: EngineKind; out: GainNode; tone: BiquadFilterNode; bright: Knob; low: Layer; high: Layer; buzz: Layer; gears: Layer; rotor: Layer; prop: Layer; whir: Layer; rush: Layer; flutter: Layer; rustle: Layer; wind: Layer; skid: Layer; scrape: Layer; layers: Layer[];
  roll?: Layer; on: Surface; since: number; v: number; t: number; load: number; gas: number; /** Bikes: how fast the wheel and motor turn. */ revs: number; dist: number; joint: number; rough: number; sliding: boolean; chirp: number;
}
let engine: Engine | undefined;

/** Starts the vehicle's own sounds. Pass its kind; true is a propeller plane and false a car. */
export function startEngine(which: boolean | EngineKind) {
  stopEngine(); if (!ctx) return; const kind: EngineKind = which === true ? 'plane' : which === false ? 'car' : which, c = ctx, out = c.createGain(), tone = c.createBiquadFilter();
  out.gain.value = 0; out.gain.setTargetAtTime(1.8, c.currentTime, .15); out.connect(ride); suspend(false); tone.type = 'lowpass'; tone.Q.value = .4; tone.connect(out); const bright = knob(tone.frequency, 1500);
  const low = layer(c, 'motor_low', tone), high = layer(c, 'motor_high', tone), buzz = layer(c, 'buzz', tone), gears = layer(c, 'wheels_spin', tone), rotor = layer(c, 'rotor', tone), prop = layer(c, 'prop', tone), whir = layer(c, 'whir', tone), rush = layer(c, 'rush', tone), flutter = layer(c, 'flutter', out), rustle = layer(c, 'rustle', out), wind = layer(c, 'wind', out), skid = layer(c, 'skid', out), scrape = layer(c, 'scrape', out);
  engine = { kind, out, tone, bright, low, high, buzz, gears, rotor, prop, whir, rush, flutter, rustle, wind, skid, scrape, layers: [low, high, buzz, gears, rotor, prop, whir, rush, flutter, rustle, wind, skid, scrape], on: 'none', since: 0, v: 0, t: c.currentTime, load: 0, gas: 0, revs: .36, dist: 0, joint: NaN, rough: 5, sliding: false, chirp: 0 };
}
export function engineTick(v: number, top: number, boosting: boolean, skid: number, air: boolean, ride: Ride = {}) {
  if (!ctx || !engine) return; const e = engine, t = ctx.currentTime, dt = Math.min(.1, Math.max(.001, t - e.t)), sp = Math.abs(v), k = Math.min(1.35, sp / top), car = e.kind === 'car' || e.kind === 'bike';
  e.load += ((ride.load ?? Math.min(1, Math.max(0, (sp - e.v) / dt / 22))) - e.load) * Math.min(1, dt * 7); e.v = sp; e.t = t;
  // Gas: `rest` is what it does while the wheels hardly turn, `coast` how far the motor has eased off at speed.
  e.gas += ((ride.throttle ?? 1) - e.gas) * (1 - Math.exp(-dt * 13)); const rest = ride.throttle === undefined ? 0 : e.gas * Math.max(0, 1 - k * 4), coast = ride.throttle === undefined || boosting ? 0 : 1 - e.gas;
  const go = Math.min(1, k * 8), push = 1 + e.load * .5 + (boosting ? .35 : 0), dive = Math.max(-1, Math.min(1, ride.dive ?? 0)), turning = Math.min(1, Math.max(skid, Math.abs(ride.turn ?? 0)));
  if (e.kind === 'bike') {
    // A battery toy with a card clipped in its spokes. One gear: the flicks and the tiny motor keep time with the wheel, from a slow tick to a purr, and stop when it stops. With the back wheel off the ground or sliding, or the front one up, it spins faster.
    const up = Math.min(1, Math.max(0, ride.wheelie ?? 0)), want = Math.min(1.3, (.36 + .66 * k + e.load * .04 + rest * .1 + Math.min(1, skid) * .07 + (boosting ? .08 : 0)) * (air ? 1.22 - .24 * coast : 1 + .14 * up));
    e.revs += (want - e.revs) * Math.min(1, dt * (air ? 9 : 14)); const n = e.revs * (1 + .009 * Math.sin(t * 1.9) + .006 * Math.sin(t * 4.3)); // no small motor runs quite evenly
    drive(e.buzz, (.3 + .14 * k) * go * Math.min(1.45, push + .15 * up) * (1 - .3 * coast), n, t, .04); drive(e.high, .03 + .05 * rest + .07 * go * n * push * (1 - .6 * coast), .55 + .42 * n + .14 * rest - .06 * coast * go, t); drive(e.gears, (.03 + .13 * k) * go * (air ? 1.4 : 1), .7 + .5 * k, t);
    turn(e.bright, 1500 + n * 2100 + e.load * 700 + up * 500 + (boosting ? 900 : 0), .05, t); drive(e.wind, .2 * k * k + (boosting ? .12 : 0), .75 + .75 * k, t, .1);
  } else if (e.kind === 'copter') {
    // A toy: light blades that flutter, never thump, 17 to 26 times a second. Working harder they flutter faster and the little motor in the same recording sings higher; sinking or hovering, both ease off. A breath of air with speed.
    const rise = Math.max(-1, Math.min(1, ride.climb ?? -dive)), work = Math.min(1, Math.max(e.load * .8, rise, turning * .4)), beat = .8 + .14 * Math.min(1, k) + .22 * work + (boosting ? .1 : 0) + Math.min(0, rise) * .1;
    drive(e.rotor, (.36 + .05 * Math.min(1, k) + .1 * work) * (boosting ? 1.12 : 1), beat, t, .1);
    drive(e.rush, .12 * k * k + turning * .04 * k + (boosting ? .06 : 0), .8 + .3 * k, t, .14); turn(e.bright, 1900 + 700 * Math.min(1, k) + 700 * work + (boosting ? 400 : 0), .12, t);
  } else if (car) {
    // Two motors take over from each other with speed, with the gears of a real RC car on top. Wheels spinning free in the air let it race.
    const m = Math.min(1, Math.max(0, (k - .25) / .6)), free = (boosting ? 1.12 : 1) * (air ? 1.18 - .2 * coast : 1) * (1 - e.load * .05) * (1 - .07 * coast * go), ease = 1 - .42 * coast * go;
    drive(e.low, (.09 + .1 * rest + .23 * go * ease) * Math.cos(m * 1.35) * push, (.42 + .62 * k + .2 * rest) * free, t); drive(e.high, .27 * go * Math.sin(m * Math.PI / 2) * push * ease, (.42 + .4 * k) * free, t); drive(e.gears, (.06 + .2 * k) * go * push, (.5 + .5 * k) * free, t);
    turn(e.bright, 1300 + k * 2400 + e.load * 500 + rest * 500 + (boosting ? 1200 : 0), .08, t);
    drive(e.wind, .2 * k * k + (boosting ? .12 : 0), .75 + .75 * k, t, .1);
  } else if (e.kind === 'plane') {
    // One smooth hum, with a small motor tuned to it and always at the same speed so the two never beat, and air that grows with speed.
    // The note climbs in a dive and sags in a climb. Boost brings in the motor, the air and the brighter end of the hum.
    const note = (.7 + .36 * k + .16 * dive) * (boosting ? 1.1 : 1) * (1 - e.load * .03), fast = k * k;
    drive(e.prop, (.24 + .23 * k) * push, note, t, .08); drive(e.whir, (.06 + .13 * k + (boosting ? .16 : 0)) * push, note, t, .1);
    drive(e.rush, .06 + .32 * fast + Math.max(0, dive) * .12 * k + turning * .06 * k + (boosting ? .14 : 0), .75 + .3 * k + .15 * dive, t, .12); turn(e.bright, 1500 + k * 2400 + Math.max(0, dive) * 800 + (boosting ? 1600 : 0), .1, t);
  } else {
    // No motor: air over folded paper, a soft rustle, and edges that flutter when it turns tightly or is about to drop.
    const stall = Math.min(1, ride.stall ?? Math.max(0, 1 - k / .5)) * go, shake = Math.min(1, Math.max(0, turning * 1.3 - .4) + stall);
    drive(e.wind, .5 * k * k + (boosting ? .15 : 0), .75 + .6 * k + .2 * dive, t, .12); drive(e.rush, (.04 + .22 * k * k + Math.max(0, dive) * .1) * go + (boosting ? .12 : 0), .65 + .35 * k + .15 * dive, t, .12);
    drive(e.rustle, (.05 + .07 * k + turning * .06) * go, .85 + .2 * k, t, .1); drive(e.flutter, shake * (.2 + .22 * k), .8 + .35 * k + .1 * turning, t, .08); turn(e.bright, 1800 + k * 2600 + Math.max(0, dive) * 800, .1, t);
  }
  // Rolling: each surface has its own recording, crossfaded, with a knock from each axle as it changes.
  const on = car && !air ? ride.surface ?? 'track' : 'none';
  if (on !== e.on && t - e.since > .05) {
    if (e.roll) drop(e.roll, t, .035); e.roll = on === 'none' ? undefined : layer(ctx, ROLL[on].loop, e.out);
    if (on !== 'none' && e.on !== 'none' && sp > 4) { const p = .22 + Math.min(1, k) * .4; touch(on, p); touch(on, p * .7, 2 / Math.max(12, sp), 1.06); }
    e.on = on; e.since = t;
  }
  if (e.roll && e.on !== 'none') { const r = ROLL[e.on]; drive(e.roll, r.vol * Math.min(1, k * 1.1) * go, r.rate * (.55 + .6 * k), t, .04); }
  const slide = car && !air ? Math.min(1, skid) : 0; drive(e.skid, slide * .4 * Math.min(1, k * 2), .85 + .2 * k + slide * .1, t, .05); drive(e.scrape, Math.min(1, ride.scrape ?? 0) * (.16 + k * .24), .6 + k * .2, t, .03);
  const sliding = slide > (e.sliding ? .2 : .4); if (sliding && !e.sliding && sp > 8 && t - e.chirp > .6) { hit(['chirp1', 'chirp2', 'chirp3'], .3 + .2 * slide, 0, .9); e.chirp = t; } e.sliding = sliding;
  // Wheels over the gaps between track pieces: front axle, then back.
  e.dist += sp * dt; const j = Math.floor((ride.s ?? e.dist) / 30);
  if (j !== e.joint) { if (on === 'track' && sp > 5 && e.joint === e.joint) { const p = .26 + k * .34; hit(JOINT, p); hit(JOINT, p * .75, 2 / Math.max(12, sp), 1.05); } e.joint = j; }
  // Table boards and crumbs give bare wood an uneven rattle.
  if ((on === 'table' || on === 'wood') && sp > 6 && (e.rough -= dt * sp) < 0) { e.rough = 6 + Math.random() * 16; hit(JOINT, .12 + k * .16, 0, .55 + Math.random() * .2); }
}
export function stopEngine() {
  stopRoom(); if (!engine || !ctx) return; const e = engine, t = ctx.currentTime; engine = undefined; e.out.gain.cancelScheduledValues(t); e.out.gain.setTargetAtTime(0, t, .08);
  for (const l of e.layers) drop(l, t, .08); if (e.roll) drop(e.roll, t, .08); setTimeout(() => { e.tone.disconnect(); e.out.disconnect(); }, 900);
}

// ---- Rooms and music ----------------------------------------------------------------------------------------------
interface Bed { g: GainNode; src?: AudioBufferSourceNode; lp?: BiquadFilterNode }
/** `clear` is when the last tune will have died away: the next one only starts to rise then, so two are never heard together. */
let room: Bed | undefined, tune: Bed | undefined, clear = 0;
/** Fades a loop in once it has loaded, unless it has been stopped by then. */
function bed(name: LoopName, vol: number, rise: number, out: AudioNode, still: (b: Bed) => boolean, lp?: BiquadFilterNode, rate?: number): Bed {
  const c = ctx!, b: Bed = { g: c.createGain(), lp }; b.g.gain.value = 0; if (lp) b.g.connect(lp).connect(out); else b.g.connect(out);
  void load(name).then(() => { if (!still(b)) return; b.src = rate ? spin(c, name, b.g, rate, 0) : spin(c, name, b.g); b.g.gain.setTargetAtTime(vol, b === room ? c.currentTime : Math.max(c.currentTime, clear), rise); if (b === tune) lift(); }); return b;
}
function fade(b: Bed | undefined, tc: number) { if (!b || !ctx) return; const t = ctx.currentTime; b.g.gain.cancelScheduledValues(t); b.g.gain.setTargetAtTime(0, t, tc); const end = () => { b.g.disconnect(); b.lp?.disconnect(); }; if (b.src) { b.src.onended = end; b.src.stop(t + tc * 7); } else end(); }

const endTune = (b: Bed | undefined, tc: number) => { if (b?.src) clear = Math.max(clear, ctx!.currentTime + tc * 4); fade(b, tc); };

/** The house itself. Kitchen: old fridge, wall clock, faint birds. Cosy: an old clock. Attic: rain on the roof, a creak. Garden: blackbird. Seaside: waves and gulls. Games: a humming light, a far-off bell.
 * Van: the fridge's hum, a glass, the sea outside. Sky: wind, gulls, the sea and the gardens far below.
 * Garage: a strip light, birds beyond the door, a tick of metal. Tower: the old clock slowed until it is a big one. */
export type Mood = 'kitchen' | 'cosy' | 'attic' | 'garden' | 'seaside' | 'games' | 'garage' | 'tower' | 'van' | 'sky';
const PLACES: Partial<Record<Mood, { room: LoopName; rate?: number }>> = { tower: { room: 'room_cosy', rate: .72 } };
/** How much of the room comes back from its walls. Under the open sky, next to nothing. */
const INDOORS = .5, OUTSIDE = .06;
export function startRoom(which: Mood) { stopRoom(); const p = PLACES[which]; if (!ctx) return; glide(wet, which === 'sky' ? OUTSIDE : INDOORS, .1); room = bed(p?.room ?? `room_${which}` as LoopName, 1, .8, air, b => b === room, undefined, p?.rate); }
export function stopRoom() { fade(room, .15); room = undefined; }

/** The menus' own song. Played softly and with the deepest bass and the very top taken off, so that the buttons stay clear of it. */
const MENU_TUNE = { name: 'music_menu', vol: .1, hp: 70, lp: 6000 } as const; let wanted = false, theme: Bed | undefined;
/** Say true on every menu screen: it plays on without a break from one to the next, waits for the first press if need be, and stops by itself when a race's music starts. */
export function menuMusic(on: boolean) { wanted = on; if (on) { if (ctx) { glide(score, 1, .12); glide(wet, INDOORS, .1); } menu(); } else { endTune(theme, .12); theme = undefined; } }
function menu() {
  if (!ctx || !wanted || theme) return; stopMusic(); const c = ctx, [hp, lp] = (['highpass', 'lowpass'] as const).map(type => { const f = c.createBiquadFilter(); f.type = type; f.frequency.value = MENU_TUNE[type === 'highpass' ? 'hp' : 'lp']; f.Q.value = .3; return f; }); lp.connect(music);
  theme = bed(MENU_TUNE.name, MENU_TUNE.vol, .7, lp, b => b === theme, hp);
}
/** The menu tune makes way for a moment. */
function quieten(sec: number) { if (!ctx || !theme?.src) return; const g = theme.g.gain, t = ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(MENU_TUNE.vol * .4, t, .06); g.setTargetAtTime(MENU_TUNE.vol, t + sec, .35); }

/** Until the last lap the very top is kept back a little, so that engines and signals stay clear. */
const TUNE = .16, OPEN = 7000; let lead = false;
/** The last lap opens the music up and takes it a little louder and faster. */
function lift() { if (!ctx || !tune?.src) return; const t = ctx.currentTime; tune.g.gain.setTargetAtTime(lead ? TUNE * 1.3 : TUNE, Math.max(t, clear), .5); tune.lp?.frequency.setTargetAtTime(lead ? 15000 : OPEN, t, .5); tune.src.playbackRate.setTargetAtTime(lead ? 1.06 : 1, t, .4); }
export const mood = { get lead() { return lead; }, set lead(on: boolean) { if (on !== lead) { lead = on; lift(); } } };
/** A race's room sound, and the song of the vehicle that is raced in it. */
export function startMusic(which: Mood, kind: EngineKind) {
  menuMusic(false); stopMusic(); if (!ctx) return; startRoom(which); lead = false; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = OPEN; lp.Q.value = .3;
  tune = bed(`music_${kind}`, TUNE, .5, score, b => b === tune, lp);
}
export function stopMusic() { endTune(tune, .2); tune = undefined; }
