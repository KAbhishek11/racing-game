import { calm } from './dom';

const PRESS = '.btn, .ib, .key', BITS = 9;
/** Small chips of the button's own plastic jump off it, once. */
function bits(b: HTMLElement) {
  const r = b.getBoundingClientRect(), box = document.createElement('div'), c = getComputedStyle(b).getPropertyValue('--face'); if (!r.width) return; box.className = 'bits'; box.setAttribute('aria-hidden', 'true'); box.style.setProperty('--c', c);
  for (let i = 0; i < BITS; i++) {
    const e = document.createElement('i'), t = (i + .5 + (Math.random() - .5) * .7) / BITS, x = r.x + r.width * t, y = r.y + r.height * .15, out = (t - .5) * r.width * .5, high = 34 + Math.random() * 46, turn = (Math.random() - .5) * 620; box.append(e);
    e.animate([{ transform: `translate(${x}px, ${y}px) scale(.5)`, easing: 'cubic-bezier(.1, .7, .4, 1)' }, { transform: `translate(${x + out * .7}px, ${y - high}px) rotate(${turn * .5}deg)`, opacity: 1, offset: .4, easing: 'cubic-bezier(.5, 0, .9, .5)' }, { transform: `translate(${x + out * 1.25}px, ${y + 60}px) rotate(${turn}deg) scale(.6)`, opacity: 0 }], { duration: 520 + Math.random() * 160, fill: 'both' });
  }
  document.body.append(box); setTimeout(() => box.remove(), 720);
}
/** How every button answers a press, set up once. CSS does the finger and the mouse; keys and gamepads get the same movement here. */
export function feel() {
  document.addEventListener('click', e => {
    const b = (e.target as Element | null)?.closest?.<HTMLElement>(PRESS); if (!b) return;
    if (!e.detail) { b.classList.add('down'); setTimeout(() => b.classList.remove('down'), 110); }
    if (b.matches('.btn:not(.alt)') && !calm()) bits(b);
  }, true);
}
