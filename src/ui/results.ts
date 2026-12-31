import './results.css';
import { HOUSES, RACES, SKY, VAN } from '../races';
import { finalOf, houseCups, houseOpen, leadsTo, nextHouse, racesIn, raceNeeds, raceOpen, won } from '../progress';
import type { Cup } from '../progress';
import type { Spec } from '../specs';
import * as audio from '../audio';
import { calm, clock, onDo, ordinal, overlay } from './dom';
import { METAL, cupIcon, cupName } from './cup';
import { type Icon, icon } from './icons';
import { about } from './places';
import { countTo, purseChip } from './purse';
import { shower } from './shower';
import { standings } from './standings';

export interface Result {
  race: number; place: number; time: number; board: { /** Of the vehicle. */ id: string; name: string; color: string; time: number; me: boolean }[];
  /** The cup this run won, and the best held here before it. */ cup: Cup; before: Cup;
  /** Stars: caught on the track, won for the place, held before and now, and the vehicle to save up for next. */ pay: { track: number; place: number; before: number; total: number; goal?: Spec };
  /** Best time before this run, if any, and whether this one beat it. */ best?: number; isRecord: boolean;
  /** Rooms and places this result has just opened. */ opened: number[]; houses: number[];
  /** Never got home: everybody else had finished and the player stood still. `time` is then only a guess. */ out?: boolean;
  /** Every room of this place has now been won for the first time. */ houseDone: boolean;
}
type What = 'again' | 'change' | 'map';
interface News { /** Only for something new; the cup beside the place is trophy enough. */ icon?: Icon; head: string; /** Only where there is something to do, or to say about what opened. */ text?: string; /** Something new to go and look at. */ open?: boolean; /** It rings outside, and nobody says what it is: the van. */ secret?: boolean; /** A vehicle can be unlocked now. */ buy?: boolean }

const th = (n: number) => `${n}${ordinal(n).toLowerCase()}`, and = (l: string[]) => l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l[0] ?? '';
const some = (n: number, what: string) => `${n} ${what}${n > 1 ? 's' : ''}`;
/** The house that a cup in the final of this one still has to open. */
const door = (h: number) => { const n = nextHouse(h); return n && !houseOpen(n) ? `A cup in ${RACES[finalOf(h)].title} opens ${HOUSES[n].name}` : ''; };
/** What the cups of this house are good for next, if anything. */
function purpose(h: number) { const { gold, of } = houseCups(h), left = of - gold; return door(h) || (left ? `${some(left, 'more gold cup')} make${left > 1 ? '' : 's'} ${about(h).gold}` : ''); }
/** Whether the garage of this race has the vehicle that the player is saving for. */
const near = (r: Result) => !!r.pay.goal && [RACES[r.race].kind, RACES[r.race].then].includes(r.pay.goal.kind);
const ready = (r: Result) => near(r) && r.pay.total >= r.pay.goal!.price;
const away = (r: Result) => r.time - (r.board[2]?.time ?? r.time);
/** The one thing this result means. */
function news(r: Result): News {
  const h = RACES[r.race].house, { one, done, won: all } = about(h), own = Math.max(r.cup, r.before), lost = !r.cup, opened = lost ? 0 : r.opened.length;
  if (r.houses.includes(VAN)) return { head: 'Something is ringing outside', open: true, secret: true };
  if (r.houses.length) return { icon: 'unlock', head: `${HOUSES[r.houses[0]].name} is open`, text: r.houses.includes(SKY) ? 'And from now on you can race over the rooftops, from house to house.' : undefined, open: true };
  if (opened) return { icon: 'unlock', head: opened > 1 ? `${['Two', 'Three'][opened - 2] ?? opened} new ${one}s are open` : r.opened[0] === finalOf(h) ? 'The final is open' : `A new ${one} is open`, text: `${and(r.opened.map(i => RACES[i].title))}.`, open: true };
  if (houseCups(h).gold === houseCups(h).of && r.cup > r.before) return { head: done };
  if (r.houseDone) return { head: RACES.every((_, i) => won(i)) ? 'You have won every race there is' : h < VAN && RACES.every((r, i) => r.house >= VAN || won(i)) ? 'You won every room in every house' : all, text: `${purpose(h)}.` };
  if (ready(r) && r.pay.before < r.pay.goal!.price) return { icon: 'star', head: `You can unlock ${r.pay.goal!.name}`, text: `It costs ${r.pay.goal!.price} stars.`, buy: true };
  if (lost && !own) return { head: r.out ? 'Drive it to the end' : away(r) < 1.5 ? 'So close' : 'Good run', text: `Finish in the top 3 to win a cup.${r.out ? '' : ` You were ${Math.max(.1, away(r)).toFixed(1)} s away.`}` };
  if (!r.before && r.cup) { // a cup that does not open anything on its own yet
    const shut = racesIn(h).find(i => leadsTo(i).includes(r.race) && !raceOpen(i)), also = shut === undefined ? [] : raceNeeds(shut).map(n => RACES[n.race].title);
    if (shut !== undefined && also.length) return { icon: 'lock', head: 'One more cup to go', text: `Win a cup in ${and(also)} too, and ${RACES[shut].title} opens.` };
  }
  if (lost) return { head: `You keep your ${METAL[own]} cup`, text: own < 3 ? `Finish ${own === 2 ? '1st for gold' : '2nd for silver'}.` : undefined };
  const g = r.pay.goal, short = g ? g.price - r.pay.total : 0;
  if (own < 3) return { head: own === 2 ? 'Finish 1st for the gold cup' : 'Finish 2nd for a silver cup', text: door(h) && `${door(h)}.` };
  if (g && !door(h) && !ready(r)) return { icon: 'star', head: short > 0 ? `${some(short, 'more star')} unlock${short > 1 ? '' : 's'} ${g.name}` : `${g.name} is ready to unlock` };
  return { head: purpose(h) || 'Can you go even faster?' };
}

