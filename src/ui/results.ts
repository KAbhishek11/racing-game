import './results.css';
import { HOUSES, RACES } from '../races';
import { finalOf, houseCups, houseOpen, leadsTo, racesIn, raceNeeds, raceOpen } from '../progress';
import type { Cup } from '../progress';
import type { Spec } from '../specs';
import * as audio from '../audio';
import { calm, clock, onDo, ordinal, overlay } from './dom';
import { METAL, cupIcon, cupName } from './cup';
import { type Icon, icon } from './icons';
import { purseChip } from './purse';

export interface Result {
  race: number; place: number; time: number; board: { name: string; color: string; time: number; me: boolean }[];
  /** The cup this run won, and the best held here before it. */ cup: Cup; before: Cup;
  /** Stars: caught on the track, won for the place, held before and now, and the vehicle to save up for next. */ pay: { track: number; place: number; before: number; total: number; goal?: Spec };
  /** Best time before this run, if any, and whether this one beat it. */ best?: number; isRecord: boolean;
  /** Rooms and house this result has just opened. */ opened: number[]; house?: number;
  /** Every room of this house has now been won for the first time. */ houseDone: boolean;
}
type What = 'again' | 'change' | 'map';
interface News { icon: Icon; head: string; text: string; /** Something new to go and look at. */ open?: boolean; /** A vehicle can be unlocked now. */ buy?: boolean }

const th = (n: number) => `${n}${ordinal(n).toLowerCase()}`, and = (l: string[]) => l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l[0] ?? '';
const some = (n: number, what: string) => `${n} ${what}${n > 1 ? 's' : ''}`;
/** What the cups of this house are good for next. */
function purpose(h: number) {
  const { gold, of } = houseCups(h), left = of - gold, f = finalOf(h);
  if (h + 1 < HOUSES.length && !houseOpen(h + 1)) return `A cup in ${RACES[f].title} opens ${HOUSES[h + 1].name}.`;
  return left ? `${some(left, 'more gold cup')} make${left > 1 ? '' : 's'} ${HOUSES[h].name} a golden house.` : `${HOUSES[h].name} is golden. Can you go even faster?`;
}
/** Whether the garage of this race has the vehicle that the player is saving for. */
const near = (r: Result) => !!r.pay.goal && [RACES[r.race].kind, RACES[r.race].then].includes(r.pay.goal.kind);
const ready = (r: Result) => near(r) && r.pay.total >= r.pay.goal!.price;
const away = (r: Result) => r.time - (r.board[2]?.time ?? r.time);
/** The one thing this result means. */
function news(r: Result): News {
  const h = RACES[r.race].house, home = HOUSES[h].name, own = Math.max(r.cup, r.before), lost = !r.cup, opened = lost ? 0 : r.opened.length;
  if (r.house !== undefined) return { icon: 'unlock', head: `${HOUSES[r.house].name} is open!`, text: `You won a cup in the final of ${home}.`, open: true };
  if (opened) return { icon: 'unlock', head: opened > 1 ? `${opened === 2 ? 'Two' : opened} new rooms are open!` : r.opened[0] === finalOf(h) ? 'The final is open!' : 'A new room is open!', text: `${and(r.opened.map(i => RACES[i].title))}${opened > 1 ? ' are' : ' is'} waiting for you.`, open: true };
  if (houseCups(h).gold === houseCups(h).of && r.cup > r.before) return { icon: 'trophy', head: `${home} is golden!`, text: 'You have won every gold cup in this house.' };
  if (r.houseDone) return { icon: 'trophy', head: h + 1 < HOUSES.length ? `You finished ${home}!` : 'You won every house!', text: purpose(h) };
  if (ready(r) && r.pay.before < r.pay.goal!.price) return { icon: 'star', head: `You can unlock ${r.pay.goal!.name}!`, text: `It costs ${r.pay.goal!.price} stars, and you have ${r.pay.total}.`, buy: true };
  if (lost && !own) return { icon: 'trophy', head: away(r) < 1.5 ? 'So close!' : 'Good run!', text: `Finish in the top 3 to win a cup. You were ${Math.max(.1, away(r)).toFixed(1)} s away.` };
  if (!r.before && r.cup) { // a cup that does not open anything on its own yet
    const shut = racesIn(h).find(i => leadsTo(i).includes(r.race) && !raceOpen(i)), also = shut === undefined ? [] : raceNeeds(shut).map(n => RACES[n.race].title);
    if (shut !== undefined && also.length) return { icon: 'lock', head: 'One more cup to go', text: `Win a cup in ${and(also)} too, and ${RACES[shut].title} opens.` };
  }
  if (lost) return { icon: 'trophy', head: `You keep your ${METAL[own]} cup`, text: own < 3 ? `Finish ${own === 2 ? '1st for gold' : '2nd for silver'}.` : purpose(h) };
  if (own < 3) return { icon: 'trophy', head: own === 2 ? 'Finish 1st for the gold cup' : 'Finish 2nd for a silver cup', text: purpose(h) };
  return { icon: 'trophy', head: 'The gold cup is yours', text: purpose(h) };
}
/** What the stars are good for, in a few words. */
function saving(r: Result) {
  const { goal: g, total } = r.pay; if (!g) return 'You have unlocked everything.';
  return total >= g.price ? `<b>${g.name}</b> is ready to unlock` : `${total} of ${g.price} for <b>${g.name}</b>`;
}

