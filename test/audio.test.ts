import { beforeAll, describe, expect, it, vi } from 'vitest';
// @ts-expect-error Node's own types are not installed; this file only runs in Vitest.
import { readdirSync, readFileSync } from 'node:fs';

type Audio = typeof import('../src/audio');
const dir = 'public/sounds/', bytes = (f: string): Uint8Array => readFileSync(dir + f), files = (readdirSync(dir) as string[]).filter(f => f.endsWith('.m4a')).sort();
let audio: Audio, names: string[];
/** What tools/sounds/check.py measured in each loop: `swing` is how deeply its loudness swings 1, 2, 3 ... 60 times a second (squared). */
const measured = JSON.parse(readFileSync('tools/sounds/measured.json', 'utf8')) as Record<string, { turn: number; bytes: number; power: number; swing: number[]; /** One-shots: loudness in dB over the busiest 100 ms, the middle of its spectrum in Hz, seconds. */ loud: number; centre: number; sec: number }>;
const MOODS = ['kitchen', 'cosy', 'attic', 'garden', 'seaside', 'games', 'garage', 'van', 'sky'] as const, KINDS = ['car', 'bike', 'plane', 'paper', 'copter'] as const, SURFACES = ['track', 'table', 'cloth', 'wood', 'metal', 'book', 'card', 'stone', 'felt'] as const;

