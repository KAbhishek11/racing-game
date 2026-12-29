import './map.css';
import { play } from '../audio';
import { HOUSES, RACES, type RaceInfo } from '../races';
import { best, cup, finalOf, houseCups, houseOpen, type Need, nextHouse, raceNeeds, raceOpen, racesIn, toWin } from '../progress';
import { purse } from '../purse';
import type { Kind } from '../specs';
import { calm, clock, mount, onDo } from './dom';
import { cupIcon, cupName, cupRow } from './cup';
import { type Icon, icon } from './icons';
import { purseChip } from './purse';
import { about, PLACES } from './places';
import { placeView, retell, type Thing } from './places/view';

const KIND: Record<Kind, { icon: Icon; name: string }> = { car: { icon: 'car', name: 'Toy car' }, bike: { icon: 'bike', name: 'Toy bike' }, copter: { icon: 'copter', name: 'Toy helicopter' }, plane: { icon: 'plane', name: 'Toy plane' }, paper: { icon: 'paper', name: 'Paper plane' } };
const vehicle = (k: Kind) => `<span class="hm-kind" data-kind="${k}">${icon(KIND[k].icon)}${KIND[k].name}</span>`, kinds = (r: RaceInfo) => `<span class="hm-kinds">${vehicle(r.kind)}${r.then ? `<i class="hm-then">then</i>${vehicle(r.then)}` : ''}</span>`;
const list = (names: string[]) => names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
const count = (n: number, thing: string) => `${n} ${thing}${n === 1 ? '' : 's'}`;
/** What to do, in one sentence. */
const sentence = (needs: Need[], one: string) => `Win a cup in ${list(needs.map(n => `<b>${RACES[n.race].title}</b>`))} to open this ${one}.`;
/** The race that brings the player closest to opening a locked room: it may be two doors away. */
const wayTo = (i: number): number | undefined => raceOpen(i) ? i : raceNeeds(i).flatMap(n => wayTo(n.race) ?? []).at(0);

