import './street_sky.css';
import { SKY } from '../races';
import { calm } from './dom';
import { HOOPS, PLANE, street } from './places/street';
import type { PlaceView } from './places/view';

/** The banner's own part of its sign: the cloth, its hem, the light on its folds and the stick at its front. It lies behind the name and the cups. */
export const CLOTH = `<svg class="sk-cloth" aria-hidden="true"><defs><linearGradient id="sk-fold" gradientUnits="userSpaceOnUse" x1="0" x2="1" spreadMethod="repeat"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".25" stop-color="#fff" stop-opacity=".12"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#1b1030" stop-opacity="0"/><stop offset=".75" stop-color="#1b1030" stop-opacity=".13"/><stop offset="1" stop-color="#1b1030" stop-opacity="0"/></linearGradient></defs><path class="body"/><path class="fold" fill="url(#sk-fold)"/><path class="hem"/><path class="stick"/></svg>`;

type Pt = [x: number, y: number];
const upright = () => innerWidth / innerHeight < .85;
export interface Tow {
  /** Puts the banner behind the plane again, after anything that has moved the signs. */ lay(): void;
  /** A tug runs from the plane down the cloth, to be noticed. */ tug(wait?: number): void;
  /** Comes in from beyond the left edge of the screen, `wait` ms from now, or is taken off again and waits there. */ arrive(wait: number): void;
  /** Flies on, with the camera behind it. */ away(): void;
}

/** How far the banner moves after the plane, in seconds; how long the flight in takes; how long a tug lasts. */
const LAG = .34, FLIGHT = 1.55, TUG = 1.1;
const ease = (u: number) => 1 - (1 - Math.min(1, Math.max(0, u))) ** 3;

/**
 * The little plane over the roofs (.sk-plane, laid over the picture by street_open.ts) tows the sign of thing `k` as its banner.
 * The plane is as big as the picture makes it, the sign as big as it has to be to be read. So the sign is hung behind the plane's tail here, whatever the shape of the window, and where view.ts has to move it out of the way the plane goes with it.
 * All of it is one movement and is worked out anew for every picture: the plane rises and sinks, the banner does the same a little later, waves run down the cloth, and the two lines are drawn between them. For reduced motion it is drawn once.
 */