/** After the finish. `map` goes to the house map, where newly opened rooms are unveiled. `change` goes to the garage, to look at one vehicle in particular if it is given. */
export function results(r: Result, h: { again: () => void; change: (see?: Spec) => void; map: () => void }) {
  const n = news(r), fresh = n.open || n.buy, lost = !r.cup, { track, place, before, total } = r.pay, got = track + place, buy = ready(r);
  const main: What = n.buy ? 'change' : lost ? 'again' : 'map', others = (['again', 'change', 'map'] as What[]).filter(w => w !== main), LABEL: Record<What, string> = { again: lost ? 'Try again' : 'Race again', change: buy ? `Unlock ${r.pay.goal!.name}` : 'Garage', map: n.secret ? 'Go and look' : n.open ? 'See what opened' : 'Map' }, PIC: Record<What, Icon> = { again: 'restart', change: 'unlock', map: n.secret ? 'next' : n.open ? 'unlock' : 'map' };
  const btn = (w: What) => `<button class="btn${w === main ? '' : ' alt'}" data-do="${w}"${w === main ? ' data-first' : ''}${w === 'map' ? ' data-back' : ''}>${w === main ? icon(PIC[w]) : ''}${LABEL[w]}</button>`;
  const gain = r.best !== undefined ? r.best - r.time : 0, beaten = r.isRecord && r.best !== undefined, note = r.out ? r.best === undefined ? '' : `Best ${clock(r.best)}` : r.isRecord ? r.best === undefined ? 'Your first time here' : `New best, ${Math.max(.01, gain).toFixed(2)} s faster` : `Best ${clock(r.best ?? r.time)}`;
  const e = overlay(`results${lost ? ' quiet' : ''}`, `
    <div class="r-top"><h1 class="r-place" aria-label="${th(r.place)} place, ${lost ? 'no cup' : cupName(r.cup).toLowerCase()}">${r.place}<small>${ordinal(r.place).toLowerCase()}</small></h1>${lost ? '' : `<span class="r-cup">${cupIcon(r.cup)}</span>`}</div>
    <p class="r-time"><b>${r.out ? 'Not finished' : clock(r.time)}</b><span${beaten ? ' class="r-best"' : ''}>${note}</span></p>
    <div class="r-stars">${got ? `<span class="r-got" role="img" aria-label="${some(got, 'star')} won">+${got}</span>` : ''}${purseChip(total)}</div>
    <div class="r-news${fresh ? ' fresh' : ''}" role="status">${n.icon ? `<span class="r-sign">${n.icon === 'unlock' ? icon('lock') : ''}${icon(n.icon)}</span>` : ''}<div><h2>${n.head}</h2>${n.text ? `<p>${n.text}</p>` : ''}</div></div>
    <div class="r-acts">${btn(main)}${others.map(btn).join('')}</div>
    <div class="r-side">${standings(r.board, r.out)}</div>`);

  // The show: a class for each beat, so skipping it is only a matter of setting them all at once. The place lands, the cup is set down and the board fills, then the stars are counted, then what it all means. The buttons are there throughout.
  const chip = e.querySelector<HTMLElement>('.purse')!, sum = chip.querySelector('b')!, timers: number[] = [], born = performance.now(), HOP = 420, ticks = Math.min(12, got); let on = true;
  const beat = (at: number, f: () => void) => { timers.push(window.setTimeout(() => { if (e.isConnected) f(); }, at)); };
  const end = () => { if (!on) return; on = false; timers.forEach(clearTimeout); e.querySelectorAll('.r-star').forEach(s => s.remove()); sum.textContent = String(total); e.classList.add('won', 'told', 'still'); };
  /** One star hops from the cup, or from the place where there is none, into the purse. */
  const hop = () => {
    const a = (e.querySelector('.r-cup') ?? e.querySelector('.r-place')!).getBoundingClientRect(), b = chip.querySelector('.ico')!.getBoundingClientRect(), s = document.createElement('span'); s.className = 'r-star'; s.innerHTML = icon('star'); e.append(s);
    const at = (r: DOMRect, up = 0, size = 1, turn = 0) => `translate(${r.x + r.width / 2}px, ${r.y + r.height / 2 - up}px) rotate(${turn}deg) scale(${size})`, half = new DOMRect((a.x + a.width / 2 + b.x + b.width / 2) / 2, Math.min(a.y, b.y));
    s.animate([{ transform: at(a, 0, .5), easing: 'cubic-bezier(.2, .7, .5, 1)' }, { transform: at(half, 26, 1.25, 80), easing: 'cubic-bezier(.5, 0, .8, .5)' }, { transform: at(b, 0, .9, 144) }], HOP).finished.then(() => s.remove(), () => {});
  };
  if (calm()) end(); else {
    const pay = lost ? 420 : 780, gap = ticks > 1 ? Math.min(85, 760 / (ticks - 1)) : 0, t = pay + (got ? HOP + 200 + gap * Math.max(0, ticks - 1) : 240);
    sum.textContent = String(before); beat(lost ? 120 : 190, () => audio.play.thud());
    if (!lost) { beat(190, () => shower(e, r.place, r.board.find(b => b.me)?.color)); beat(400, () => e.classList.add('won')); beat(560, () => audio.play.star(r.cup as 1 | 2 | 3)); }
    for (let k = 0; k < ticks; k++) { beat(pay + 60 + k * gap, hop); beat(pay + 60 + HOP + k * gap, () => { const n = before + Math.round(got * (k + 1) / ticks), last = k === ticks - 1; audio.play.pay(k); chip.classList.toggle('beat', !last && k % 2 === 0); if (last) countTo(chip, +sum.textContent!, n, 1); else sum.textContent = String(n); }); }
    beat(t, () => e.classList.add('told')); if (n.open) beat(t + 120, () => n.secret ? audio.play.far() : audio.play.unlock()); beat(t + 900, end);
  }
  // Any press ends the show, and one on a button does its work as well. Only the drift key, still being hammered from the race, and keys held down since then choose nothing.
  const off = new AbortController();
  addEventListener('keydown', k => {
    if (!e.isConnected) { off.abort(); return; }
    if ((k.repeat || performance.now() - born < 400) && (k.code === 'Enter' || k.code === 'Space')) { k.preventDefault(); k.stopPropagation(); } if (!k.repeat) end();
  }, { capture: true, signal: off.signal });
  e.addEventListener('pointerdown', end);
  onDo(e, w => { end(); off.abort(); if (w === 'change') h.change(buy ? r.pay.goal : undefined); else h[w as 'map'](); }); return e;
}
