import './saves.css';
import * as audio from '../audio';
import { cloud, onCloud, useCode } from '../cloud';
import { CODE } from '../net/talk';
import { showCode } from '../net/save';
import { store } from '../store';
import { copy, onDo, overlay } from './dom';
import { icon } from './icons';

/** There is a code that the player has not seen yet: the way to it gets a dot. */
export const codeNews = () => cloud.here && !!cloud.code && store.get('code-seen') !== cloud.code;
const WRONG = { odd: `A save code has ${CODE * 2} letters, like KXQTV-BCDFG.`, own: 'That is the code you already have here.', none: 'There is no save with that code. Check the letters.', off: 'No connection right now. Nothing has changed; try again in a moment.' };

/** The player's save code, and the way to go on with another. Lies over the settings, and removes itself when closed. */
export function savesSheet(closed: () => void) {
  const e = overlay('options saves', `<div class="op-box"><h2 class="word">Save code</h2>
    <p class="s-what"></p><div class="s-mine"><output></output><button class="btn alt small" data-do="copy"><span aria-live="polite">Copy</span></button></div>
    <div class="s-other"><label for="s-code">Have a code already?</label><div><input type="text" id="s-code" maxlength="${CODE * 2 + 3}" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="10 letters"><button class="btn alt" data-do="use">Use it</button></div><p class="s-say" role="alert" hidden></p></div>
    <button class="btn" data-do="close" data-back data-first>${icon('back')}Back</button></div>`), q = <T extends HTMLElement>(x: string) => e.querySelector<T>(x)!;
  e.setAttribute('role', 'dialog'); e.setAttribute('aria-modal', 'true'); e.setAttribute('aria-label', 'Save code');
  const input = q<HTMLInputElement>('#s-code'), use = q<HTMLButtonElement>('[data-do=use]'), words = q('.s-say'), say = (s?: string) => { words.hidden = !s; words.textContent = s ?? ''; }; let sure = '';
  const draw = () => {
    const { code } = cloud; q('.s-mine').hidden = !code; if (code) { q('output').textContent = showCode(code); store.set('code-seen', code); for (const x of document.querySelectorAll('button.dot')) { x.classList.remove('dot'); if (x.ariaLabel) x.ariaLabel = 'Settings'; } }
    q('.s-what').textContent = !code ? 'You get a code after your first race. It brings your stars, cups and vehicles back on any device.' : cloud.kept ? 'Your progress is saved online. Keep this code: it brings everything back on another device, or if this browser forgets.' : 'Your newest progress is on this device and goes online as soon as it can. Keep this code to bring it back anywhere.';
  };
  draw(); const off = onCloud(draw), calmly = () => { sure = ''; use.textContent = 'Use it'; }; input.addEventListener('input', () => { say(); calmly(); });
  const go = async () => {
    const text = input.value; if (use.disabled) return; if (cloud.any && text.replace(/[^a-z]/gi, '').length === CODE * 2 && sure !== text) { sure = text; use.textContent = 'Yes, switch'; say(cloud.code ? `This device switches to the progress of that code. What you have now stays under ${showCode(cloud.code)}.` : 'The progress on this device is replaced by the progress of that code.'); return; }
    use.disabled = true; say(); const r = await useCode(text); if (r === 'ok') { location.reload(); return; } use.disabled = false; calmly(); say(WRONG[r]); audio.play.nobody();
  };
  input.addEventListener('keydown', k => { if (k.key === 'Enter') { k.preventDefault(); void go(); } });
  onDo(e, (w, b) => {
    if (w === 'close') { audio.play.close(); off(); e.remove(); closed(); } else if (w === 'use') { audio.play.click(); void go(); }
    else if (w === 'copy') { audio.play.click(); void copy(showCode(cloud.code!)).then(ok => { const s = b.querySelector('span')!; s.textContent = ok ? 'Copied' : 'Copy it by hand'; setTimeout(() => { s.textContent = 'Copy'; }, 2000); }); }
  });
  q('[data-first]').focus({ preventScroll: true });
}
