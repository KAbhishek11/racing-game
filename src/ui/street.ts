import './street.css';
import { HOUSES, RACES } from '../races';
import { play } from '../audio';
import { finalOf, houseCups, houseOpen, houseState, nextRace, played } from '../progress';
import { purse } from '../purse';
import { cupRow } from './cup';
import { calm, mount, onDo } from './dom';
import { icon } from './icons';
import { purseChip } from './purse';

/** What opens a house: a cup in the last race of the one before. */
const key = (i: number) => RACES[finalOf(i - 1)].title;
const sign = (i: number) => `<span class="st-sign" aria-hidden="true">Win a cup in the<br>${key(i)}</span>`;
/** How far a house has been won, in words. */
const score = (i: number) => { const c = houseCups(i), s = houseState(i); return `${c.cups} of ${c.of} cups${s === 'gold' ? ', all gold' : s === 'done' ? `, ${c.gold || 'none'} gold` : ''}`; };
const say = (i: number) => `${HOUSES[i].name}, ${houseState(i) === 'shut' ? `locked. Win a cup in the ${key(i)} to open it.` : score(i)}`;

function house(i: number, next: number, fresh: boolean) {
  const { name } = HOUSES[i], s = houseState(i), shut = s === 'shut', pic = (f: string, c: string) => `<img class="${c}" src="${import.meta.env.BASE_URL}map/${f}.webp" alt="" draggable="false">`, r = RACES[nextRace()];
  return `<button class="st-house s-${s}${i === next ? ' next' : ''}${fresh ? ' fresh' : ''}" data-do="${i}"${i === next ? ' data-first' : ''} aria-label="${say(i)}">
    <span class="st-pic">${shut || fresh ? pic(`house${i}_shut`, 'st-shut') : ''}${shut ? '' : pic(`house${i}`, 'st-open')}${shut || fresh ? `<span class="st-lock">${icon('lock')}</span>` : ''}</span>
    <span class="st-label"><b>${name}</b>${shut ? '' : `<span class="st-cups">${cupRow(houseCups(i).list)}<span>${score(i)}</span></span>`}${shut ? sign(i) : i === next ? `<span class="st-next" aria-hidden="true">${played() ? 'Next' : 'Start here'}: ${r.title}</span>` : ''}</span></button>`;
}

/** The street: pick a house. A house in `fresh` has just been opened, and its unveiling plays here. */
export function street(p: { fresh: number[] }, h: { open: (house: number) => void; back: () => void; saw: (house: number) => void }) {
  const next = p.fresh.at(-1) ?? RACES[nextRace()].house, show = calm() ? [] : p.fresh;
  const root = mount(`<main class="screen street" data-layer><header><button class="ib" data-do="back" data-back aria-label="Back">${icon('back')}</button><h1 class="word">Pick a house</h1>${purseChip(purse())}</header>
    <div class="st-row">${HOUSES.map((_, i) => house(i, next, show.includes(i))).join('')}</div></main>`);
  // Watched to the end, or walked in on: either way it need not play again.
  const left = new Set(p.fresh), saw = (i: number) => { if (left.delete(i)) h.saw(i); };
  if (show.length) { setTimeout(() => { if (root.isConnected) play.house(); }, 500); setTimeout(() => { if (root.isConnected) show.forEach(saw); }, 2300); } else p.fresh.forEach(saw);
  onDo(root, (w, b) => {
    if (w === 'back') return h.back();
    if (houseOpen(+w)) { saw(+w); return h.open(+w); }
    // Locked: the padlock rattles, and what is still to be done steps forward.
    play.locked(); b.classList.remove('told'); void b.offsetWidth; b.classList.add('told');
  });
}
