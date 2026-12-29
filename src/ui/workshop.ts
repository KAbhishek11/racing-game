import './workshop.css';
import { play } from '../audio';
import { type Item, type Look, type Slot, type Sort, canGet, has, item, itemsFor, lookOf, slotsOf } from '../custom/catalog';
import { purse } from '../purse';
import type { Kind, Spec } from '../specs';
import { calm, mount, onDo, ui } from './dom';
import { CALLED, SPRING, bring, hop, move, off, rattle, say, sealed, slides, stars, tin, unwrap } from './garage';
import { icon } from './icons';
import { countTo, purseChip } from './purse';

export interface Bench { spec: Spec; /** All that is on the vehicle now, with what is only being tried on. What it really wears is asked of the catalog. */ look: Look; /** The place being worked on. */ slot: Slot; /** Set when the page is drawn again just after trying to unlock what is tried on here. */ news?: 'on' | 'off' | 'bought' | 'short' }
export interface Does { /** Another place to work on. */ place: (slot: Slot) => void; /** Something into this place; nothing means as it came. */ put: (item?: string) => void; get: () => void; /** The arrow, and the main button when there is nothing to pay. */ back: () => void }

// ---------------------------------------------------------------- what is what
const GROUPS: [Sort, string, Slot[]][] = [['paint', 'Paint', ['body', 'trim']], ['part', 'Parts', ['top', 'tail', 'wheels']], ['sticker', 'Stickers', ['side', 'deck']]];
const PLACE: Record<Slot, string> = { body: 'Body', trim: 'Trim', top: 'On top', tail: 'Behind', wheels: 'Wheels', side: 'Sides', deck: 'Top' };
/** Truer words where a kind has them. */
const ALSO: Partial<Record<Kind, Partial<Record<Slot, string>>>> = { bike: { top: 'Helmet' }, copter: { top: 'Below' }, plane: { deck: 'Wings' }, paper: { deck: 'Wings' } };
export const called = (k: Kind, s: Slot) => ALSO[k]?.[s] ?? PLACE[s], sortOf = (s: Slot) => GROUPS.find(g => g[2].includes(s))!;
/** What the main button is for: nothing to pay, enough stars to unlock it, or too few. */
export const deal = (i: Item | undefined): 'done' | 'unlock' | 'short' => !i || has(i) ? 'done' : canGet(i) ? 'unlock' : 'short';
/** A place with something in it that is only tried on and has not been pointed out yet: it comes off on leaving, and that should surprise nobody. */
export const loose = (k: Kind, look: Look, told: Set<string>) => slotsOf(k).find(x => deal(item(look[x])) !== 'done' && !told.has(x + look[x]));
const file = (i: Item) => `${import.meta.env.BASE_URL}custom/${i.sort === 'sticker' ? 'stickers' : 'thumbs'}/${i.id}.webp`, picture = (src: string) => `<img src="${src}" alt="" draggable="false" decoding="async">`;
/** As the vehicle came is shown by its own small picture. */
const bare = (s: Spec) => `${import.meta.env.BASE_URL}thumbs/${s.id}.webp`;

/** What an empty place shows: a part of the usual shape pressed into the plastic it would sit in, or the waxed paper that stickers were taken from (tools/itemthumbs.mjs empty). */
export const blank = (k: Kind | Spec, s: Slot) => `${import.meta.env.BASE_URL}custom/empty/${s !== 'top' && s !== 'tail' ? s : `${typeof k === 'string' ? k : OWN[k.id]?.includes(s) ? k.id : k.kind}_${s}`}.webp`;
/** These cannot wear what the others of their kind show there. */ const OWN: Record<string, Slot[]> = { nightowl: ['top'] };

/** Every place with what is in it, all at once: round wells for paint, plastic for parts, waxed paper for stickers. */
const board = (s: Spec) => GROUPS.map(([sort, title, slots]) => `<div class="w-group" data-sort="${sort}" role="group" aria-label="${title}"><b>${title}</b>${slotsOf(s.kind).filter(x => slots.includes(x)).map(x => `<div class="w-spot"><button class="w-place key" data-slot="${x}"><i></i></button><span aria-hidden="true">${called(s.kind, x)}</span></div>`).join('')}</div>`).join('');
const well = (src: string, price = 0) => `<button class="w-bit" data-bit><span class="w-thing">${picture(src)}</span>${price ? sealed(price) : ''}</button>`;
const tray = (s: Spec, list: Item[]) => well(bare(s)) + list.map(i => well(file(i), i.price)).join('') + '<i class="w-mark" aria-hidden="true"></i>';

