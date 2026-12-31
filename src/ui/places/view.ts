import './view.css';
import { calm } from '../dom';
import { sleeper } from './cat';
import { living } from './live';
import type { Kind } from '../../specs';
import type { Place, Pt } from './types';

/** Upright screens get a picture of their own. */
const upright = () => innerWidth / innerHeight < .85;
const file = (id: string, tall: boolean, off = false) => `${import.meta.env.BASE_URL}map/${id}${tall ? '_tall' : ''}${off ? '_off' : ''}.webp`;
/** Fetches the pictures of a place that is likely to come next. */
export const warm = (p: Place) => { for (const off of [true, false]) new Image().src = file(p.id, upright(), off); };

/** One thing to choose: `act` is its data-do, `say` its name for a screen reader, `sign` what stands on its sign, `kind` the kind of vehicle that gives the sign its colour. */
export interface Thing { act: string; say: string; sign: string; kind?: Kind; shut: boolean; first?: boolean; /** Lies above or below the row of the others (`level`), so keys reach it by going up or down. */ apart?: boolean }
export interface PlaceView {
  /** Everything of one thing: is-shut, is-sel and other states are classes here. */ spot(k: number): HTMLElement;
  /** Brings one thing up to date. */ dress(k: number, t: Thing): void;
  /** Tells on which side of the last one the new one lies: -1 left, 1 right, 0 if nothing has changed. */ select(k: number): number;
  /** Its sign jumps once, after `wait` ms, to be noticed. */ hop(k: number, wait?: number): void;
  /** Plays a passing state from its start. */ again(k: number, state: string): void;
  /** The camera goes towards one thing; `then` is called while it is still on its way. */ push(k: number, then: () => void): void;
  /** The picture and all that lies on it, for a camera of one's own. */ fit: HTMLElement;
  /** Moves the signs off whatever they would cover; needed when something round the picture has changed its size. */ tidy(): void;
}

const pc = (n: number) => `${n.toFixed(3)}%`;
const box = (area: Pt[]) => { const xs = area.map(p => p[0]), ys = area.map(p => p[1]), x = Math.min(...xs), y = Math.min(...ys); return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y }; };
/** A little brass padlock. The bow is a piece of its own, so that it can spring open. */
const padlock = '<svg viewBox="0 0 40 48"><g class="bow"><path d="M11.500 26V13.500a8.500 8.500 0 0 1 17 0V26"/><path class="hi" d="M10 24V13.500A10 10 0 0 1 17 4"/></g><rect class="lo" x="4" y="21" width="32" height="26" rx="5"/><rect class="body" x="4" y="20" width="32" height="23.500" rx="5"/><rect class="hi" x="7" y="21.500" width="26" height="1.800" rx=".9"/><path class="hole" d="M20 26.500a3.600 3.600 0 0 1 2 6.600V38h-4v-4.900a3.600 3.600 0 0 1 2-6.600z"/></svg>';
/** How far the dark patch reaches past an outline, in hundredths of the picture: room for its soft edge. */
const SOFT = 1;

/**
 * A place on the whole screen. The lit picture lies over the dark one, and whatever is locked is covered again by a patch of the dark one, cut to its outline with a soft edge.
 * So the surroundings always come from the sharp picture, and only small pieces have to be masked. `level`: things stand side by side (or one above the other), so keys go straight from one to the next however high each of them is.
 * The name of each stands on a moulded sign (.key), which goes down whether the sign or the picture is pressed. On arrival the signs pop up one after the other.
 * Things marked data-keep in `root` are never covered by a sign.
 * `over` fills a layer between the picture and the cat, again whenever the picture changes between wide and upright. The layer is as big as the picture, and a container.
 */
