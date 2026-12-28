import './street.css';
import { HOUSES, RACES } from '../races';
import { play, unlock } from '../audio';
import { finalOf, houseCups, houseOpen, houseState, played, racesIn, nextRace, toWin } from '../progress';
import { purse } from '../purse';
import { cupRow } from './cup';
import { calm, mount, onDo } from './dom';
import { icon } from './icons';
import { purseChip } from './purse';
import { beach } from './places/beach';
import { family } from './places/family';
import { grandma } from './places/grandma';
import { street as place } from './places/street';
import { onRest, placeView, retell, type Thing, warm } from './places/view';

const INSIDE = [family, grandma, beach];
/** What opens a house: a cup in the last race of the one before. */
const key = (i: number) => `Win a cup in the ${RACES[finalOf(i - 1)].title}`;
/** How far a house has been won, in words. */
const score = (i: number) => { const c = houseCups(i), s = houseState(i); return `${c.cups} of ${c.of} cups${s === 'gold' ? ', all gold' : s === 'done' ? `, ${c.gold || 'none'} gold` : ''}`; };
/** What waits inside. */
const ahead = (i: number) => { const n = toWin(racesIn(i)); return n === undefined ? score(i) : `${played() ? 'Next' : 'Start here'}: ${RACES[n].title}`; };

/** The street: pick a house. A house in `fresh` has just been opened, and its light goes on here. `at` is the house to have selected. */
export function street(p: { fresh: number[]; at?: number }, h: { open: (house: number) => void; back: () => void; settings: () => void; saw: (house: number) => void }) {
  const show = new Set(calm() ? [] : p.fresh); let sel = p.fresh.at(-1) ?? p.at ?? RACES[nextRace()].house, was = -1, down = -1e4, finger = false, gone = false;
  const thing = (i: number): Thing => ({ act: String(i), first: i === sel, shut: !houseOpen(i), say: `${HOUSES[i].name}, ${houseOpen(i) ? score(i) : `locked. ${key(i)} to open it.`}`,
    sign: `<b>${HOUSES[i].name}</b>${houseOpen(i) ? `<span class="st-cups">${cupRow(houseCups(i).list)}<small>${houseCups(i).cups} of ${houseCups(i).of}</small></span>` : `<small class="st-key">${icon('lock')}<span>${key(i)}</span></small>`}` });
  const root = mount(`<main class="screen street" data-layer><header><button class="ib" data-do="back" data-back aria-label="Back">${icon('back')}</button><h1 class="word">Pick a house</h1><div class="st-corner">${purseChip(purse())}<button class="ib" data-do="settings" aria-label="Settings">${icon('gear')}</button></div></header>
    <i data-place></i><div class="st-go" data-keep><div class="plate st-what"></div><button class="btn st-enter" data-do="enter"></button></div></main>`);
  const view = placeView(root, place, HOUSES.map((_, i) => thing(i)), true), what = root.querySelector<HTMLElement>('.st-what')!, enter = root.querySelector('.st-enter')!;

  function choose(i: number) {
    if (gone) return; sel = i; const open = houseOpen(i), side = view.select(i); if (open) warm(INSIDE[i]);
    retell(what, `<span><b>${HOUSES[i].name}</b><small>${open ? ahead(i) : key(i)}</small></span>${open ? cupRow(houseCups(i).list) : ''}`, side);
    enter.innerHTML = open ? `Enter${icon('next')}` : `${icon('lock')}Locked`; enter.classList.toggle('alt', !open); enter.setAttribute('aria-label', open ? `Enter ${HOUSES[i].name}` : `${HOUSES[i].name} is locked. ${key(i)} to open it.`);
  }
  // Watched to the end, or walked in on: either way it need not play again.
  const left = new Set(p.fresh), saw = (i: number) => { if (left.delete(i)) h.saw(i); };
  function go(i: number) {
    choose(i); if (!houseOpen(i)) { play.locked(); view.again(i, 'no'); return; }
    saw(i); gone = true; unlock(); play.pick(); view.push(i, () => { if (root.isConnected) h.open(i); });
  }
  choose(sel); view.tidy();
  if (show.size) { show.forEach(i => { view.spot(i).classList.add('wake'); view.hop(i, 1600); }); setTimeout(() => { if (root.isConnected && !gone) play.house(); }, 500); setTimeout(() => { if (root.isConnected) show.forEach(saw); }, 2300); } else { p.fresh.forEach(saw); const next = RACES[nextRace()].house; if (toWin(racesIn(next)) !== undefined) view.hop(next, 480); }

  root.addEventListener('pointerdown', e => { was = sel; down = performance.now(); finger = e.pointerType !== 'mouse'; }, true);
  onRest(root, choose); root.addEventListener('focusin', e => { const s = (e.target as Element).closest<HTMLElement>('[data-spot]'); if (s && (document.body.classList.contains('by-key') || performance.now() - down > 900)) choose(+s.dataset.spot!); });
  root.addEventListener('click', e => { if (!e.detail) { was = sel; finger = false; } }, true); // keys and gamepad: moving there has chosen it already
  onDo(root, w => {
    if (gone) return; if (w === 'back') return h.back(); if (w === 'settings') return h.settings(); if (w === 'enter') return go(sel);
    // A finger cannot point first, and the plate has already said all there is to know: one tap goes in.
    const i = +w; if (finger || was === i || !houseOpen(i)) go(i); else { choose(i); play.move(); }
  });
}
