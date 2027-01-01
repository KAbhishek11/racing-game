import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Controls } from '../src/racers';
import { PADS, Pedals, type Pad, type Place } from '../src/pedals';

/** As much of a page as input.ts asks for: a window that hears keys, and the controls for thumbs. */
class Part extends EventTarget { style = { setProperty() {}, removeProperty() {} } as unknown as CSSStyleDeclaration; dataset: Record<string, string> = {}; firstElementChild?: Part; names = new Set<string>(); at: Place = { x: 0, y: 0, w: 0, h: 0 };
  classList = { toggle: (n: string, on: boolean) => { on ? this.names.add(n) : this.names.delete(n); }, contains: (n: string) => this.names.has(n), remove: (n: string) => { this.names.delete(n); }, add: (n: string) => { this.names.add(n); } };
  getBoundingClientRect() { const { x, y, w, h } = this.at; return { x, y, left: x, top: y, width: w, height: h }; } setPointerCapture() {} closest() { return null; } }
const parts = new Map<string, Part>(), page = new EventTarget(); let pad: { index: number; connected: boolean; axes: number[]; buttons: { pressed: boolean; value: number }[] } | null = null;
let input: typeof import('../src/input'); const get = (id: string) => { let p = parts.get(id); if (!p) parts.set(id, p = new Part()); return p; };
/** Where the pedals are on a phone 667 wide (hud.css). */
const AT: Record<Pad, Place> = { gas: { x: 564, y: 254, w: 80, h: 100 }, brake: { x: 478, y: 300, w: 70, h: 54 }, boost: { x: 565, y: 160, w: 74, h: 74, round: true }, drift: { x: 475, y: 209, w: 70, h: 70, round: true } };
const middle = (p: Pad): [number, number] => [AT[p].x + AT[p].w / 2, AT[p].y + AT[p].h / 2];

beforeAll(async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false })); vi.stubGlobal('location', { search: '' }); vi.stubGlobal('Element', Part); vi.stubGlobal('addEventListener', page.addEventListener.bind(page));
  vi.stubGlobal('document', Object.assign(new EventTarget(), { body: new Part(), getElementById: get, querySelector: () => null, querySelectorAll: () => [], hidden: false })); vi.stubGlobal('navigator', { getGamepads: () => [pad] });
  get('stick').firstElementChild = new Part(); for (const k of PADS) get('t-' + k).at = AT[k]; input = await import('../src/input'); input.initInput(); input.pollPad(false);
});
beforeEach(() => { pad = null; page.dispatchEvent(new Event('blur')); get('touch').names.delete('flying'); });
const key = (type: 'keydown' | 'keyup', code: string, more = {}) => { const e = Object.assign(new Event(type, { cancelable: true }), { code, key: code, repeat: false, metaKey: false, ctrlKey: false, altKey: false, ...more }); page.dispatchEvent(e); return e; };
const hold = (...codes: string[]) => codes.map(c => key('keydown', c)), car = () => input.readControls(false), on = (c: Controls) => (['gas', 'brake', 'boost', 'drift'] as const).filter(k => c[k]);
const touch = (type: string, k: Pad | 'stick', id: number, x: number, y: number, at: number) => { const e = Object.assign(new Event(type, { cancelable: true }), { pointerId: id, clientX: x, clientY: y, pointerType: 'touch' }); Object.defineProperty(e, 'timeStamp', { value: at }); get(k === 'stick' ? k : 't-' + k).dispatchEvent(e); };

