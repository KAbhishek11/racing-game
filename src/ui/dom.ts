export const ui = () => document.getElementById('ui')!;
export const $ = <T extends HTMLElement>(q: string) => ui().querySelector<T>(q)!;
export const clock = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`;
export const ordinal = (n: number) => ['ST', 'ND', 'RD', 'TH'][Math.min(n, 4) - 1];
/** Replaces whatever is on screen. */
export function mount(html: string) { ui().innerHTML = html; return ui().firstElementChild as HTMLElement; }
/** Lays a sheet over the race. `data-layer` keeps keyboard and gamepad focus inside the top one. */
export function overlay(cls: string, html: string) { const e = document.createElement('div'); e.className = cls; e.dataset.layer = ''; e.innerHTML = html; ui().append(e); return e; }
/** Calls `f` with the value of data-do on the button that was pressed. */
export function onDo(root: HTMLElement, f: (what: string, button: HTMLElement) => void) { root.addEventListener('click', e => { const b = (e.target as Element).closest<HTMLElement>('[data-do]'); if (b && root.contains(b)) f(b.dataset.do!, b); }); }
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
