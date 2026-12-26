import { Controls, noControls } from './racers';
import { clamp } from './path';

/** Keys held down, and what the on-screen controls are doing. */
const keys = new Set<string>(); const thumb = { steer: 0, pitch: 0, drift: false, boost: false, brake: false };
const onPhone = matchMedia('(pointer: coarse)').matches || new URLSearchParams(location.search).has('touch');
/** Are the on-screen controls in use? Always on a phone or tablet; on a laptop with a touch screen it follows whatever was used last, but never changes in the middle of a race. */
export let touch = onPhone;
export type InputAction = 'pause' | 'reset' | 'mute' | 'confirm' | 'left' | 'right' | 'up' | 'down';
let act: (a: InputAction) => void = () => {}; const lately = new Map<InputAction, number>();
const onAction = (a: InputAction) => { lately.set(a, performance.now()); act(a); };
/** Was this pressed in the last moment? For prompts that wait for it. */
export const acted = (a: InputAction, within = 120) => performance.now() - (lately.get(a) ?? -1e9) < within;
/** What the player last used, so prompts can show the right buttons. */
export type Device = 'keys' | 'pad' | 'touch';
let using: Device = touch ? 'touch' : 'keys'; const told = new Set<(d: Device) => void>();
/** False only while a race is being driven. pollPad keeps it up to date. */
let menus = true;
export const device = () => using;
export function onDevice(f: (d: Device) => void) { told.add(f); return () => { told.delete(f); }; }
function use(d: Device) {
  if (!onPhone && d !== 'pad' && !document.querySelector('#ui .hud') && touch !== (d === 'touch')) { touch = !touch; document.body.classList.toggle('is-touch', touch); }
  if (d === 'touch' && !touch) return; // tapping a laptop's screen in a race that has no on-screen controls
  if (d !== using) { using = d; document.body.dataset.device = d; told.forEach(f => f(d)); }
}
export const setAction = (f: typeof act) => { act = f; };

/** Puts the thumb stick back to rest; filled in once the page is ready. */
let restStick = () => {};
/** Lets go of everything, for when the key or finger may be lifted without us hearing of it. */
function release() { keys.clear(); thumb.drift = thumb.boost = thumb.brake = false; document.querySelectorAll('.tb.on').forEach(b => b.classList.remove('on')); restStick(); }

const ACTS: Partial<Record<string, InputAction>> = { Escape: 'pause', KeyP: 'pause', KeyR: 'reset', KeyM: 'mute', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down' };
export function initInput() {
  document.body.dataset.device = using;
  addEventListener('pointerdown', e => { if (e.pointerType === 'touch') use('touch'); else if (!onPhone) use('keys'); }, true);
  addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return; // the browser's own shortcuts
    use('keys'); const on = e.target instanceof Element && e.target.closest('button, a, select, summary'), press = e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter';
    // Menus: Space and Enter press the button in focus, but only when freshly pressed, so a drift held over the finish line does not choose anything. Racing: they never do.
    if (/^Arrow/.test(e.code) || press && (!on || e.repeat || !menus)) e.preventDefault();
    if (!e.repeat) { const a = ACTS[e.code]; if (a) onAction(a); else if (press && e.code !== 'Space' && !on) onAction('confirm'); }
    keys.add(e.code);
  });
  addEventListener('keyup', e => {
    if (e.code === 'Space' && !menus) e.preventDefault();
    if (e.key === 'Meta') keys.clear(); else keys.delete(e.code); // a Mac keeps quiet about keys let go while Command is down
  });
  addEventListener('blur', release); document.addEventListener('visibilitychange', () => { if (document.hidden) release(); });
  addEventListener('gamepaddisconnected', () => { held.clear(); if (using === 'pad') { if (!menus) onAction('pause'); use(onPhone ? 'touch' : 'keys'); } });

  const REACH = 58, box = document.getElementById('touch')!, stick = document.getElementById('stick')!, ring = stick.firstElementChild as HTMLElement; let id = -1, ox = 0, oy = 0;
  box.addEventListener('contextmenu', e => e.preventDefault());
  const place = () => { const r = stick.getBoundingClientRect(); ring.style.left = `${ox - r.left}px`; ring.style.top = `${oy - r.top}px`; };
  stick.addEventListener('pointerdown', e => { if (id >= 0) return; e.preventDefault(); id = e.pointerId; stick.setPointerCapture(id); ox = e.clientX; oy = e.clientY; place(); ring.style.opacity = '1'; });
  stick.addEventListener('pointermove', e => {
    if (e.pointerId !== id) return; let x = e.clientX - ox, y = e.clientY - oy; const far = Math.hypot(x, y) - REACH * 1.35;
    if (far > 0) { const k = far / (far + REACH * 1.35); ox += x * k; oy += y * k; x -= x * k; y -= y * k; place(); } // the ring comes along with a thumb that wanders off, so turning back works at once
    thumb.steer = clamp(x / REACH, -1, 1); thumb.pitch = clamp(-y / REACH, -1, 1); ring.style.setProperty('--x', `${thumb.steer * 34}px`); ring.style.setProperty('--y', `${-thumb.pitch * 34}px`);
  });
  restStick = () => { id = -1; thumb.steer = thumb.pitch = 0; for (const p of ['--x', '--y', 'left', 'top', 'opacity']) ring.style.removeProperty(p); };
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) stick.addEventListener(ev, e => { if (e.pointerId === id) restStick(); });
  for (const k of ['drift', 'boost', 'brake'] as const) {
    const b = document.getElementById('t-' + k)!; const set = (v: boolean) => (e: Event) => { e.preventDefault(); thumb[k] = v; b.classList.toggle('on', v); };
    b.addEventListener('pointerdown', set(true)); for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, set(false));
  }
}

