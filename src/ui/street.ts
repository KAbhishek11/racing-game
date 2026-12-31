import './street.css';
import { HOUSES, RACES, SKY, VAN } from '../races';
import { play, unlock } from '../audio';
import { settle } from '../nav';
import { finalOf, houseCups, houseOpen, houseState, played, racesIn, nextRace, toWin } from '../progress';
import { purse } from '../purse';
import { cupRow } from './cup';
import { calm, mount, onDo } from './dom';
import { icon } from './icons';
import { purseChip } from './purse';
import { PLACES } from './places';
import { street as parked } from './places/street';
import { empty } from './places/van_drive';
import { onRest, placeView, retell, type Thing, warm } from './places/view';
import type { View } from './places/types';
import { extras, opening } from './street_open';
import { CLOTH, tow } from './street_sky';

/** What opens a house: a cup in the last race of the one before. */
const key = (i: number) => `Win a cup in the ${RACES[finalOf(i - 1)].title}`;
/** How far a house has been won, in words. */
const score = (i: number) => { const c = houseCups(i), s = houseState(i); return `${c.cups} of ${c.of} cups${s === 'gold' ? ', all gold' : s === 'done' ? `, ${c.gold || 'none'} gold` : ''}`; };
/** What waits inside. */
const ahead = (i: number) => { const n = toWin(racesIn(i)); return n === undefined ? score(i) : `${played() ? 'Next' : 'Start here'}: ${RACES[n].title}`; };

/**
 * The street: pick a house. A house in `fresh` has just been opened, and its light goes on here. `at` is the house to have selected.
 * The van and the way into the sky are not locked before they open: nothing says that they are there, only that half a van waits at the edge of the screen. The van opens in a scene of its own (street_open.ts), the hoops come up in the sky one after another.
 */
