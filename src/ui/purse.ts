import './purse.css';
import { calm } from './dom';
import { icon } from './icons';

const said = (n: number) => `${n} ${n === 1 ? 'star' : 'stars'} to spend`;
/** The stars the player can spend, as shown on every page that has them. */
export const purseChip = (n: number) => `<span class="purse" role="img" aria-label="${said(n)}">${icon('star')}<b>${n}</b></span>`;

const running = new WeakMap<Element, number>();
/** Counts a number up or down on the page. `el` is a purse chip, or anything that holds only the number. A new count takes over from one still running. */
export function countTo(el: HTMLElement, from: number, to: number, ms = Math.min(1100, 260 + Math.abs(to - from) * 26)) {
  const chip = el.matches('.purse'), out = chip ? el.querySelector<HTMLElement>('b')! : el; cancelAnimationFrame(running.get(out) ?? 0);
  if (chip) el.setAttribute('aria-label', said(to)); // spoken once, with the final number
  if (from === to || calm()) { out.textContent = String(to); return; }
  const t0 = performance.now(), tick = (t: number) => {
    const k = Math.min(1, Math.max(0, (t - t0) / ms)), e = 1 - (1 - k) ** 3; out.textContent = String(Math.round(from + (to - from) * e));
    if (k < 1 && out.isConnected) running.set(out, requestAnimationFrame(tick)); else running.delete(out);
  };
  out.textContent = String(from); running.set(out, requestAnimationFrame(tick));
}
