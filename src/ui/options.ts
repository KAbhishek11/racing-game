import './options.css';
import * as audio from '../audio';
import { cloud } from '../cloud';
import { type Settings, change, settings } from '../settings';
import { store } from '../store';
import { calm, onDo, overlay } from './dom';
import { type Icon, icon } from './icons';
import { glyph } from './keys';
import { codeNews, savesSheet } from './saves';

type Volume = 'music' | 'effects'; type Switch = 'sound' | 'shake' | 'hints' | 'full';
const fader = (what: Volume, i: Icon, text: string) => `<label class="fader">${icon(i)}<span>${text}</span><output></output><input type="range" min="0" max="100" step="5" data-vol="${what}"></label>`;
const flip = (what: Switch, text: string, more = '') => `<button class="flip" role="switch" data-do="${what}"><span>${text}${more}</span><i aria-hidden="true"><b></b></i></button>`;
// On a phone the game sits in a turned frame (index.html), and it is the page around it that fills the screen.
const page = window.frameElement?.id === 'sideways' ? parent.document : document, whole = () => !!page.fullscreenElement;
const fill = async () => { await page.documentElement.requestFullscreen(); await (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.('landscape'); };

/** Takes the drawer off the page at once, and leaves a picture of it that slides away. */
function shut(e: HTMLElement) {
  if (!calm()) { const seen = e.cloneNode(true) as HTMLElement; delete seen.dataset.layer; seen.inert = true; seen.classList.remove('enter'); seen.classList.add('shut'); e.after(seen); setTimeout(() => seen.remove(), 190); }
  e.remove();
}
/** Settings, over whatever screen is up. It saves as it goes and removes itself when closed. */
export function settingsSheet(closed?: () => void) {
  const from = document.activeElement as HTMLElement | null;
  const e = overlay('options', `<div class="op-box"><h2 class="word">Settings</h2>
    <div class="desk">${flip('sound', 'Sound', glyph('mute'))}${fader('music', 'music', 'Music')}${fader('effects', 'sound', 'Effects')}${flip('shake', 'Shake and speed blur')}${page.fullscreenEnabled ? flip('full', 'Full screen') : ''}${flip('hints', 'Driving hints')}<div class="op-more"><button class="btn alt small again" data-do="again">${icon('restart')}<span aria-live="polite">Show hints again</span></button>${cloud.here ? `<button class="btn alt small${codeNews() ? ' dot' : ''}" data-do="code">${icon('key')}Save code</button>` : ''}</div></div>
    <button class="btn" data-do="close" data-back data-first>Done</button>
    <p class="thanks">Music: Kevin MacLeod, incompetech.com. <a href="${import.meta.env.BASE_URL}sounds/CREDITS.md" target="_blank" rel="noopener" tabindex="0">Songs</a>, licensed under <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener" tabindex="0">CC BY 4.0</a>, cut to loop.</p></div>`);
  e.setAttribute('role', 'dialog'); e.setAttribute('aria-modal', 'true'); e.setAttribute('aria-label', 'Settings'); if (!calm()) e.classList.add('enter');
  const faders = [...e.querySelectorAll<HTMLInputElement>('[data-vol]')];
  const refresh = () => {
    const on: Record<Switch, boolean> = { sound: !audio.isMuted(), shake: settings.shake, hints: settings.hints, full: whole() };
    e.querySelectorAll<HTMLElement>('.flip').forEach(b => b.setAttribute('aria-checked', String(on[b.dataset.do as Switch]))); e.classList.toggle('silent', !on.sound);
    for (const f of faders) { const v = Math.round(settings[f.dataset.vol as Volume] * 100); f.value = String(v); f.style.setProperty('--v', String(v / 100)); f.parentElement!.querySelector('output')!.textContent = String(v); }
  };
  refresh();
  let heard = 0;
  faders.forEach(f => {
    f.addEventListener('input', () => {
      const what = f.dataset.vol as Volume; change({ [what]: +f.value / 100 } as Partial<Settings>); if (audio.isMuted() && +f.value) audio.toggleMute(); refresh();
      if (what === 'effects' && performance.now() - heard > 130) { heard = performance.now(); audio.play.gate(); }
    });
    // nav.ts takes single presses of the arrow keys; a key held down keeps the fader moving.
    f.addEventListener('keydown', k => { const d = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 }[k.code]; if (!d || !k.repeat) return; f.value = String(+f.value + d * 5); f.dispatchEvent(new Event('input', { bubbles: true })); });
  });
  // The M key and the browser's own way out of full screen change things behind the sheet's back.
  const late = () => { if (e.isConnected) requestAnimationFrame(refresh); else stop(); }, stop = () => { removeEventListener('keydown', late); page.removeEventListener('fullscreenchange', late); clearTimeout(timer); }; let timer = 0;
  addEventListener('keydown', late); page.addEventListener('fullscreenchange', late);
  onDo(e, (w, b) => {
    if (w === 'close') { audio.play.close(); stop(); shut(e); closed?.(); if (from?.isConnected && from !== document.body) from.focus({ preventScroll: true }); return; }
    if (w === 'code') { audio.play.click(); savesSheet(() => b.focus({ preventScroll: true })); return; }
    if (w === 'again') audio.play.click(); else if (w !== 'sound') audio.play.toggle(b.getAttribute('aria-checked') !== 'true');
    if (w === 'sound') { audio.toggleMute(); audio.play.toggle(!audio.isMuted()); } else if (w === 'shake') change({ shake: !settings.shake }); else if (w === 'hints') change({ hints: !settings.hints });
    else if (w === 'full') void (whole() ? page.exitFullscreen() : fill()).catch(() => {});
    else if (w === 'again') { store.set('coach', '{}'); change({ hints: true }); const t = b.querySelector('span')!; t.textContent = 'Hints are back'; clearTimeout(timer); timer = window.setTimeout(() => { t.textContent = 'Show hints again'; }, 2200); }
    refresh();
  });
  e.querySelector<HTMLElement>('[data-first]')!.focus({ preventScroll: true }); return e;
}