// ---------------------------------------------------------------- the page
let now: Bench, does: Does, list: Item[] = [], last: { slot: Slot; id?: string; at: number } | undefined, held = 0, busy = 0, swapped = 0; const told = new Set<string>();
/** What was picked goes to the vehicle through the air, or what was taken off comes back to its well. */
function toss(root: HTMLElement, tile: HTMLElement, slot: Slot, home = false) {
  const img = tile.querySelector('img'); if (calm() || !img?.naturalWidth) return; const b = img.getBoundingClientRect(), to = root.querySelector('[data-stage]')!.getBoundingClientRect(), dx = to.x + to.width / 2 - b.x - b.width / 2, dy = to.y + to.height * (slot === 'top' ? .3 : slot === 'wheels' ? .7 : .5) - b.y - b.height / 2;
  const e = img.cloneNode() as HTMLElement; Object.assign(e.style, { left: `${b.x}px`, top: `${b.y}px`, width: `${b.width}px`, height: `${b.height}px` }); e.className = 'w-toss'; root.querySelector('.g-air')!.append(e);
  const way = (k: number, rise: number) => `translate(${dx * k}px, ${dy * k - rise * innerHeight}px)`, turn = Math.sign(dx || 1);
  if (home) off(e, [{ transform: `${way(1, 0)} scale(1.1)`, opacity: 0 }, { transform: `${way(.6, .02)} rotate(${turn * 20}deg) scale(1.05)`, opacity: 1, offset: .35 }, { transform: 'none', opacity: 1, offset: .9 }, { transform: 'none', opacity: 0 }], 300, 0, 'cubic-bezier(.5, 0, .8, .6)');
  else off(e, [{ transform: 'none', opacity: 1 }, { transform: `${way(.45, .09)} rotate(${turn * -14}deg) scale(1.35)`, opacity: 1, offset: .5, easing: 'ease-in' }, { transform: `${way(1, 0)} rotate(0deg) scale(1.15)`, opacity: 0 }], 340, 0, 'cubic-bezier(.2, .7, .5, 1)');
}
/** A tin of paint is tipped, as if to pour. */
const pour = (e: Element) => move(e, [{}, { transform: 'translateY(-10px) rotate(-26deg)', offset: .38, easing: 'ease-in-out' }, { transform: 'translateY(-9px) rotate(-30deg)', offset: .55, easing: 'ease-in' }, { transform: 'translateY(1px) scale(1.05, .94)', offset: .82 }, {}], 460, 0, 'ease-out');
/** Another drawer comes up, with its things rattling in it. */
function drawer(root: HTMLElement, wait = 0) {
  move(root.querySelector('.w-tray')!, [{ translate: '0 150px' }, {}], 340, wait, SPRING);
  root.querySelectorAll('.w-thing').forEach((e, i) => { if (i < 16) move(e, [{}, { transform: 'translateY(-7px) rotate(5deg)', offset: .4 }, {}], 260, wait + 130 + i * 16, 'ease-in-out'); });
}
function arrive(root: HTMLElement) {
  drawer(root); move(root.querySelector('.g-do')!, [{ translate: '0 120px' }, {}], 380, 60, SPRING); move(root.querySelector('.w-now')!, [{ translate: '-1.200em 0', opacity: 0 }, {}], 300, 160);
  root.querySelectorAll('.w-group').forEach((g, i) => { move(g, [{ translate: '110px 0', opacity: 0 }, { opacity: 1, offset: .4 }, {}], 360, 60 + i * 55, SPRING); });
}

/** Done, but something elsewhere is only tried on: go there first, where its price stands on the button. Once for each thing; the arrow always leaves. */
function remind(root: HTMLElement, slot: Slot) {
  told.add(slot + now.look[slot]); does.place(slot); busy = performance.now() + 700; // a double press must not spend stars
  const shake = (e: Element, deg: number) => move(e, [0, -1, 1, -.8, .6, -.3, 0].map(k => ({ rotate: `${k * deg}deg` })), 460, 60, 'linear'), state = root.querySelector('.w-state')!;
  shake(root.querySelector(`[data-slot="${slot}"]`)!, 9); move(state, [{}, { scale: '1.22', offset: .3 }, { scale: '1.22', offset: .6 }, {}], 700, 120, 'ease-in-out');
  root.querySelector('.g-say')!.textContent = `${item(now.look[slot])!.name} is only being tried on. ${root.querySelector('.g-go')!.getAttribute('aria-label')}`;
}

