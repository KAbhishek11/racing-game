import './opening.css';
import { play, unlock } from '../audio';
import { touch } from '../input';
import { settle } from '../nav';
import { calm } from './dom';

/** What the opening needs to know. The page of the game lies ready underneath it. */
interface Needs {
  /** Ends when the living picture is there, or will not come. */ there: Promise<unknown>;
  /** Moves the lens in it, if it is there. */ lens: (step: 'hold' | 'come' | 'home') => void; gone: () => void;
}
/** Parts of the way, in ms: the page underneath may move in, the name has landed on it, and before that the name has dropped into the middle (o-drop). */
const PAGE = 230, LAND = 620, DROP = 590, /** A slow room does not keep anyone from going on. */ PATIENCE = 2500;
/** Keys that belong to the computer rather than to the game. */
const NOT_OURS = /^(Control|Alt|Meta|OS|Fn|F\d+|Audio.*|Media.*|Brightness.*|PrintScreen)$/;

/** Where a thing lies on the page once nothing moves any more. */
function spot(e: HTMLElement) { let x = 0, y = 0; for (let o: HTMLElement | null = e; o; o = o.offsetParent as HTMLElement | null) { x += o.offsetLeft; y += o.offsetTop; } return { x, y, w: e.offsetWidth }; }

/** The way into the game, once per visit: `e` is the page that showed the loading. It lies over the first page until something is pressed, and hands its name over to it. */
export function opening(e: HTMLElement, p: Needs) {
  const still = calm(), body = document.body, logo = e.querySelector<HTMLElement>('.wordmark')!, name = document.querySelector<HTMLElement>('.title h1')!, off = new AbortController(), { signal } = off;
  const go = document.createElement('button'); go.className = 'o-go'; go.dataset.first = go.dataset.back = ''; go.innerHTML = `<span class="btn alt">${touch ? 'Tap to start' : 'Press any key'}</span>`;
  e.dataset.layer = ''; e.append(go); body.dataset.opening = ''; name.style.visibility = 'hidden';
  let step: 'load' | 'hold' | 'open' | 'go' = 'load', drawn = 0, came = 0, pads = -1;

  // The photograph of the room comes up behind the name as soon as it is here.
  const photo = document.querySelector<HTMLImageElement>('.backdrop img'); void photo?.decode().then(() => { e.dataset.photo = ''; }, () => {});
  const wait = setTimeout(() => { e.dataset.ask = ''; }, PATIENCE);
  void p.there.then(() => { if (step === 'load') { step = 'hold'; came = performance.now(); p.lens('hold'); } });
  /** The room is drawn: the lens comes in and the name drops into place. */
  const open = () => { step = 'open'; clearTimeout(wait); p.lens('come'); e.dataset.step = 'open'; if (!still) setTimeout(() => { if (step === 'open') play.thud(); }, DROP); };

  function press() {
    if (step === 'go') return; step = 'go'; clearTimeout(wait); /* a browser allows sound from the first press on */ unlock(); play.start(); p.lens('home');
    if (still) { done(); return; }
    // From where the name is seen now, wherever that is, to its place on the page underneath.
    const now = logo.getBoundingClientRect(), own = spot(logo), to = spot(name.querySelector<HTMLElement>('.wordmark')!), at = (x: number, y: number, w: number) => `translate(${x - own.x}px, ${y - own.y}px) scale(${w / own.w})`;
    e.dataset.step = 'go'; logo.style.transformOrigin = '0 0'; go.firstElementChild!.classList.add('down');
    logo.animate([{ transform: at(now.x, now.y, now.width), easing: 'cubic-bezier(.45, .05, .2, 1)' }, { transform: at(to.x, to.y, to.w * 1.03), offset: .84, easing: 'ease-out' }, { transform: at(to.x, to.y, to.w) }], { duration: LAND, fill: 'both' });
    setTimeout(() => { delete body.dataset.opening; }, PAGE); setTimeout(() => play.thud(), LAND * .84); setTimeout(done, LAND);
  }
  function done() { delete body.dataset.opening; name.style.visibility = ''; name.getAnimations({ subtree: true }).forEach(a => a.finish()); e.remove(); off.abort(); p.gone(); settle(); }

  // Anything goes on, and nothing gets through to the page underneath until it has.
  for (const n of ['keydown', 'keyup'] as const) addEventListener(n, k => { if (k.metaKey || k.ctrlKey || k.altKey || NOT_OURS.test(k.key)) return; k.preventDefault(); k.stopImmediatePropagation(); if (n === 'keydown' && !k.repeat) press(); }, { signal, capture: true });
  e.addEventListener('pointerup', press, { signal }); go.addEventListener('click', press, { signal });

  return {
    /** Every frame. True when this one need not be drawn: a lens that hardly moves looks the same at half the pace. */
    tick(ms: number) {
      // Some computers list pads with a button held down for ever, so only a new press counts.
      const n = (navigator.getGamepads?.() ?? []).reduce((a, g) => a + (g?.buttons.filter(b => b.pressed).length ?? 0), 0); if (pads >= 0 && n > pads) press(); pads = n;
      // The first frames of a room take long, as the graphics card gets it ready. What moves waits until they flow.
      if (step === 'hold') { drawn = ms < 60 ? drawn + 1 : 0; if (drawn > 2 || performance.now() - came > 1500) { open(); came = performance.now(); } }
      else return step === 'open' && ms < 28 && performance.now() - came > 3200;
      return false;
    },
  };
}