export function placeView(root: HTMLElement, place: Place, things: Thing[], level = false, over?: (layer: HTMLElement, tall: boolean) => void): PlaceView {
  const el = document.createElement('div'); el.className = `pv pv-${place.id}`; el.dataset.bleed = '';
  el.innerHTML = `<div class="pv-fit"><img class="pv-off" alt="" draggable="false"><img class="pv-lit" alt="" draggable="false">${things.map((t, k) => `<div class="pv-spot" data-spot="${k}">
    <div class="pv-dark" aria-hidden="true"><img alt="" draggable="false"><i class="pv-dim"></i><i class="pv-warm"></i></div><svg class="pv-line" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polygon class="glow"/><polygon class="halo"/><polygon class="edge"/></svg>
    <span class="pv-lock" aria-hidden="true">${padlock}</span><button class="pv-hit"${t.first ? ' data-first' : ''}></button><div class="pv-plate" aria-hidden="true"><div class="key pv-sign"></div></div></div>`).join('')}</div><div class="pv-shade"></div>`;
  root.querySelector('[data-place]')!.replaceWith(el);
  const q = <T extends Element>(e: Element, s: string) => e.querySelector<T>(s)!, fit = q<HTMLElement>(el, '.pv-fit'), lit = q<HTMLImageElement>(el, '.pv-lit'), spots = [...el.querySelectorAll<HTMLElement>('.pv-spot')], signs = [...el.querySelectorAll<HTMLElement>('.pv-sign')];
  lit.onload = () => { el.classList.add('is-there'); el.classList.remove('is-bare'); }; lit.onerror = () => el.classList.add('is-bare'); // without a picture the outlines are simply filled
  const cat = sleeper(lit), extra = document.createElement('div'); extra.className = 'pv-over'; extra.setAttribute('aria-hidden', 'true'); lit.after(extra); const live = living(lit); let tall: boolean | undefined;

  function lay() {
    const now = upright(); if (now === tall) return tidy(); tall = now;
    const v = tall ? place.tall : place.wide, dark = file(place.id, tall, true); el.classList.toggle('is-tall', tall); el.classList.remove('is-there'); el.style.setProperty('--r', String(v.w / v.h));
    q<HTMLImageElement>(el, '.pv-off').src = dark; lit.src = file(place.id, tall); cat.lay(place.id, tall); void live.start(place.id, tall); extra.innerHTML = ''; over?.(extra, tall);
    const all = v.spots.map(s => box(s.area)), row = all.filter((_, k) => !things[k].apart), x0 = Math.min(...row.map(b => b.x)), x1 = Math.max(...row.map(b => b.x + b.w)), y0 = Math.min(...row.map(b => b.y)), y1 = Math.max(...row.map(b => b.y + b.h));
    spots.forEach((e, k) => {
      const { area, label, edge, toy } = v.spots[k], b = all[k], line = (edge ?? area).map(([x, y]) => `${((x - b.x) / b.w * 100).toFixed(2)},${((y - b.y) / b.h * 100).toFixed(2)}`).join(' ');
      Object.assign(e.style, { left: pc(b.x), top: pc(b.y), width: pc(b.w), height: pc(b.h) }); e.querySelectorAll('polygon').forEach(p => p.setAttribute('points', line));
      e.querySelector('.pv-toy')?.remove(); e.classList.toggle('has-toy', !!toy);
      if (toy) { const i = document.createElement('img'); i.className = 'pv-toy'; i.alt = ''; i.draggable = false; i.src = `${import.meta.env.BASE_URL}map/${toy.src}.webp`; Object.assign(i.style, { left: pc((toy.at[0] - b.x) / b.w * 100), top: pc((toy.at[1] - b.y) / b.h * 100), width: pc(toy.w / b.w * 100) }); e.prepend(i); }
      // The patch: a piece of the dark picture, a little bigger than the outline.
      const px = b.x - SOFT, py = b.y - SOFT, pw = b.w + SOFT * 2, ph = b.h + SOFT * 2, X = v.w / 100, Y = v.h / 100, patch = q<HTMLElement>(e, '.pv-dark'), pic = q<HTMLImageElement>(patch, 'img');
      Object.assign(patch.style, { left: pc(-SOFT / b.w * 100), top: pc(-SOFT / b.h * 100), width: pc(pw / b.w * 100), height: pc(ph / b.h * 100) });
      const cut = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${pw * X} ${ph * Y}" preserveAspectRatio="none"><filter id="s" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="${v.w / 850}"/></filter><polygon filter="url(#s)" stroke="#fff" stroke-width="${v.w / 640}" stroke-linejoin="round" points="${area.map(([x, y]) => `${((x - px) * X).toFixed(1)},${((y - py) * Y).toFixed(1)}`).join(' ')}"/></svg>`;
      patch.style.setProperty('--cut', `url("data:image/svg+xml,${encodeURIComponent(cut)}")`);
      Object.assign(pic.style, { width: pc(1e4 / pw), height: pc(1e4 / ph), left: pc(-px / pw * 100), top: pc(-py / ph * 100) }); pic.src = dark;
      // The button lies exactly over the outline: its box may be bigger, but only the outline can be pressed.
      const h = level && !things[k].apart ? tall ? { ...b, x: x0, w: x1 - x0 } : { ...b, y: y0, h: y1 - y0 } : b, hit = q<HTMLElement>(e, '.pv-hit');
      Object.assign(hit.style, { left: pc((h.x - b.x) / b.w * 100), top: pc((h.y - b.y) / b.h * 100), width: pc(h.w / b.w * 100), height: pc(h.h / b.h * 100), clipPath: `polygon(${area.map(([x, y]) => `${pc((x - h.x) / h.w * 100)} ${pc((y - h.y) / h.h * 100)}`).join(',')})` });
      Object.assign(q<HTMLElement>(e, '.pv-plate').style, { left: pc((label[0] - b.x) / b.w * 100), top: pc((label[1] - b.y) / b.h * 100) });
      q<HTMLElement>(e, '.pv-lock').style.top = pc(Math.min(42, (label[1] - b.y) / b.h * 100 - 47)); // clear of the sign, in a low room too
    });
    tidy();
  }
  /** Everything is measured as it will lie once the camera and the signs have come to rest. */
  function tidy() {
    const keep = [...root.querySelectorAll('[data-keep]')].map(e => e.getBoundingClientRect()).filter(r => r.width), gap = innerHeight < 460 ? 4 : 10, all = fit.getBoundingClientRect(), zoom = all.width / fit.offsetWidth || 1, cx = all.x + all.width / 2, cy = all.y + all.height / 2;
    const laid: DOMRect[] = [];
    for (const e of spots) {
      const p = q<HTMLElement>(e, '.pv-plate'), sign = signs[+e.dataset.spot!], size = sign.getBoundingClientRect().width / sign.offsetWidth || 1; p.style.translate = '';
      // A name on two lines takes only the width of the longer one.
      for (const b of p.querySelectorAll<HTMLElement>('[data-wrap]')) { b.style.width = ''; const w = document.createRange(); w.selectNodeContents(b); b.style.width = `${Math.ceil(w.getBoundingClientRect().width / size) + 1}px`; }
      const now = p.getBoundingClientRect(); if (!now.width) continue; const r = new DOMRect(cx + (now.x - cx) / zoom, cy + (now.y - cy) / zoom, now.width / zoom, now.height / zoom);
      let dx = Math.max(gap - r.left, 0) + Math.min(innerWidth - gap - r.right, 0), dy = Math.min(innerHeight - gap - r.bottom, 0);
      for (const o of keep) if (r.left + dx < o.right + gap && r.right + dx > o.left - gap && r.bottom + dy > o.top - gap && r.top + dy < o.bottom) { // a little to the side, if that is enough; otherwise up
        const l = o.left - gap - r.right, s = o.right + gap - r.left, side = -l < s ? l : s, up = o.top - gap - r.bottom; if (Math.abs(side) < Math.min(-up, r.width * .3) && r.left + side > gap && r.right + side < innerWidth - gap) dx = side; else dy = up;
      }
      for (const o of laid) if (r.left + dx < o.right && r.right + dx > o.left && r.top + dy < o.bottom && r.bottom + dy > o.top) { const l = o.left - r.right - 2, s = o.right - r.left + 2, side = Math.abs(l - dx) < Math.abs(s - dx) ? l : s; if (r.left + side > gap && r.right + side < innerWidth - gap) dx = side; else dy = o.top - 2 - r.bottom; } // two signs never lie on each other
      laid.push(new DOMRect(r.x + dx, r.y + dy, r.width, r.height));
      if (dx || dy) p.style.translate = `${dx.toFixed(1)}px ${dy.toFixed(1)}px`;
    }
  }
  const dress = (k: number, t: Thing) => { const e = spots[k], b = q<HTMLElement>(e, '.pv-hit'), p = q<HTMLElement>(e, '.pv-plate'); e.classList.toggle('is-shut', t.shut); signs[k].innerHTML = t.sign; if (t.kind) signs[k].dataset.kind = t.kind; b.setAttribute('aria-label', t.say); b.dataset.do = p.dataset.do = t.act; };

  things.forEach((t, k) => dress(k, t)); lay(); if (!calm()) signs.forEach((s, k) => s.animate([{ opacity: 0, scale: .3 }, { opacity: 1, scale: 1.1, offset: .55 }, { scale: .97, offset: .8 }, { scale: 1 }], { duration: 280, delay: 50 + k * 50, easing: 'ease-out', fill: 'backwards' }));
  el.addEventListener('click', e => { const s = (e.target as Element).closest('.pv-spot'); if (s && !e.detail) { s.classList.add('down'); setTimeout(() => s.classList.remove('down'), 110); } }); // keys and gamepad: feel.ts knows only the sign itself
  const resized = () => { if (el.isConnected) { lay(); cat.fit(); } else removeEventListener('resize', resized); }; addEventListener('resize', resized);
  return {
    spot: k => spots[k], dress, tidy, fit,
    select(k) {
      const was = spots.findIndex(e => e.classList.contains('is-sel')); if (was === k) return 0; spots.forEach((e, j) => e.classList.toggle('is-sel', j === k)); if (was < 0) return 0;
      if (!calm() && !spots[k].matches('.is-shut, .wake')) q(spots[k], '.glow').animate([{ opacity: 0 }, { opacity: .24, offset: .2 }, { opacity: 0 }], { duration: 420, easing: 'ease-out' });
      return spots[k].offsetLeft < spots[was].offsetLeft ? -1 : 1;
    },
    hop(k, wait = 0) {
      if (calm()) return; const at = (y: number, scale: string, offset: number, easing = 'ease-in') => ({ translate: `0 calc(var(--up) * -1 - ${y}em)`, scale, offset, easing });
      signs[k].animate([at(0, '1', 0, 'ease-out'), at(0, '1.06 .9', .14, 'ease-out'), at(.95, '.97 1.05', .38), at(0, '1.06 .92', .62, 'ease-out'), at(.22, '1', .8), at(0, '1', 1)], { duration: 560, delay: wait });
    },
    again(k, state) { const e = spots[k]; e.classList.remove(state); void e.offsetWidth; e.classList.add(state); },
    push(k, then) {
      if (calm()) return then();
      const b = box((tall ? place.tall : place.wide).spots[k].area), x = b.x + b.w / 2, y = b.y + b.h / 2; root.classList.add('is-going'); fit.style.transformOrigin = `${pc(x)} ${pc(y)}`;
      fit.animate([{ transform: 'none' }, { transform: `translate(${pc((50 - x) * .3)}, ${pc((50 - y) * .3)}) scale(1.65)` }], { duration: 480, easing: 'cubic-bezier(.5, 0, .7, .6)', fill: 'forwards' }); setTimeout(then, 330);
    },
  };
}

/** Puts new words on a panel. They come in from the side where the thing they are about lies: `side` as told by select(). */
export function retell(panel: HTMLElement, html: string, side: number) {
  panel.innerHTML = html; if (!side || calm()) return;
  [...panel.children].forEach((e, i) => e.animate([{ opacity: 0, translate: `${side * 20}px 0` }, { opacity: 1, translate: '0 0' }], { duration: 240, delay: i * 35, easing: 'cubic-bezier(.2, .8, .2, 1)', fill: 'backwards' }));
}

/** Tells which thing a mouse rests on. One that only crosses a thing on its way to a button means nothing by it. */
export function onRest(root: HTMLElement, f: (k: number) => void) {
  let timer = 0, x = 0, y = 0, t = -1e4;
  root.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return; clearTimeout(timer); const s = (e.target as Element).closest<HTMLElement>('[data-spot]'), slow = Math.hypot(e.clientX - x, e.clientY - y) < .4 * (e.timeStamp - t); x = e.clientX; y = e.clientY; t = e.timeStamp;
    if (!s) return; const k = +s.dataset.spot!; if (slow) f(k); else timer = window.setTimeout(() => { if (root.isConnected) f(k); }, 90);
  });
}
