import './wipe.css';
import { play } from '../audio';
import type { Kind, Spec } from '../specs';
import { thumb } from '../thumb';
import { calm } from './dom';

// ---------------------------------------------------------------- from one screen to the next
/** Which way the new screen lies: further in, back out, or off to a race. */
export type Way = 'on' | 'back' | 'race';
/** Milliseconds. The front panel shuts out the old screen after IN, or after a whole RIDE; the back one follows it LAG behind and then settles. Both take OUT to leave, or OFF to uncover a race. */
const IN = 150, SETTLE = 260, RIDE = 430, ROLL = 1800, LAG = 34, OUT = 230, OFF = 300;
/** One panel is as wide as the screen, its own slant and a little to spare; wipe.css has the same number. The toy that pulls it is TOY wide. */
const WIDE = '112vw + 15vh', TOY = 'min(44vw + 100px, 72vh, 540px)', /** How steep its road is: the same 8 degrees. */ FALL = .1405;
interface Wipe { todo?: () => void; /** The old screen is out of sight. */ shut: boolean; run: () => void; open: () => void }
let wipe: Wipe | undefined, /** Someone who came straight to a screen wants to see it, not the way there. */ straight = /[?&](race|screen)=/.test(location.search);

/** How each kind of toy moves on its way across: wheels hop, a helicopter hangs its nose, wings lean into it. */
const hop = (...at: [number, number][]) => at.map(([up, turn]) => ({ transform: `translateY(${-up}%) rotate(${turn}deg)` })), bank = (...at: [number, number][]) => at.map(([roll, turn]) => ({ transform: `perspective(700px) rotateX(${roll}deg) rotate(${turn}deg)` }));
const GAIT: Record<Kind, Keyframe[]> = { car: hop([0, 0], [5, 2.5], [0, -1], [3, 1.5], [0, 0]), bike: hop([0, 2], [8, 7], [0, -1], [5, 4], [0, 0]), copter: hop([0, -4], [4, -11], [0, -15]), plane: bank([42, 9], [-8, -1], [-34, -7]), paper: bank([48, 12], [-6, 3], [-30, -8]) };
/** The way of everything in a race wipe: in quickly, a touch slower in the middle where the toy can be seen, and off. `side` -1 holds a thing still inside a panel that moves; `on` is how much further it goes at the end. The road falls towards the left, as the noses in the pictures do. */
const ride = (side = 1, fall = 0, on = '0px'): Keyframe[] => {
  const at = (k: number, plus = '0px') => { const x = `((${WIDE} + ${TOY}) * ${k * side} - ${plus})`; return `calc(${x}) calc(${x} * ${-fall})`; };
  return [{ translate: at(1), offset: 0, easing: 'cubic-bezier(.25, .5, .6, .9)' }, { translate: at(.5), offset: .5, easing: 'cubic-bezier(.4, .15, .8, .6)' }, { translate: at(0, on), offset: 1 }];
};

/** Goes from one screen to the next: slanted panels of toy plastic slide across, and off again on the far side. Off to a race, the player's own toy pulls them. `swap` builds the new screen; it runs once, when the old one is out of sight. */
export function cut(swap: () => void, way: Way = 'on', toy?: Spec) {
  const now = straight || calm() || document.hidden; straight = false;
  if (wipe) { // still busy with the last one: finish that at once
    const w = wipe; w.run(); if (now || w.shut) { swap(); w.open(); } else w.todo = swap; return;
  }
  if (now) { swap(); return; }
  const add = (cls: string, to: HTMLElement) => { const e = document.createElement('i'); e.className = cls; to.append(e); return e; };
  const layer = document.createElement('div'); layer.className = 'cut'; layer.dataset.way = way; layer.setAttribute('aria-hidden', 'true'); const front = add('c-front', layer), back = add('c-back', layer), side = way === 'back' ? -1 : 1;
  // Nobody presses anything on a screen that is going, not with keys or a gamepad either: those click too.
  const deaf = (e: Event) => { if (w.shut) return; e.stopPropagation(); e.preventDefault(); }; addEventListener('click', deaf, true);
  const gone = () => { layer.remove(); document.removeEventListener('visibilitychange', hide); removeEventListener('click', deaf, true); };
  let turn = 0; const w: Wipe = wipe = {
    todo: swap, shut: false,
    run() { const f = w.todo; w.todo = undefined; f?.(); },
    /** Lets go once the new screen has really been drawn: the first frame of a race can take a while. */
    open() {
      const mine = ++turn, out = way === 'race' ? OFF : OUT; let left = false;
      const leave = () => {
        if (left || mine !== turn) return; left = true; if (wipe === w) wipe = undefined; layer.style.pointerEvents = 'none';
        [back, front].forEach((e, i) => e.animate([{ translate: getComputedStyle(e).translate }, { translate: `calc((${WIDE}) * ${-side})` }], { duration: out, delay: i * LAG, fill: 'both', easing: 'cubic-bezier(.3, .2, .6, .95)' })); setTimeout(gone, out + LAG + 40);
      };
      requestAnimationFrame(() => requestAnimationFrame(leave)); setTimeout(leave, 900);
    },
  };
  const cover = () => { if (w.shut) return; w.shut = true; try { w.run(); } finally { w.open(); } };
  // Nothing moves and timers crawl in a tab nobody sees.
  const hide = () => { if (!document.hidden) return; try { w.shut = true; w.run(); } finally { turn++; if (wipe === w) wipe = undefined; gone(); } }; document.addEventListener('visibilitychange', hide);
  play.whoosh(way); let last: Animation, takes: number;
  if (way === 'race') {
    const track = add('c-track', back); layer.style.setProperty('--toy', TOY); front.animate(ride(), { duration: RIDE, fill: 'both' });
    // Building a race stops the page for half a second: the ground keeps rolling by all the same, because this is under way before that.
    const all = RIDE + ROLL, roll = [...ride(-1).map(k => ({ ...k, offset: Number(k.offset) * RIDE / all })), { translate: `80vw ${-80 * FALL}vw`, offset: 1 }]; Object.assign(roll[2], { easing: 'cubic-bezier(.2, .6, .5, 1)' });
    track.animate(roll, { duration: all, delay: LAG, fill: 'both' }); last = back.animate(ride(), { duration: RIDE, delay: LAG, fill: 'both' }); takes = RIDE + LAG;
    if (toy) {
      layer.dataset.kind = toy.kind; const pic = thumb(toy).cloneNode() as HTMLImageElement; pic.className = 'c-toy'; pic.decoding = 'sync'; layer.append(pic);
      pic.animate(ride(1, FALL, '9vw'), { duration: RIDE, fill: 'both' }); pic.animate(GAIT[toy.kind], { duration: RIDE, fill: 'both', easing: 'ease-in-out' });
    }
  } else {
    const from = { translate: `calc((${WIDE}) * ${side})` }, to = { translate: '0px' }; last = front.animate([from, to], { duration: takes = IN, fill: 'both', easing: 'cubic-bezier(.3, .4, .65, .95)' });
    back.animate([from, to], { duration: SETTLE, delay: LAG, fill: 'both', easing: 'linear(0, .3 14%, .66 28%, .92 42%, 1.012 54%, 1.014 62%, .997 80%, 1)' });
  }
  document.body.append(layer); last.onfinish = cover; setTimeout(cover, takes + 90);
}