describe('keys', () => {
  it('drives with W or the up arrow, and with nothing else', () => {
    expect(on(car())).toEqual([]); for (const code of ['KeyW', 'ArrowUp']) { hold(code); expect(on(car())).toEqual(['gas']); key('keyup', code); expect(on(car())).toEqual([]); }
    for (const code of ['ShiftLeft', 'ShiftRight']) { hold(code); expect(on(car())).toEqual(['boost']); key('keyup', code); } hold('Space'); expect(on(car())).toEqual(['drift']); key('keyup', 'Space'); for (const code of ['KeyS', 'ArrowDown']) { hold(code); expect(on(car())).toEqual(['brake']); key('keyup', code); }
  });
  it('does everything at once, also when Shift changes what a key is called', () => {
    hold('KeyW'); key('keydown', 'ShiftLeft', { key: 'Shift' }); key('keydown', 'KeyA', { key: 'A' }); hold('Space'); expect(car()).toMatchObject({ gas: true, boost: true, drift: true, steer: -1, brake: false });
    key('keyup', 'KeyA', { key: 'A' }); key('keyup', 'ShiftLeft'); key('keyup', 'KeyW', { key: 'w' }); expect(on(car())).toEqual(['drift']);
  });
  it('keeps the page from scrolling or pressing buttons with the keys of the race', () => { for (const e of hold('ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space')) expect(e.defaultPrevented, (e as unknown as { code: string }).code).toBe(true); });
  it('lets go of the gas when the window is left', () => { hold('KeyW'); page.dispatchEvent(new Event('blur')); expect(car().gas).toBe(false); });
  it('leaves planes as they were: up climbs, X brakes, and there is no gas', () => { hold('KeyW', 'KeyX', 'KeyD'); expect(input.readControls(true)).toEqual({ steer: 1, pitch: 1, gas: false, brake: true, drift: false, boost: false }); key('keyup', 'KeyX'); key('keyup', 'KeyW'); hold('KeyS'); expect(input.readControls(true)).toMatchObject({ pitch: -1, brake: false }); });
});

describe('gamepad', () => {
  const held = (b: Record<number, number>, x = 0) => { pad = { index: 0, connected: true, axes: [x, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: (b[i] ?? 0) > .5, value: b[i] ?? 0 })) }; };
  it('has the pedals on the triggers, boost on the face and drift on the right shoulder', () => {
    for (const [b, k] of [[7, 'gas'], [6, 'brake'], [0, 'boost'], [5, 'drift']] as const) { held({ [b]: 1 }); expect(on(car()), `button ${b}`).toEqual([k]); } held({ 7: 1, 0: 1, 5: 1 }, 1); expect(car()).toMatchObject({ gas: true, boost: true, drift: true, steer: 1 });
  });
  it('takes a trigger pressed a little for pressed, and one that only trembles for nothing', () => { held({ 7: .25 }); expect(car().gas).toBe(true); held({ 7: .06, 6: .06 }); expect(on(car())).toEqual([]); });
  it('leaves planes both right buttons for the tight turn and both left ones for the brake', () => { for (const b of [5, 7]) { held({ [b]: 1 }); expect(on(input.readControls(true))).toEqual(['drift']); } for (const b of [4, 6]) { held({ [b]: 1 }); expect(on(input.readControls(true))).toEqual(['brake']); } });
});

describe('thumbs', () => {
  it('drives with the pedal, and the other thumb steers', () => { touch('pointerdown', 'gas', 1, ...middle('gas'), 0); touch('pointerdown', 'stick', 2, 80, 290, 5); touch('pointermove', 'stick', 2, 140, 290, 9); expect(car()).toMatchObject({ gas: true, steer: 1 }); expect(get('t-gas').names.has('on')).toBe(true); touch('pointerup', 'gas', 1, ...middle('gas'), 50); expect(on(car())).toEqual([]); touch('pointerup', 'stick', 2, 140, 290, 60); expect(car().steer).toBe(0); });
  it('slides from the gas to drift and boost and back without letting go of it', () => {
    touch('pointerdown', 'gas', 1, ...middle('gas'), 0); touch('pointermove', 'gas', 1, ...middle('drift'), 90); expect(on(car())).toEqual(['gas', 'drift']); touch('pointermove', 'gas', 1, ...middle('boost'), 180); expect(on(car())).toEqual(['gas', 'boost']);
    touch('pointermove', 'gas', 1, ...middle('gas'), 260); expect(on(car())).toEqual(['gas']); touch('pointermove', 'gas', 1, ...middle('brake'), 400); expect(on(car())).toEqual(['brake']); touch('pointercancel', 'gas', 1, 0, 0, 500); expect(on(car())).toEqual([]);
  });
  it('takes a second finger for boost, drift or both', () => { touch('pointerdown', 'gas', 1, ...middle('gas'), 0); touch('pointerdown', 'boost', 2, ...middle('boost'), 5); touch('pointerdown', 'drift', 3, ...middle('drift'), 8); expect(on(car())).toEqual(['gas', 'boost', 'drift']); touch('pointerup', 'boost', 2, 0, 0, 30); touch('pointerup', 'gas', 1, 0, 0, 40); expect(on(car())).toEqual(['drift']); });
  it('holds each button on its own in the air, as before', () => { get('touch').names.add('flying'); touch('pointerdown', 'boost', 1, ...middle('boost'), 0); touch('pointermove', 'boost', 1, ...middle('drift'), 9); const c = input.readControls(true); expect(on(c)).toEqual(['boost']); touch('pointerup', 'boost', 1, 0, 0, 20); expect(on(input.readControls(true))).toEqual([]); });
});

