import { type Ctx, fill, oval, poly, random } from '../art';

/** The view from the balcony: sky, clouds, coast and sea, painted on the inside of a dome. Every colour is as it looks on screen. */
/** Where the painted sun stands, in degrees: 0 out to sea, + to the south; up from the horizon. The same as `sun` of the layout, or the light on the house comes from nowhere. */
export const SUN = { az: 44, el: 33 };
/** The dome is drawn all the way round: these turn a direction in degrees into 0..1 of the picture. room_balcony.py uses the same two bends. */
const bend = (v: number, p: [number, number][]) => { let i = 1; while (i < p.length - 1 && v > p[i][0]) i++; const [a, x] = p[i - 1], [b, y] = p[i]; return x + (y - x) * (v - a) / (b - a); };
const AZ: [number, number][] = [[-180, 0], [-130, .04], [130, .96], [180, 1]], EL: [number, number][] = [[-40, 0], [0, .36], [36, .86], [90, 1]];
type RGB = [number, number, number];
const LIT: RGB = [255, 250, 238], BODY: RGB = [226, 235, 243], SHADE: RGB = [150, 182, 211], AIR: RGB = [214, 230, 236];
const step = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** One fair-weather cloud, worked out point by point: round heads on a level foot, lit from where the sun is. az, el: middle of its foot, wide and tall in degrees; X and Y: points of the picture to a degree. */
function cloud(c: Ctx, x: number, y: number, X: number, Y: number, az: number, el: number, wide: number, tall: number, seed: number) {
  const r = random(seed * 7919 + 13), W = Math.ceil(wide * 1.3 * X), H = Math.ceil(tall * 1.45 * Y), pic = document.createElement('canvas'), q = pic.getContext('2d')!, d = q.createImageData(W, H), o = d.data; pic.width = W; pic.height = H;
  // Two or three heads, one of them tallest, with small ones on their shoulders. x, y, radius in degrees, y up from the foot
  const many = 2 + (seed % 2), heads = Array.from({ length: many }, (_, i) => [((i + .5) / many * 2 - 1) * .55 + (r() - .5) * .3, i === seed % many ? 1 : .45 + r() * .3]), at: number[][] = [];
  for (const [hx, hy] of heads) { const x = hx * wide * .5, big = Math.min(hy * tall * .44, wide * .24); at.push([x, hy * tall - big, big], [x - big * .9, hy * tall * .42, big * .82], [x + big * .95, hy * tall * .36, big * .76]); for (let i = 0; i < 9; i++) { const a = (i / 8 * 1.3 - .15) * Math.PI + r() * .3, s = big * (.28 + r() * .26); at.push([x + Math.cos(a) * big * .92, hy * tall - big + Math.sin(a) * big * .92, s]); } }
  for (let i = 0; i < 24; i++) { const t = (i + .5) / 24 * 2 - 1, s = tall * (.09 + .19 * (1 - t * t)) * (.8 + r() * .5); at.push([t * wide * .5, s * (.5 + r() * .5), s]); }
  // Ripples in its outline, the same few waves for all of them
  const f = [1.9, 3.1, 5.3, 8.9].map(k => [k * 2.2 / Math.sqrt(tall), r() * 6, r() * 6, .085 / k * Math.sqrt(tall)]), turn = (SUN.az - az) * Math.PI / 180, sx = Math.sin(turn) * .75, sz = -Math.cos(turn) * .55, sy = .62, veil = Math.max(0, .72 - el / 16);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let u = (i - W / 2) / X, v = (H * .86 - j) / Y; if (v < -tall * .2) continue; const u0 = u, v0 = v; for (const [k, a, b, much] of f) { u += Math.sin(v0 * k + a + u0 * k * .4) * much; v += Math.sin(u0 * k + b - v0 * k * .5) * much; }
    let e = 0, w = 0, nx = 0, ny = 0, nz = 0; for (const [bx, by, br] of at) { const dx = (u - bx) / br, dy = (v - by) / br, s = 1 - dx * dx - dy * dy; if (s <= 0) continue; if (s > e) e = s; const k = s * s * br; w += k; nx += dx * k; ny += dy * k; nz += Math.sqrt(s) * k; }
    const a = step(0, .34, e) * step(-tall * .1, tall * .1, v); if (!a) continue; const l = Math.hypot(nx, ny, nz) || 1, lam = (nx * sx + ny * sy + nz * sz) / l, thin = (1 - step(.1, .7, e)) * Math.max(0, -sz), high = v / tall;
    const s = step(-.55, .75, lam + (high - .35) * .7 + thin * .7), o4 = (j * W + i) * 4; for (let k = 0; k < 3; k++) { const col = s < .5 ? SHADE[k] + (BODY[k] - SHADE[k]) * s * 2 : BODY[k] + (LIT[k] - BODY[k]) * (s * 2 - 1); o[o4 + k] = col + (AIR[k] - col) * veil; } o[o4 + 3] = 255 * a * (.97 - .3 * veil); }
  q.putImageData(d, 0, 0); c.drawImage(pic, x - W / 2, y - H * .86);
}

