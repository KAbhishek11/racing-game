import './garage.css';
import { Kind, Spec } from '../specs';
import { RaceInfo } from '../races';
import { canBuy, owns, purse } from '../purse';
import { powerIcon } from '../pickups_art';
import { POWERS, type PowerId } from '../power';
import { type Slot, item, lookOf } from '../custom/catalog';
import { ZONES } from '../custom/zones';
import { thumb } from '../thumb';
import { calm, mount, onDo, ui } from './dom';
import { icon } from './icons';
import { play } from '../audio';
import { countTo, purseChip } from './purse';
import { bars, fill } from './stats';

interface Choice { race: RaceInfo; list: Spec[]; at: number; leg: number; /** Only choosing, not on the way to a race: the heading and the word on the main button. */ only?: string; /** No race for this kind is open yet: what to do about it. */ waits?: string; /** Set when the page is drawn again just after trying to unlock the vehicle on show. */ news?: 'bought' | 'short'; /** The power-ups on offer for this race, and the one that is packed. Left out where there is no race to take one to. */ powers?: { list: PowerId[]; packed?: PowerId } }
interface Does { pick: (at: number) => void; go: () => void; back: () => void; /** To the workshop with the vehicle on show. */ custom?: () => void; /** Packs a power-up, or takes it out again. */ pack?: (id: PowerId) => 'in' | 'out' | 'short' }
export const CALLED: Record<Kind, string> = { car: 'car', bike: 'bike', copter: 'helicopter', plane: 'plane', paper: 'paper plane' };
export const stars = (n: number) => `${n} star${n === 1 ? '' : 's'}`;