describe('the power-up button', () => {
  const heard = () => { const l: string[] = []; input.setAction(a => l.push(a)); return l; };
  it('is E, or Enter for whoever steers with the arrows, once for each press, and only E outside a race', () => {
    const l = heard(); input.pollPad(false); hold('KeyE', 'Enter', 'NumpadEnter'); expect(l).toEqual(['use', 'use', 'use']); key('keydown', 'KeyE', { repeat: true }); expect(l.length).toBe(3); expect(on(car())).toEqual([]);
    input.pollPad(true); l.length = 0; hold('Enter'); expect(l).toEqual(['confirm']); input.pollPad(false);
  });
  it('is the left button on the face of a gamepad, which does not boost any more', () => {
    const l = heard(), held = (i?: number) => { pad = { index: 0, connected: true, axes: [0, 0], buttons: Array.from({ length: 17 }, (_, n) => ({ pressed: n === i, value: +(n === i) })) }; }; held(); input.pollPad(false, 0);
    held(2); expect(on(car())).toEqual([]); for (const t of [10, 500, 1500]) input.pollPad(false, t); expect(l).toEqual(['use']); held(); input.pollPad(false, 1600); held(2); input.pollPad(false, 1700); expect(l).toEqual(['use', 'use']);
  });
  it('is a button for the thumb, and leaves the gas alone', () => {
    const l = heard(), power = (type: string, id: number, at: number) => { const e = Object.assign(new Event(type, { cancelable: true }), { pointerId: id, clientX: 480, clientY: 130, pointerType: 'touch' }); Object.defineProperty(e, 'timeStamp', { value: at }); get('t-power').dispatchEvent(e); };
    touch('pointerdown', 'gas', 1, ...middle('gas'), 0); power('pointerdown', 2, 100); expect(l).toEqual(['use']); expect(on(car())).toEqual(['gas']); power('pointerup', 2, 200); expect(on(car())).toEqual(['gas']); expect(l.length).toBe(1);
    touch('pointerup', 'gas', 1, 0, 0, 300); power('pointerdown', 2, 380); expect(on(car())).toEqual(['gas']); power('pointerup', 2, 500); expect(on(car())).toEqual([]);
  });
});

describe('a finger that wanders', () => {
  const p = () => new Pedals();
  it('keeps the gas wherever it goes, and drift until it is well away from it', () => {
    const a = p(); a.down(1, 'gas', 0); a.move(1, 420, 100, AT); expect(a.has('gas')).toBe(true); const b = p(), [x, y] = middle('drift'); b.down(1, 'drift', 5000); b.move(1, x - 55, y, AT); expect(b.has('drift')).toBe(true); b.move(1, x - 90, y, AT); expect(b.has('drift')).toBe(false); expect(b.has('gas')).toBe(false);
  });
  it('that hops from the gas to drift or boost takes the gas along, but one that comes later, or from the brake, does not', () => {
    const after = (from: Pad, ms: number, to: Pad) => { const a = p(); a.down(1, from, 1000); a.up(1, 2000); a.down(2, to, 2000 + ms); return a.has('gas'); };
    expect(after('gas', 200, 'drift')).toBe(true); expect(after('gas', 200, 'boost')).toBe(true); expect(after('gas', 900, 'drift')).toBe(false); expect(after('gas', 100, 'brake')).toBe(false); expect(after('brake', 100, 'drift')).toBe(false); expect(new Pedals().has('gas')).toBe(false);
  });
});