export function bay(c: Ctx, w: number, h: number) {
  const X_ = (a: number) => bend(a, AZ) * w, Y_ = (e: number) => (1 - bend(e, EL)) * h, n = Y_(0), r = random(23), X = X_(1) - X_(0), Y = Y_(0) - Y_(1), D = Y_(-1) - n, sx = X_(SUN.az), sy = Y_(SUN.el);
  const grad = (y0: number, y1: number, s: [number, string][]) => { const g = c.createLinearGradient(0, y0, 0, y1); s.forEach(([k, q]) => g.addColorStop(k, q)); return g; };
  /** Light that thins out to all sides, wide and high in degrees. */
  const glow = (x: number, y: number, a: number, b: number, q: string, s: [number, number][]) => { c.save(); c.translate(x, y); c.scale(a * X, b * Y); const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); s.forEach(([k, v]) => g.addColorStop(k, `rgba(${q},${v})`)); c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore(); };
  // Clean blue above, pale over the water, warm only round the sun and below it
  c.fillStyle = grad(0, n, [[0, '#2f78c4'], [.14, '#3a86cf'], [.42, '#5ba3df'], [.68, '#8cc2e8'], [.86, '#b9dcef'], [1, '#d9ecf1']]); c.fillRect(0, 0, w, n + 1);
  c.save(); c.beginPath(); c.rect(0, 0, w, n); c.clip(); glow(sx, n, 80, 11, '255,238,208', [[0, .72], [.35, .34], [1, 0]]); glow(sx, sy, 58, 52, '255,240,212', [[0, .7], [.08, .52], [.2, .3], [.42, .13], [.7, .03], [1, 0]]); glow(sx, sy, 7, 7, '255,251,236', [[0, 1], [.2, 1], [.27, .7], [.5, .3], [1, 0]]);
  // High, thin streaks of ice
  for (const [a, e, l] of [[-104, 27, 17], [-60, 31, 21], [-6, 28, 19], [84, 29, 20], [118, 25, 15]]) { c.save(); c.translate(X_(a), Y_(e)); c.scale(X, Y); c.rotate(-.13); for (let k = 0; k < 46; k++) { const x = (r() + r() - 1) * l, y = (r() + r() - 1) * 2.6 + x * x * .006, b = 2.5 + r() * 6, t = .16 + r() * .55; c.save(); c.translate(x, y); c.rotate(-.05 - r() * .12); c.scale(b, t); const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgba(255,255,255,${.07 + r() * .1})`); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore(); } c.restore(); }
  // Clouds, the far low ones first
  [[-112, 2.6, 13, 2.6], [-86, 3, 17, 3], [-58, 2.2, 12, 2.2], [-33, 2.8, 15, 2.7], [-6, 2, 10, 1.8], [44, 2.3, 13, 2.3], [70, 2.8, 16, 3], [98, 2.6, 14, 2.6], [122, 3, 15, 3],
    [-122, 8, 25, 7.5], [-92, 11.5, 34, 11], [-50, 8.5, 27, 8], [-19, 6.4, 16, 4.6], [58, 7.6, 24, 7], [92, 11, 33, 10.5], [124, 8, 25, 7.5]].forEach(([a, e, wide, tall], i) => cloud(c, X_(a), Y_(e), X, Y, a, e, wide, tall, i + 3)); c.restore();
  // Sea: pale only along the horizon, then clear blue, deep further in, greener close to the shore
  c.fillStyle = grad(n, h, [[0, '#8dc0d8'], [.02, '#6fb0d0'], [.08, '#4798c2'], [.22, '#2b83b2'], [.5, '#1d6f9f'], [1, '#175f88']]); c.fillRect(0, n, w, h - n);
  c.save(); c.beginPath(); c.rect(0, n, w, h - n); c.clip(); for (const s of [-1, 1]) glow(X_(s * 104), h * .9, 46, 24, '64,178,182', [[0, .6], [.5, .3], [1, 0]]); glow(sx, n, 30, 9, '255,236,204', [[0, .62], [.4, .26], [1, 0]]); glow(sx, Y_(-SUN.el * .62), 24, 22, '255,240,212', [[0, .2], [1, 0]]);
  for (let i = 0; i < 1500; i++) { const e = .5 + r() ** 1.8 * 39, k = e / 40; c.globalAlpha = .05 + r() * .1; oval(c, r() * w, n + e * D, X * (.4 + k * 1.9), D * (.03 + k * .2), i % 3 ? '#14547f' : '#a9dbe8'); }
  for (let i = 0; i < 620; i++) { const e = .3 + r() ** 1.5 * 39, k = e / 40; c.globalAlpha = (.25 + r() * .5) * (1 - k * .55); oval(c, sx + (r() + r() - 1) * X * (7 + e * .42), n + e * D, X * (.16 + k * 1.1), D * (.035 + k * .2), '#fff1cd'); } c.restore(); c.globalAlpha = 1;
  // Coast in three depths. Each is one clean outline, bluer the further off, with the light on the sides that face the sun and mist at its foot
  const land = (a0: number, a1: number, hi: number, top: string, foot: string, seed: number, trees = 0) => { const up = (t: number) => hi * Math.max(0, Math.sin(Math.PI * Math.min(1, t))) ** .62 * (.74 + .16 * Math.sin(t * 9 + seed) + .09 * Math.sin(t * 23 + seed * 2) + .035 * Math.sin(t * 61 + seed)), p = [X_(a0), n + 1.5]; for (let i = 0; i <= 90; i++) p.push(X_(a0 + (a1 - a0) * i / 90), Y_(up(i / 90))); p.push(X_(a1), n + 1.5);
    c.globalAlpha = 1; const g = grad(Y_(hi), n, [[0, top], [1, foot]]); poly(c, p, foot); c.save(); c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.clip(); c.fillStyle = g; c.fillRect(X_(a0), Y_(hi * 1.1), X_(a1) - X_(a0), n + 2 - Y_(hi * 1.1));
    const to = Math.sign(SUN.az - (a0 + a1) / 2); for (let i = 0; i < 26 * hi; i++) { const t = r(), e = up(t) * (.1 + r() * .95), a = a0 + (a1 - a0) * t, s = (.3 + r() * .5) * Math.sqrt(hi); c.globalAlpha = .10 + r() * .1; oval(c, X_(a), Y_(e), s * X * 1.5, s * Y * .5, '#3f6f86', to * .5); c.globalAlpha = .12 + r() * .12; oval(c, X_(a + to * s * .8), Y_(e + s * .2), s * X, s * Y * .34, '#ffe9bd', to * .5); }
    for (let i = 0; i < trees; i++) { const t = .02 + r() * .96, e = up(t) * (.12 + r() * .86); c.globalAlpha = .28 + r() * .25; oval(c, X_(a0 + (a1 - a0) * t), Y_(e), X * (.12 + r() * .24), Y * (.08 + r() * .14), ['#4f7a6c', '#5f8b74', '#7fa07c'][i % 3]); }
    c.globalAlpha = 1; c.fillStyle = grad(Y_(hi * .5), n, [[0, 'rgba(206,227,234,0)'], [1, 'rgba(206,227,234,.5)']]); c.fillRect(X_(a0), Y_(hi * .5), X_(a1) - X_(a0), n + 2 - Y_(hi * .5)); c.restore(); };
  land(-128, -46, 2.7, '#93b7d2', '#a9c9db', 1); land(76, 132, 2.9, '#97b9d1', '#adcbda', 4); land(-36, -25, 1.7, '#86aeca', '#9fc3d6', 2); land(-23, -19, .7, '#8fb5ce', '#a5c7d8', 5); land(-176, -78, 6.4, '#6f9c9c', '#94b9bd', 3, 700); land(86, 176, 6.8, '#789f96', '#9bbcb9', 6, 700);
  // White villages on the slopes, a strip of beach
  for (let i = 0; i < 64; i++) { const s = i % 2 ? 1 : -1, a = s * (s > 0 ? 97 : 90) + s * r() * 26, e = .25 + r() * r() * 2.4, q = Y * (.16 + r() * .2), x = X_(a), y = Y_(e), u = q * .62; c.globalAlpha = .86; fill(c, '#fdf6e8', x, y - q, u * 1.3, q); fill(c, '#b9c9d3', x + (s > 0 ? u * 1.3 : -u * .4), y - q, u * .4, q); fill(c, '#d39277', x - u * .5, y - q - 1.4, u * 2.2, 1.6); }
  c.globalAlpha = .75; for (const [a0, a1] of [[-108, -86], [94, 116]]) { c.fillStyle = '#f3ead6'; c.fillRect(X_(a0), n, X_(a1) - X_(a0), 1.6); } c.globalAlpha = 1;
  // Sails
  for (const [a, k, q] of [[-52, .6, '#fffdf6'], [-44, .4, '#f4efe4'], [-12, .9, '#fffdf6'], [2, .5, '#f6ead8'], [41, .75, '#fffdf6'], [63, .5, '#ef8f66'], [-68, .5, '#fffdf6']] as const) { const x = X_(a), y = n + (.35 + k * .7) * D, u = X * 1.5 * k, v = Y * 1.9 * k; poly(c, [x, y - v * .08, x, y - v, x + u * .62, y - v * .12], q); poly(c, [x - u * .08, y - v * .12, x - u * .08, y - v * .82, x - u * .5, y - v * .12], '#dde4e6'); poly(c, [x - u * .62, y - v * .07, x + u * .7, y - v * .07, x + u * .5, y + v * .06, x - u * .45, y + v * .06], '#54606e'); c.globalAlpha = .3; oval(c, x, y + v * .2, u * .5, v * .09, '#ffffff'); c.globalAlpha = 1; }
}