/** Paint, parts and stickers for one vehicle. Everything is put on at once, also what is still locked; the main button then unlocks it. Call it again with new values, and the page on screen is brought up to date in place. */
export function workshop(p: Bench, h: Does) {
  now = p; does = h; const { spec: s, slot } = p, id = p.look[slot], it = item(id), [sort] = sortOf(slot);
  let root = ui().querySelector<HTMLElement>(':scope > .workshop'); const fresh = !root || root.dataset.id !== s.id;
  if (!root || fresh) {
    last = undefined; list = []; told.clear();
    root = mount(`<main class="screen workshop" data-layer data-id="${s.id}" data-kind="${s.kind}"><header class="w-top"><button class="ib" data-do="back" data-back aria-label="Back">${icon('back')}</button><h1>${s.name}</h1>${purseChip(held = purse())}</header><div class="w-stage" data-stage aria-hidden="true"></div>
      <section class="w-board">${board(s)}</section>
      <section class="w-now"><h2 class="w-name"></h2><p class="w-state"></p></section>
      <footer class="w-bar"><div class="w-tray"><div class="w-strip" data-bleed role="group"></div></div>
      <div class="g-do"><p class="g-need"></p><button class="btn g-go" data-do="go" data-first><span class="g-word"></span></button></div></footer>
      <div class="g-air" aria-hidden="true" data-bleed><p>${icon('unlock')}Unlocked</p></div><p class="g-say" role="status"></p></main>`);
    const page = root; page.addEventListener('error', e => { (e.target as HTMLElement).style.visibility = 'hidden'; }, true); // a picture that will not load leaves an empty well
    slides(page.querySelector<HTMLElement>('.w-strip')!);
    onDo(page, w => { if (w === 'back') does.back(); else if (w === 'go' && performance.now() > busy) { const x = loose(now.spec.kind, now.look, told); if (locked()) does.get(); else if (x) remind(page, x); else does.back(); } });
    page.addEventListener('click', e => {
      const b = (e.target as Element).closest<HTMLElement>('[data-bit], [data-slot]'); if (!b) return; const to = b.dataset.slot as Slot | undefined;
      if (to) { if (to !== now.slot) does.place(to); return; }
      const i = bits(page).indexOf(b), next = list[i - 1]?.id; if (next !== now.look[now.slot]) does.put(next); page.querySelector<HTMLElement>('.g-go')!.focus({ preventScroll: true }); // Enter then goes straight on
    });
  }
  const q = <T extends HTMLElement>(x: string) => root!.querySelector<T>(x)!, row = q('.w-strip'), items = itemsFor(s, slot), anew = row.dataset.sort !== sort || items.length !== list.length || items.some((i, n) => i !== list[n]);
  if (anew) { list = items; row.dataset.sort = sort; q('.w-tray').dataset.sort = sort; row.innerHTML = tray(s, items); row.scrollLeft = 0; }
  const had = held, stock = held = purse(), mine = deal(it) === 'done', able = deal(it) === 'unlock', worn = lookOf(s), saved = worn[slot], at = Math.max(0, list.findIndex(i => i.id === id) + 1), home = Math.max(0, list.findIndex(i => i.id === saved) + 1);
  const tiles = bits(root), tile = tiles[at], thing = tile.querySelector('.w-thing')!, same = last?.slot === slot, far = same ? at - last!.at : 0, way = Math.sign(Math.abs(far) === tiles.length - 1 ? -far : far) || 1, t = performance.now(), hurry = !!far && t - swapped < 190; if (far) swapped = t;
  if (p.news === 'bought' && it) unwrap(root, tile, it.price); else if (far || !same) root.classList.remove('glad');

  row.setAttribute('aria-label', `${sortOf(slot)[1]}, ${called(s.kind, slot)}`);
  tiles.forEach((b, i) => {
    const v = list[i - 1], shut = !!v && !has(v); b.classList.toggle('shut', shut); b.classList.toggle('able', !!v && canGet(v)); b.classList.toggle('on', i === at); b.classList.toggle('kept', i === home && i !== at);
    b.setAttribute('aria-pressed', String(i === at)); b.setAttribute('aria-label', !v ? 'As it came' : shut ? `${v.name}, locked, ${stars(v.price)}` : v.name);
  });
  const mark = q('.w-mark'); mark.style.setProperty('--at', String(at)); mark.style.setProperty('--over', String(1 + .75 / Math.max(1, Math.abs(far)))); mark.classList.toggle('trying', !mine);
  bring(row, tile, anew || !same || hurry);
  if (far) {
    if (sort === 'paint' && it) pour(thing); else hop(thing, way);
    if (!hurry && sort !== 'paint') { if (at) toss(root, tile, slot); if (last!.at) toss(root, tiles[last!.at], slot, true); }
  }
  if (p.news === 'bought') hop(thing, 1, 240);

  // the board: what is in each place, and which one is being worked on
  root.querySelectorAll<HTMLElement>('.w-place').forEach(b => {
    const x = b.dataset.slot as Slot, i = item(p.look[x]), box = b.querySelector<HTMLElement>('i')!, shut = !!i && !has(i), key = i?.id ?? '';
    if (box.dataset.id !== key) { box.dataset.id = key; box.innerHTML = x === 'body' || x === 'trim' ? tin(s, x, key) : picture(i ? file(i) : blank(s, x)); b.classList.toggle('bare', !i); if (!fresh && i) move(box.firstElementChild!, [{ scale: '.4', opacity: 0 }, { opacity: 1, offset: .4 }, {}], 320, hurry || sort === 'paint' ? 0 : 230, SPRING); }
    b.parentElement!.classList.toggle('on', x === slot); b.classList.toggle('trying', shut); b.setAttribute('aria-pressed', String(x === slot)); b.setAttribute('aria-label', `${called(s.kind, x)}: ${i ? i.name + (shut ? ', only trying it on' : '') : 'as it came'}`);
  });

  const name = it?.name ?? 'As it came', state = !it ? '' : mine ? `On your ${CALLED[s.kind]}` : 'Only trying it on', short = it ? Math.max(0, it.price - stock) : 0;
  say(q('.w-name'), name, way * .55, 0, hurry); say(q('.w-state'), state || '&nbsp;', 0, .6, hurry, 30); q('.w-now').classList.toggle('trying', !mine);
  const go = q('.g-go'), price = it ? `<span class="g-cost">${it.price}${icon('star')}</span>` : '';
  say(q('.g-word'), mine ? 'Done' : able ? `Unlock${price}` : `${icon('lock')}${price}`, 0, 1, hurry, p.news === 'bought' ? 360 : 0); go.classList.toggle('alt', !mine && !able);
  if (mine) go.removeAttribute('aria-label'); else go.setAttribute('aria-label', able ? `Unlock ${name} for ${stars(it!.price)}` : `${name} is locked and costs ${stars(it!.price)}. You need ${short} more.`);
  q('.g-need').innerHTML = mine || able ? '' : `<b>${short} more star${short === 1 ? '' : 's'}.</b> <span>Catch them on the track or finish in the top 3.</span>`; root.classList.toggle('poor', !mine && !able);
  if (had !== stock) countTo(q('.purse'), had, stock);
  const tell = q('.g-say');
  if (p.news === 'bought') { busy = t + 700; tell.textContent = `${name} is unlocked. ${stars(stock)} left.`; } // the pause keeps a double click from leaving
  else if (p.news === 'short') { rattle(root, tile); tell.textContent = q('.g-need').textContent; } else if (!fresh) tell.textContent = same ? `${name}. ${state}` : `${called(s.kind, slot)}: ${name}`;
  if (fresh) arrive(root); else if (anew) drawer(root);
  last = { slot, id, at };
}
const bits = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>('.w-bit')], locked = () => deal(item(now.look[now.slot])) !== 'done';

