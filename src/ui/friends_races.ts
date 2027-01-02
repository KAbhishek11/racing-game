import './friends_races.css';
import { play } from '../audio';
import { HOUSES, RACES, type RaceInfo } from '../races';
import { calm, onDo, overlay } from './dom';
import { icon } from './icons';
import { FLEET } from './title';

const BASE = import.meta.env.BASE_URL, kinds = (r: RaceInfo) => [r.kind, ...r.then ? [r.then] : []];
/** The small photograph of a race. */
export const shot = (r: RaceInfo) => `<img src="${BASE}cover/${r.id}_card.webp" alt="" width="480" height="270" draggable="false" decoding="async">`;
/** Choosing a race for everybody. The chosen one fills the page, its place is picked along the top and its race from the row below. With friends each of them is open. Lies over the page it was opened from, which stays as it is. */
export function races(at: number, h: { pick: (i: number) => void; back: () => void }) {
  const from = document.activeElement as HTMLElement | null, within = (n: number) => RACES.flatMap((r, i) => r.house === n ? [i] : []); let sel = at, place = -1, turn = 0;
  const e = overlay('f-races', `<div class="fr-sky" aria-hidden="true"></div>
    <header class="fr-top"><button class="ib" data-do="back" data-back aria-label="Keep this race">${icon('back')}</button><h1>Choose a race</h1>
      <nav class="fr-places" aria-label="Places">${HOUSES.map((p, n) => `<button class="key" data-do="place:${n}"><img src="${BASE}map/toy_${n}.webp" alt="" draggable="false"><span>${p.name}</span></button>`).join('')}</nav></header>
    <div class="fr-foot"><section class="fr-what" aria-live="polite"></section><div class="g-tray"><div class="g-strip fr-row"></div></div><button class="btn fr-go" data-do="take">Choose</button></div>`);
  const $ = <T extends HTMLElement>(q: string) => e.querySelector<T>(q)!, sky = $('.fr-sky'), what = $('.fr-what'), row = $('.fr-row');
  e.setAttribute('role', 'dialog'); e.setAttribute('aria-label', 'Choose a race');

  /** The large photograph changes only once the new one is there, so that the page is never empty. */
  async function look(r: RaceInfo) {
    const mine = ++turn, pic = document.createElement('picture'); pic.innerHTML = `<source media="(max-aspect-ratio: 85/100)" srcset="${BASE}cover/${r.id}_tall.webp"><img src="${BASE}cover/${r.id}.webp" alt="" draggable="false">`;
    await pic.querySelector('img')!.decode().catch(() => {}); if (mine !== turn || !e.isConnected) return;
    const old = [...sky.children], clear = () => old.forEach(o => o.remove()); sky.append(pic); if (!old.length || calm()) return clear();
    pic.animate([{ opacity: 0, scale: '1.04' }, {}], { duration: 340, easing: 'cubic-bezier(.2, .8, .2, 1)' }).finished.then(clear, clear);
  }
  /** Everything that depends on which race is selected. */
  function tell() {
    const r = RACES[sel]; void look(r);
    what.innerHTML = `<h2 class="word">${r.title}</h2><p>${r.sub}</p><div>${kinds(r).map(k => `<span data-kind="${k}">${icon(k)}${FLEET[k]}</span>`).join('<i>then</i>')}</div>`;
    if (!calm()) what.animate([{ opacity: 0, translate: '-14px 0' }, {}], { duration: 260, easing: 'cubic-bezier(.2, .8, .2, 1)' });
    for (const b of row.querySelectorAll<HTMLElement>('[data-race]')) { const on = +b.dataset.race! === sel; b.classList.toggle('on', on); b.toggleAttribute('data-first', on); b.setAttribute('aria-pressed', `${on}`); if (on) row.scrollTo({ left: b.offsetLeft - (row.clientWidth - b.offsetWidth) / 2, behavior: calm() ? 'auto' : 'smooth' }); }
  }
  function enter(n: number) {
    place = n; const list = within(n); sel = list.includes(at) ? at : list[0];
    e.querySelectorAll('.fr-places button').forEach((b, i) => { b.classList.toggle('on', i === n); b.setAttribute('aria-pressed', `${i === n}`); });
    row.innerHTML = list.map((i, k) => `<button class="key fr-card" style="--n:${k}" data-do="race:${i}" data-race="${i}"><span class="fr-pic">${shot(RACES[i])}</span><b>${RACES[i].title}</b><span class="fr-kinds">${kinds(RACES[i]).map(k => `<i data-kind="${k}">${icon(k)}</i>`).join('')}</span></button>`).join('');
    tell(); more();
  }
  const choose = (i: number) => { if (i !== sel) { sel = i; tell(); return true; } return false; }, take = () => { e.remove(); h.pick(sel); };
  /** The row fades where there is more of it. */
  const more = () => { row.classList.toggle('l', row.scrollLeft > 8); row.classList.toggle('r', row.scrollLeft < row.scrollWidth - row.clientWidth - 8); }; row.addEventListener('scroll', more, { passive: true }); new ResizeObserver(more).observe(row);
  enter(RACES[at].house);
  // With keys or a gamepad, going to a race is choosing it. With a finger or mouse the first press shows it and the second takes it.
  row.addEventListener('focusin', ev => { const b = (ev.target as Element).closest<HTMLElement>('[data-race]'); if (b && document.body.classList.contains('by-key')) choose(+b.dataset.race!); });
  onDo(e, w => {
    if (w === 'back') { e.remove(); h.back(); from?.focus({ preventScroll: true }); return; } if (w === 'take') return take(); const [to, n] = w.split(':');
    if (to === 'place') { if (+n !== place) { enter(+n); play.move(); } } else if (choose(+n)) play.move(); else take();
  });
  return e;
}
