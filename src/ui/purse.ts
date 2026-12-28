import './purse.css';
import { calm } from './dom';

const said = (n: number) => `${n} ${n === 1 ? 'star' : 'stars'} to spend`;
/** A star of gold, cut in ten faces and lit from the upper left. */
export const STAR = `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="m12 1.500 3.200 7 7.500.9-5.600 5.200 1.500 7.500L12 18.300l-6.600 3.800 1.500-7.500L1.300 9.400l7.500-.9z"/><path class="hi" d="M12 1.500V12.600L8.800 8.500zM1.300 9.400l10.700 3.200-5.100 2zM5.400 22.100 12 12.600v5.700zM22.700 9.400 12 12.600l3.200-4.100z"/><path class="lo" d="M12 1.500V12.600l3.200-4.100zM22.700 9.400 12 12.600l5.100 2zM18.600 22.100 12 12.600v5.700z"/></svg>`;
/** The stars the player can spend, as shown on every page that has them. */
export const purseChip = (n: number) => `<span class="purse" role="img" aria-label="${said(n)}">${STAR}<b>${n}</b></span>`;

/** The star spins, forwards for stars that come in and back for those that go, and the number gives a small jump. */
function turn(chip: HTMLElement, more: boolean) {
  chip.querySelector('.ico')!.animate([{}, { rotate: `${more ? 380 : -380}deg`, scale: '1.35', offset: .62 }, { rotate: `${more ? 360 : -360}deg` }], { duration: 620, easing: 'cubic-bezier(.3, .6, .4, 1)' });
  chip.querySelector('b')!.animate([{}, { translate: `0 ${more ? -4 : 4}px`, offset: .3 }, {}], { duration: 260, easing: 'ease-out' });
}
const running = new WeakMap<Element, number>();
/** Counts a number up or down on the page. `el` is a purse chip, or anything that holds only the number. A new count takes over from one still running. */
export function countTo(el: HTMLElement, from: number, to: number, ms = Math.min(1100, 260 + Math.abs(to - from) * 26)) {
  const chip = el.matches('.purse'), out = chip ? el.querySelector<HTMLElement>('b')! : el; cancelAnimationFrame(running.get(out) ?? 0);
  if (chip) el.setAttribute('aria-label', said(to)); // spoken once, with the final number
  if (from === to || calm()) { out.textContent = String(to); return; }
  if (chip) turn(el, to > from);
  const t0 = performance.now(), tick = (t: number) => {
    const k = Math.min(1, Math.max(0, (t - t0) / ms)), e = 1 - (1 - k) ** 3; out.textContent = String(Math.round(from + (to - from) * e));
    if (k < 1 && out.isConnected) running.set(out, requestAnimationFrame(tick)); else running.delete(out);
  };
  out.textContent = String(from); running.set(out, requestAnimationFrame(tick));
}
