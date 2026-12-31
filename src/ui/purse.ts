import './purse.css';
import { calm } from './dom';

/** Room for all the digits of the longest of these numbers, so that nothing moves while one is counted. */
const wide = (...n: number[]) => `${Math.max(...n.map(x => String(x).length))}ch`;
const said = (n: number) => `${n} ${n === 1 ? 'star' : 'stars'} to spend`;
/** A plump star of gold plastic: a rounded rim, ten faces lit from the upper left, and a darker side below that gives it thickness. The colours are its own, so it looks the same wherever it is put. */
const RIM = 'M12 2l3.060 5.390 6.070 1.240-4.180 4.580.690 6.160L12 16.800l-5.640 2.570.690-6.160-4.180-4.580 6.070-1.240z';
export const STAR = `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><g stroke-width="2.600" stroke-linejoin="round"><path fill="#a85a00" stroke="#a85a00" d="${RIM}" transform="translate(0 1.900)"/><path fill="#ffc81a" stroke="#ffc81a" d="${RIM}"/></g><path class="hi" fill="#fff0a0" d="M12 11.600V2L8.940 7.390zM12 11.600 8.940 7.390 2.870 8.630zM12 11.600l-4.950 1.610-.690 6.160zM12 11.600l9.130-2.970-6.070-1.240z"/><path class="lo" fill="#f09a00" d="M12 11.600V2l3.060 5.390zM12 11.600l9.130-2.970-4.180 4.580zM12 11.600l5.640 7.770L12 16.800z"/></svg>`;
/** The stars the player can spend, as shown on every page that has them. */
export const purseChip = (n: number) => `<span class="purse" role="img" aria-label="${said(n)}">${STAR}<b style="min-width:${wide(n)}">${n}</b></span>`;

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
  if (chip) out.style.minWidth = wide(to); if (from === to || calm()) { out.textContent = String(to); return; }
  if (chip) { out.style.minWidth = wide(from, to); turn(el, to > from); }
  const t0 = performance.now(), tick = (t: number) => {
    const k = Math.min(1, Math.max(0, (t - t0) / ms)), e = 1 - (1 - k) ** 3; out.textContent = String(Math.round(from + (to - from) * e));
    if (k < 1 && out.isConnected) running.set(out, requestAnimationFrame(tick)); else { running.delete(out); if (chip) out.style.minWidth = wide(to); }
  };
  out.textContent = String(from); running.set(out, requestAnimationFrame(tick));
}
