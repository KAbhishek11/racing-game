import { describe, expect, it } from 'vitest';
import { Governor, ladder } from '../src/quality';

/** Runs `s` seconds of racing on a computer that needs `cost` ms for a full picture, on a 60 Hz screen, and tells the rungs it went through. */
function play(g: Governor, s: number, cost: (g: Governor) => number) { const seen = [g.rung]; for (let t = 0; t < s * 1000;) { const ms = Math.max(16.7, cost(g)); t += ms; if (g.frame(ms)) seen.push(g.rung); } return seen; }
const pixels = (g: Governor) => g.rung.scale ** 2 * (g.rung.tier === 2 ? 1 : .4), best = { tier: 2, scale: 1 };

describe('picture quality', () => {
  it('never goes more than one tier down, nor to a coarse picture', () => { for (const t of [0, 1, 2]) for (const r of ladder(t)) { expect(r.tier).toBeGreaterThanOrEqual(Math.max(0, t - 1)); expect(r.scale).toBeGreaterThan(.6); } });
  it('stays at its best on a quick computer, whatever hitches there are', () => { const g = new Governor(2); let n = 0; expect(play(g, 120, () => ++n % 40 ? 9 : 120)).toEqual([best]); });
  it('comes back once other programs are done', () => {
    const g = new Governor(2); play(g, 12, g => 10 + 40 * pixels(g)); expect(g.rung).not.toEqual(best);
    play(g, 90, () => 9); if (g.rung.tier < 2) g.fresh(1000); play(g, 5, () => 9); expect(g.rung).toEqual(best);
  });
  it('starts the next race at its best again', () => { const g = new Governor(2); play(g, 12, g => 10 + 40 * pixels(g)); expect(g.fresh(3e5)).toBe(true); expect(g.rung).toEqual(best); });
  it('settles on a slow computer, and seldom tries more', () => {
    const g = new Governor(2), cost = (g: Governor) => 6 + 18 * pixels(g); play(g, 60, cost); const later = play(g, 600, cost); expect(later.length).toBeLessThan(16); expect(cost(g)).toBeLessThan(30);
  });
  it('keeps the picture when the browser itself holds the frames back', () => { const g = new Governor(2); play(g, 30, () => 33.3); expect(g.rung).toEqual(best); expect(play(g, 45, () => 33.3)).toEqual([best]); });
});
