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
/** Browsers only hand out the clipboard on a safe address, which a computer at home does not have; the old way still works there. */
export async function copy(text: string) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* the old way */ }
  const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;opacity:0;user-select:text;-webkit-user-select:text'; document.body.append(t); t.select(); let ok = false; try { ok = document.execCommand('copy'); } catch { /* by hand, then */ } t.remove(); return ok;
}
