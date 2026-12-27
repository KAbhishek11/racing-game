import './backdrop.css';

const url = (name: string) => `${import.meta.env.BASE_URL}cover/${name}.webp`;
let el: HTMLElement | undefined;
/** Lays the photograph of a race behind the canvas, or takes it away. `empty` is the same place with nobody in it, framed as on the first page ('home') or as in the garage ('room'), so that nothing moves when the living picture comes. The canvas stays out of sight until `alive()` says that it has the living picture. */
export function backdrop(race?: string, empty?: 'home' | 'room') {
  document.body.classList.toggle('waiting', !!race); if (!race) { el?.remove(); el = undefined; return; }
  const name = race + (empty ? `_${empty}` : ''); if (el?.dataset.of === name) return;
  el?.remove(); el = document.createElement('div'); el.className = 'backdrop'; el.dataset.of = name; el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `<picture><source media="(max-aspect-ratio: 85/100)" srcset="${url(`${name}_tall`)}"><img alt="" src="${url(name)}"></picture>`;
  document.getElementById('game')!.before(el);
}
export const alive = () => document.body.classList.remove('waiting');