/** After the finish. `map` goes to the house map, where newly opened rooms are unveiled. `change` goes to the garage, to look at one vehicle in particular if it is given. */
export function results(r: Result, h: { again: () => void; change: (see?: Spec) => void; map: () => void }) {
  const n = news(r), lost = !r.cup, first = r.board[0].time, { track, place, before, total } = r.pay, got = track + place, buy = ready(r);
  const main: What = n.buy ? 'change' : lost ? 'again' : 'map', others = (['again', 'change', 'map'] as What[]).filter(w => w !== main), LABEL: Record<What, string> = { again: lost ? 'Try again' : 'Race again', change: buy ? `Unlock ${r.pay.goal!.name}` : 'Garage', map: n.open ? 'See what opened' : 'Map' }, PIC: Record<What, Icon> = { again: 'restart', change: 'unlock', map: n.open ? 'unlock' : 'map' };
  const btn = (w: What) => `<button class="btn${w === main ? '' : ' alt'}" data-do="${w}"${w === main ? ' data-first' : ''}${w === 'map' ? ' data-back' : ''}>${w === main ? icon(PIC[w]) : ''}${LABEL[w]}</button>`;
  const gain = r.best !== undefined ? r.best - r.time : 0, beaten = r.isRecord && r.best !== undefined, note = r.isRecord ? r.best === undefined ? 'Your first time here' : `New best, ${Math.max(.01, gain).toFixed(2)} s faster` : `Best ${clock(r.best ?? r.time)}`;
  const from = got ? `${track ? `<span><b>+${track}</b> star${track > 1 ? 's' : ''} caught${place ? '' : '. You keep them!'}</span>` : ''}${place ? `<span><b>+${place}</b> for ${th(r.place)} place</span>` : ''}` : '<span>No stars this time. Catch them on the way!</span>';
  const e = overlay(`results${n.open ? ' open' : ''}`, `
    <div class="r-top"><h1 class="r-place" aria-label="${th(r.place)} place">${r.place}<small>${ordinal(r.place).toLowerCase()}</small></h1>
      <div><div class="r-cup"${lost ? '' : ' data-won'}>${cupIcon(r.cup)}<b>${lost ? 'No cup' : cupName(r.cup)}</b></div>
      <p class="r-time"><b>${clock(r.time)}</b><span${beaten ? ' class="r-best"' : ''}>${note}</span></p></div></div>
    <div class="r-pay"><p class="r-got">${from}</p><p class="r-have">${purseChip(total)}<span>${saving(r)}</span></p></div>
    <div class="r-news" role="status">${icon(n.icon)}<div><h2>${n.head}</h2><p>${n.text}</p></div></div>
    <div class="r-acts">${btn(main)}${others.map(btn).join('')}</div>
    <ol class="r-board glass">${r.board.map((b, i) => `<li class="${b.me ? 'me' : ''}" style="--v:${b.color};--i:${i}"><b>${i + 1}</b><i></i><span>${b.name}</span><span>${i ? `+${(b.time - first).toFixed(2)}` : clock(b.time)}</span></li>`).join('')}</ol>`);

  // The show: a class for each beat, so skipping it is only a matter of setting them all at once. First the cup, then the stars, then what it means.
  const chip = e.querySelector<HTMLElement>('.purse')!, sum = chip.querySelector('b')!, timers: number[] = []; let on = true;
  const beat = (at: number, f: () => void) => { timers.push(window.setTimeout(() => { if (e.isConnected) f(); }, at)); };
  const end = () => { if (!on) return; on = false; timers.forEach(clearTimeout); sum.textContent = String(total); e.classList.add('go', 'won', 'paid', 'told', 'still'); };
  if (calm()) end(); else {
    const cupAt = 520, pay = lost ? 520 : 1100, ticks = Math.min(12, got), gap = ticks > 1 ? Math.min(95, 900 / (ticks - 1)) : 0, t = pay + (got ? 340 + gap * Math.max(0, ticks - 1) : 260);
    sum.textContent = String(before); beat(20, () => e.classList.add('go')); beat(210, () => audio.play.stamp());
    if (!lost) { beat(cupAt, () => e.classList.add('won')); beat(cupAt + 130, () => audio.play.star(r.cup as 1 | 2 | 3)); }
    beat(pay, () => e.classList.add('paid')); for (let k = 0; k < ticks; k++) beat(pay + 220 + k * gap, () => { sum.textContent = String(before + Math.round(got * (k + 1) / ticks)); audio.play.pay(k); chip.classList.toggle('beat', k % 2 === 0); });
    beat(t, () => e.classList.add('told')); if (n.open) beat(t + 148, () => audio.play.stamp()); beat(t + 400, end);
  }
  // A key or tap that ends the show does nothing else, and neither do keys still held down from the race.
  const off = new AbortController();
  addEventListener('keydown', k => {
    if (!e.isConnected) { off.abort(); return; }
    if ((on || k.repeat) && (k.code === 'Enter' || k.code === 'Space')) { k.preventDefault(); k.stopPropagation(); } if (!k.repeat) end();
  }, { capture: true, signal: off.signal });
  e.addEventListener('pointerdown', end);
  onDo(e, w => { if (on) { end(); return; } off.abort(); if (w === 'change') h.change(buy ? r.pay.goal : undefined); else h[w as 'map'](); }); return e;
}
