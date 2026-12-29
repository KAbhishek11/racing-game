import './pause.css';
import * as audio from '../audio';
import { best, cupFor } from '../progress';
import type { RaceInfo } from '../races';
import type { Kind } from '../specs';
import { calm, clock, onDo, ordinal, overlay } from './dom';
import { cupIcon, cupName } from './cup';
import { type Icon, icon } from './icons';
import { controlsCard, glyph } from './keys';
import { settingsSheet } from './options';

/** Seconds of racing after which leaving is worth a question. */
const WORTH = 10;
const row = (what: string, i: Icon, text: string, ask = false) => `<li${ask ? ` data-ask="${what}"` : ''}><button class="key row" data-do="${what}">${icon(i)}<span>${text}</span></button></li>`;
const word = (t: string) => `<h2 class="word">${t}</h2>`;

/** Shown over a stopped race. main.ts removes the returned element when the race goes on. */
export function paused(p: { race: RaceInfo; kind?: Kind; /** How far it has come, in the words that fit this race: ['Lap', '2 of 3']. */ far: [what: string, much: string]; place: number; time: number }, h: { resume: () => void; restart: () => void; quit: () => void }) {
  const won = cupFor(p.place), record = best(p.race);
  const e = overlay('pause', `<div class="side"><div class="main">${word('Paused')}
      <button class="btn" data-do="resume" data-first data-back>${icon('play')}Resume${glyph('pause')}</button>
      <ul>${row('restart', 'restart', 'Restart race', true)}${row('controls', p.kind ?? p.race.kind, 'Controls')}${row('settings', 'gear', 'Settings')}${row('quit', 'map', 'Quit to map', true)}</ul></div>
      <div class="how" hidden>${word('Controls')}<button class="btn" data-do="list">${icon('back')}Back</button></div></div>
    <div class="stand glass"><b class="at">${p.place}<i>${ordinal(p.place).toLowerCase()}</i></b><div><h3>${p.race.title}</h3>
      <dl><div><dt>${p.far[0]}</dt><dd>${p.far[1]}</dd></div><div><dt>Time</dt><dd>${clock(p.time)}</dd></div><div><dt>Best</dt><dd>${record ? clock(record) : 'None yet'}</dd></div></dl></div>
      <p>${cupIcon(won)}<span>${won ? `${cupName(won)} <br>if you finish like this` : 'The top 3 win <br>a cup and stars'}</span></p></div>
    <div class="board glass" hidden>${controlsCard(p.kind ?? p.race.kind)}</div>`);
  e.setAttribute('role', 'dialog'); e.setAttribute('aria-modal', 'true'); e.setAttribute('aria-label', 'Paused');
  const $ = (q: string) => e.querySelector<HTMLElement>(q)!;
  let state: 'menu' | 'count' | 'gone' = 'menu', timer = 0;

  /** Esc, Start and B press whichever button leads one step back. */
  const lead = (to: HTMLElement) => { for (const k of ['back', 'first']) { e.querySelector(`[data-${k}]`)?.removeAttribute(`data-${k}`); to.setAttribute(`data-${k}`, ''); } };
  const focus = (b: HTMLElement) => b.focus({ preventScroll: true });
  const unask = () => { const li = e.querySelector<HTMLElement>('li.ask'); if (!li) return; li.classList.remove('ask'); li.querySelector('.sure')!.remove(); const b = li.querySelector<HTMLElement>('.row')!; b.hidden = false; lead($('[data-do="resume"]')); return b; };
  const ask = (what: string) => {
    unask(); const li = $(`[data-ask="${what}"]`), box = document.createElement('div'); box.className = 'sure'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Lose this race?');
    box.innerHTML = `<span>Lose this race?</span><button class="key yes" data-do="yes-${what}">Yes</button><button class="key" data-do="no">No</button>`;
    li.classList.add('ask'); li.firstElementChild!.toggleAttribute('hidden', true); li.append(box); const no = box.lastElementChild as HTMLElement; lead(no); focus(no);
  };
  const show = (how: boolean) => { unask(); $('.main').hidden = $('.stand').hidden = how; $('.how').hidden = $('.board').hidden = !how; e.classList.toggle('reading', how); const b = $(how ? '[data-do="list"]' : '[data-do="resume"]'); lead(b); focus(how ? b : $('[data-do="controls"]')); };
  const leave = (f: () => void) => { state = 'gone'; stop(); f(); };

  // ---- 3, 2, 1
  const go = () => { if (state === 'gone') return; state = 'gone'; stop(); (document.activeElement as HTMLElement | null)?.blur(); audio.play.tick(0); if (e.isConnected) h.resume(); };
  // One tick late, so that the key which skips the count is not also read as a key of the race: Esc would pause it again.
  const skip = (k: KeyboardEvent) => { if (!k.repeat && state === 'count') { clearTimeout(timer); timer = window.setTimeout(go); } };
  // Nobody is watching: wait for them with the whole pause screen.
  const hide = () => { if (document.hidden && state === 'count') { leave(() => {}); audio.suspend(true); e.remove(); const again: HTMLElement = paused(p, { ...h, resume: () => { again.remove(); h.resume(); } }); } };
  const stop = () => { clearTimeout(timer); removeEventListener('keydown', skip, true); document.removeEventListener('visibilitychange', hide); };
  function count() {
    if (p.time <= 0) { go(); return; } // the race's own countdown is still to come
    // The race is in sight at once; the drawer is still sliding shut behind the first number.
    const shut = document.createElement('div'); shut.className = 'shut'; shut.inert = true; if (!calm()) { shut.append(...e.childNodes); setTimeout(() => shut.remove(), 200); }
    state = 'count'; e.className = 'pause counting'; e.innerHTML = '<button data-do="now" data-back data-first aria-label="Go now"></button><b class="digit" aria-hidden="true"></b>'; if (shut.firstChild) e.append(shut); focus(e.firstElementChild as HTMLElement);
    addEventListener('keydown', skip, true); document.addEventListener('visibilitychange', hide); let n = 3; const digit = $('.digit');
    const beat = () => { if (!e.isConnected) { stop(); return; } if (!n) { go(); return; } digit.replaceWith(digit); digit.textContent = String(n); audio.play.tick(n--); timer = window.setTimeout(beat, 400); }; beat();
  }
  onDo(e, w => {
    if (state === 'gone') return; if (state === 'count') { clearTimeout(timer); go(); return; }
    if (w === 'resume') { count(); return; } if (w.startsWith('yes-')) { audio.play.menuBack(); leave(h[w.slice(4) as 'quit']); return; }
    if ((w === 'restart' || w === 'quit') && p.time <= WORTH) { audio.play.menuBack(); leave(h[w]); return; }
    audio.play.click();
    if (w === 'no') focus(unask()!); else if (w === 'restart' || w === 'quit') ask(w); else if (w === 'settings') { unask(); settingsSheet(); } else show(w === 'controls');
  });
  if (!calm()) e.classList.add('enter'); return e;
}