/** Inside a house: the front wall is gone and its rooms are the buttons. Rooms in `fresh` have just been opened, and their light goes on here. `focus` is the room to have selected. */
export function houseMap(p: { house: number; focus: number; fresh: number[] }, h: { play: (race: number) => void; back: () => void; settings: () => void; saw: (race: number) => void }) {
  const mine = racesIn(p.house), house = HOUSES[p.house], /** none in the sky, where every race is open from the start */ final = RACES[finalOf(p.house)].after ? finalOf(p.house) : undefined, all = houseCups(p.house), still = calm(), { one } = about(p.house), One = one === 'race' ? 'Race' : 'Room';
  if (final === undefined) { p.fresh.forEach(h.saw); p = { ...p, fresh: [] }; } // nothing was ever locked in the sky, so there is nothing to unveil
  /** Rooms still to be unveiled: open in truth, but shown shut until their moment. */
  const waiting = new Set(still ? [] : p.fresh), shows = (i: number) => raceOpen(i) && !waiting.has(i), next = toWin(mine), at = (i: number) => mine.indexOf(i);
  let sel = p.focus, touched = false;

  /** What a room looks like and says just now. */
  function room(i: number): Thing {
    const r = RACES[i], open = shows(i), n = cup(i), t = best(r), no = `<b class="hm-no">${at(i) + 1}</b>`;
    return { act: `room:${i}`, shut: !open, kind: r.kind, say: open ? `${r.title}. ${n ? `${cupName(n)}, best time ${t ? clock(t) : 'none'}` : i === next ? 'Next race' : 'Not won yet'}` : `${One} ${at(i) + 1}${i === final ? ', the final' : ''}, locked`,
      sign: open ? `${no}<span class="hm-name"><b data-wrap>${r.title}</b>${i === next ? '<small class="hm-next">Next race</small>' : ''}</span>${n ? cupIcon(n) : ''}` : `${no}${i === final ? '<span class="hm-name"><b>The final</b></span>' : ''}` };
  }
  const root = mount(`<main class="screen housemap" data-layer>
    <header><button class="ib" data-do="back" data-back aria-label="Back to the street">${icon('back')}</button><div><h1 class="word">${house.name}</h1><div class="hm-won"><p class="hm-total">${cupRow(all.list)}<span>${all.cups} of ${all.of} cups</span></p>${goal(p.house)}</div></div></header>
    <div class="hm-corner">${purseChip(purse())}<button class="ib" data-do="settings" aria-label="Settings">${icon('gear')}</button></div>
    <i data-place></i><section class="plate hm-facts" aria-live="polite" data-keep><div class="hm-info"></div></section><button class="btn hm-go" data-first data-keep></button></main>`);
  const view = placeView(root, PLACES[p.house], mine.map(room)), $ = <T extends Element>(q: string) => root.querySelector<T>(q)!, go = $<HTMLElement>('.hm-go'), facts = $<HTMLElement>('.hm-facts'), info = $<HTMLElement>('.hm-info');

  const dress = (i: number) => view.dress(at(i), room(i));
  /** Everything that depends on which room is selected. */
  function tell() {
    const r = RACES[sel], open = raceOpen(sel), t = best(r), to = wayTo(sel), needs = raceNeeds(sel), side = view.select(at(sel));
    retell(info, open ? `<h2>${r.title}</h2><p class="hm-sub">${r.sub}</p><p class="hm-row">${kinds(r)}<span class="hm-score">${cupIcon(cup(sel))}${cupName(cup(sel))}${t ? `<span>best ${clock(t)}</span>` : ''}</span></p>`
      : `<h2>${icon('lock')}${sel === final ? 'The final' : `${One} ${at(sel) + 1}`}</h2><p class="hm-need">${sentence(needs, one)}</p><p class="hm-row">${kinds(r)}</p>`, side);
    go.dataset.do = open ? `play:${sel}` : to === undefined ? 'back' : `play:${to}`; go.innerHTML = open ? `Race${icon('flag')}` : to === undefined ? 'To the street' : `<span><small>Race first</small>${RACES[to].title}</span>`; go.classList.toggle('long', !open);
    facts.classList.toggle('is-shut', !open);
    const light = new Set(open ? [] : needs.map(x => x.race)); mine.forEach(i => view.spot(at(i)).classList.toggle('is-key', light.has(i))); view.tidy();
  }
  /** Moving with keys already ticks by itself, so `pressed` is only for a finger or mouse. */
  function choose(i: number, pressed: boolean) {
    const same = i === sel; if (waiting.has(i)) unveil(i);
    sel = i; if (!same) tell();
    if (!raceOpen(i)) { view.again(at(i), 'no'); play.locked(); } else if (!same && pressed) play.move();
  }

  // ---- The unveiling
  const nap = (ms: number) => new Promise<void>(r => setTimeout(r, ms)), here = () => root.isConnected;
  /** The light goes on. Safe to call early, when the player will not wait for it. */
  function unveil(i: number) {
    if (!waiting.delete(i)) return; const c = view.spot(at(i)).classList;
    c.remove('rattle'); c.add('wake'); dress(i); view.tidy(); view.hop(at(i), 120); play.reveal(); h.saw(i); setTimeout(() => c.remove('wake'), 1200);
  }
  async function welcome() {
    await nap(700);
    for (const i of p.fresh) {
      if (!here()) return; if (!waiting.has(i)) continue;
      view.spot(at(i)).classList.add('rattle'); play.unlock(); await nap(330);
      if (!here()) return; unveil(i); if (!touched) { sel = i; tell(); } await nap(p.fresh.length > 2 ? 650 : 1000);
    }
    // Everything has been shown: back to the room that comes next.
    await nap(400); if (!here() || touched) return; if (sel !== p.focus) choose(p.focus, false); if (next !== undefined && next !== p.fresh.at(-1)) view.hop(at(next));
  }

  mine.forEach(dress); tell(); if (next !== undefined && !waiting.size) view.hop(at(next), 560);
  let was = -1, down = -1e4, keys = false; const busy = () => { touched = true; };
  root.addEventListener('pointerdown', () => { was = sel; down = performance.now(); busy(); }); root.addEventListener('keydown', busy); root.addEventListener('click', e => { keys = e.detail === 0; }, true);
  // With keys or a gamepad, going to a room is choosing it, and confirming plays it. With a finger or mouse the first press chooses.
  root.addEventListener('focusin', e => { const b = (e.target as Element).closest<HTMLElement>('[data-spot]'); if (b && (document.body.classList.contains('by-key') || performance.now() - down > 900)) { busy(); choose(mine[+b.dataset.spot!], false); } });
  onDo(root, w => {
    if (w === 'back') return h.back(); if (w === 'settings') return h.settings(); const [what, n] = w.split(':'), i = +n;
    if (what === 'play') { if (waiting.has(i)) unveil(i); return h.play(i); }
    const twice = (keys || was === i) && sel === i; if (twice && raceOpen(i) && !waiting.has(i)) return h.play(i); was = -1; choose(i, !keys);
  });
  if (still) p.fresh.forEach(h.saw); else if (p.fresh.length) void welcome();
}

/** The prize being worked towards, in one line: the next house, then a golden one. */
function goal(h: number) {
  const { gold, of } = houseCups(h), left = of - gold, n = nextHouse(h), line = (text: string) => `<p class="hm-goal">${text}</p>`;
  if (!left) return line(`${about(h).one === 'room' ? 'Golden house' : about(h).done}: every cup is gold.`);
  if (n && !houseOpen(n)) return line(`Win a cup in the final to open <b>${HOUSES[n].name}</b>.`);
  return line(`${count(left, 'more gold cup')} to make ${about(h).here}.`);
}
