import './garage.css';
import { Kind, Spec } from '../specs';
import { RaceInfo } from '../races';
import { canBuy, owns, purse } from '../purse';
import { thumb } from '../thumb';
import { calm, mount, onDo, ui } from './dom';
import { icon } from './icons';
import { countTo, purseChip } from './purse';

interface Choice { race: RaceInfo; list: Spec[]; at: number; leg: number; /** Only choosing, not on the way to a race: the heading and the word on the main button. */ only?: string; /** Set when the page is drawn again just after trying to unlock the vehicle on show. */ news?: 'bought' | 'short' }
interface Does { pick: (at: number) => void; go: () => void; back: () => void }
const CALLED: Record<Kind, string> = { car: 'car', plane: 'plane', paper: 'paper plane' };
const STATS = [['Speed', 'speed'], ['Acceleration', 'accel'], ['Handling', 'handling'], ['Boost', 'boost']] as const;
const stars = (n: number) => `${n} star${n === 1 ? '' : 's'}`;

// ---------------------------------------------------------------- the row of pictures
const strip = (list: Spec[]) => list.map((s, i) => `<button class="g-pick" data-do="${i}"><span class="g-price">${icon('lock')}<b>${s.price}</b>${icon('star')}</span></button>`).join('');
/** Fades whichever end has more to come. */
function fades(row: HTMLElement) { row.classList.toggle('l', row.scrollLeft > 3); row.classList.toggle('r', row.scrollLeft < row.scrollWidth - row.clientWidth - 3); }
/** Brings a picture into view with a bit of its neighbour, and leaves the row alone if it already is. */
function bring(row: HTMLElement, b: HTMLElement, now: boolean) {
  const more = b.offsetWidth * .75, a = b.offsetLeft - more, z = b.offsetLeft + b.offsetWidth + more - row.clientWidth, left = a < row.scrollLeft ? a : z > row.scrollLeft ? z : undefined;
  if (left !== undefined) row.scrollTo({ left, behavior: now || calm() ? 'instant' : 'smooth' }); fades(row);
}
/** Fingers scroll the row by themselves; this adds the wheel and dragging with a mouse. */
function slides(row: HTMLElement) {
  let id = -1, x = 0, from = 0, far = false;
  row.addEventListener('scroll', () => fades(row), { passive: true }); new ResizeObserver(() => { const on = row.querySelector<HTMLElement>('.on'); if (on) bring(row, on, true); }).observe(row);
  row.addEventListener('wheel', e => { if (row.scrollWidth <= row.clientWidth || Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return; e.preventDefault(); row.scrollLeft += e.deltaMode ? e.deltaY * 30 : e.deltaY; }, { passive: false });
  row.addEventListener('pointerdown', e => { far = false; if (e.pointerType === 'mouse' && !e.button) { id = e.pointerId; x = e.clientX; from = row.scrollLeft; } });
  row.addEventListener('pointermove', e => { if (e.pointerId !== id) return; if (!far && Math.abs(e.clientX - x) > 6) { far = true; row.setPointerCapture(id); } if (far) row.scrollLeft = from - (e.clientX - x); });
  for (const n of ['pointerup', 'pointercancel'] as const) row.addEventListener(n, e => { if (e.pointerId === id) id = -1; });
  row.addEventListener('click', e => { if (far) { far = false; e.stopPropagation(); } }, true); // letting go after a drag chooses nothing
}

// ---------------------------------------------------------------- the controls
let last: { spec: Spec; kind: Kind } | undefined, now: Choice, does: Does, fade = 0, held = 0, busy = 0;
/** Plays a one-off movement again from the start. */
function again(e: HTMLElement, cls: string, ms: number) { e.classList.remove(cls); void e.offsetWidth; e.classList.add(cls); setTimeout(() => e.classList.remove(cls), ms); }

/** Vehicle choice. `list` holds every vehicle that suits the race, locked ones too, and `at` the one on show; `leg` is 1 when choosing for the second half of a two-part race. Left and right keys are handled in main.ts and call this again with a new `at`; the page on screen is then brought up to date in place. */
export function garage(p: Choice, h: Does) {
  now = p; does = h; const s = p.list[p.at], kind = s.kind, two = p.only ? undefined : p.race.then;
  let root = ui().querySelector<HTMLElement>(':scope > .garage'); const fresh = !root;
  if (!root) {
    last = undefined;
    root = mount(`<main class="screen garage" data-layer><header class="g-top"><button class="ib" data-do="back" data-back aria-label="Back">${icon('back')}</button><div class="g-race"><b>${p.only ?? p.race.title}</b><span></span></div>${purseChip(held = purse())}</header>
      <section class="g-card"><h1 class="word" aria-live="polite"></h1><p class="g-tag"></p><div class="g-stats">${STATS.map(([t]) => `<div class="g-stat"><span>${t}</span><i role="img"><b></b><u></u></i><em></em><s></s></div>`).join('')}</div></section>
      <footer class="g-bar"><div class="g-line"><button class="g-arrow" data-do="prev" aria-label="Previous">${icon('left')}</button><div class="g-strip" data-bleed></div><button class="g-arrow" data-do="next" aria-label="Next">${icon('right')}</button></div>
      <div class="g-do"><p class="g-need"></p><button class="btn g-go" data-do="go" data-first></button></div></footer>
      <div class="g-glad" aria-hidden="true" data-bleed><i class="g-sweep"></i><p>${icon('lock')}${icon('unlock')}<b>Unlocked!</b></p></div><p class="g-say" role="status"></p></main>`);
    onDo(root, w => {
      const n = now.list.length;
      if (w === 'go') { if (performance.now() > busy) does.go(); } else if (w === 'back') does.back(); else if (w === 'prev' || w === 'next') does.pick((now.at + (w === 'next' ? 1 : n - 1)) % n);
      else { if (+w !== now.at) does.pick(+w); root!.querySelector<HTMLElement>('.g-go')!.focus({ preventScroll: true }); } // Enter then goes straight on
    });
  }
  if (fresh) {
    slides(root.querySelector<HTMLElement>('.g-strip')!);
    // Left and right already choose the vehicle, so up and down only go between the main button and the way back. Tab and the pointer still reach everything.
    let free = -1e4; const page = root, mark = () => { free = performance.now(); };
    page.addEventListener('pointerdown', mark); page.addEventListener('keydown', e => { if (e.key === 'Tab') mark(); });
    page.addEventListener('focusin', e => { if (performance.now() - free > 400 && (e.target as Element).matches('.g-pick, .g-arrow')) page.querySelector<HTMLElement>((e.relatedTarget as Element | null)?.matches('.g-go') ? '.ib' : '.g-go')!.focus({ preventScroll: true }); });
  }
  const q = <T extends HTMLElement>(x: string) => root!.querySelector<T>(x)!, row = q('.g-strip');
  const anew = row.dataset.kind !== kind, mine = owns(s), able = canBuy(s), had = held, stock = held = purse();
  if (anew) { row.dataset.kind = kind; row.innerHTML = strip(p.list); [...row.children].forEach((b, i) => b.prepend(thumb(p.list[i]))); }
  [...row.children].forEach((b, i) => {
    const v = p.list[i], shut = !owns(v); b.classList.toggle('on', i === p.at); b.classList.toggle('shut', shut); b.classList.toggle('able', canBuy(v)); b.setAttribute('aria-pressed', String(i === p.at)); b.setAttribute('aria-label', shut ? `${v.name}, locked, ${stars(v.price)}` : v.name);
  });
  bring(row, row.children[p.at] as HTMLElement, anew);
  q('.word').textContent = s.name; q('.g-tag').textContent = s.tag;
  q('.g-race span').textContent = `${two ? `Step ${p.leg + 1} of 2: pick` : 'Pick'} your ${CALLED[kind]}`;
  const go = q('.g-go'), next = two && !p.leg ? `Next: your ${CALLED[two]}` : p.only ? 'Choose' : 'Race', price = `<span class="g-cost">${s.price}${icon('star')}</span>`;
  go.innerHTML = mine ? next : able ? `Unlock${price}` : `${icon('lock')}${price}`; go.classList.toggle('alt', !mine && !able);
  if (mine) go.removeAttribute('aria-label'); else go.setAttribute('aria-label', able ? `Unlock ${s.name} for ${stars(s.price)}` : `${s.name} is locked and costs ${stars(s.price)}. You need ${s.price - stock} more.`);
  const short = Math.max(0, s.price - stock); q('.g-need').innerHTML = mine || able ? '' : `<b>${short} more star${short === 1 ? '' : 's'}.</b> Catch them on the track or finish in the top 3.`; root.classList.toggle('poor', !mine && !able);
  const chip = q('.purse'); if (had !== stock) countTo(chip, had, stock);
  if (p.news === 'bought') { busy = performance.now() + 700; again(root, 'glad', 1700); q('.g-say').textContent = `${s.name} is unlocked. ${stars(stock)} left.`; } // the pause keeps a double click from starting the race
  if (p.news === 'short') { again(go, 'nudge', 420); again(chip, 'nudge', 420); q('.g-say').textContent = q('.g-need').textContent; }
  const was = last?.kind === kind && last.spec !== s ? last.spec : undefined;
  root.querySelectorAll<HTMLElement>('.g-stat').forEach((e, i) => {
    const k = STATS[i][1], v = s[k], d = was ? v - was[k] : 0; e.style.setProperty('--v', String(v / 10)); e.style.setProperty('--from', String(Math.min(v, v - d) / 10)); e.style.setProperty('--d', String(Math.abs(d) / 10));
    e.dataset.sign = d > 0 ? 'up' : d < 0 ? 'down' : ''; e.querySelector('i')!.setAttribute('aria-label', `${v} out of 10`); e.querySelector('em')!.textContent = String(v); e.querySelector('s')!.textContent = d ? `${d > 0 ? '+' : '\u2212'}${Math.abs(d)}` : '';
  });
  const card = q('.g-card'); clearTimeout(fade); card.classList.toggle('diff', !!was); if (was) fade = window.setTimeout(() => card.classList.remove('diff'), 2200);
  last = { spec: s, kind };
}
