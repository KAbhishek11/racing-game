import './view.css';
import { calm } from '../dom';
import { icon } from '../icons';
import { sleeper } from './cat';
import type { Place, Pt } from './types';

/** Upright screens get a picture of their own. */
const upright = () => innerWidth / innerHeight < .85;
const file = (id: string, tall: boolean, off = false) => `${import.meta.env.BASE_URL}map/${id}${tall ? '_tall' : ''}${off ? '_off' : ''}.webp`;
/** Fetches the pictures of a place that is likely to come next. */
export const warm = (p: Place) => { for (const off of [true, false]) new Image().src = file(p.id, upright(), off); };

/** One thing to choose: `act` is its data-do, `say` its name for a screen reader, `plate` what stands on its plate. */
export interface Thing { act: string; say: string; plate: string; shut: boolean; first?: boolean }
export interface PlaceView {
  /** Everything of one thing: is-shut, is-sel and other states are classes here. */ spot(k: number): HTMLElement;
  /** Brings one thing up to date. */ dress(k: number, t: Thing): void;
  select(k: number): void;
  /** Plays a passing state from its start. */ again(k: number, state: string): void;
  /** The camera goes towards one thing; `then` is called while it is still on its way. */ push(k: number, then: () => void): void;
  /** Moves the plates off whatever they would cover; needed when something round the picture has changed its size. */ tidy(): void;
}

const pc = (n: number) => `${n.toFixed(3)}%`;
const box = (area: Pt[]) => { const xs = area.map(p => p[0]), ys = area.map(p => p[1]), x = Math.min(...xs), y = Math.min(...ys); return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y }; };
/** How far the dark patch reaches past an outline, in hundredths of the picture: room for its soft edge. */
const SOFT = 1;

/**
 * A place on the whole screen. The lit picture lies over the dark one, and whatever is locked is covered again by a patch of the dark one, cut to its outline with a soft edge.
 * So the surroundings always come from the sharp picture, and only small pieces have to be masked. `level`: things stand side by side (or one above the other), so keys go straight from one to the next however high each of them is.
 * Things marked data-keep in `root` are never covered by a plate.
 */