export function street(p: { fresh: number[]; at?: number }, h: { open: (house: number) => void; back: () => void; settings: () => void; saw: (house: number) => void }) {
  const show = new Set(calm() ? [] : p.fresh); let sel = p.fresh.includes(VAN) ? VAN : p.fresh[0] ?? p.at ?? RACES[nextRace()].house, was = -1, down = -1e4, finger = false, gone = false;
  /** While the van waits further along the road, nothing stands before the houses. */
  const whole = houseOpen(VAN) ? parked : empty;
  /** What there is to choose here. The things of the view are counted, houses have numbers: `spot` leads from one to the other. */
  const shown = HOUSES.map((_, i) => i).filter(i => i < VAN || houseOpen(i)), spot = (i: number) => shown.indexOf(i), only = (v: View): View => ({ ...v, spots: shown.map(i => v.spots[i]) }), place = { ...whole, wide: only(whole.wide), tall: only(whole.tall) };
  const thing = (i: number): Thing => ({ act: String(i), first: i === sel, apart: i === SKY, shut: !houseOpen(i), say: `${HOUSES[i].name}, ${houseOpen(i) ? score(i) : `locked. ${key(i)} to open it.`}`,
    sign: `${i === SKY ? CLOTH : ''}<b>${HOUSES[i].name}</b>${houseOpen(i) ? `<span class="st-cups">${cupRow(houseCups(i).list)}<small>${houseCups(i).cups} of ${houseCups(i).of}</small></span>` : `<small class="st-key">${icon('lock')}<span>${key(i)}</span></small>`}` });
  const root = mount(`<main class="screen street" data-layer><header><button class="ib" data-do="back" data-back aria-label="Back">${icon('back')}</button><h1 class="word">${shown.length > 3 ? 'Where to?' : 'Pick a house'}</h1><div class="st-corner">${purseChip(purse())}<button class="ib" data-do="settings" aria-label="Settings">${icon('gear')}</button></div></header>
    <i data-place></i><div class="st-go" data-keep><div class="plate st-what"></div><button class="btn st-enter" data-do="enter"></button></div></main>`);
  const view = placeView(root, place, shown.map(thing), true, extras), what = root.querySelector<HTMLElement>('.st-what')!, enter = root.querySelector('.st-enter')!;
  /** The sign of the sky is a banner behind a plane, so it has its own way to move. */
  const banner = shown.includes(SKY) ? tow(root, view, spot(SKY)) : undefined, hop = (i: number, wait: number) => i === SKY ? banner?.tug(wait) : view.hop(spot(i), wait), tidy = () => banner ? banner.lay() : view.tidy();

  function choose(i: number) {
    if (gone) return; if (i === SKY && sel !== i) banner?.tug(); root.classList.toggle('sky-sel', i === SKY); sel = i; const open = houseOpen(i), side = view.select(spot(i)); if (open) warm(PLACES[i]);
    retell(what, `<span><b>${HOUSES[i].name}</b><small>${open ? ahead(i) : key(i)}</small></span>${open ? cupRow(houseCups(i).list) : ''}`, side);
    enter.innerHTML = open ? `Enter${icon('next')}` : `${icon('lock')}Locked`; enter.classList.toggle('alt', !open); enter.setAttribute('aria-label', open ? `Enter ${HOUSES[i].name}` : `${HOUSES[i].name} is locked. ${key(i)} to open it.`);
  }
  // Watched to the end, or walked in on: either way it need not play again.
  const left = new Set(p.fresh), saw = (i: number) => { if (left.delete(i)) h.saw(i); };
  function go(i: number) {
    choose(i); if (!houseOpen(i)) { play.locked(); view.again(spot(i), 'no'); return; }
    saw(i); gone = true; unlock(); play.pick(); if (i === SKY) banner?.away(); view.push(spot(i), () => { if (root.isConnected) h.open(i); });
  }
  choose(sel); tidy();
  const after = (ms: number, f: () => void) => setTimeout(() => { if (root.isConnected && !gone) f(); }, ms), secret = p.fresh.includes(VAN); root.classList.toggle('van-away', !shown.includes(VAN)); root.classList.toggle('van-lit', shown.includes(VAN) && !secret); root.classList.toggle('sky-on', shown.includes(SKY) && !show.has(SKY));
  /** The hoops come up along the way, and the plane flies in after them with the sign. In step with play.sky(). */
  const hoops = () => { root.classList.add('sky-on', 'sky-new'); play.sky(); banner?.arrive(900); after(900, () => { view.spot(spot(SKY)).classList.remove('is-late'); saw(SKY); }); };
  if (show.has(SKY)) view.spot(spot(SKY)).classList.add('is-late');
  if (secret) opening(root, view.fit, { saw: () => saw(VAN), ready: settle, enter: () => { gone = true; unlock(); play.pick(); h.open(VAN); }, back: settle, home: () => { tidy(); hop(VAN, 80); if (show.has(SKY)) after(600, hoops); } });
  const houses = [...show].filter(i => i < VAN);
  if (houses.length) { houses.forEach(i => { view.spot(spot(i)).classList.add('wake'); hop(i, 1600); }); after(500, () => play.house()); setTimeout(() => { if (root.isConnected) houses.forEach(saw); }, 2300); }
  if (show.has(SKY) && !secret) after(houses.length ? 2500 : 700, hoops);
  if (!show.size) { p.fresh.forEach(i => { if (i !== VAN) saw(i); }); const next = RACES[nextRace()].house; if (toWin(racesIn(next)) !== undefined) hop(next, 480); }

  root.addEventListener('pointerdown', e => { was = sel; down = performance.now(); finger = e.pointerType !== 'mouse'; }, true);
  onRest(root, k => choose(shown[k])); root.addEventListener('focusin', e => { const s = (e.target as Element).closest<HTMLElement>('[data-spot]'); if (s && (document.body.classList.contains('by-key') || performance.now() - down > 900)) choose(shown[+s.dataset.spot!]); });
  root.addEventListener('click', e => { if (!e.detail) { was = sel; finger = false; } }, true); // keys and gamepad: moving there has chosen it already
  onDo(root, w => {
    if (gone) return; if (w === 'back') return h.back(); if (w === 'settings') return h.settings(); if (w === 'enter') return go(sel);
    // A finger cannot point first, and the plate has already said all there is to know: one tap goes in.
    const i = +w; if (finger || was === i || !houseOpen(i)) go(i); else { choose(i); play.move(); }
  });
}
