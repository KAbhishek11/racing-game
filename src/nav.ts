import { play } from './audio';

/** Moves between buttons with arrow keys or a gamepad, inside whichever [data-layer] is on top. */
export type Dir = 'up' | 'down' | 'left' | 'right';
const layer = () => [...document.querySelectorAll<HTMLElement>('#ui [data-layer]')].at(-1);
const stops = (l: HTMLElement) => [...l.querySelectorAll<HTMLElement>('button:not([disabled]), input, [tabindex="0"]')].filter(e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden');
const first = (l: HTMLElement) => l.querySelector<HTMLElement>('[data-first]') ?? stops(l)[0];

/** The focus ring is only for people steering with keys or a pad; everybody else would wonder what it is. */
const ring = (on: boolean) => document.body.classList.toggle('by-key', on);
if (typeof addEventListener !== 'undefined') { addEventListener('keydown', () => ring(true), true); addEventListener('pointerdown', () => ring(false), true); }

export function move(dir: Dir) {
  ring(true);
  const l = layer(); if (!l) return; const now = document.activeElement as HTMLElement | null;
  if (!now || !l.contains(now) || now === l) { first(l)?.focus(); return; }
  // Sliders keep left and right for themselves.
  if (now instanceof HTMLInputElement && now.type === 'range' && (dir === 'left' || dir === 'right')) { dir === 'left' ? now.stepDown() : now.stepUp(); now.dispatchEvent(new Event('input', { bubbles: true })); return; }
  const a = now.getBoundingClientRect(), ax = a.x + a.width / 2, ay = a.y + a.height / 2; let best: HTMLElement | undefined, score = Infinity;
  for (const e of stops(l)) {
    if (e === now) continue; const b = e.getBoundingClientRect(), dx = b.x + b.width / 2 - ax, dy = b.y + b.height / 2 - ay;
    const [on, off] = dir === 'left' ? [-dx, dy] : dir === 'right' ? [dx, dy] : dir === 'up' ? [-dy, dx] : [dy, dx]; if (on < 4) continue;
    const s = on + Math.abs(off) * 2.2; if (s < score) { score = s; best = e; }
  }
  if (best) { best.focus(); play.move(); }
}
export function confirm() { const l = layer(), now = document.activeElement as HTMLElement | null; if (!l) return; (now && l.contains(now) && now !== l ? now : first(l))?.click(); }
export function back() { const b = layer()?.querySelector<HTMLElement>('[data-back]'); b?.click(); return !!b; }
/** Puts focus where the player most likely wants it, without scrolling or showing a ring to mouse users. */
export function settle() { const l = layer(); if (l) first(l)?.focus({ preventScroll: true }); }
