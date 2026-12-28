import './stats.css';
import type { Spec } from '../specs';
import { play } from '../audio';
import { calm } from './dom';

/** Each has an icon with one part that moves (.m): the needle of a dial, the lamps of a start light, a steering wheel, the flame of the boost button. */
const STATS = [
  ['Speed', 'speed', '<path d="M12 3A11 11 0 0 0 2.800 20h4A7.800 7.800 0 1 1 17.200 20h4A11 11 0 0 0 12 3z"/><path class="m" d="M10.200 14 12 5.500l1.800 8.500a1.800 1.800 0 1 1-3.600 0z"/>'],
  ['Acceleration', 'accel', '<path fill-rule="evenodd" d="M8 0h8a3 3 0 0 1 3 3v18a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V3a3 3 0 0 1 3-3zm4 1.800a2.900 2.900 0 1 0 0 5.800 2.900 2.900 0 0 0 0-5.800zm0 7.300a2.900 2.900 0 1 0 0 5.800 2.900 2.900 0 0 0 0-5.800zm0 7.300a2.900 2.900 0 1 0 0 5.800 2.900 2.900 0 0 0 0-5.800z"/><circle class="m" cx="12" cy="4.700" r="2.900"/><circle class="m" cx="12" cy="12" r="2.900"/><circle class="m go" cx="12" cy="19.300" r="2.900"/>'],
  ['Handling', 'handling', '<path class="m" fill-rule="evenodd" d="M12 1a11 11 0 1 1 0 22 11 11 0 0 1 0-22zm0 3.200A7.800 7.800 0 0 0 4.500 10l5 .4a3 3 0 0 1 5 0l5-.4A7.800 7.800 0 0 0 12 4.200zM4.300 13.200a7.800 7.800 0 0 0 6 6.400v-4.300l-1.300-1.700zm15.400 0-4.700.4-1.300 1.700v4.300a7.800 7.800 0 0 0 6-6.400z"/>'],
  ['Boost', 'boost', '<path class="m" fill-rule="evenodd" d="M13 .5 20 9.500v7L15.500 23h-7L4 16.500V10l3-3.500 2 3.500zM12.500 11 9 16.200l1.600 3.300h3L15 16.200z"/>'],
] as const;
const TEN = Array.from({ length: 10 }, (_, j) => j), UP = '#4be36f';
/** What a vehicle is good at, each from 1 to 10: a slot with ten pegs, and a counting wheel with the number. */
export const bars = () => `<div class="g-stats">${STATS.map(([t, k, art]) => `<div class="g-stat" data-stat="${k}"><svg viewBox="0 0 24 24" aria-hidden="true">${art}</svg><span>${t}</span><i role="img">${TEN.map(j => `<u style="--j:${j}"><b></b></u>`).join('')}</i><em aria-hidden="true"><b>${[0, ...TEN.map(j => j + 1)].join('<br>')}</b></em><s aria-hidden="true"></s></div>`).join('')}</div>`;

// How things move. Where they end up is always in the page itself, so a movement that is cut short leaves nothing behind.
const DROP: Keyframe[] = [{ transform: 'translateY(-120%) scale(.9)', opacity: 0, easing: 'cubic-bezier(.4, 0, .9, .6)' }, { transform: 'translateY(9%) scale(1.14, .84)', opacity: 1, offset: .4, easing: 'ease-out' }, { transform: 'translateY(-7%) scale(.97, 1.05)', offset: .68, easing: 'ease-in-out' }, { transform: 'none', opacity: 1 }];
const FALL: Keyframe[] = [{ transform: 'none', opacity: 1, easing: 'ease-out' }, { transform: 'translateY(-45%) rotate(-8deg)', opacity: 1, offset: .28, easing: 'cubic-bezier(.5, 0, .9, .6)' }, { transform: 'translateY(190%) rotate(50deg)', opacity: 0 }];
const ANSWER: Record<string, (m: Element, i: number) => void> = {
  accel: (m, i) => m.animate([{ opacity: 0 }, { opacity: 0, offset: .2 + i * .2 }, { opacity: 1, offset: .24 + i * .2 }, { opacity: 1, offset: .92 }, {}], 520),
  handling: m => m.animate([{ rotate: '0deg' }, { rotate: '-55deg', offset: .3 }, { rotate: '32deg', offset: .65 }, { rotate: '0deg' }], { duration: 520, easing: 'ease-in-out' }),
  boost: m => m.animate([{ scale: '1' }, { scale: '.86 .7', offset: .2 }, { scale: '.92 1.28', offset: .45 }, { scale: '1.06 .92', offset: .7 }, { scale: '1' }], { duration: 480, easing: 'ease-out' }),
};
let before = -1e4, clicks: number[] = [];
/** One small click for every step in which pegs move, whichever rows they are in; `at` holds when and which way. A new vehicle silences what the last one still had to say. */
function sound(at: Map<number, [number, boolean]>) { clicks.forEach(clearTimeout); clicks = [...at].map(([ms, [n, on]]) => window.setTimeout(() => play.peg(n, on), ms)); }
/** Shows the figures of `s`. `was` is the vehicle that was on show just before, for what got better and what got worse; left out when there is nothing to compare with. */
export function fill(root: HTMLElement, s: Spec, was?: Spec) {
  const still = calm(), t = performance.now(), rush = t - before < 170, heard = new Map<number, [number, boolean]>(); before = t; // an arrow key held down: pegs move at once, not one after another
  void root.offsetWidth; // the needle and the number then have a place to start from, the first time too
  root.querySelectorAll<HTMLElement>('.g-stat').forEach((e, i) => {
    const k = STATS[i][1], v = s[k], d = was ? v - was[k] : 0, first = !e.style.length; let n = 0; e.style.setProperty('--v', String(v)); e.querySelector('i')!.setAttribute('aria-label', `${v} out of 10`);
    const pegs = [...e.querySelectorAll<HTMLElement>('u > b')], turned = pegs.filter((b, j) => b.classList.contains('in') !== j < v); if (turned[0]?.classList.contains('in')) turned.reverse(); // the last one in is the first to go
    for (const b of pegs) for (const a of b.getAnimations()) if (a.id === 'new' || turned.includes(b)) a.cancel();
    for (const b of turned) {
      const on = b.classList.toggle('in'), delay = rush ? 0 : first ? i * 40 + n * 22 : n * 38; n++; if (!first) heard.set(delay, [pegs.indexOf(b), on]);
      if (on && d > 0) b.animate([{ backgroundColor: UP }, { backgroundColor: UP, offset: .55 }, {}], { duration: 1100, delay, fill: 'backwards' }).id = 'new';
      if (!still) b.animate(on ? DROP : FALL, { duration: on ? 300 : 380, delay, fill: 'backwards' });
    }
    const m = e.querySelectorAll('.m'); if (turned.length && !still && ANSWER[k]) m.forEach((x, j) => { x.getAnimations().forEach(a => a.cancel()); ANSWER[k](x, j); });
    const tag = e.querySelector('s')!; tag.getAnimations().forEach(a => a.cancel()); if (!d) return;
    tag.textContent = `${d > 0 ? '+' : '\u2212'}${Math.abs(d)}`; tag.className = d > 0 ? 'up' : 'down';
    tag.animate([{ opacity: 1 }, { opacity: 1, offset: .9 }, { opacity: 0 }], 2200); if (!still) tag.animate([{ translate: `0 ${d > 0 ? 70 : -70}%`, scale: '.7' }, { translate: '0 0', scale: '1.12', offset: .55 }, { translate: '0 0', scale: '1' }], { duration: 260, easing: 'ease-out' });
  });
  sound(heard);
}
