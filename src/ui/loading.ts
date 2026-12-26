import './loading.css';
import { HOUSES, RaceInfo } from '../races';
import type { Kind } from '../specs';
import { play } from '../audio';
import { calm, mount, ui } from './dom';
import { icon } from './icons';
import { glyph } from './keys';
import { wordmark } from './title';

const TIPS: Record<Kind, (() => string)[]> = {
  car: [() => `Hold ${glyph('drift')} through a bend, then let go for a boost.`, () => `Drive close behind another car. It pulls you along and fills your boost.`, () => `Save your boost for a straight, then hold ${glyph('boost')}.`],
  plane: [() => `Every ring you fly through fills your boost.`, () => `Hold ${glyph('drift')} to turn tighter. It fills your boost too.`, () => `Save your boost for a straight, then hold ${glyph('boost')}.`],
  paper: [() => `Dive to go faster. Climbing slows you down.`, () => `Warm air lifts you up and fills your boost.`, () => `Press ${glyph('boost')} for a gust of wind from behind.`],
};
const RACE: Record<Kind, string> = { car: 'Car race', plane: 'Plane race', paper: 'Paper plane race' };
let told = 0;
const bar = '<div class="l-bar" role="progressbar" aria-label="Loading" aria-valuemin="0" aria-valuemax="100"><i></i></div>';

/** While a race loads: its name over its photograph, which main.ts lays behind. */
function page(r: RaceInfo) {
  const tips = TIPS[r.kind];
  mount(`<div class="load for"><h1 class="word">${r.title}</h1><p class="l-sub">${icon(r.kind)}<span>${r.then ? `${RACE[r.kind].replace(' race', '')} and ${RACE[r.then].toLowerCase()}` : RACE[r.kind]}, ${HOUSES[r.house].name}</span></p><p class="l-tip">${tips[told++ % tips.length]()}</p>${bar}</div>`);
}
/** Before the game itself is there: its name and how far along it is. */
const cover = () => mount(`<div class="load boot">${wordmark()}${bar}</div>`);

/** Called again and again as loading goes on; `race` is left out while the game itself loads. */
export function loading(f: number, race?: RaceInfo) {
  let e = ui().querySelector<HTMLElement>(race ? '.load.for' : '.load'); if (!e) { race ? page(race) : cover(); e = ui().querySelector<HTMLElement>('.load')!; }
  const at = Math.min(1, Math.max(0, f)), b = e.querySelector<HTMLElement>('.l-bar')!; b.style.setProperty('--f', at.toFixed(3)); b.setAttribute('aria-valuenow', String(Math.round(at * 100)));
}

// ---------------------------------------------------------------- from one screen to the next
const IN = 130, OUT = 260;
interface Fade { todo?: () => void; /** The old screen is out of sight. */ shut: boolean; run: () => void; open: () => void }
let fade: Fade | undefined, /** Someone who came straight to a screen wants to see it, not the way there. */ straight = /[?&](race|screen)=/.test(location.search);

/** Goes from one screen to the next through a short moment of dark. `swap` builds the new screen; it runs once, when the old one is out of sight. */
export function cut(swap: () => void) {
  const now = straight || calm() || document.hidden; straight = false;
  if (fade) { // still busy with the last one: finish that at once
    const w = fade; w.run(); if (now || w.shut) { swap(); w.open(); } else w.todo = swap; return;
  }
  if (now) { swap(); return; }
  const layer = document.createElement('div'); layer.className = 'cut'; layer.setAttribute('aria-hidden', 'true'); document.body.append(layer);
  const move = (a: number, b: number, duration: number) => layer.animate([{ opacity: a }, { opacity: b }], { duration, fill: 'both', easing: 'ease-out' });
  const gone = () => { layer.remove(); document.removeEventListener('visibilitychange', hide); };
  const w: Fade = fade = {
    todo: swap, shut: false,
    run() { const f = w.todo; w.todo = undefined; f?.(); },
    /** Lets go once the new screen has really been drawn: the first frame of a race can take a while. */
    open() {
      const mine = ++turn; let left = false; const leave = () => { if (left || mine !== turn) return; left = true; if (fade === w) fade = undefined; move(1, 0, OUT); setTimeout(gone, OUT); };
      requestAnimationFrame(() => requestAnimationFrame(leave)); setTimeout(leave, 900);
    },
  };
  let turn = 0; const cover = () => { if (w.shut) return; w.shut = true; layer.style.pointerEvents = 'none'; try { w.run(); } finally { w.open(); } };
  // Nothing moves and timers crawl in a tab nobody sees.
  const hide = () => { if (!document.hidden) return; try { w.shut = true; w.run(); } finally { turn++; if (fade === w) fade = undefined; gone(); } }; document.addEventListener('visibilitychange', hide);
  play.page(); move(0, 1, IN).onfinish = cover; setTimeout(cover, IN + 90);
}
