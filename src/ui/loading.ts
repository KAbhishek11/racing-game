import './loading.css';
import { HOUSES, RaceInfo } from '../races';
import type { Kind, Spec } from '../specs';
import { thumb } from '../thumb';
import { mount, ui } from './dom';
import { icon } from './icons';
import { glyph } from './keys';

const TIPS: Record<Kind, (() => string)[]> = {
  car: [() => `Hold ${glyph('drift')} through a bend, then let go for a boost.`, () => `Drive close behind another car. It pulls you along and fills your boost.`, () => `Save your boost for a straight, then hold ${glyph('boost')}.`],
  bike: [() => `Land a jump straight and you get a push.`, () => `Hold ${glyph('drift', { bike: true })} through a bend, then let go for a boost.`, () => `Bikes slip on oil and paint. Steer round the spills.`, () => `Ride close behind another bike. It pulls you along and fills your boost.`],
  copter: [() => `Hold ${glyph('up')} to climb straight up. Let go and you stay level.`, () => `Hold ${glyph('brake', { plane: true })} to hover. Turn to the next ring, then fly on.`, () => `Climbing takes speed. Save your boost for a level stretch.`, () => `Every ring you fly through fills your boost.`],
  plane: [() => `Every ring you fly through fills your boost.`, () => `Hold ${glyph('drift')} to turn tighter. It fills your boost too.`, () => `Save your boost for a straight, then hold ${glyph('boost')}.`],
  paper: [() => `Dive to go faster. Climbing slows you down.`, () => `Warm air lifts you up and fills your boost.`, () => `Press ${glyph('boost')} for a gust of wind from behind.`],
};
const RACE: Record<Kind, string> = { car: 'Car race', bike: 'Bike race', copter: 'Helicopter race', plane: 'Plane race', paper: 'Paper plane race' };
let told = 0;

/** While a race loads: its name over its photograph, which main.ts lays behind, who is in it, and the player's own toy on its way along a slot. */
function page(r: RaceInfo, cast: Spec[]) {
  const tips = TIPS[r.kind];
  mount(`<div class="load for"><h1 class="word">${r.title}</h1><p class="l-sub">${icon(r.kind)}<span>${r.then ? `${RACE[r.kind].replace(' race', '')} and ${RACE[r.then].toLowerCase()}` : RACE[r.kind]}, ${HOUSES[r.house].name}</span></p><div class="l-foot"><p class="l-tip">${tips[told++ % tips.length]()}</p><ul class="l-cast" aria-label="In this race">${cast.map((s, i) => `<li>${i ? s.name : 'You'}</li>`).join('')}</ul></div>
    <div class="l-bar" role="progressbar" aria-label="Loading" aria-valuemin="0" aria-valuemax="100"><i></i><span></span></div></div>`);
  const pic = (s: Spec) => thumb(s).cloneNode() as HTMLImageElement; ui().querySelectorAll('.l-cast li').forEach((e, i) => e.prepend(pic(cast[i]))); ui().querySelector('.l-bar span')!.append(pic(cast[0]));
}

/** Called again and again as a race loads. The game's own loading page is in index.html and opening.ts. */
export function loading(f: number, race: RaceInfo, cast: Spec[]) {
  let e = ui().querySelector<HTMLElement>('.load'); if (!e) { page(race, cast); e = ui().querySelector<HTMLElement>('.load')!; }
  const at = Math.min(1, Math.max(0, f)), b = e.querySelector<HTMLElement>('.l-bar')!; b.style.setProperty('--f', at.toFixed(3)); b.setAttribute('aria-valuenow', String(Math.round(at * 100)));
}