/** The gamepad in use: the one last touched, as some computers list others that are not really there. */
let mine = -1;
const busy = (g: Gamepad) => g.buttons.some(b => b.pressed) || Math.abs(g.axes[0] ?? 0) > .5 || Math.abs(g.axes[1] ?? 0) > .5;
function gamepad() { const all = (navigator.getGamepads?.() ?? []).filter(g => g !== null && g.connected), g = all.find(x => x!.index === mine); if (g && busy(g)) return g; const other = all.find(x => busy(x!)); if (other) mine = other.index; return other ?? g; }
/** Nothing near the middle, then smoothly up to all the way. */
const ease = (v = 0) => Math.sign(v) * clamp((Math.abs(v) - .14) / .82, 0, 1);

const k = (...c: string[]) => c.some(x => keys.has(x));
export function readControls(plane: boolean): Controls {
  const c = noControls();
  c.steer = (k('ArrowRight', 'KeyD') ? 1 : 0) - (k('ArrowLeft', 'KeyA') ? 1 : 0); c.pitch = (k('ArrowUp', 'KeyW') ? 1 : 0) - (k('ArrowDown', 'KeyS') ? 1 : 0);
  c.drift = k('Space') || thumb.drift; c.boost = k('ShiftLeft', 'ShiftRight') || thumb.boost; c.brake = (plane ? k('KeyX') : k('ArrowDown', 'KeyS')) || thumb.brake;
  if (thumb.steer || thumb.pitch) { c.steer = thumb.steer; c.pitch = thumb.pitch; }
  const g = gamepad();
  if (g) { // stick or cross to steer; bottom or left button boosts; right shoulder drifts; left shoulder or right button brakes
    const b = (...i: number[]) => i.some(n => g.buttons[n]?.pressed), x = ease(g.axes[0]) || +b(15) - +b(14), y = ease(g.axes[1]) || +b(13) - +b(12);
    if (x || y) { c.steer = x; c.pitch = -y; } c.boost ||= b(0, 2); c.drift ||= b(5, 7); c.brake ||= b(1, 4, 6);
  }
  return c;
}

const held = new Map<string, number>();
/** Gamepad buttons that act once per press. Call every frame; `menu` turns the stick and cross into steps, repeating when held. */
export function pollPad(menu: boolean, now = performance.now()) {
  const opened = menu && !menus; menus = menu; if (opened) release();
  const g = gamepad(); if (!g) return; const b = (i: number) => !!g.buttons[i]?.pressed, x = g.axes[0] ?? 0, y = g.axes[1] ?? 0;
  if (busy(g)) use('pad');
  // Whatever was still held from driving when a sheet opens has to be let go before it counts there.
  const once = (k: string, on: boolean, a: InputAction, again = Infinity) => { const at = held.get(k); if (!on) held.delete(k); else if (at === undefined) { held.set(k, opened ? Infinity : now + 380); if (!opened) onAction(a); } else if (now > at && again < Infinity) { held.set(k, now + again); onAction(a); } };
  once('start', b(9), 'pause');
  if (!menu) { once('reset', b(3), 'reset'); held.set('ok', Infinity); held.set('back', Infinity); if (!b(0)) held.delete('ok'); if (!b(1)) held.delete('back'); return; }
  once('ok', b(0), 'confirm'); once('back', b(1), 'pause');
  once('l', b(14) || x < -.6, 'left', 160); once('r', b(15) || x > .6, 'right', 160); once('u', b(12) || y < -.6, 'up', 160); once('d', b(13) || y > .6, 'down', 160);
}