const lid = (thing: string, from = 'thumbs') => `<img src="${import.meta.env.BASE_URL}custom/${from}/${thing}.webp" alt="" draggable="false" decoding="async">`;
/** A tin of the paint in a place; without one, the vehicle's own colour, which is a tin of white, dyed. */
export const tin = (s: Spec, slot: Slot, paint = item(lookOf(s)[slot])?.id) => paint ? lid(paint) : `<u class="tin" style="--c:${ZONES[s.id]?.[slot as 'body'] ?? s.color}">${lid('milk')}</u>`;
/** What lies on the button to the workshop, one of each sort: its paint, and a part and a sticker that it wears or could. */
const COULD: Record<Kind, [part: string, sticker: string]> = { car: ['duck', 'flames'], bike: ['teddy', 'bolt'], plane: ['radar', 'star'], copter: ['bucket', 'n7'], paper: ['crane', 'rainbow'] };
const kit = (s: Spec) => { const l = lookOf(s), [part, stuck] = COULD[s.kind]; return [tin(s, 'body'), lid(l.top ?? l.tail ?? l.wheels ?? part), lid(l.side ?? l.deck ?? stuck, 'stickers')]; };
// ---------------------------------------------------------------- the row of pictures
/** The clear shell over something still locked, with its price stuck on. */
export const sealed = (price: number) => `<span class="g-shell"><span class="g-price">${icon('lock')}<b>${price}</b>${icon('star')}</span></span>`;
/** Every tile is a key, sealed under a clear shell until its vehicle is unlocked, and one yellow frame slides over them to the chosen one. */
const strip = (list: Spec[]) => list.map((s, i) => `<button class="g-pick key" data-do="${i}">${sealed(s.price)}</button>`).join('') + '<i class="g-mark" aria-hidden="true"></i>';
/** Fades whichever end has more to come. */
function fades(row: HTMLElement) { row.classList.toggle('l', row.scrollLeft > 3); row.classList.toggle('r', row.scrollLeft < row.scrollWidth - row.clientWidth - 3); }
/** Brings a picture into view with a bit of its neighbour, and leaves the row alone if it already is. */
export function bring(row: HTMLElement, b: HTMLElement, now: boolean) {
  const more = b.offsetWidth * .75, a = b.offsetLeft - more, z = b.offsetLeft + b.offsetWidth + more - row.clientWidth, left = a < row.scrollLeft ? a : z > row.scrollLeft ? z : undefined;
  if (left !== undefined) row.scrollTo({ left, behavior: now || calm() ? 'instant' : 'smooth' }); fades(row);
}
/** Fingers scroll the row by themselves, except on a turned page (index.html); this adds the wheel, and dragging with a mouse or on such a page. */
export function slides(row: HTMLElement) {
  let id = -1, x = 0, from = 0, far = false, v = 0, t = 0;
  /** Rolls on after a flick. */
  const glide = (then: number) => { if (id !== -1 || Math.abs(v) < .03 || !row.isConnected) return; requestAnimationFrame(now => { const dt = Math.min(40, now - then); if (id !== -1) return; row.scrollLeft += v * dt; v *= Math.exp(-dt / 260); glide(now); }); };
  row.addEventListener('scroll', () => fades(row), { passive: true }); new ResizeObserver(() => { const on = row.querySelector<HTMLElement>('.on'); if (on) bring(row, on, true); }).observe(row);
  row.addEventListener('wheel', e => { if (row.scrollWidth <= row.clientWidth || Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return; e.preventDefault(); row.scrollLeft += e.deltaMode ? e.deltaY * 30 : e.deltaY; }, { passive: false });
  row.addEventListener('pointerdown', e => { far = false; if (!e.button && (e.pointerType === 'mouse' || document.documentElement.hasAttribute('data-turned'))) { id = e.pointerId; x = e.clientX; from = row.scrollLeft; v = 0; t = e.timeStamp; } });
  row.addEventListener('pointermove', e => { if (e.pointerId !== id) return; if (!far && Math.abs(e.clientX - x) > 6) { far = true; row.setPointerCapture(id); } if (!far) return; const to = from - (e.clientX - x), dt = e.timeStamp - t; if (dt > 0) { v += ((to - row.scrollLeft) / dt - v) * .5; t = e.timeStamp; } row.scrollLeft = to; });
  for (const n of ['pointerup', 'pointercancel'] as const) row.addEventListener(n, e => { if (e.pointerId !== id) return; id = -1; if (far && !calm() && e.pointerType !== 'mouse' && e.timeStamp - t < 60) glide(performance.now()); });
  row.addEventListener('click', e => { if (far) { far = false; e.stopPropagation(); } }, true); // letting go after a drag chooses nothing
}

// ---------------------------------------------------------------- the controls
let last: { spec: Spec; kind: Kind; at: number; leg: number } | undefined, now: Choice, does: Does, held = 0, busy = 0, swapped = 0, glad = 0;
export const SPRING = 'cubic-bezier(.2, 1.3, .4, 1)'; const OUT = 'cubic-bezier(.2, .8, .2, 1)';
/** One movement, over whatever the element is doing already. Frames that leave out the end finish where the element belongs. Nothing at all for people who want no movement. */
export const move = (e: Element, frames: Keyframe[], duration: number, delay = 0, easing = OUT) => calm() ? undefined : e.animate(frames, { duration, delay, easing, fill: 'backwards' });
/** The same for something that is thrown away afterwards, and must not flash back for a moment before it is. */
export function off(e: Element, frames: Keyframe[], duration: number, delay = 0, easing = 'linear') { const a = e.animate(frames, { duration, delay, easing, fill: 'both' }); a.onfinish = () => e.remove(); }

const words = new WeakMap<Element, string>();
/** Changes the words in `e`: the old ones leave to one side, the new ones come in from the other and settle. `x` and `y` say which side that is and how far, in letters. `hurry` is for somebody running through the list: every name is there at once, and only the last one is seen to settle. */
export function say(e: HTMLElement, html: string, x: number, y = 0, hurry = false, wait = 0) {
  const old = words.get(e); if (old === html) return; words.set(e, html); e.querySelector('.g-old')?.remove();
  let to = e.querySelector<HTMLElement>('.g-new'); if (!to) { e.innerHTML = '<span class="g-new"></span>'; to = e.firstElementChild as HTMLElement; }
  to.innerHTML = html; if (old === undefined || calm()) return;
  if (hurry) { move(to, [{ translate: `${x * .3}em ${y * .3}em` }], 200); return; }
  const from = document.createElement('span'); from.className = 'g-old'; from.setAttribute('aria-hidden', 'true'); from.innerHTML = old; e.append(from);
  off(from, [{ opacity: 1 }, { translate: `${x * -.7}em ${y * -.7}em`, opacity: 0 }], 100, wait, 'ease-in');
  move(to, [{ translate: `${x}em ${y}em`, transform: `skewX(${x * -14}deg)`, opacity: 0 }, { opacity: 1, offset: .35 }, {}], 330, wait + 60, SPRING);
}

/** The page puts itself together: the shelf comes up with its toys rattling on it, the name rolls in and the button lands. */
function arrive(root: HTMLElement) {
  const q = (x: string) => root.querySelector(x)!; shelf(root);
  move(q('.word'), [{ translate: '-.7em 0', opacity: 0 }, { opacity: 1, offset: .4 }, {}], 360, 40, SPRING); move(q('.g-tag'), [{ translate: '-1.6em 0', opacity: 0 }, {}], 280, 140);
  move(q('.g-do'), [{ translate: '0 120px' }, {}], 380, 60, SPRING);
}
function shelf(root: HTMLElement) {
  move(root.querySelector('.g-line')!, [{ translate: '0 150px' }, {}], 340, 0, SPRING);
  root.querySelectorAll('.g-pick .thumb').forEach((e, i) => move(e, [{}, { transform: 'translateY(-8px) rotate(-4deg)', offset: .4 }, {}], 260, 150 + i * 18, 'ease-in-out'));
}
/** A toy that has just been picked up and put down again. */
export const hop = (e: Element, way: number, delay = 0) => move(e, [{}, { transform: `translateY(-9px) rotate(${way * 7}deg)`, offset: .36, easing: 'ease-in' }, { transform: 'translateY(1px) scale(1.07, .92)', offset: .68, easing: 'ease-out' }, {}], 360, delay, 'linear');
const middle = (e: Element) => { const b = e.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; };

/** Something is unlocked: its price flies from the counter into the button, and the clear shell snaps off the tile. `tile` is still sealed when this is called. */
export function unwrap(root: HTMLElement, tile: HTMLElement, price: number) {
  root.classList.add('glad'); clearTimeout(glad); glad = window.setTimeout(() => root.classList.remove('glad'), 1350); if (calm()) return;
  const air = root.querySelector('.g-air')!, go = root.querySelector('.g-go')!, [ax, ay] = middle(root.querySelector('.purse .ico')!), [bx, by] = middle(go), n = Math.min(7, Math.max(3, Math.round(price / 8)));
  for (let i = 0; i < n; i++) {
    const s = document.createElement('i'), side = bx - ax - 90 - i * 14, at = (k: number) => `translate(${ax + (bx - ax) * k * k + side * .5 * k * (1 - k)}px, ${ay + (by - ay) * k * k}px)`; s.innerHTML = icon('star'); air.append(s); // out to the side first, then down
    off(s, [0, .25, .5, .75, 1].map(k => ({ transform: `${at(k)} rotate(${k * 288}deg) scale(${k < 1 ? 1 : .6})`, opacity: k < 1 ? 1 : 0 })), 380, i * 34, 'cubic-bezier(.4, .1, .7, .9)');
  }
  move(go, [{}, { scale: '1.05', offset: .3 }, { scale: '.985', offset: .65 }, {}], 340, 350, 'ease-in-out');
  const b = tile.getBoundingClientRect(), shell = tile.querySelector('.g-shell')!.cloneNode(true) as HTMLElement; Object.assign(shell.style, { left: `${b.x}px`, top: `${b.y}px`, width: `${b.width}px`, height: `${b.height}px` }); shell.classList.toggle('able', tile.matches('.able')); air.append(shell);
  off(shell, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(3px) scale(1.03, .95)', offset: .14 }, { transform: 'translateY(-14px) rotate(-13deg)', offset: .32 }, { transform: 'translate(26px, -104px) rotate(16deg) scale(1.14)', opacity: 1, offset: .66, easing: 'ease-in' }, { transform: 'translate(58px, -60px) rotate(52deg) scale(1.1)', opacity: 0 }], 760);
}
/** Not enough stars: the latch on the button and on the tile rattle, and the counter shows why. */
export function rattle(root: HTMLElement, tile: HTMLElement) {
  const shake = (e: Element, px: number, deg: number) => move(e, [0, -1, 1, -.7, .5, 0].map(k => ({ translate: `${k * px}px 0`, rotate: `${k * deg}deg` })), 340, 0, 'linear');
  shake(root.querySelector('.g-go')!, 5, .7); shake(tile.querySelector('.g-shell')!, 2, 3); root.querySelectorAll('.g-go .ico:first-child').forEach(e => shake(e, 1, 16)); shake(root.querySelector('.purse')!, 4, 0);
  const b = root.querySelector('.g-need b'); if (b) move(b, [{}, { scale: '1.12', color: '#ffd21f', offset: .3 }, { color: '#ffd21f', offset: .7 }, {}], 440, 60);
}

// ---------------------------------------------------------------- the power-up to take along
/** The three on offer. Only what is different is touched, so that a tap does not make them all jump. */
function offer(root: HTMLElement, p: Choice['powers'], stock: number, fresh: boolean) {
  const box = root.querySelector<HTMLElement>('.g-boost')!, row = box.lastElementChild as HTMLElement, key = p?.list.join() ?? ''; if (box.hidden === !p && row.dataset.list === key && !p) return;
  if (!p) { if (box.contains(document.activeElement)) root.querySelector<HTMLElement>('.g-go')!.focus({ preventScroll: true }); box.hidden = true; return; }
  if (row.dataset.list !== key) { row.dataset.list = key; row.innerHTML = p.list.map(id => `<button class="g-pow key" data-do="${id}" style="--p:${POWERS[id].color}"><span class="g-coin">${powerIcon(id)}</span><b>${POWERS[id].name}</b><span class="g-ask">${POWERS[id].price}${icon('star')}</span><em></em></button>`).join(''); }
  if (box.hidden) { box.hidden = false; row.querySelectorAll('.g-pow').forEach((e, i) => move(e, [{ translate: '0 36px', opacity: 0 }, { opacity: 1, offset: .5 }, {}], 300, (fresh ? 200 : 0) + i * 35, SPRING)); }
  row.querySelectorAll<HTMLElement>('.g-pow').forEach((e, i) => {
    const w = POWERS[p.list[i]], more = w.price - stock, on = p.packed === w.id, text = more > 0 ? `${stars(more).replace(' ', ' more ')} needed` : w.does; e.classList.toggle('on', on); e.classList.toggle('dear', more > 0); e.setAttribute('aria-pressed', String(on)); e.setAttribute('aria-label', `${w.name}, ${stars(w.price)}. ${text}`);
    const say = e.querySelector('em')!; if (say.textContent !== text) say.textContent = text;
  });
}
function pack(root: HTMLElement, id: PowerId) {
  const did = does.pack?.(id), e = root.querySelector<HTMLElement>(`.g-pow[data-do="${id}"]`); if (!e) return; if (did === 'in') hop(e.querySelector('.g-coin')!, 1);
  if (did === 'short') { move(e, [0, -1, 1, -.7, .5, 0].map(k => ({ translate: `${k * 5}px 0` })), 340, 0, 'linear'); move(root.querySelector('.purse')!, [0, -1, 1, -.7, .5, 0].map(k => ({ translate: `${k * 4}px 0` })), 340, 0, 'linear'); }
  root.querySelector('.g-say')!.textContent = did === 'in' ? `${POWERS[id].name} is packed.` : did === 'out' ? `${POWERS[id].name} stays here.` : e.querySelector('em')!.textContent;
  if (!document.body.classList.contains('by-key')) root.querySelector<HTMLElement>('.g-go')!.focus({ preventScroll: true }); // Enter then goes straight on
}
/** Arrow keys and the pad on this page: left and right choose the vehicle, but between the power-ups while one of them has the focus; up and down go through main button, workshop, power-ups and the way back. False if somebody else should deal with it. */
export function wander(way: 'left' | 'right' | 'up' | 'down') {
  const root = ui().querySelector<HTMLElement>(':scope > .garage'), l = [...root?.querySelectorAll<HTMLElement>('.g-boost:not([hidden]) .g-pow') ?? []], at = document.activeElement as HTMLElement | null, i = at ? l.indexOf(at) : -1; if (!root || !l.length) return false;
  const own = root.querySelector<HTMLElement>('.g-own:not([hidden])'), to = (e: HTMLElement) => { document.body.classList.add('by-key'); if (e !== at) { e.focus({ preventScroll: true }); play.move(); } return true; };
  if (way === 'left' || way === 'right') { if (i < 0 || !document.body.classList.contains('by-key')) return false; return to(l[Math.min(l.length - 1, Math.max(0, i + (way === 'left' ? -1 : 1)))]); }
  if (i >= 0) return to(way === 'up' ? root.querySelector<HTMLElement>('[data-back]')! : own ?? root.querySelector<HTMLElement>('.g-go')!);
  return way === 'up' ? at?.matches('.g-own') || at?.matches('.g-go') && !own ? to(l.find(e => e.matches('.on')) ?? l[0]) : false : at?.matches('[data-back]') ? to(l[0]) : false;
}

/** Vehicle choice. `list` holds every vehicle that suits the race, locked ones too, and `at` the one on show; `leg` is 1 when choosing for the second half of a two-part race. Left and right keys are handled in main.ts and call this again with a new `at`; the page on screen is then brought up to date in place. */
export function garage(p: Choice, h: Does) {
  now = p; does = h; const s = p.list[p.at], kind = s.kind, two = p.only ? undefined : p.race.then;
  let root = ui().querySelector<HTMLElement>(':scope > .garage'); const fresh = !root;
  if (!root) {
    last = undefined;
    root = mount(`<main class="screen garage" data-layer><header class="g-top"><button class="ib" data-do="back" data-back aria-label="Back">${icon('back')}</button><div class="g-race"><b>${p.only ?? p.race.title}</b><span></span></div>${purseChip(held = purse())}</header>
      <section class="g-card"><h1 class="word" aria-live="polite"></h1><p class="g-tag"></p>${bars()}</section>
      <footer class="g-bar"><div class="g-boost" role="group" aria-label="Take a power-up?" hidden><p>Take a power-up?</p><div></div></div><div class="g-line"><button class="ib g-arrow" data-do="prev" aria-label="Previous">${icon('left')}</button><div class="g-tray"><div class="g-strip" data-bleed></div></div><button class="ib g-arrow" data-do="next" aria-label="Next">${icon('right')}</button></div>
      <div class="g-do"><p class="g-need"></p><button class="btn alt g-own" data-do="custom">Customize<span class="g-kit" aria-hidden="true"><i></i><i></i><i></i></span></button><button class="btn g-go" data-do="go" data-first><span class="g-word"></span></button></div></footer>
      <div class="g-air" aria-hidden="true" data-bleed><p>${icon('unlock')}Unlocked</p></div><p class="g-say" role="status"></p></main>`);
    onDo(root, w => {
      const n = now.list.length;
      if (w === 'go') { if (performance.now() > busy) does.go(); } else if (w === 'back') does.back(); else if (w === 'custom') does.custom?.(); else if (w in POWERS) pack(root!, w as PowerId); else if (w === 'prev' || w === 'next') does.pick((now.at + (w === 'next' ? 1 : n - 1)) % n);
      else { if (+w !== now.at) does.pick(+w); root!.querySelector<HTMLElement>('.g-go')!.focus({ preventScroll: true }); } // Enter then goes straight on
    });
  }
  if (fresh) {
    slides(root.querySelector<HTMLElement>('.g-strip')!);
    // Left and right already choose the vehicle, so up and down only go between the main button, the workshop and the way back. Tab and the pointer still reach everything.
    let free = -1e4; const page = root, mark = () => { free = performance.now(); };
    page.addEventListener('pointerdown', mark); page.addEventListener('keydown', e => { if (e.key === 'Tab') mark(); });
    page.addEventListener('focusin', e => { if (performance.now() - free > 400 && (e.target as Element).matches('.g-pick, .g-arrow')) page.querySelector<HTMLElement>((e.relatedTarget as Element | null)?.matches('.g-go') ? page.querySelector('.g-own:not([hidden])') ? '.g-own' : '[data-back]' : '.g-go')!.focus({ preventScroll: true }); else return; const row = page.querySelector<HTMLElement>('.g-strip')!; requestAnimationFrame(() => bring(row, row.children[now.at] as HTMLElement, true)); }); // the tile that had it for a moment moves the row, but only after this event
  }
  const q = <T extends HTMLElement>(x: string) => root!.querySelector<T>(x)!, row = q('.g-strip');
  const anew = row.dataset.kind !== kind, mine = owns(s), able = canBuy(s), had = held, stock = held = purse();
  if (anew) { row.dataset.kind = kind; row.innerHTML = strip(p.list); row.querySelectorAll('.g-pick').forEach((b, i) => b.prepend(thumb(p.list[i]))); }
  const tiles = [...row.querySelectorAll<HTMLElement>('.g-pick')], tile = tiles[p.at], n = tiles.length, before = last?.kind === kind ? last : undefined, far = before ? p.at - before.at : 0;
  const way = before ? Math.sign(Math.abs(far) === n - 1 ? -far : far) : last && last.leg > p.leg ? -1 : 1, t = performance.now(), hurry = !!far && t - swapped < 190; if (far) swapped = t; // from the last to the first is a step to the right too
  if (p.news === 'bought') unwrap(root, tile, s.price); else if (far || anew) root.classList.remove('glad');
  tiles.forEach((b, i) => {
    const v = p.list[i], shut = !owns(v); b.classList.toggle('on', i === p.at); b.classList.toggle('shut', shut); b.classList.toggle('able', canBuy(v)); b.setAttribute('aria-pressed', String(i === p.at)); b.setAttribute('aria-label', shut ? `${v.name}, locked, ${stars(v.price)}` : v.name);
  });
  const mark = q('.g-mark'); mark.style.setProperty('--at', String(p.at)); mark.style.setProperty('--over', String(1 + .75 / Math.max(1, Math.abs(far)))); // a long slide does not overshoot by more than a short one
  bring(row, tile, anew); if (far) hop(tile.firstElementChild!, way); if (p.news === 'bought') hop(tile.firstElementChild!, 1, 240);
  say(q('.word'), s.name, way * .55, 0, hurry); say(q('.g-tag'), s.tag, way * 1.2, 0, hurry, 30);
  q('.g-race span').textContent = `${two ? `Step ${p.leg + 1} of 2: pick` : 'Pick'} your ${CALLED[kind]}`;
  const go = q('.g-go'), next = two && !p.leg ? `Next: your ${CALLED[two]}` : p.only ? 'Choose' : 'Race', price = `<span class="g-cost">${s.price}${icon('star')}</span>`;
  const cost = mine && p.powers?.packed ? `<span class="g-cost">${POWERS[p.powers.packed].price}${icon('star')}</span>` : '';
  say(q('.g-word'), mine ? next + cost : able ? `Unlock${price}` : `${icon('lock')}${price}`, 0, 1, hurry, p.news === 'bought' ? 360 : 0); go.classList.toggle('alt', !mine && !able);
  if (cost) go.setAttribute('aria-label', `Race with ${POWERS[p.powers!.packed!].name} for ${stars(POWERS[p.powers!.packed!].price)}`); else if (mine) go.removeAttribute('aria-label'); else go.setAttribute('aria-label', able ? `Unlock ${s.name} for ${stars(s.price)}` : `${s.name} is locked and costs ${stars(s.price)}. You need ${s.price - stock} more.`);
  // only what is unlocked can be painted
  const own = q('.g-own'), hid = !mine || !does.custom; if (hid && document.activeElement === own) go.focus({ preventScroll: true }); if (hid !== own.hidden) { own.hidden = hid; if (!hid && !fresh) move(own, [{ translate: '0 40px', opacity: 0 }, { opacity: 1, offset: .5 }, {}], 300, p.news === 'bought' ? 520 : 0, SPRING); }
  if (!hid) kit(s).forEach((x, i) => { const e = own.querySelectorAll<HTMLElement>('.g-kit i')[i]; if (e.dataset.is === x) return; e.dataset.is = x; e.innerHTML = x; if (!hurry) move(e, [{ translate: '0 .5em', scale: '.6', opacity: 0 }, { opacity: 1, offset: .4 }, {}], 320, (fresh ? 420 : 40) + i * 60, SPRING); }); // dropped on one after the other
  const short = Math.max(0, s.price - stock); q('.g-need').innerHTML = mine && p.waits ? `<b>Yours, but no race is open yet.</b> ${p.waits}` : mine || able ? '' : `<b>${short} more star${short === 1 ? '' : 's'}.</b> Catch them on the track or finish in the top 3.`; root.classList.toggle('poor', mine ? !!p.waits : !able); root.classList.toggle('waits', mine && !!p.waits);
  const chip = q('.purse'); if (had !== stock) countTo(chip, had, stock);
  if (p.news === 'bought') { busy = performance.now() + 700; q('.g-say').textContent = `${s.name} is unlocked. ${stars(stock)} left.`; } // the pause keeps a double click from starting the race
  if (p.news === 'short') { rattle(root, tile); q('.g-say').textContent = q('.g-need').textContent; }
  offer(root, mine ? p.powers : undefined, stock, fresh);
  fill(q('.g-stats'), s, far ? before!.spec : undefined);
  if (fresh) arrive(root); else if (anew) shelf(root);
  last = { spec: s, kind, at: p.at, leg: p.leg };
}