/** Arrow keys and the gamepad. As in the garage the focus rests on the main button while left and right walk along the tray; up leads to the board of places, where all four go from place to place, and down comes back. */
export function steer(dir: 'up' | 'down' | 'left' | 'right') {
  const root = ui().querySelector<HTMLElement>(':scope > .workshop'); if (!root) return; document.body.classList.add('by-key');
  const on = document.activeElement as HTMLElement | null, go = root.querySelector<HTMLElement>('.g-go')!, focus = (e: HTMLElement | null | undefined) => { if (!e || e === on) return; e.focus({ preventScroll: true }); play.move(); };
  const rows = [...root.querySelectorAll('.w-group')].map(g => [...g.querySelectorAll<HTMLElement>('.w-place')]), y = rows.findIndex(r => r.includes(on!)), here = root.querySelector<HTMLElement>(`[data-slot="${now.slot}"]`);
  if (y >= 0) {
    const x = rows[y].indexOf(on!), side = dir === 'left' ? -1 : dir === 'right' ? 1 : 0, r = side ? rows[y] : rows[y + (dir === 'up' ? -1 : 1)], to = side ? r[x + side] : r?.[Math.min(x, r.length - 1)];
    if (to) { to.focus({ preventScroll: true }); does.place(to.dataset.slot as Slot); } else if (!side) focus(dir === 'up' ? root.querySelector<HTMLElement>('[data-back]') : go); return;
  }
  if (dir === 'left' || dir === 'right') { const n = list.length + 1, at = Math.max(0, list.findIndex(i => i.id === now.look[now.slot]) + 1), to = (at + (dir === 'left' ? n - 1 : 1)) % n; if (on?.matches('.w-bit')) go.focus({ preventScroll: true }); does.put(list[to - 1]?.id); return; }
  if (on?.matches('[data-back]')) focus(dir === 'down' ? here : null); else focus(dir === 'up' ? here : go);
}
