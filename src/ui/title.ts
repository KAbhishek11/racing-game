import './title.css';
import { HOUSES, RACES } from '../races';
import { houseCups } from '../progress';
import { canBuy, nextGoal, owns, purse } from '../purse';
import { type Kind, type Spec, vehiclesFor } from '../specs';
import { thumb } from '../thumb';
import { cupRow } from './cup';
import { mount, onDo } from './dom';
import { icon } from './icons';
import { purseChip } from './purse';

/** The logo, a toy built and lit by tools/logo/make.py. */
export const wordmark = () => `<img class="wordmark" src="${import.meta.env.BASE_URL}logo.webp" width="1100" height="601" alt="House Rush" draggable="false">`;

/** Nothing but the picture, for tools/cover.mjs. */
export const bare = () => mount('<main class="screen"></main>');
export const FLEET: Record<Kind, string> = { car: 'Cars', plane: 'Planes', paper: 'Paper planes' };
interface Does { play: () => void; map: () => void; houses: () => void; settings: () => void; change: () => void; fleet: (k: Kind) => void; goal: (s: Spec) => void }
/** Home. The player's own vehicle stands in the middle of the room it races in next (hero.ts), and everything else goes round it. `race` is the one Play starts, `mine` the vehicle for it. */
export function title(p: { race: number; mine: Spec }, h: Does) {
  const r = RACES[p.race], c = houseCups(r.house), stars = purse(), goal = nextGoal(r.kind) ?? nextGoal(), ready = !!goal && canBuy(goal);
  const root = mount(`<main class="screen title" data-layer>
    <h1>${wordmark()}</h1>
    <div class="h-top">${purseChip(stars)}<button class="ib" data-do="settings" aria-label="Settings">${icon('gear')}</button></div>
    <nav class="h-side" aria-label="Your vehicles">${(['car', 'plane', 'paper'] as Kind[]).map(k => { const l = vehiclesFor(k); return `<button class="h-row" data-do="${k}">${icon(k)}<span>${FLEET[k]}</span><em aria-label="${l.filter(owns).length} of ${l.length}">${l.filter(owns).length}/${l.length}</em></button>`; }).join('')}</nav>
    ${goal ? `<button class="h-goal${ready ? ' ready' : ''}" data-do="goal"><span class="h-pic"></span><span class="h-what"><small>${ready ? 'Ready to unlock' : 'Next unlock'}</small><b>${goal.name}</b><i class="h-bar" style="--v:${Math.min(1, stars / goal.price).toFixed(3)}"></i></span><span class="h-cost">${Math.min(stars, goal.price)}/${goal.price}${icon('star')}</span></button>` : ''}
    <div class="h-mine"><b>${p.mine.name}</b><button class="btn alt" data-do="change">${icon(r.kind)}Change</button></div>
    <div class="h-go"><button class="h-race" data-do="map"><span class="h-what"><b>${r.title}</b><small>${HOUSES[r.house].name}</small></span><span class="h-cups" role="img" aria-label="${c.cups} of ${c.of} cups">${cupRow(c.list)}</span></button>
      <button class="btn alt" data-do="houses" aria-label="Houses">${icon('home')}<span>Houses</span></button><button class="btn go" data-do="play" data-first>${icon('play')}<span>Play</span></button></div></main>`);
  if (goal) root.querySelector('.h-pic')!.append(thumb(goal));
  onDo(root, w => { if (w === 'goal') h.goal(goal!); else if (w === 'car' || w === 'plane' || w === 'paper') h.fleet(w); else h[w as 'play'](); });
}
