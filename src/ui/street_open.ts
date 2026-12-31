import './street_open.css';
import { play, unlock } from '../audio';
import { calm, onDo, overlay } from './dom';
import { icon } from './icons';
import { HOOPS, PLANE, VAN_OPEN } from './places/street';
import { RADIUS, STEPS, TREE, VAN_DRIVE } from './places/van_drive';
import { shower } from './shower';

const file = (what: string) => `${import.meta.env.BASE_URL}map/street_${what}.webp`;
type Box = [left: number, top: number, width: number, height: number];
const put = <T extends HTMLElement>(e: T, cls: string, [x, y, w, h]: Box) => { e.className = cls; Object.assign(e.style, { left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` }); return e; };
/** Shows a sheet of frames; `s` seconds for all of them. A sheet that is not there shows nothing. */
function frames(cls: string, at: Box, name: string, n: number, cols: number) {
  const e = put(document.createElement('i'), cls, at), rows = Math.ceil(n / cols), img = new Image(); e.style.backgroundSize = `${cols * 100}% ${rows * 100}%`;
  img.onload = () => { e.style.backgroundImage = `url("${img.src}")`; }; img.src = file(name);
  const step = (k: number) => ({ backgroundPosition: `${k % cols / Math.max(1, cols - 1) * 100}% ${Math.floor(k / cols) / Math.max(1, rows - 1) * 100}%` });
  return { e, step, run: (ms: number, o: KeyframeAnimationOptions) => e.animate([...Array.from({ length: n }, (_, k) => ({ ...step(k), offset: k / n, easing: 'step-end' })), { ...step(n - 1), offset: 1 }], { duration: ms, ...o }) };
}

/**
 * What lies over the picture of the street: the van, and once the two new places are open its hatch up and its lights on, and the hoops in the sky. The picture itself shows no van and an empty sky.
 * Classes of the screen say what is seen: `van-away` the van waits half off the right edge of the screen; `van-near` the camera goes close; `van-lit` the van is open; `sky-on` the hoops.
 * The layer is told `drive` for the van to come in backwards and `park` for it to be there at once.
 */
export function extras(layer: HTMLElement, tall: boolean) {
  const v = VAN_OPEN[tall ? 'tall' : 'wide'], t = tall ? '_tall' : '', still = calm();
  const pic = (cls: string, name: string) => { const i = put(new Image(), cls, v.at); i.alt = ''; i.draggable = false; i.onerror = () => i.remove(); i.src = file(name); return i; };
  layer.append(driver(layer, pic('sv-shut', `van_shut${t}`), tall));
  if (!tall) layer.append(put(Object.assign(new Image(), { alt: '', draggable: false, src: file('van_front') }), 'sv-front', TREE)); // the little tree by the road stands before it
  if ('hatch' in v) { const { at, frames: n, cols } = v.hatch, h = frames('sv-hatch', at, 'van_hatch', n, cols); layer.append(h.e); layer.addEventListener('hatch', () => { h.e.classList.add('is-up'); h.run(950, { fill: 'both', easing: 'cubic-bezier(.45, 0, .55, 1)' }); }, { once: true }); }
  layer.append(pic('sv-open', `van${t}`));
  if ('topper' in v) { const { at, frames: n, cols, s } = v.topper, c = frames('sv-cone', at, 'van_cone', n, cols); layer.append(c.e); if (!still) c.run(s * 1000, { iterations: Infinity }); }
  v.bulbs.forEach(([x, y], k) => { const b = document.createElement('i'); b.className = 'sv-bulb'; Object.assign(b.style, { left: `${x}%`, top: `${y}%`, animationDelay: `${-(k * 37 % 10) * .24}s` }); layer.append(b); });
  const glow = put(document.createElement('i'), 'sv-glow', v.at); layer.append(glow);
  { const { at, prop } = PLANE[tall ? 'tall' : 'wide'], [x, y, w, h] = at, e = put(document.createElement('div'), 'sk-plane', at), body = put(new Image(), '', [0, 0, 100, 100]); body.alt = ''; body.draggable = false; body.onerror = () => body.remove(); body.src = file(`plane${t}`); e.append(body);
    { const [a, b, c, d] = prop.at, f = frames('sk-prop', [(a - x) / w * 100, (b - y) / h * 100, c / w * 100, d / h * 100], `plane_prop${t}`, prop.frames, prop.cols); e.append(f.e); if (!still) f.run(prop.s * 1000, { iterations: Infinity }); }
    layer.append(e); }
  const sheet = new Image(), hoops = HOOPS[tall ? 'tall' : 'wide']; if (!hoops.length) return;
  sheet.onload = () => hoops.forEach(({ src: [sx, sy, sw, sh], at, pivot }, k) => {
    const e = put(document.createElement('div'), 'sk-hoop', at), i = document.createElement('i'), W = sheet.naturalWidth, H = sheet.naturalHeight; e.style.setProperty('--n', String(k)); e.style.transformOrigin = i.style.transformOrigin = `${pivot[0]}% ${pivot[1]}%`;
    Object.assign(i.style, { backgroundImage: `url("${sheet.src}")`, backgroundSize: `${W / sw * 100}% ${H / sh * 100}%`, backgroundPosition: `${W > sw ? sx / (W - sw) * 100 : 0}% ${H > sh ? sy / (H - sh) * 100 : 0}%` }); e.append(i); layer.append(e);
  }); sheet.src = file(`sky${t}`);
}

/** How long the van takes to back in, in seconds; how much of it shows while it waits; and the way to there, in its own metres, which says how big it is seen there. */
const BACK = 2.4, SHOWS = .5, WAY = 6;
/**
 * The shut van. While it waits it stands further along the road, just so far that half of it is off the screen, wherever the edge of the screen cuts the picture.
 * It backs in when the layer is told `drive`, its wheels rolling over the road, and stops with a little nod.
 */
function driver(layer: HTMLElement, van: HTMLElement, tall: boolean) {
  const { body: [x0, x1], stand: [px, py], road } = VAN_DRIVE[tall ? 'tall' : 'wide'], whole: Box = [0, 0, 100, 100], all = put(document.createElement('div'), 'sv-drive', whole), body = put(document.createElement('div'), 'sv-body', whole);
  // 50cqw + 50vw is the right edge of the screen, seen from the left edge of the picture.
  const [rx, ry, size] = road[WAY], x = px + (x0 - px) * size + (x1 - x0) * size * SHOWS, off = `(50cqw + 50vw - ${x.toFixed(2)}cqw)`, away = `translate(calc${off}, calc(${off} * ${(ry / rx * (tall ? 16 / 9 : 9 / 16)).toFixed(4)})) scale(${size})`;
  all.style.setProperty('--away', away); all.style.transformOrigin = body.style.transformOrigin = `${px}% ${py}%`; body.append(van); all.append(body);
  const wheels = VAN_DRIVE[tall ? 'tall' : 'wide'].wheels.map((at, k) => frames('sv-wheel', at, `van_wheel${k}${tall ? '_tall' : ''}`, STEPS, STEPS)); body.append(...wheels.map(w => w.e));
  layer.addEventListener('drive', () => {
    const m = Math.max(0, (layer.clientWidth + innerWidth) / 2 / layer.clientWidth * 100 - x) / rx * WAY, n = Math.round(m / RADIUS / (Math.PI * 2 / 5) * STEPS), o = { duration: BACK * 1000, easing: 'cubic-bezier(.42, 0, .3, 1)' };
    const run = [all.animate([{ transform: away }, { transform: 'none' }], o), ...wheels.map(w => w.e.animate(Array.from({ length: n + 1 }, (_, k) => ({ ...w.step((n - k) % STEPS), opacity: 1, easing: 'step-end' })), o)),
      body.animate([{ rotate: '0deg' }, { rotate: '-.55deg', offset: .3 }, { rotate: '.3deg', offset: .62 }, { rotate: '0deg' }], { duration: 520, delay: BACK * 1000 - 190, easing: 'ease-in-out' })];
    layer.addEventListener('park', () => run.forEach(a => a.finish()), { once: true });
  }, { once: true });
  return all;
}

/** Where the camera stands when it is close to the van: the sharp picture of it (VAN_OPEN.at) just fills the screen; on a phone on its side a step further back, and everywhere a little low, so that the words at the bottom leave the van free. `more` is how much closer still. */
function near(fit: HTMLElement, more = 1) {
  const all = fit.parentElement!, vw = all.clientWidth, vh = all.clientHeight, W = fit.offsetWidth, H = fit.offsetHeight, [x, y, w, h] = VAN_OPEN[vw / vh < .85 ? 'tall' : 'wide'].at.map((n, i) => n / 100 * (i % 2 ? H : W));
  const low = vh < 460 && vw > vh, s = Math.max(vw / w, vh / h) * more * (low ? .86 : 1), hold = (want: number, off: number, size: number, room: number) => Math.min(-off, Math.max(room - off - size * s, want)); // never past the edge of the picture
  return `translate(${hold(vw / 2 - fit.offsetLeft - s * (x + w / 2), fit.offsetLeft, W, vw).toFixed(1)}px, ${hold(vh * (low ? .45 : .47) - fit.offsetTop - s * (y + h / 2), fit.offsetTop, H, vh).toFixed(1)}px) scale(${s.toFixed(4)})`;
}

/** The van stands still at the edge for a moment, WAIT; at IN it is in its place and starts to open; the camera moves for LONG. In seconds. */
const WAIT = .5, IN = WAIT + BACK, LONG = IN + 11.5;

/**
 * The surprise. The van that always waited at the edge of the screen backs in to its place by the road, beeping. Then it opens: its chime plays, the camera goes to it, the hatch comes up, the lights go on, and its sign drops in on the last chord. In step with play.van(), which starts at IN.
 * Any key, button or finger skips to the end of it, where the words are and where the player chooses: go in, or look around in the street. For reduced motion it begins there. `saw` is called as soon as there is no secret left.
 */
export function opening(root: HTMLElement, fit: HTMLElement, h: { saw: () => void; enter: () => void; back: () => void; /** The camera has come back to rest. */ home: () => void; ready: () => void }) {
  const still = calm(), layer = fit.querySelector<HTMLElement>('.pv-over')!, timers: number[] = [], born = performance.now(); let there = false, gone = false, hush = () => {};
  const at = (s: number, f: () => void) => { timers.push(window.setTimeout(() => { if (root.isConnected) f(); }, s * 1000)); };
  const e = overlay('sv', `<button class="btn alt small sv-skip" data-do="skip" data-first data-back>Skip</button>
    <div class="sv-sign" aria-hidden="true"><i></i><i></i><b>Ice Cream Van</b></div>
    <div class="sv-foot"><div class="plate sv-words" role="status"></div><div class="sv-acts"></div></div>`);
  root.classList.add('is-away', 'van-near'); fit.style.transformOrigin = '0 0';
  /** The camera: in the street until the van stands, there 1.8 s later, and after that it never quite stands still. */
  const cam = still ? undefined : fit.animate([{ transform: 'none', offset: 0, easing: 'linear' }, { transform: 'none', offset: (IN + .9) / LONG, easing: 'cubic-bezier(.55, 0, .2, 1)' }, { transform: near(fit), offset: (IN + 2.7) / LONG, easing: 'cubic-bezier(.2, .5, .4, 1)' }, { transform: near(fit, 1.05), offset: 1 }], { duration: LONG * 1000, fill: 'both' });
  const stay = () => { fit.style.transform = near(fit, 1.05); };
  /** The end of it, reached or skipped to. */
  function hold() {
    if (there) return; there = true; h.saw(); root.classList.add('van-lit'); e.classList.add('lit', 'told');
    e.querySelector('.sv-words')!.innerHTML = '<b>You won every cup, so it opens for you.</b><small>Three races are waiting inside.</small>';
    e.querySelector('.sv-acts')!.innerHTML = `<button class="btn" data-do="enter" data-first>Go in${icon('next')}</button><button class="btn alt" data-do="back" data-back>Look around</button>`; e.querySelector('.sv-skip')!.remove(); h.ready();
  }
  function skip() { if (there || performance.now() - born < 450) return; timers.forEach(clearTimeout); root.classList.remove('van-away'); hush(); e.classList.add('quick'); layer.querySelectorAll('.sv-hatch').forEach(x => x.remove()); layer.dispatchEvent(new Event('park')); cam?.finish(); hold(); }
  stay();
  at(still ? .1 : IN + .4, () => { hush = play.van(); });
  if (still) hold(); else {
    root.classList.add('van-away'); at(WAIT, () => { layer.dispatchEvent(new Event('drive')); root.classList.remove('van-away'); }); for (let k = 0; k < 4; k++) at(WAIT + .1 + k * .52, play.reverse);
    at(IN + 2.9, () => layer.dispatchEvent(new Event('hatch'))); at(IN + 4.1, () => { root.classList.add('van-lit'); e.classList.add('lit'); });
    at(IN + 4.6, () => { e.classList.add('signed'); shower(e, 2, '#ff8fb8', true); }); at(IN + 5.5, hold);
  }
  const off = new AbortController(), o = { capture: true, signal: off.signal };
  addEventListener('keydown', k => { if (!e.isConnected) { off.abort(); return; } if (there || k.metaKey || k.ctrlKey) return; k.preventDefault(); k.stopImmediatePropagation(); if (!k.repeat) { unlock(); skip(); } }, o);
  addEventListener('resize', () => { if (!e.isConnected) { off.abort(); return; } cam?.cancel(); stay(); }, o); e.addEventListener('pointerdown', skip);
  /** Away from the van again, back to the whole street. */
  function leave() {
    gone = true; off.abort(); e.remove(); root.classList.remove('is-away');
    const from = getComputedStyle(fit).transform; cam?.cancel(); fit.style.transform = ''; const done = () => { if (!root.isConnected) return; root.classList.remove('van-near'); fit.style.transformOrigin = ''; h.home(); }; h.back(); if (still) done(); else fit.animate([{ transform: from }, { transform: 'none' }], { duration: 1000, easing: 'cubic-bezier(.5, 0, .2, 1)' }).finished.then(done, () => {});
  }
  onDo(e, w => { if (gone) return; if (w === 'skip') skip(); else if (w === 'back') leave(); else { gone = true; off.abort(); hush(); h.enter(); } });
}
