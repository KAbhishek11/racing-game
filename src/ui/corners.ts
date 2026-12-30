import { Path } from '../path';

export interface Corner { from: number; to: number; dir: -1 | 1 | 0; /** 1 is a hairpin, 6 barely a bend. */ grade: number; angle: number; label: string; /** How sharp it is at its sharpest: one over the radius. */ k?: number }
/** Reads the bends, loops and jumps out of a course, so they can be called before they arrive. */
export function corners(path: Path): Corner[] {
  const n = path.n, out: Corner[] = [], min = path.halfWidth > 5.2 ? .02 : .017; let i0 = 0; while (i0 < n && Math.abs(path.k[i0]) > min) i0++;
  const kind = (i: number) => path.loop[i] ? 'loop' : path.gap[i] ? 'gap' : Math.abs(path.k[i]) > min ? path.k[i] > 0 ? 'r' : 'l' : '';
  for (let j = 0; j < n;) {
    const k = kind((i0 + j) % n); if (!k) { j++; continue; }
    let e = j, sum = 0, peak = 0, quiet = 0, last = j;
    while (e < n && quiet < 5) { const q = kind((i0 + e) % n); if (q === k) { quiet = 0; last = e; const c = path.k[(i0 + e) % n]; sum += c * path.ds; peak = Math.max(peak, Math.abs(c)); } else if (q) break; else quiet++; e++; }
    const from = (i0 + j) % n * path.ds, to = from + (last - j) * path.ds, turn = Math.abs(sum), radius = 1 / Math.max(peak, 1e-3); j = Math.max(last + 1, j + 1);
    if (k === 'loop') out.push({ from, to, dir: 0, grade: 0, angle: 0, label: 'Loop' }); else if (k === 'gap') out.push({ from, to, dir: 0, grade: 0, angle: 0, label: 'Jump' });
    else if (turn > .45) { const grade = radius < 10 && turn > 2 ? 1 : radius < 16 && turn > 1.8 ? 2 : radius < 20 ? 3 : radius < 28 ? 4 : radius < 40 ? 5 : 6; out.push({ from, to, dir: k === 'r' ? 1 : -1, grade, angle: Math.min(180, turn * 57.3), label: grade < 2 ? 'Hairpin' : '', k: peak }); }
  }
  return out.sort((a, b) => a.from - b.from);
}
/** Arrow that bends as far as the corner does. */
export function arrowPath(c: Corner) {
  if (c.label === 'Loop') return 'M6 38 H22 A13 13 0 1 1 25 37 L42 38 M35 31 L43 38 L35 45';
  if (c.label === 'Jump') return 'M4 40 L16 30 M20 24 Q32 8 42 26 M34 23 L43 28 L45 18';
  const a = Math.max(35, Math.min(175, c.angle)) * Math.PI / 180, r = c.angle > 120 ? 7 : 9, x0 = 24 - c.dir * (a > 2 ? 8 : 6), pts: [number, number][] = [[x0, 44], [x0, 24]];
  for (let i = 1; i <= 8; i++) { const t = a * i / 8; pts.push([x0 + c.dir * r * (1 - Math.cos(t)), 24 - r * Math.sin(t)]); }
  const [ex, ey] = pts[pts.length - 1], dx = Math.sin(a) * c.dir, dy = -Math.cos(a), len = a > 2 ? 9 : 11, tx = ex + dx * len, ty = ey + dy * len, w = 7;
  pts.push([tx, ty]); const head = (s: number) => `${(tx - dx * w - dy * w * s).toFixed(1)} ${(ty - dy * w + dx * w * s).toFixed(1)}`;
  return `M${pts.map(p => p.map(v => v.toFixed(1)).join(' ')).join(' L')} M${head(1)} L${tx.toFixed(1)} ${ty.toFixed(1)} L${head(-1)}`;
}