/** Every value sent to an audio setting, and every sound started, so a bad number cannot slip through. */
const bad: string[] = [], started: { loop: boolean; when: number; from: number; stopped: boolean; name?: string; src?: Source }[] = []; const fetched: string[] = []; let made = 0, answer = true;
const finite = (what: string, ...x: number[]) => { if (x.some(v => !Number.isFinite(v))) bad.push(`${what}(${x.join(', ')})`); };
class Param {
  #v = 0; /** The most it was ever set to: a note that is damped ends at 0, but was heard. */ top = 0; get value() { return this.#v; } set value(v: number) { finite('value', v); this.#put(v); } #put(v: number) { this.#v = v; this.top = Math.max(this.top, v); }
  setValueAtTime(v: number, t: number) { finite('set', v, t); this.#put(v); } setTargetAtTime(v: number, t: number, c: number) { finite('target', v, t, c); if (c <= 0) bad.push('time constant'); this.#put(v); }
  linearRampToValueAtTime(v: number, t: number) { finite('line', v, t); this.#put(v); }
  exponentialRampToValueAtTime(v: number, t: number) { finite('ramp', v, t); if (v <= 0) bad.push('ramp to zero'); this.#put(v); } cancelScheduledValues() { /* nothing is queued here */ }
}
class Node { gain = new Param(); frequency = new Param(); Q = new Param(); to: unknown; constructor(public type = '') { made++; } from?: Node; connect(x: unknown) { if (x instanceof Node) x.from = this; return this.to = x; } disconnect() { /* nothing to undo */ } }
/** How loud something is by the time it reaches the speakers. */
const level = (n: unknown): number => n instanceof Node ? (n.type || n instanceof Source ? 1 : n.gain.value) * (n.to instanceof Node ? level(n.to) : 1) : 1;
class Source extends Node {
  playbackRate = new Param(); buffer: { duration: number; name?: string } | undefined; loop = false; loopStart = 0; loopEnd = 0; me: typeof started[number] | undefined;
  start(when = 0, from = 0) { finite('start', when, from); if (this.buffer && (from > this.buffer.duration || this.loopEnd > this.buffer.duration)) bad.push('starts past the end'); if ('buffer' in this) started.push(this.me = { loop: this.loop, when, from, stopped: false, name: this.buffer?.name, src: this }); }
  stop(when = 0) { finite('stop', when); if (!this.me && this.buffer) bad.push('stopped before it started'); if (this.me) this.me.stopped = true; }
}
class Context {
  currentTime = 0; sampleRate = 8000; state = 'running'; destination = {}; master: Node | undefined; gains: Node[] = [];
  createGain() { const n = new Node(); this.master ??= n; this.gains.push(n); return n; } createBiquadFilter = () => new Node('filter'); createDynamicsCompressor = () => new Node('compressor'); createConvolver = () => new Node('echo'); createOscillator = () => new Source(); createBufferSource = () => new Source();
  createBuffer(_: number, n: number, sampleRate: number) { const d = new Float32Array(n); return { duration: n / sampleRate, sampleRate, getChannelData: () => d }; }
  decodeAudioData = (b: ArrayBuffer) => { const [sec, i] = new Float64Array(b), b2 = Object.assign(this.createBuffer(1, Math.ceil(sec * 8000), 8000), { name: files[i].slice(0, -4) }); b2.getChannelData().fill(.5, 80); return Promise.resolve(b2); };
  suspend = () => Promise.resolve(); resume = () => Promise.resolve();
}
let page: Context;
/** Length in seconds from the file's own header (the mvhd box). */
function length(f: string) { const b = bytes(f), v = new DataView(b.buffer, b.byteOffset, b.byteLength); for (let i = 4; i < b.length - 24; i++) if (v.getUint32(i) === 0x6d766864) { const long = b[i + 4] === 1; return long ? Number(v.getBigUint64(i + 28)) / v.getUint32(i + 24) : v.getUint32(i + 20) / v.getUint32(i + 16); } throw new Error(`No length in ${f}`); }

async function fresh(search = '') {
  vi.resetModules(); bad.length = started.length = 0; vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined }); vi.stubGlobal('location', { search });
  vi.stubGlobal('AudioContext', class extends Context { constructor() { super(); page = this; } });
  fetched.length = 0; vi.stubGlobal('fetch', (url: string) => { fetched.push(url.split('/').pop()!); return Promise.resolve({ ok: answer, status: answer ? 200 : 404, arrayBuffer: () => Promise.resolve(new Float64Array([length(url.split('/').pop()!), files.indexOf(url.split('/').pop()!)]).buffer) }); });
  audio = await import('../src/audio'); names = [...Object.keys(audio.LOOPS), ...audio.SHOTS].map(n => `${n}.m4a`).sort();
}
const settle = () => new Promise(r => setTimeout(r, 30));
const MENUS = ['move', 'click', 'pick', 'menuBack', 'open', 'close', 'swap', 'short', 'locked', 'track', 'unlock', 'bought', 'reveal', 'stamp', 'page', 'house', 'pickup', 'pay', 'start', 'lights', 'thud', 'cheer', 'paint', 'part', 'sticker', 'takeOff', 'far', 'reverse', 'sky'] as const, WAYS = ['on', 'back', 'race'] as const;
function menus() { const p = audio.play; for (const n of MENUS) p[n](); for (const on of [true, false]) p.toggle(on); for (const n of [-1, 0, 1, 2, 5, 40, NaN]) { p.pickup(n); p.pay(n); } for (const n of [1, 2, 3] as const) p.star(n); for (const n of [3, 2, 1, 0]) p.tick(n); for (const n of [-1, 0, 2, 9, 40, NaN]) { page && (page.currentTime += .2); p.lamp(n); p.peg(n); page && (page.currentTime += .2); p.peg(n, false); } for (const way of WAYS) { page && (page.currentTime += .2); p.whoosh(way); } p.sweep(); p.van()(); }
function everything() {
  const p = audio.play; for (const f of [p.count, p.go, p.boost, p.pad, p.drift, p.gate, p.miss, p.jump, p.fall, p.back, p.lap, p.win, p.lose, p.spring, p.slip, p.stick, p.rattle, p.gust]) f(); p.hurt('glue'); p.hurt('knock'); for (const k of ['flour', 'milk', 'butter', 'ice']) p.slip(k); menus();
  for (const what of ['toy', 'wood', 'wall'] as const) for (const power of [0, .3, 1, 4]) p.hit(power, what); for (const power of [0, .5, 1, 9]) { p.bump(power); p.fall(power); } p.land(); for (const s of SURFACES) p.land(s);
}
/** A two-minute race over every surface, 60 frames a second. */
function race(kind: Parameters<Audio['startEngine']>[0], seconds = 120) {
  const on = [...SURFACES, 'none'] as const; audio.startEngine(kind); audio.startMusic(kind ? 'cosy' : 'kitchen', 'car'); let s = 0;
  for (let i = 0; i < seconds * 60; i++) { page.currentTime = i / 60; const v = i % 900 < 60 ? 0 : 30 + 25 * Math.sin(i / 200); s += v / 60; audio.engineTick(v, 50, i % 700 < 90, i % 500 < 70 ? 1 : 0, i % 800 < 40, i % 3 ? { surface: on[Math.floor(i / 150) % 10], s, scrape: i % 1100 < 30 ? 1 : 0, ...(kind && { dive: Math.sin(i / 90) * 1.2, turn: Math.sin(i / 70), stall: i % 1300 < 100 ? 1 : 0, climb: Math.sin(i / 110) * 1.2, wheelie: i % 1000 < 80 ? 1.3 : 0 }) } : { surface: on[Math.floor(i / 150) % 10], s }); }
}

describe('sound files', () => {
  beforeAll(() => fresh());
  it('ships exactly the files the game plays', () => expect(files).toEqual(names));
  it('credits every file with its source and licence', () => {
    const rows = (readFileSync(`${dir}CREDITS.md`, 'utf8') as string).split('\n').filter(l => l.startsWith('|'));
    for (const f of names) { const mine = rows.filter(r => r.split('|')[1].includes(f)); expect(mine.length, f).toBeGreaterThan(0); for (const r of mine) { expect(r, f).toMatch(/https:\/\/|tools\/sounds\/van\.py/); expect(r, f).toMatch(/CC0|CC-BY|own work/); expect(r, f).not.toMatch(/\bNC\b|\bND\b/); } }
  });
  it('stays within 5.4 MB, more than half of it songs, of which a race fetches only its own', () => expect(files.reduce((n, f) => n + bytes(f).length, 0)).toBeLessThan(5.4e6));
  it('leaves room around every loop, so its ends always meet', () => { for (const [n, turn] of Object.entries(audio.LOOPS)) { const d = length(`${n}.m4a`); expect(d, n).toBeGreaterThan(turn + .2); expect(d, n).toBeLessThan(turn + .45); } });
  it('was measured in its present state', () => { for (const [n, turn] of Object.entries(audio.LOOPS)) { expect(measured[n].turn, n).toBeCloseTo(turn, 3); expect(measured[n].bytes, `${n}: run tools/sounds/check.py again`).toBe(bytes(`${n}.m4a`).length); } });
});

describe('playing them', () => {
  it('loads everything and plays every sound with sensible numbers', async () => {
    answer = true; await fresh(); audio.unlock(); await settle(); everything(); for (const m of MOODS) audio.startMusic(m, 'car'); for (const k of KINDS) audio.startMusic('kitchen', k); audio.menuMusic(true); await settle(); expect(audio.loaded()).toEqual({ ready: names.length, failed: [] }); expect(started.length).toBeGreaterThan(60); expect(bad).toEqual([]);
  });
  it.each([['car', false], ['propeller plane', true], ['paper plane', 'paper'], ['bike', 'bike'], ['helicopter', 'copter']] as const)('runs a %s for two minutes and then stops every loop', async (_, kind) => {
    answer = true; await fresh(); audio.unlock(); await settle(); made = 0; race(kind); audio.mood.lead = true; await settle(); expect(made / (120 * 60)).toBeLessThan(.5);
    audio.stopMusic(); audio.stopEngine(); expect(started.filter(s => s.loop && !s.stopped)).toEqual([]); expect(bad).toEqual([]);
  });
  it('does not start a room or tune that was stopped while loading', async () => { answer = true; await fresh(); audio.unlock(); await settle(); started.length = 0; audio.startMusic('kitchen', 'car'); audio.stopMusic(); audio.stopRoom(); await settle(); expect(started).toEqual([]); });
  it('carries on quietly when no file can be loaded', async () => { answer = false; await fresh(); audio.unlock(); everything(); await settle(); race(false, 20); await settle(); everything(); audio.stopMusic(); audio.stopEngine(); expect(audio.loaded().ready).toBe(0); expect(bad).toEqual([]); answer = true; });
  it('stays silent with ?mute, whatever is pressed', async () => { answer = true; await fresh('?mute'); audio.unlock(); await settle(); expect(audio.toggleMute()).toBe(true); expect(audio.isMuted()).toBe(true); race(false, 5); everything(); expect(page.master!.gain.value).toBe(0); });
  it('gives every mood a room and a tune of its own', async () => {
    answer = true; await fresh(); audio.unlock(); await settle(); const heard: string[] = [];
    for (const m of MOODS) { started.length = 0; audio.startMusic(m, 'car'); await settle(); expect(started.filter(s => s.loop).map(s => s.name!).sort(), m).toEqual(['music_car', `room_${m}`]); }
    started.length = 0; audio.startMusic('tower', 'copter'); await settle(); expect(started.filter(s => s.loop).map(s => s.name!).sort()).toEqual(['music_copter', 'room_cosy']);
    for (const k of KINDS) { started.length = 0; audio.startMusic('kitchen', k); await settle(); heard.push(...started.filter(s => s.loop && s.name!.startsWith('music')).map(s => s.name!)); } expect(heard).toEqual(KINDS.map(k => `music_${k}`));
  });
});

describe('motors', () => {
  type Ride = NonNullable<Parameters<Audio['engineTick']>[5]>;
  /** What is sounding after a second of steady flight: each loop, how loud and how fast. */
  function fly(k: number, boosting = false, ride: Ride = {}, skid = 0, air = false, seconds = 1) {
    for (let i = 0; i < 60 * seconds; i++) { page.currentTime += 1 / 60; audio.engineTick(k * 50, 50, boosting, skid, air, { surface: 'none', load: 0, ...ride }); }
    return started.filter(s => s.loop && !s.stopped && !/^(room|music)/.test(s.name!)).map(({ name, src }) => ({ name: name!, vol: (src!.to as Node).gain.value, rate: src!.playbackRate.value })).filter(l => l.vol > 0);
  }
  /** Loops that are unrelated to each other add up by power, so the mix swings by each one's swing times its share of the power. Rotor blades are felt as 8 to 25 beats a second. */
  function chop(mix: ReturnType<typeof fly>, from = 8, to = 25) {
    const all = mix.reduce((n, l) => n + l.vol ** 2 * measured[l.name].power, 0);
    return Math.sqrt(mix.reduce((n, l) => n + (l.vol ** 2 * measured[l.name].power / all) ** 2 * measured[l.name].swing.reduce((m, a, i) => (i + 1) * l.rate >= from && (i + 1) * l.rate <= to ? m + a : m, 0), 0));
  }
  const start = async (kind: NonNullable<Parameters<Audio['startEngine']>[0]>) => { answer = true; await fresh(); audio.unlock(); await settle(); audio.startEngine(kind); }, named = (mix: ReturnType<typeof fly>, n: string) => mix.find(l => l.name === n)!;
  it('hums without chopping like a helicopter at any speed', async () => {
    await start('plane'); let worst = 0;
    for (let k = 0; k <= 1.4; k += .05) for (const boosting of [false, true]) for (const dive of [-1, 0, 1]) for (const turn of [0, 1]) worst = Math.max(worst, chop(fly(k, boosting, { dive, turn }, turn)));
    expect(worst).toBeLessThan(.06); expect(worst).toBeGreaterThan(0); // the version with a separate blade sound reached .4
  });
  it('climbs in pitch with speed and in a dive, and thickens on boost', async () => {
    await start('plane'); const slow = fly(.3), quick = fly(1), dive = fly(1, false, { dive: 1 }), climb = fly(1, false, { dive: -1 }), boost = fly(1, true), note = (m: typeof slow) => named(m, 'prop').rate;
    expect(note(quick)).toBeGreaterThan(note(slow) * 1.2); expect(note(dive)).toBeGreaterThan(note(quick) * 1.1); expect(note(climb)).toBeLessThan(note(quick) * .9); expect(named(quick, 'rush').vol).toBeGreaterThan(named(slow, 'rush').vol * 2);
    for (const n of ['prop', 'whir', 'rush']) expect(named(boost, n).vol, n).toBeGreaterThan(named(quick, n).vol * 1.2); for (const m of [slow, quick, dive, climb, boost]) expect(named(m, 'whir').rate).toBeCloseTo(note(m), 5);
  });
  it('gives the paper plane no motor, and a flutter only in tight turns and near a stall', async () => {
    await start('paper'); const level = fly(1), tight = fly(1, false, { turn: 1 }), stall = fly(.45, false, { stall: 1 }); fly(1.3, true, { dive: 1 });
    expect(started.filter(s => /^(motor|wheels|prop|whir|roll)/.test(s.name!))).toEqual([]); expect(named(level, 'flutter')).toBeUndefined(); expect(named(level, 'rustle').vol).toBeGreaterThan(0); for (const m of [tight, stall]) expect(named(m, 'flutter').vol).toBeGreaterThan(.1);
  });
  /** Loudness in dB of what is sounding. */
  const power = (mix: ReturnType<typeof fly>) => 10 * Math.log10(mix.reduce((n, l) => n + l.vol ** 2 * measured[l.name].power, 0));
  it('keeps every motor about as loud as the others at the same speed', async () => {
    for (const k of [.5, 1]) { const all: Record<string, number> = {}; for (const kind of ['car', 'bike', 'plane', 'copter'] as const) { await start(kind); all[kind] = power(fly(k)); } for (const n of ['bike', 'copter']) { expect(all[n], `${n} ${k}`).toBeGreaterThan(all.car - 2.5); expect(all[n], `${n} ${k}`).toBeLessThan(all.plane + 1.5); } }
  });
  it('ticks the bike along like a card in the spokes: in time with the wheel, with no gears, and silent when it stands still', async () => {
    await start('bike'); expect(named(fly(0), 'buzz')).toBeUndefined(); let last = 0; const note = (k: number) => named(fly(k, false, {}, 0, false, .5), 'buzz').rate; for (let k = .1; k <= 1; k += .05) { const n = note(k); expect(n, `speed ${k}`).toBeGreaterThan(last); last = n; }
    // 26 flicks a second in the file: slow enough to count at a walk, a purr flat out, and always the thing that pulses.
    expect(note(.1) * 26).toBeLessThan(13); expect(note(1) * 26).toBeGreaterThan(24); expect(measured.buzz.swing.indexOf(Math.max(...measured.buzz.swing)) + 1).toBe(26); expect(chop(fly(.5))).toBeGreaterThan(.2);
    expect(started.filter(s => /^(prop|whir|rotor|motor_low)/.test(s.name!))).toEqual([]);
  });
  it.each(['car', 'bike'] as const)('lets the motor of a %s follow the gas', async kind => {
    await start(kind); const at = (k: number, throttle: number) => { const mix = fly(k, false, { throttle }); return { loud: power(mix), high: named(mix, kind === 'car' ? k < .3 ? 'motor_low' : 'motor_high' : 'motor_high').rate, mix }; };
    const idle = at(0, 0), grid = at(0, 1); expect(grid.high, 'gas on the grid can be heard').toBeGreaterThan(idle.high * 1.08); expect(grid.loud).toBeGreaterThan(idle.loud + 2); expect(idle.loud, 'quiet standing still').toBeLessThan(at(1, 1).loud - 9);
    for (const k of [.4, .7, 1]) { const on = at(k, 1), off = at(k, 0); expect(off.loud, `let go at ${k}`).toBeLessThan(on.loud - 1); expect(off.high).toBeLessThan(on.high); expect(on.loud).toBeGreaterThan(at(k - .3, 1).loud); }
    if (kind === 'bike') expect(named(grid.mix, 'buzz'), 'the card waits for the wheel').toBeUndefined();
  });
  it('squeals only when the tyres slide, and drops nothing dramatic on the floor', async () => {
    await start('car'); expect(named(fly(.8, false, { throttle: 1 }, 0), 'skid')).toBeUndefined(); expect(named(fly(.8, false, { throttle: 1 }, .7), 'skid').vol).toBeGreaterThan(.15);
    const was = started.length; audio.play.fall(.4); const shots = started.slice(was); expect(shots.length).toBeLessThan(5); expect(Math.max(...shots.map(x => x.when)) - page.currentTime).toBeLessThan(1);
  });
  it('lets the bike sing out in the air and on its back wheel', async () => {
    await start('bike'); const flat = named(fly(.7), 'buzz').rate, wheelie = named(fly(.7, false, { wheelie: 1 }), 'buzz').rate, air = named(fly(.7, false, {}, 0, true), 'buzz').rate; expect(wheelie).toBeGreaterThan(flat * 1.08); expect(air).toBeGreaterThan(flat * 1.15); expect(air).toBeLessThan(1.35);
  });
  it('flutters like a light toy, quicker when climbing, slower in a hover, with nothing of an aircraft in it', async () => {
    await start('copter'); const hover = fly(0), cruise = fly(.8), climb = fly(.8, false, { climb: 1, load: 1 }), sink = fly(.8, false, { climb: -1 }), beat = (m: typeof hover) => named(m, 'rotor').rate * 22; // a full-size one beats 11 times a second
    for (const m of [hover, cruise, climb, sink]) { expect(chop(m, 17, 28)).toBeGreaterThan(.25); expect(chop(m, 4, 14)).toBeLessThan(.25); expect(beat(m)).toBeGreaterThan(17); expect(beat(m)).toBeLessThan(28); }
    expect(beat(climb)).toBeGreaterThan(beat(cruise) * 1.15); expect(beat(sink)).toBeLessThan(beat(cruise)); expect(beat(hover)).toBeLessThan(beat(cruise) * .95); expect(started.filter(s => /^(prop|whir|motor|buzz|wheels|roll)/.test(s.name!))).toEqual([]);
  });
});

describe('menus', () => {
  type Settings = typeof import('../src/settings'); const theme = () => started.filter(s => s.loop && !s.stopped && s.name!.startsWith('music')), ready = async (search = '') => { answer = true; await fresh(search); audio.unlock(); await settle(); started.length = 0; };
  it('makes every sound from real recordings, and never the same way twice for the ones heard most', async () => {
    await ready(); for (const n of MENUS) { started.length = 0; audio.play[n](); expect(started.length, n).toBeGreaterThan(0); expect(started.every(s => s.name), n).toBe(true); }
    const rates = Array.from({ length: 12 }, () => { page.currentTime += 1; started.length = 0; audio.play.move(); return started[0].src!.playbackRate.value; }); expect(new Set(rates).size).toBeGreaterThan(8); expect(bad).toEqual([]);
  });
  it('is harmless before the first press', async () => { await fresh(); menus(); audio.suspend(true); audio.suspend(false); audio.menuMusic(true); audio.menuMusic(false); audio.stopMusic(); await settle(); expect(started).toEqual([]); expect(bad).toEqual([]); });
  it('waits for a recording rather than beeping on the first press', async () => { answer = true; await fresh(); audio.unlock(); audio.play.click(); expect(started).toEqual([]); await settle(); expect(started.map(s => s.name)).toEqual([expect.stringMatching(/^press/)]); });
  it('leaves out a sound whose recording comes much too late', async () => { answer = true; await fresh(); audio.unlock(); audio.play.click(); page.currentTime = 1; await settle(); expect(started).toEqual([]); });
  it('goes quieter, not louder, when focus races through a menu', async () => {
    await ready(); page.currentTime = 5; audio.play.move(); page.currentTime = 5.02; audio.play.move(); expect(started.length).toBe(1); page.currentTime = 5.12; audio.play.move(); expect(started.length).toBe(2); expect(level(started[1].src)).toBeLessThan(level(started[0].src) * .8);
  });
  it('raises the notes of three stars into a chord', async () => { await ready(); const note = ([1, 2, 3] as const).map(n => { started.length = 0; audio.play.star(n); return started.find(s => s.name === 'glock_low')!.src!.playbackRate.value; }); expect(note[1] / note[0]).toBeCloseTo(5 / 4, 1); expect(note[2] / note[0]).toBeCloseTo(3 / 2, 1); });
  const own: Record<string, number> = { bar_f4: 349, bar_c5: 525, bar_g5: 783, bar_f6: 1395, glock_low: 1576 };
  /** A sound's own volume, before the bus it goes to. */
  const vol = (n: unknown): number => n instanceof Source || (n as Node).type ? vol((n as Node).to) : (n as Node).gain.top;
  /** What one call starts: loudness of the busiest moment, the middle of its spectrum, and when the last of it ends. Sounds within a tenth of a second add up by power. */
  function sum(f: () => void) {
    page.currentTime += 5; const t0 = page.currentTime; started.length = 0; f(); const parts = started.filter(s => !s.loop).map(s => { const m = measured[s.name!]; return { at: s.when - t0, p: 10 ** (m.loud / 10) * vol(s.src) ** 2, hz: m.centre * s.src!.playbackRate.value, end: s.when - t0 + (m.sec - s.from) / s.src!.playbackRate.value }; });
    const all = parts.reduce((n, x) => n + x.p, 0); return { loud: 10 * Math.log10(Math.max(...parts.map(a => parts.reduce((n, b) => n + (b.at >= a.at && b.at < a.at + .1 ? b.p : 0), 0)))), hz: parts.reduce((n, x) => n + x.p * x.hz, 0) / all, end: Math.max(...parts.map(x => x.end)), first: Math.min(...parts.map(x => x.at)) };
  }
  it('keeps the everyday sounds short, even, low and quieter than the race', async () => {
    await ready(); const p = audio.play, crash = sum(() => p.hit(.9)).loud, boost = sum(() => p.boost()).loud;
    const small = { move: () => p.move(), click: () => p.click(), menuBack: () => p.menuBack(), on: () => p.toggle(true), off: () => p.toggle(false), open: () => p.open(), close: () => p.close(), swap: () => p.swap(), track: () => p.track(), locked: () => p.locked(), short: () => p.short(), page: () => p.page(), pay: () => p.pay(3) }, m = Object.fromEntries(Object.entries(small).map(([n, f]) => [n, sum(f)]));
    for (const [n, x] of Object.entries(m)) { expect(x.first, n).toBeCloseTo(0, 5); expect(x.loud, n).toBeLessThan(Math.min(crash, boost) - 1); if (n !== 'page') expect(x.hz, n).toBeLessThan(1700); }
    for (const n of ['move', 'click', 'on', 'off', 'menuBack']) expect(m[n].end, n).toBeLessThan(.2); const l = Object.entries(m).filter(([n]) => n !== 'move').map(([, x]) => x.loud); expect(Math.max(...l) - Math.min(...l)).toBeLessThan(8); expect(m.move.loud).toBeLessThan(m.click.loud - 3);
  });
  it('lets a friend\'s power-up be heard from afar, duller and quieter until it is gone, and what hits the player loudest', async () => {
    await ready(); const p = audio.play; for (const id of ['turbo', 'glue', 'ram', 'gale'] as const) {
      const [at, near, far] = [0, 40, 80].map(d => { page.currentTime += 1; return sum(() => p.afar(id, d)).loud; }); expect(near, id).toBeLessThan(at - 1); expect(far, id).toBeLessThan(near - 1); expect(at, id).toBeLessThan(sum(() => p.hurt('glue')).loud); page.currentTime += 1; started.length = 0; p.afar(id, 140); p.afar(id, NaN); p.afar(id, 0); expect(started.length, id).toBeLessThan(3);
    }
    for (const what of ['glue', 'knock'] as const) { started.length = 0; p.hurt(what); expect(started.every(s => s.name), what).toBe(true); const notes = started.filter(s => own[s.name!]).map(s => own[s.name!] * s.src!.playbackRate.value); expect(notes[1], what).toBeLessThan(notes[0]); }
  });
  it('never plays a bar far from its own pitch, nor any note high enough to pierce', async () => {
    await ready(); const p = audio.play; started.length = 0; menus(); for (const f of [p.count, p.go, p.gate, p.drift, p.miss, p.back, p.lap, p.win, p.lose]) f(); let heard = 0;
    for (const s of started) { const hz = own[s.name!]; if (!hz) continue; const r = s.src!.playbackRate.value; heard++; expect(r, s.name).toBeGreaterThan(.64); expect(r, s.name).toBeLessThan(1.52); expect(hz * r, s.name).toBeLessThan(2110); } expect(heard).toBeGreaterThan(80);
  });
  it('climbs as more stars are caught and counted, and stops climbing in good time', async () => {
    await ready(); for (const play of ['pickup', 'pay'] as const) { const hz = [0, 1, 2, 3, 4, 5, 6, 40].map(n => { started.length = 0; audio.play[play](n); const s = started.find(x => own[x.name!])!; return own[s.name!] * s.src!.playbackRate.value; }); for (let i = 1; i < 6; i++) expect(hz[i], `${play} ${i}`).toBeGreaterThan(hz[i - 1] * 1.05); expect(hz[7]).toBeCloseTo(hz[6], -1); }
  });
  it('makes a new vehicle the biggest moment in the garage, over in under two seconds', async () => {
    await ready(); const b = sum(() => audio.play.bought()), s = sum(() => audio.play.short()), names = started.map(x => x.name); expect(b.loud).toBeGreaterThan(s.loud + 2); expect(names).not.toContain('thump'); started.length = 0; audio.play.bought(); expect(Math.max(...started.map(x => x.when)) - page.currentTime).toBeLessThan(.9);
  });
  /** The new arrivals and transitions, one call each. */
  const moments = (): Record<string, () => void> => { const p = audio.play; return { start: () => p.start(), on: () => p.whoosh('on'), back: () => p.whoosh('back'), race: () => p.whoosh('race'), peg: () => p.peg(4), out: () => p.peg(4, false), lamp: () => p.lamp(1), lights: () => p.lights(), sweep: () => p.sweep(), thud: () => p.thud(), cheer: () => p.cheer() }; };
  it('starts every opening and transition at once, from recordings, and ends it', async () => {
    await ready(); const longest: Record<string, number> = { start: .5, on: .1, back: .1, race: .4, peg: .1, out: .1, lamp: .1, lights: .4, sweep: .2, thud: .1, cheer: .8 };
    for (const [n, f] of Object.entries(moments())) { page.currentTime += 5; started.length = 0; f(); expect(started.length, n).toBeGreaterThan(0); expect(started.every(s => s.name), n).toBe(true); const at = started.map(s => s.when - page.currentTime); expect(Math.min(...at), n).toBeCloseTo(0, 5); expect(Math.max(...at), n).toBeLessThan(longest[n]); expect(started.filter(s => s.loop && !s.stopped), n).toEqual([]); }
    // A long bar is always damped, so that these are over in good time.
    for (const f of [audio.play.start, audio.play.cheer]) { page.currentTime += 5; started.length = 0; f(); expect(started.filter(s => /^(bar|glock)/.test(s.name!) && !s.stopped)).toEqual([]); } expect(bad).toEqual([]);
  });
  it('never piles them up, however often they are asked for', async () => {
    await ready(); for (const [n, f] of Object.entries(moments())) { page.currentTime += 5; started.length = 0; f(); const one = started.length; for (let i = 0; i < 50; i++) f(); expect(started.length, n).toBe(one); }
    page.currentTime += 5; started.length = 0; for (let i = 0; i < 100; i++) { page.currentTime += .01; audio.play.peg(i % 10); } expect(started.length).toBeLessThan(26); expect(started.length).toBeGreaterThan(15);
  });
  it('opens the van in step with its picture: chime, hatch, lights, last chord', async () => {
    await ready(); page.currentTime += 5; audio.play.van(); await settle(); const at = (n: string) => started.filter(s => s.name === n).map(s => s.when - page.currentTime); expect(at('van_chime')[0]).toBeLessThan(.1); expect(at('hatch')).toEqual([expect.closeTo(2.5, 5)]); expect(at('hatch')[0] + measured.hatch.sec).toBeLessThan(3.7);
    expect(Math.min(...at('latch1'))).toBeCloseTo(3.7, 5); expect(Math.max(...at('latch1'))).toBeLessThan(4.1); expect(at('thump')).toEqual([expect.closeTo(4.2, 5)]); expect(measured.van_chime.sec).toBeLessThan(7); expect(bad).toEqual([]);
  });
  it('hushes the van whenever it is told to, even before its chime has loaded', async () => {
    await ready(); const stop = audio.play.van(); await settle(); expect(level(started.find(s => s.name === 'van_chime')!.src)).toBeGreaterThan(0); stop(); stop(); for (const s of started) expect(level(s.src), s.name).toBe(0);
    answer = true; await fresh(); audio.unlock(); audio.play.van()(); await settle(); expect(started.some(s => s.name === 'van_chime')).toBe(false); await fresh(); expect(() => audio.play.van()()).not.toThrow();
  });
  it('keeps the van beyond the wall quieter than a button, and the hoops no louder than a new star', async () => {
    await ready(); const p = audio.play, far = sum(() => p.far()), hoops = sum(() => p.sky()); expect(far.loud).toBeLessThan(sum(() => p.click()).loud + 3); expect(far.loud).toBeGreaterThan(-30); expect(far.hz).toBeLessThan(800); expect(hoops.loud).toBeLessThan(sum(() => p.star(3)).loud + 1);
    page.currentTime += 5; started.length = 0; p.sky(); const pops = started.filter(s => /^dull/.test(s.name!)).map(s => s.when - page.currentTime); expect(pops.length).toBe(5); pops.forEach((t, k) => expect(t).toBeCloseTo(.5 + k * .13, 5));
  });
  it('takes the walls away under the open sky, and puts them back', async () => {
    await ready(); const echo = () => { page.currentTime += 5; started.length = 0; audio.play.boost(); return wets().map(n => n.gain.value); }, wets = () => page.gains.filter(n => n.from?.type === 'echo'); audio.startMusic('kitchen', 'car'); const [house] = echo();
    audio.startMusic('sky', 'car'); expect(echo()[0]).toBeLessThan(house / 5); audio.startMusic('van', 'car'); expect(echo()[0]).toBe(house); audio.startMusic('sky', 'car'); audio.stopMusic(); audio.menuMusic(true); expect(echo()[0]).toBe(house);
  });
  it('keeps them silent while muted', async () => { await ready('?mute'); for (const f of Object.values(moments())) { page.currentTime += 5; f(); } expect(started.length).toBeGreaterThan(20); for (const s of started) expect(level(s.src), s.name).toBe(0); });
  it('pitches the pegs up along the bar and quieter than moving the focus, and the panel lower on the way back', async () => {
    await ready(); const rate = (f: () => void) => { page.currentTime += 5; started.length = 0; f(); return started[0].src!.playbackRate.value; }, p = audio.play; expect(rate(() => p.peg(9))).toBeGreaterThan(rate(() => p.peg(0)) * 1.25); expect(rate(() => p.peg(5, false))).toBeLessThan(rate(() => p.peg(5)) * .9);
    const move = sum(() => p.move()).loud; for (const up of [true, false]) expect(sum(() => p.peg(4, up)).loud).toBeLessThan(move - 4); for (let i = 0; i < 20; i++) expect(rate(() => p.whoosh('back'))).toBeLessThan(rate(() => p.whoosh('on')));
  });
  it('sets them as loud as what they are heard with', async () => {
    await ready(); const p = audio.play, l = (f: () => void) => sum(f).loud; expect(l(() => p.lamp(1))).toBeLessThan(l(() => p.count()) - 3); expect(l(() => p.cheer())).toBeLessThan(l(() => p.win())); expect(l(() => p.start())).toBeLessThan(l(() => p.bought())); expect(l(() => p.start())).toBeGreaterThan(l(() => p.pick()) - 1); expect(l(() => p.thud())).toBeLessThan(l(() => p.stamp()));
  });
  it('has the opening ready for the very first press, with no beeps in place of recordings', async () => {
    answer = true; vi.stubGlobal('document', { addEventListener: () => undefined }); await fresh(); const before = new Set(fetched); audio.unlock(); audio.play.start(); await settle(); vi.stubGlobal('document', undefined);
    expect(started.length).toBeGreaterThan(7); for (const s of started) { expect(s.name).toBeDefined(); expect(before, s.name).toContain(`${s.name}.m4a`); } expect(new Set(fetched).size).toBe(fetched.length);
  });
  it('plays one tune across all menus, from the first press until a race begins', async () => {
    answer = true; await fresh(); audio.menuMusic(true); await settle(); expect(started).toEqual([]); audio.unlock(); await settle(); const [first] = theme(); expect(first).toBeDefined();
    for (let i = 0; i < 3; i++) { audio.stopEngine(); audio.stopMusic(); audio.menuMusic(true); audio.unlock(); await settle(); } expect(theme()).toEqual([first]); expect(level(first.src)).toBeGreaterThan(0);
    audio.startMusic('kitchen', 'car'); await settle(); expect(first.stopped).toBe(true); expect(theme().map(s => s.name)).toEqual(['music_car']); audio.unlock(); await settle(); expect(theme().length).toBe(1);
    audio.stopMusic(); audio.menuMusic(true); await settle(); expect(theme().map(s => s.name)).toEqual([first.name]); audio.menuMusic(false); expect(theme()).toEqual([]); expect(bad).toEqual([]);
  });
  it('keeps the menu tune silent with ?mute', async () => { await ready('?mute'); audio.menuMusic(true); await settle(); for (const s of theme()) expect(level(s.src)).toBe(0); });
  it('obeys both volume sliders at once, and mute above them', async () => {
    await ready(); const { change } = await import('../src/settings') as Settings; audio.startEngine(true); audio.startMusic('kitchen', 'car'); audio.engineTick(40, 50, false, 0, false, {}); await settle(); audio.play.click();
    const of = (n: string) => level(started.find(s => s.name!.startsWith(n))!.src), now = () => [of('music_car'), of('room_kitchen'), of('prop'), of('press')], full = now(); expect(Math.min(...full)).toBeGreaterThan(0);
    change({ music: 0 }); expect(now()).toEqual([0, ...full.slice(1)]); change({ music: .8, effects: 0 }); expect(now()).toEqual([full[0], 0, 0, 0]);
    change({ effects: .5 }); const half = now(); for (const i of [1, 2, 3]) expect(half[i] / full[i]).toBeCloseTo(.25, 5); audio.toggleMute(); expect(now()).toEqual([0, 0, 0, 0]); change({ effects: 1 }); expect(now()).toEqual([0, 0, 0, 0]); audio.toggleMute(); expect(now()[1]).toBeCloseTo(full[1], 5); expect(bad).toEqual([]);
  });
  it('starts at the saved volumes', async () => { answer = true; await fresh(); const { change } = await import('../src/settings') as Settings; change({ music: 0, effects: 0 }); audio.unlock(); await settle(); audio.play.click(); audio.menuMusic(true); await settle(); for (const s of started) expect(level(s.src), s.name).toBe(0); });
  it('silences the race while paused, but not the buttons or the tune', async () => {
    await ready(); audio.startEngine(true); audio.startMusic('kitchen', 'car'); audio.engineTick(40, 50, false, 0, false, {}); await settle(); audio.suspend(true); audio.play.click(); const of = (n: string) => level(started.find(s => s.name!.startsWith(n))!.src), tune = of('music_car');
    expect(of('prop')).toBe(0); expect(of('room_kitchen')).toBe(0); expect(of('press')).toBeGreaterThan(0); expect(tune).toBeGreaterThan(0); audio.suspend(false); expect(of('prop')).toBeGreaterThan(0); expect(of('music_car')).toBeGreaterThan(tune);
    audio.suspend(true); audio.stopEngine(); audio.startEngine(true); started.splice(0); audio.engineTick(40, 50, false, 0, false, {}); expect(of('prop')).toBeGreaterThan(0);
  });
});
