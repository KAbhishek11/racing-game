import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../src/ui/wipe.css', () => ({})); vi.mock('../src/audio', () => ({ play: { whoosh() {} } })); vi.mock('../src/thumb', () => ({ thumb: () => new Piece() }));
import type { Spec } from '../src/specs';

/** Just enough of a page: things that can be put into each other, and a clock that the test turns. */
class Piece {
  className = ''; dataset: Record<string, string> = {}; style: Record<string, unknown> = { setProperty() {} }; inside: Piece[] = []; on?: Piece;
  setAttribute() {} cloneNode() { return new Piece(); } append(e: Piece) { this.inside.push(e); e.on = this; } remove() { if (this.on) this.on.inside = this.on.inside.filter(x => x !== this); this.on = undefined; }
  animate(_: unknown, o: { duration: number; delay?: number }) { const a = { onfinish: undefined as (() => void) | undefined }; if (ends) setTimeout(() => a.onfinish?.(), o.duration + (o.delay ?? 0)); return a; }
}
/** Off, animations never say that they are done, as in a tab that gets no frames. */
let ends = true;
let body: Piece, page: { hidden: boolean; body: Piece; heard: Map<string, () => void> }, still = false, clicks: ((e: Event) => void) | undefined;
async function start(search = '') {
  vi.resetModules(); body = new Piece(); clicks = undefined; const heard = new Map<string, () => void>(); page = { hidden: false, body, heard };
  vi.stubGlobal('document', Object.assign(page, { createElement: () => new Piece(), addEventListener: (n: string, f: () => void) => heard.set(n, f), removeEventListener: (n: string, f: () => void) => { if (heard.get(n) === f) heard.delete(n); } }));
  vi.stubGlobal('location', { search }); vi.stubGlobal('matchMedia', () => ({ matches: still })); vi.stubGlobal('getComputedStyle', () => ({ translate: '0px' })); vi.stubGlobal('requestAnimationFrame', (f: () => void) => ends ? setTimeout(f, 16) : 0);
  vi.stubGlobal('addEventListener', (_: string, f: typeof clicks) => { clicks = f; }); vi.stubGlobal('removeEventListener', (_: string, f: typeof clicks) => { if (clicks === f) clicks = undefined; });
  return (await import('../src/ui/wipe')).cut;
}
/** Presses a button, and says whether the page got to know. */
const press = () => { let through = true; clicks?.({ stopPropagation() { through = false; }, preventDefault() {} } as Event); return through; };
const cover = () => body.inside[0], car = { id: 'plumcrunch', kind: 'car' } as Spec;
beforeEach(() => { vi.useFakeTimers(); ends = true; still = false; }); afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('from one screen to the next', () => {
  it.each([['on', 520], ['back', 520], ['race', 900]] as const)('%s: builds the new screen once, behind a full cover, and is gone in time', async (way, most) => {
    const cut = await start(), swap = vi.fn(); cut(swap, way, car); expect(swap).not.toHaveBeenCalled(); expect(press()).toBe(false);
    vi.advanceTimersByTime(140); expect(swap).not.toHaveBeenCalled(); vi.advanceTimersByTime(most - 140); expect(swap).toHaveBeenCalledOnce(); expect(body.inside).toHaveLength(0); expect(press()).toBe(true); vi.runAllTimers(); expect(swap).toHaveBeenCalledOnce(); expect(page.heard.size).toBe(0);
  });
  it('lets the new screen be pressed as soon as the cover starts to leave', async () => {
    const cut = await start(); cut(() => {}, 'on'); vi.advanceTimersByTime(151); expect(cover().style.pointerEvents).toBeUndefined(); vi.advanceTimersByTime(34); expect(cover().style.pointerEvents).toBe('none');
  });
  it('finishes the first at once when a second comes, before and after the cover is shut', async () => {
    for (const wait of [40, 155]) { const cut = await start(), did: string[] = []; cut(() => did.push('a')); vi.advanceTimersByTime(wait); cut(() => did.push('b'), 'back'); expect(did[0]).toBe('a'); vi.runAllTimers(); expect(did).toEqual(['a', 'b']); expect(body.inside).toHaveLength(0); }
  });
  it('starts afresh when the first is already leaving', async () => { const cut = await start(), did: string[] = []; cut(() => did.push('a')); vi.advanceTimersByTime(200); cut(() => did.push('b')); expect(body.inside).toHaveLength(2); vi.runAllTimers(); expect(did).toEqual(['a', 'b']); expect(body.inside).toHaveLength(0); });
  it('does not need frames or finished animations', async () => { const cut = await start(), swap = vi.fn(); ends = false; cut(swap, 'race', car); vi.runAllTimers(); expect(swap).toHaveBeenCalledOnce(); expect(body.inside).toHaveLength(0); });
  it('changes at once in a tab nobody sees, for people who want calm, and for someone who came straight to a screen', async () => {
    const swap = vi.fn(); let cut = await start(); cut(swap); page.hidden = true; page.heard.get('visibilitychange')!(); expect(swap).toHaveBeenCalledTimes(1); expect(body.inside).toHaveLength(0); vi.runAllTimers(); expect(swap).toHaveBeenCalledTimes(1);
    cut(swap); expect(swap).toHaveBeenCalledTimes(2); still = true; cut = await start(); cut(swap, 'race', car); expect(swap).toHaveBeenCalledTimes(3); still = false;
    cut = await start('?screen=street'); cut(swap); expect(swap).toHaveBeenCalledTimes(4); cut(swap); expect(swap).toHaveBeenCalledTimes(4); vi.runAllTimers(); expect(swap).toHaveBeenCalledTimes(5);
  });
  it('does not stay shut when a screen fails', async () => { const cut = await start(); cut(() => { throw new Error('no'); }); expect(() => vi.advanceTimersByTime(151)).toThrow('no'); vi.runAllTimers(); expect(body.inside).toHaveLength(0); });
});