export function tow(root: HTMLElement, view: PlaceView, k: number): Tow {
  const spot = view.spot(k), plate = spot.querySelector<HTMLElement>('.pv-plate')!, sign = plate.querySelector<HTMLElement>('.pv-sign')!, still = calm(), born = performance.now(), $ = (s: string) => sign.querySelector<SVGElement>(s)!;
  spot.classList.add('sk-way'); sign.getAnimations().forEach(a => a.cancel()); // the pop of the other signs would tear it off its lines
  plate.insertAdjacentHTML('afterbegin', '<svg class="sk-lines" aria-hidden="true"><path/></svg>'); const lines = plate.querySelector('.sk-lines path')!, cloth = $('.body'), fold = $('.fold'), hem = $('.hem'), stick = $('.stick'), light = $('#sk-fold');
  /** Sizes in pixels. `end`: the plane's tail, seen from the upper left corner of the sign; `mid`: the middle of the plane, seen from its tail; `far`: the way in from beyond the edge of the screen. */
  let plane: HTMLElement | null = null, /** 1 flying to the right, -1 to the left. */ dir = 1, W = 0, H = 0, em = 16, end: Pt = [0, 0], mid: Pt = [0, 0], shift: Pt = [0, 0], far = 0, tugged = -9, start = -9, off = -9;
  const now = () => (performance.now() - born) / 1000;

  function lay() {
    const fw = view.fit.offsetWidth, fh = view.fit.offsetHeight, { at, tail: [tx, ty] } = PLANE[upright() ? 'tall' : 'wide'], rope = Math.max(fw * .016, 16);
    dir = at[0] + at[2] / 2 > tx ? 1 : -1; spot.classList.toggle('sk-left', dir < 0);
    plate.style.left = `${tx / 100 * fw - rope * dir - spot.offsetLeft}px`; plate.style.top = `${ty / 100 * fh + fh * .004 - spot.offsetTop}px`; view.tidy();
    plane = view.fit.querySelector<HTMLElement>('.sk-plane'); W = sign.offsetWidth; H = sign.offsetHeight; em = parseFloat(getComputedStyle(sign).fontSize);
    const moved = plate.style.translate.split(' ').map(parseFloat); shift = [moved[0] || 0, moved[1] || 0];
    // Small windows: the sign is large there, so all of it goes down until the waves of the cloth are clear of the upper edge, and forward until its tail is clear of the hoop behind it, as far as the corner with the stars allows.
    const fx = view.fit.offsetLeft, over = view.fit.offsetTop + spot.offsetTop + plate.offsetTop - H / 2 + shift[1]; shift[1] += Math.max(0, em * .55 - over);
    if (!upright()) { const { at: [hx, , hw] } = HOOPS.wide[2], back = fx + tx / 100 * fw - rope - W + shift[0], free = (root.querySelector('.st-corner')?.getBoundingClientRect().left ?? innerWidth) - 14 - fx - (at[0] + at[2]) / 100 * fw - shift[0]; shift[0] += Math.max(0, Math.min(free, fx + (hx + hw) / 100 * fw + em * .5 - back)); }
    plate.style.translate = `${shift[0].toFixed(1)}px ${shift[1].toFixed(1)}px`; end = [dir > 0 ? W + rope : -rope, H / 2 - fh * .004]; far = dir > 0 ? (tx + 12) / 100 * fw + view.fit.offsetLeft + 20 : innerWidth - view.fit.offsetLeft - tx / 100 * fw + fw * .16 + 20;
    if (plane) mid = [plane.offsetLeft + plane.offsetWidth / 2 - tx / 100 * fw, plane.offsetTop + plane.offsetHeight / 2 - ty / 100 * fh];
    reach(); draw(still ? 0 : now());
  }
  /** Keys go to the middle of a button's box (nav.ts). This one lies far to the right, and from the Family Home the way up led to the back button instead; so its box reaches further left. What can be pressed stays the same. */
  function reach() {
    if (upright()) return; const { area } = street.wide.spots[SKY], hit = spot.querySelector<HTMLElement>('.pv-hit')!, fw = view.fit.offsetWidth, x0 = 14, x1 = Math.max(...area.map(p => p[0])), w = spot.offsetWidth / fw * 100, x = spot.offsetLeft / fw * 100, ys = area.map(p => p[1]), y0 = Math.min(...ys), h = Math.max(...ys) - y0;
    Object.assign(hit.style, { left: `${(x0 - x) / w * 100}%`, width: `${(x1 - x0) / w * 100}%`, clipPath: `polygon(${area.map(([a, b]) => `${((a - x0) / (x1 - x0) * 100).toFixed(2)}% ${((b - y0) / h * 100).toFixed(2)}%`).join(',')})` });
  }
  const pull = (t: number) => { const u = (t - tugged) / TUG; return u > 0 && u < 1 ? Math.sin(u * Math.PI) ** 2 : 0; };
  /** Where the plane is at `t`, seen from its place, and how it leans. */
  function fly(t: number): { x: number; y: number; r: number } {
    if (still) return { x: 0, y: 0, r: 0 }; const u = (t - start) / FLIGHT, e = 1 - ease(u), o = Math.max(0, (t - off) / .5), go = off > 0 ? o * o : 0;
    return { x: Math.sin(t * .8) * em * .1 - (e * far - go * em * 16) * dir, y: (Math.sin(t * 1.45) * .22 + Math.sin(t * 2.3 + 1) * .08 - pull(t) * .5) * em + Math.sin(Math.min(1, e) * Math.PI) * em * -1.2 + e * em * 4 - go * em * 4, r: (-Math.cos(t * 1.45) * 1.1 - pull(t - .12) * 2.2 - e * 9 - go * 9) * dir };
  }
  function draw(t: number) {
    if (!W) return; const p = fly(t), q = fly(t - LAG), b = { x: p.x, y: q.y * .9 }, r = Math.max(-5, Math.min(5, (q.y - p.y) / em * 3)) * dir, a = r * Math.PI / 180;
    if (plane) { plane.style.transformOrigin = '50% 50%'; plane.style.transform = `translate(${(shift[0] + p.x).toFixed(2)}px, ${(shift[1] + p.y).toFixed(2)}px) rotate(${p.r.toFixed(2)}deg)`; }
    sign.style.translate = `${b.x.toFixed(2)}px ${b.y.toFixed(2)}px`; sign.style.rotate = `${r.toFixed(2)}deg`;
    // The cloth: waves that run from the stick to the tail and grow on the way.
    const long = W * .62, speed = 3.6, amp = em * (.2 + pull(t - LAG) * .2), wave = (x: number) => amp * (.12 + .88 * x / W) * Math.sin(x / long * Math.PI * 2 - t * speed), n = 22, cut = H * .24, up: string[] = [], down: string[] = [], hi: string[] = [], lo: string[] = [], inset = em * .2, put = (x: number) => (dir > 0 ? W - x : x).toFixed(1);
    for (let i = 0; i <= n; i++) { const x = W * i / n, y = wave(x), X = put(x); up.push(`${X} ${y.toFixed(2)}`); down.unshift(`${X} ${(H + y).toFixed(2)}`); if (x < W - inset * 2) { hi.push(`${X} ${(y + inset).toFixed(2)}`); lo.push(`${X} ${(H + y - inset).toFixed(2)}`); } }
    const d = `M${up.join('L')}L${put(W - cut)} ${(H / 2 + wave(W - cut)).toFixed(2)}L${down.join('L')}Z`; cloth.setAttribute('d', d); fold.setAttribute('d', d); hem.setAttribute('d', `M${hi.join('L')}M${lo.join('L')}`); stick.setAttribute('d', `M${put(0)} ${-em * .08}V${H + em * .08}`);
    light.setAttribute('gradientTransform', `translate(${((dir > 0 ? W : 0) - dir * t * speed / Math.PI / 2 * long).toFixed(1)} 0) skewX(-14) scale(${long.toFixed(1)} 1)`); sign.style.setProperty('--wave', `${wave(W * .5).toFixed(2)}px`);
    // The lines, from the tail, which turns with the plane, to both ends of the stick, which turn with the banner.
    const c = p.r * Math.PI / 180, tx = end[0] + mid[0] - (mid[0] * Math.cos(c) - mid[1] * Math.sin(c)) + p.x, ty = end[1] + mid[1] - (mid[0] * Math.sin(c) + mid[1] * Math.cos(c)) + p.y;
    lines.setAttribute('d', [-H / 2, H / 2].map(h => { const x = (dir > 0 ? W : 0) - h * Math.sin(a) + b.x, y = H / 2 + h * Math.cos(a) + b.y; return `M${tx.toFixed(1)} ${ty.toFixed(1)}Q${((tx + x) / 2).toFixed(1)} ${((ty + y) / 2 + em * .12).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`; }).join(''));
  }

  const frame = () => { if (!root.isConnected) return; draw(now()); requestAnimationFrame(frame); }; if (!still) requestAnimationFrame(frame);
  const size = () => { if (root.isConnected) lay(); else removeEventListener('resize', size); }; addEventListener('resize', size); void document.fonts.ready.then(() => { if (root.isConnected) lay(); }); lay();
  return { lay, tug: (wait = 0) => { tugged = now() + wait / 1000; }, arrive: wait => { start = now() + wait / 1000; }, away: () => { off = now(); } };
}
