import './title.css';
import { HOUSES, RACES, VAN } from '../races';
import { freshHouses, houseCups, openHouses, secret } from '../progress';
import * as audio from '../audio';
import { canBuy, nextGoal, owns, purse } from '../purse';
import { KINDS, type Kind, type Spec, vehiclesFor } from '../specs';
import { thumb } from '../thumb';
import { cupRow } from './cup';
import { mount, onDo } from './dom';
import { icon } from './icons';
import { codeNews } from './saves';
import { purseChip, STAR } from './purse';

/** The logo, a toy built and lit by tools/logo/make.py. */
export const wordmark = () => `<img class="wordmark" src="${import.meta.env.BASE_URL}logo.webp" width="1100" height="601" alt="House Rush" draggable="false">`;

/** Nothing but the picture, for tools/cover.mjs. */
export const bare = () => mount('<main class="screen"></main>');
export const FLEET: Record<Kind, string> = { car: 'Cars', bike: 'Bikes', plane: 'Planes', copter: 'Helicopters', paper: 'Paper planes' };
interface Does { play: () => void; map: () => void; houses: () => void; friends: () => void; settings: () => void; change: () => void; fleet: (k: Kind) => void; goal: (s: Spec) => void }
/** How many of a kind are owned, in words: a row of bars looks like something filling up. */
const owned = (k: Kind) => { const l = vehiclesFor(k), n = l.filter(owns).length; return `<small>${n < l.length ? `<b>${n}</b> of ${l.length}` : `<b>All ${n}</b>`}<span> unlocked</span></small>`; };
/** Heights of public/map/toy_<house>.webp at 400 wide: the houses of tools/blender/houses.py, rendered at 640 with 64 samples, cropped and made smaller; then the van and the hoops. */
const TOY = [361, 417, 354, 314, 389];
/** Home. The player's own vehicle stands in the middle of the room it races in next (hero.ts), and everything else goes round it. `race` is the one Play starts, `mine` the vehicle for it, and `fleet` the vehicle picked last of every kind.
 * The pieces click into place in the order of --n (title.css), Play last; while `body[data-opening]` is there they wait, and start when it goes. */
export function title(p: { race: number; mine: Spec; fleet: (k: Kind) => Spec }, h: Does) {
  const r = RACES[p.race], c = houseCups(r.house), stars = purse(), goal = nextGoal(r.kind) ?? nextGoal(), ready = !!goal && canBuy(goal), more = openHouses().some(x => x >= VAN);
  const root = mount(`<main class="screen title" data-layer>
    <h1 class="h-in">${wordmark()}</h1>
    <div class="h-top h-in" style="--n:1"><button class="btn alt small h-friends" data-do="friends">${icon('friends')}<span>Play with friends</span></button>${purseChip(stars)}<button class="ib${codeNews() ? ' dot' : ''}" data-do="settings" aria-label="Settings${codeNews() ? '. Your save code is ready' : ''}">${icon('gear')}</button></div>
    <nav class="h-side" aria-label="Your vehicles">${KINDS.map((k, i) => `<button class="key h-row h-in" style="--n:${i + 1}" data-do="${k}" data-kind="${k}"${k === r.kind ? ' aria-current="true"' : ''}><span class="h-tile"></span><span class="h-name">${FLEET[k]}${owned(k)}</span></button>`).join('')}</nav>
    ${goal ? `<button class="key h-goal h-in${ready ? ' ready' : ''}" style="--n:6" data-do="goal" data-kind="${goal.kind}"><span class="h-pic"></span><span class="h-what"><small>${ready ? 'Ready to unlock' : 'Next unlock'}</small><b>${goal.name}</b>${ready ? '' : `<i class="h-bar" style="--v:${(stars / goal.price).toFixed(3)}"></i>`}</span><span class="h-price">${STAR}${goal.price}</span></button>` : ''}
    <div class="h-mine h-in" style="--n:7"><b>${p.mine.name}</b><button class="btn h-change" data-do="change" data-kind="${r.kind}">Change</button></div>
    <div class="h-go"><button class="key h-race h-in" style="--n:7" data-do="map"><span class="h-what"><b>${r.title}</b><small>${HOUSES[r.house].name}</small></span><span class="h-cups" role="img" aria-label="${c.cups} of ${c.of} cups">${cupRow(c.list)}</span></button>
      <button class="key h-houses h-in${freshHouses().length ? ' news' : ''}" style="--n:8" data-do="houses"><img src="${import.meta.env.BASE_URL}map/toy_${r.house}.webp" width="400" height="${TOY[r.house]}" alt="" draggable="false"><span>${more && !secret() ? 'Places' : 'Houses'}</span></button><button class="btn go h-in" style="--n:10" data-do="play" data-first><i class="h-light"></i>${icon('play')}<span>Play</span></button></div></main>`);
  root.querySelectorAll('.h-tile').forEach((e, i) => e.append(thumb(p.fleet(KINDS[i])).cloneNode()));
  const toy = root.querySelector<HTMLImageElement>('.h-houses img')!; toy.onerror = () => { toy.onerror = null; toy.src = toy.src.replace(/toy_\d/, 'toy_2'); toy.height = TOY[2]; };
  if (goal) root.querySelector('.h-pic')!.append(thumb(goal));
  if (secret()) setTimeout(() => { if (root.isConnected) audio.play.far(); }, 1400); // something rings outside
  onDo(root, w => { if (w === 'goal') h.goal(goal!); else if (KINDS.includes(w as Kind)) h.fleet(w as Kind); else h[w as 'play'](); });
}
