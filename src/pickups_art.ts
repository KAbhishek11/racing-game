/** The signs of the four power-ups. One drawing for everything: the buttons on the page, and the toys on the course, which are cut from the same outlines. On a 24 grid, y downwards. Knows nothing of the page or of three.js. */
import type { PowerId } from './power';

export type Outline = [x: number, y: number][];
const TAU = Math.PI * 2;
/** A stroke along `line` as an outline: `wide` across at each point, round at both ends. */
function band(line: Outline, wide: (t: number) => number): Outline {
  const n = line.length, l: Outline = [], r: Outline = [], way = (i: number) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(n - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; };
  line.forEach(([x, y], i) => { const [u, v] = way(i), w = wide(i / (n - 1)) / 2; l.push([x + v * w, y - u * w]); r.push([x - v * w, y + u * w]); });
  const cap = (i: number, s: number) => { const [x, y] = line[i], [u, v] = way(i), w = wide(i / (n - 1)) / 2, a = Math.atan2(v * s, u * s); return Array.from({ length: 5 }, (_, k): [number, number] => { const t = a - Math.PI / 2 + (k + 1) / 6 * Math.PI; return [x + Math.cos(t) * w, y + Math.sin(t) * w]; }); };
  return [...l, ...cap(n - 1, 1), ...r.reverse(), ...cap(0, -1)];
}
const arc = (x: number, y: number, r: (t: number) => number, a: number, b: number, n = 18): Outline => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, w = a + (b - a) * t; return [x + Math.cos(w) * r(t), y + Math.sin(w) * r(t)]; });
const mirror = (o: Outline): Outline => o.map(([x, y]): [number, number] => [24 - x, y]).reverse();

/** A lightning bolt. */
const bolt: Outline = [[14.8, .8], [3.6, 13.6], [10, 13.6], [7.6, 23.2], [20.4, 9.6], [13.6, 9.6], [17.6, .8]];
/** Goo running down from a round top. */
const goo: Outline = [...arc(12, 9.4, () => 9.4, Math.PI, TAU, 20), ...arc(19.3, 14.6, () => 2.1, 0, Math.PI, 7), ...arc(15.9, 13, () => 1.3, TAU, Math.PI, 5), ...arc(12, 20.4, () => 2.6, 0, Math.PI, 8), ...arc(8, 14.2, () => 1.4, TAU, Math.PI, 5), ...arc(4.6, 16.8, () => 2, 0, Math.PI, 7)];
/** A ram, seen from the front: two horns rolled up, and the face between them. */
const horn = band(arc(6.7, 9.8, t => 5.2 - 3.5 * t, -.42, -.42 - TAU * 1.06, 30), t => 4.1 - 2.3 * t), face: Outline = [[9.4, 8.4], [12, 7.2], [14.6, 8.4], [16, 12.6], [14.3, 20.2], [12, 22.6], [9.7, 20.2], [8, 12.6]];
/** Three gusts, each curling over at its end. */
const gust = (x0: number, y: number, x1: number, r: number, up: number): Outline => band([[x0, y], ...Array.from({ length: 7 }, (_, i): [number, number] => [x0 + (x1 - x0) * (i + 1) / 8, y]), ...arc(x1, y - up * r, t => r * (1 - .3 * t), up * Math.PI / 2, up * (Math.PI / 2 - Math.PI * 1.45), 16)], t => 3 - .9 * t);
const wind = [gust(2.4, 8.8, 12.4, 3.4, 1), gust(1.6, 13.2, 18, 3.5, 1), gust(4.6, 17.6, 12.8, 2.5, -1)];

export const SIGNS: Record<PowerId, Outline[]> = { turbo: [bolt], glue: [goo], ram: [horn, mirror(horn), face], gale: wind };
/** The ram's eyes, dark, on top of its face. */
export const EYES: Outline[] = [[[9.6, 12.1], [11.4, 13.1], [11.1, 14.6], [9.4, 14]]]; EYES.push(mirror(EYES[0]));
const draw = (o: Outline) => `M${o.map(([x, y]) => `${+x.toFixed(2)} ${+y.toFixed(2)}`).join('L')}z`;
/** The path of a sign, for an svg on a 24 grid. */
export const signPath = (id: PowerId) => SIGNS[id].map(draw).join('');
/** The sign as an icon in the colour of the text round it. */
export const powerIcon = (id: PowerId) => `<svg class="ico pow is-${id}" viewBox="0 0 24 24" aria-hidden="true"><path d="${signPath(id)}"/>${id === 'ram' ? `<path class="eye" d="${EYES.map(draw).join('')}"/>` : ''}</svg>`;