export function placeView(root: HTMLElement, place: Place, things: Thing[], level = false): PlaceView {
  const el = document.createElement('div'); el.className = `pv pv-${place.id}`; el.dataset.bleed = '';
  el.innerHTML = `<div class="pv-fit"><img class="pv-off" alt="" draggable="false"><img class="pv-lit" alt="" draggable="false">${things.map((t, k) => `<div class="pv-spot" data-spot="${k}">
    <div class="pv-dark" aria-hidden="true"><img alt="" draggable="false"><i class="pv-dim"></i><i class="pv-warm"></i></div><svg class="pv-line" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polygon class="halo"/><polygon class="edge"/></svg>
    <span class="pv-lock" aria-hidden="true">${icon('lock')}</span><button class="pv-hit"${t.first ? ' data-first' : ''}></button><div class="pv-plate plate" aria-hidden="true"></div></div>`).join('')}</div><div class="pv-shade"></div>`;
  root.querySelector('[data-place]')!.replaceWith(el);
  const q = <T extends Element>(e: Element, s: string) => e.querySelector<T>(s)!, fit = q<HTMLElement>(el, '.pv-fit'), lit = q<HTMLImageElement>(el, '.pv-lit'), spots = [...el.querySelectorAll<HTMLElement>('.pv-spot')];
  lit.onload = () => { el.classList.add('is-there'); el.classList.remove('is-bare'); }; lit.onerror = () => el.classList.add('is-bare'); // without a picture the outlines are simply filled
  const cat = sleeper(lit); let tall: boolean | undefined;

  function lay() {
    const now = upright(); if (now === tall) return tidy(); tall = now;
    const v = tall ? place.tall : place.wide, dark = file(place.id, tall, true); el.classList.toggle('is-tall', tall); el.classList.remove('is-there'); el.style.setProperty('--r', String(v.w / v.h));
    q<HTMLImageElement>(el, '.pv-off').src = dark; lit.src = file(place.id, tall); cat.lay(place.id, tall);
    const all = v.spots.map(s => box(s.area)), x0 = Math.min(...all.map(b => b.x)), x1 = Math.max(...all.map(b => b.x + b.w)), y0 = Math.min(...all.map(b => b.y)), y1 = Math.max(...all.map(b => b.y + b.h));
    spots.forEach((e, k) => {
      const { area, label, edge } = v.spots[k], b = all[k], line = (edge ?? area).map(([x, y]) => `${((x - b.x) / b.w * 100).toFixed(2)},${((y - b.y) / b.h * 100).toFixed(2)}`).join(' ');
      Object.assign(e.style, { left: pc(b.x), top: pc(b.y), width: pc(b.w), height: pc(b.h) }); e.querySelectorAll('polygon').forEach(p => p.setAttribute('points', line));
      // The patch: a piece of the dark picture, a little bigger than the outline.
      const px = b.x - SOFT, py = b.y - SOFT, pw = b.w + SOFT * 2, ph = b.h + SOFT * 2, X = v.w / 100, Y = v.h / 100, patch = q<HTMLElement>(e, '.pv-dark'), pic = q<HTMLImageElement>(patch, 'img');
      Object.assign(patch.style, { left: pc(-SOFT / b.w * 100), top: pc(-SOFT / b.h * 100), width: pc(pw / b.w * 100), height: pc(ph / b.h * 100) });
      const cut = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${pw * X} ${ph * Y}" preserveAspectRatio="none"><filter id="s" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="${v.w / 850}"/></filter><polygon filter="url(#s)" stroke="#fff" stroke-width="${v.w / 640}" stroke-linejoin="round" points="${area.map(([x, y]) => `${((x - px) * X).toFixed(1)},${((y - py) * Y).toFixed(1)}`).join(' ')}"/></svg>`;
      patch.style.setProperty('--cut', `url("data:image/svg+xml,${encodeURIComponent(cut)}")`);
      Object.assign(pic.style, { width: pc(1e4 / pw), height: pc(1e4 / ph), left: pc(-px / pw * 100), top: pc(-py / ph * 100) }); pic.src = dark;
      // The button lies exactly over the outline: its box may be bigger, but only the outline can be pressed.
      const h = level ? tall ? { ...b, x: x0, w: x1 - x0 } : { ...b, y: y0, h: y1 - y0 } : b, hit = q<HTMLElement>(e, '.pv-hit');
      Object.assign(hit.style, { left: pc((h.x - b.x) / b.w * 100), top: pc((h.y - b.y) / b.h * 100), width: pc(h.w / b.w * 100), height: pc(h.h / b.h * 100), clipPath: `polygon(${area.map(([x, y]) => `${pc((x - h.x) / h.w * 100)} ${pc((y - h.y) / h.h * 100)}`).join(',')})` });
      Object.assign(q<HTMLElement>(e, '.pv-plate').style, { left: pc((label[0] - b.x) / b.w * 100), top: pc((label[1] - b.y) / b.h * 100) });
    });
    tidy();
  }
  function tidy() {
    const keep = [...root.querySelectorAll('[data-keep]')].map(e => e.getBoundingClientRect()).filter(r => r.width), gap = innerHeight < 460 ? 4 : 10, zoom = fit.getBoundingClientRect().width / fit.offsetWidth || 1;
    for (const e of spots) {
      const p = q<HTMLElement>(e, '.pv-plate'); p.style.translate = '';
      // A name on two lines takes only the width of the longer one.
      for (const b of p.querySelectorAll<HTMLElement>('[data-wrap]')) { b.style.width = ''; const w = document.createRange(); w.selectNodeContents(b); b.style.width = `${Math.ceil(w.getBoundingClientRect().width / zoom) + 1}px`; }
      const r = p.getBoundingClientRect(); if (!r.width) continue;
      let dx = Math.max(gap - r.left, 0) + Math.min(innerWidth - gap - r.right, 0), dy = Math.min(innerHeight - gap - r.bottom, 0);
      for (const o of keep) if (r.left + dx < o.right + gap && r.right + dx > o.left - gap && r.bottom + dy > o.top - gap && r.top + dy < o.bottom) { // a little to the side, if that is enough; otherwise up
        const l = o.left - gap - r.right, s = o.right + gap - r.left, side = -l < s ? l : s, up = o.top - gap - r.bottom; if (Math.abs(side) < Math.min(-up, r.width * .3) && r.left + side > gap && r.right + side < innerWidth - gap) dx = side; else dy = up;
      }
      if (dx || dy) p.style.translate = `${dx.toFixed(1)}px ${dy.toFixed(1)}px`;
    }
  }
  const dress = (k: number, t: Thing) => { const e = spots[k], b = q<HTMLElement>(e, '.pv-hit'), p = q<HTMLElement>(e, '.pv-plate'); e.classList.toggle('is-shut', t.shut); p.innerHTML = t.plate; b.setAttribute('aria-label', t.say); b.dataset.do = p.dataset.do = t.act; };

  things.forEach((t, k) => dress(k, t)); lay(); fit.addEventListener('animationend', e => { if (e.target === fit) tidy(); });
  const resized = () => { if (el.isConnected) { lay(); cat.fit(); } else removeEventListener('resize', resized); }; addEventListener('resize', resized);
  return {
    spot: k => spots[k], dress, tidy,
    select: k => spots.forEach((e, j) => e.classList.toggle('is-sel', j === k)),
    again(k, state) { const e = spots[k]; e.classList.remove(state); void e.offsetWidth; e.classList.add(state); },
    push(k, then) {
      if (calm()) return then();
      const b = box((tall ? place.tall : place.wide).spots[k].area), x = b.x + b.w / 2, y = b.y + b.h / 2; root.classList.add('is-going'); fit.style.transformOrigin = `${pc(x)} ${pc(y)}`;
      fit.animate([{ transform: 'none' }, { transform: `translate(${pc((50 - x) * .3)}, ${pc((50 - y) * .3)}) scale(1.65)` }], { duration: 480, easing: 'cubic-bezier(.5, 0, .7, .6)', fill: 'forwards' }); setTimeout(then, 330);
    },
  };
}

/** Tells which thing a mouse rests on. One that only crosses a thing on its way to a button means nothing by it. */
export function onRest(root: HTMLElement, f: (k: number) => void) {
  let timer = 0, x = 0, y = 0, t = -1e4;
  root.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return; clearTimeout(timer); const s = (e.target as Element).closest<HTMLElement>('[data-spot]'), slow = Math.hypot(e.clientX - x, e.clientY - y) < .4 * (e.timeStamp - t); x = e.clientX; y = e.clientY; t = e.timeStamp;
    if (!s) return; const k = +s.dataset.spot!; if (slow) f(k); else timer = window.setTimeout(() => { if (root.isConnected) f(k); }, 90);
  });
}
