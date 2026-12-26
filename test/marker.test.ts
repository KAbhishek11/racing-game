import { beforeAll, describe, expect, it, vi } from 'vitest';
import { PerspectiveCamera, Vector3 } from 'three';
vi.mock('../src/ui/marker.css', () => ({}));
type M = typeof import('../src/ui/marker'); let m: M; beforeAll(async () => { m = await import('../src/ui/marker'); });

const SCREENS: [string, number, number, boolean][] = [['desk', 1280, 720, false], ['phone', 844, 390, true], ['upright', 390, 844, true]];
/** Looking along -z from the middle of nowhere. */
const eye = (w: number, h: number) => { const c = new PerspectiveCamera(60, w / h, .3, 2400); c.updateMatrixWorld(); return c; };

describe.each(SCREENS)('the marker for the next hoop, %s', (_, w, h, thumbs) => {
  const at = (x: number, y: number, z: number, was = false) => m.spot(new Vector3(x, y, z), 6, eye(w, h), w, h, thumbs, was), ways: [string, number, number, number][] = [['left', -300, 0, -40], ['right', 300, 0, -40], ['up', 0, 300, -40], ['down', 0, -300, -40], ['behind, left', -20, 4, 60], ['behind, right', 20, 4, 60], ['dead behind', 0, 0, 60], ['beside', 40, 0, 0]];
  it('sits on a hoop that is on the picture, and is bigger the nearer it is', () => {
    const s = at(0, 0, -60), near = at(0, 0, -30); expect(s).toMatchObject({ seen: true, x: w / 2, y: h / 2 }); expect(near.size).toBeCloseTo(s.size * 2, 5); expect(s.size).toBeCloseTo(6 / 60 * h / 2 / Math.tan(Math.PI / 6), 3);
    const up = at(3, 5, -60); expect(up.seen).toBe(true); expect(up.x).toBeGreaterThan(w / 2); expect(up.y).toBeLessThan(h / 2);
  });
  it('points the right way round when it is not', () => {
    const o = m.track(w, h, thumbs); for (const [name, x, y, z] of ways) {
      const s = at(x, y, z); expect(s.seen, name).toBe(false); expect(Number.isFinite(s.x + s.y + s.turn), name).toBe(true);
      if (Math.abs(x) > 1) expect(Math.sign(s.x - w / 2), name).toBe(Math.sign(x)); if (z < 0 && y) expect(Math.sign(o.y - s.y), name).toBe(Math.sign(y));
      expect(Math.cos(s.turn) * (s.x - o.x) + Math.sin(s.turn) * (s.y - o.y), name).toBeGreaterThan(0);
    }
  });
  it('keeps the arrow on the screen and off the panels and thumb controls', () => {
    const near = thumbs ? 26 : 32, panels = thumbs ? h > w ? [[0, 0, w, 146], [w - 126, h - 224, w, h], [0, h - 142, 146, h]] : [[0, 0, 150, 140], [w - 126, 0, w, 146], [w - 126, h - 224, w, h], [w - 204, h - 92, w, h], [0, h - 142, 146, h]] : [[0, 0, 270, 150], [0, h - 150, 200, h], [w - 262, h - 110, w, h], [w - 180, 0, w, 72]];
    for (let a = 0; a < 6.28; a += .05) { const s = at(Math.cos(a) * 900, Math.sin(a) * 900, -10); expect(s.seen).toBe(false); for (const [x0, y0, x1, y1] of panels) expect(Math.hypot(s.x - Math.min(x1, Math.max(x0, s.x)), s.y - Math.min(y1, Math.max(y0, s.y))), `${a.toFixed(2)} at ${s.x | 0},${s.y | 0}`).toBeGreaterThan(near); expect(s.x > near && s.x < w - near && s.y > near && s.y < h - near).toBe(true); }
  });
  it('does not flicker between the two at the edge', () => { const x = 60 * Math.tan(Math.PI / 6) * w / h * .91; expect(at(x, 0, -60).seen).toBe(false); expect(at(x, 0, -60, true).seen).toBe(true); });
});
