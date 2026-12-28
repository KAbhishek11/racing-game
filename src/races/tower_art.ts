import { Art, Ctx, age, cloth, fill, grain, oval, poly, random, serif, tree } from '../art';

const TAU = Math.PI * 2;
const line = (c: Ctx, p: number[], col: string, w: number) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
const circle = (c: Ctx, x: number, y: number, r: number, col: string, w: number) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); };

/** The big opal dial seen from inside: evening sun behind it, iron numerals and the shadows of the hands the wrong way round. */
function dial(c: Ctx, w: number) {
  const m = w / 2, r = random(31), ink = '#24160c'; fill(c, '#e9b465');
  const g = c.createRadialGradient(m * .82, m * 1.14, 20, m, m, m); g.addColorStop(0, '#ffe3a6'); g.addColorStop(.35, '#f6c878'); g.addColorStop(.75, '#e09f4e'); g.addColorStop(1, '#b4702e'); c.fillStyle = g; c.fillRect(0, 0, w, w);
  c.filter = 'blur(14px)'; for (let i = 0; i < 130; i++) { const a = r() * TAU, q = Math.sqrt(r()) * m; c.globalAlpha = .07 + r() * .08; oval(c, m + Math.cos(a) * q, m + Math.sin(a) * q, 30 + r() * 90, 16 + r() * 40, i % 2 ? '#fff6da' : '#c47c34', r() * 3); } c.globalAlpha = 1; c.filter = 'none';
  c.save(); c.translate(m, m); c.scale(-1, 1);
  // shadows of the hands, soft because they hang outside
  c.filter = `blur(${w * .006}px)`; for (const [a, l, q] of [[-50, .5, .045], [60, .84, .03]]) { c.save(); c.rotate(a * Math.PI / 180); poly(c, [-m * q * .8, m * .17, m * q * .8, m * .17, m * q * .55, 0, m * q * 1.25, -m * l * .62, 0, -m * l, -m * q * 1.25, -m * l * .62, -m * q * .55, 0], 'rgba(40,22,10,.78)'); c.restore(); } oval(c, 0, 0, m * .075, m * .075, 'rgba(40,22,10,.85)'); c.filter = 'none';
  for (const [q, l] of [[.985, .05], [.895, .012], [.665, .014], [.3, .012]]) circle(c, 0, 0, m * q, ink, m * l);
  for (let i = 0; i < 60; i++) { c.save(); c.rotate(i * TAU / 60); fill(c, ink, -m * (i % 5 ? .006 : .013), -m * .955, m * (i % 5 ? .012 : .026), m * .055); c.restore(); }
  for (let i = 0; i < 12; i++) { c.save(); c.rotate((i + .5) * TAU / 12); fill(c, ink, -m * .005, -m * .665, m * .01, m * .365); c.restore(); }
  const wide: Record<string, number> = { I: .042, V: .092, X: .092 };
  ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((t, h) => {
    c.save(); c.rotate(h * TAU / 12); c.translate(0, -m * .78); let x = -[...t].reduce((s, k) => s + wide[k], 0) / 2; const top = -.088, low = .088;
    for (const k of t) { const e = x + wide[k] / 2, P = (...p: number[]) => poly(c, p.map(v => v * m), ink); x += wide[k];
      if (k === 'I') { P(e - .0125, top, e + .0125, top, e + .0125, low, e - .0125, low); for (const y of [top, low]) P(e - .021, y - .006, e + .021, y - .006, e + .021, y + .006, e - .021, y + .006); }
      else if (k === 'V') { P(e - .04, top, e - .012, top, e + .012, low, e - .004, low); P(e + .034, top, e + .042, top, e + .006, low, e - .002, low); }
      else { P(e - .042, top, e - .014, top, e + .042, low, e + .014, low); P(e + .034, top, e + .042, top, e - .034, low, e - .042, low); } }
    c.restore();
  });
  c.restore(); const d = c.createRadialGradient(m, m, m * .8, m, m, m); d.addColorStop(0, 'rgba(90,52,20,0)'); d.addColorStop(1, 'rgba(90,52,20,.34)'); c.fillStyle = d; c.fillRect(0, 0, w, w);
}

/** Same order as SPINES in tools/blender/room_tower_props.py: sixteen across, two rows. */
const SPINES = ['#7d2f28', '#24465e', '#b98a3a', '#33523f', '#d9cba8', '#5d3350', '#2c2a31', '#a9572f', '#4f7387', '#6f7a44', '#8a6a4a', '#432f55', '#1f5a5c', '#93402f', '#c4a878', '#3b3f58'];
const TITLES = ['The Slow Hour', 'Harbour Lights', 'Bees in June', 'Ferns & Mosses', 'Letters Home', 'The Plum Tree', 'Night Trains', 'Foxes', 'Knots', 'Orchard Year', 'Old Clocks', 'The Lantern', 'Tides', 'Red Kite', 'Bread', 'Stars I', 'Pear & Quince', 'Moor Walks', 'Gold Thread', 'Garden Birds', 'My Island', 'Violets', 'Owls', 'The Kiln', 'Rivers', 'Moths', 'Saddlery', 'Bell Songs', 'Sea Glass', 'Chimneys', 'Wheat', 'Stars II'];
function spines(c: Ctx, w: number, h: number) {
  const r = random(77), sw = w / 16, sh = h / 2;
  TITLES.forEach((t, i) => {
    const x = i % 16 * sw, y = Math.floor(i / 16) * sh, col = SPINES[i % 16], pale = i % 16 === 4 || i % 16 === 14 || i % 16 === 2, ink = pale ? '#4a2c1c' : ['#e6c67c', '#f0e4c6', '#dcb566'][i % 3], m = x + sw / 2;
    c.save(); c.beginPath(); c.rect(x, y, sw, sh); c.clip(); fill(c, col, x, y, sw, sh); const g = c.createLinearGradient(x, 0, x + sw, 0); g.addColorStop(0, 'rgba(0,0,0,.34)'); g.addColorStop(.3, 'rgba(255,255,255,.14)'); g.addColorStop(.6, 'rgba(255,255,255,.05)'); g.addColorStop(1, 'rgba(0,0,0,.38)'); 
    const label = i % 4 === 1; if (label) fill(c, ['#8f2f26', '#efe2c4', '#20302f', '#d9bf84'][(i >> 2) % 4], x, y + sh * .14, sw, sh * .5);
    for (const q of i % 3 ? [.07, .1, .9, .93] : [.05, .22, .72, .9, .94]) fill(c, ink, x, y + sh * q, sw, i % 2 ? 3 : 5);
    if (i % 5 === 0) for (const q of [.26, .4, .54, .68]) { fill(c, 'rgba(255,255,255,.18)', x, y + sh * q, sw, 4); fill(c, 'rgba(0,0,0,.35)', x, y + sh * q + 4, sw, 5); }
    c.translate(m, y + sh * .4); c.rotate(Math.PI / 2); serif(c, t, 0, sw * .16, Math.min(sw * .48, sh * .92 / t.length), label ? (['#f0dca4', '#5a2a1c', '#e6c67c', '#4a2c1c'][(i >> 2) % 4]) : ink, i % 2 ? 'italic 700' : '700'); c.setTransform(1, 0, 0, 1, 0, 0);
    oval(c, m, y + sh * .82, sw * .15, sw * .15, ink); oval(c, m, y + sh * .82, sw * .08, sw * .08, col); c.fillStyle = g; c.fillRect(x, y, sw, sh);
    for (let k = 0; k < 40; k++) { c.globalAlpha = .1 + r() * .25; const e = r() < .5 ? r() * 8 : sh - r() * 8; fill(c, '#e8d6b4', x + r() * sw, y + e, 2 + r() * 9, 1 + r() * 3); } c.globalAlpha = 1; c.restore();
  });
  cloth(c, .22, 0, 0, w, h);
}

/** Old school globe: faded sea, invented coasts, fine graticule. */
function globe(c: Ctx, w: number, h: number) {
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#dfe0cc'); g.addColorStop(.2, '#8fb0ab'); g.addColorStop(.8, '#7fa3a2'); g.addColorStop(1, '#dcdcc8'); fill(c, '#8fb0ab'); c.fillStyle = g; c.fillRect(0, 0, w, h); const r = random(12);
  for (const [x, y, a, b, col, n] of [[.2, .33, .11, .15, '#d9b46c', 1], [.29, .66, .055, .17, '#a9b878', 2], [.52, .3, .09, .1, '#c98f62', 3], [.55, .58, .075, .16, '#dcc487', 4], [.74, .33, .17, .14, '#b9bf83', 5], [.85, .7, .06, .06, '#cf9b6a', 6], [.42, .15, .05, .05, '#ece6d2', 7]] as [number, number, number, number, string, number][]) {
    const p: number[] = []; for (let i = 0; i < 64; i++) { const t = i / 64 * TAU, k = 1 + .22 * Math.sin(t * 3 + n) + .13 * Math.sin(t * 7 + n * 2) + .08 * Math.sin(t * 13 + n * 5) + r() * .05; p.push((x + Math.cos(t) * a * k) * w, (y + Math.sin(t) * b * k) * h); }
    c.shadowColor = 'rgba(40,70,70,.6)'; c.shadowBlur = 9; poly(c, p, col); c.shadowBlur = 0; line(c, [...p, p[0], p[1]], '#6b5232', 2.2);
    for (let i = 0; i < 5; i++) { const u = (x + (r() - .5) * a) * w, v = (y + (r() - .5) * b) * h; line(c, [u - 12, v + 8, u - 4, v - 6, u + 3, v + 5, u + 10, v - 8, u + 17, v + 8], 'rgba(90,60,30,.6)', 2); }
  }
  for (let i = 0; i <= 24; i++) fill(c, 'rgba(60,50,30,.25)', i / 24 * w, 0, 1.4, h); for (let i = 1; i < 12; i++) fill(c, i === 6 ? 'rgba(150,50,30,.65)' : 'rgba(60,50,30,.25)', 0, i / 12 * h, w, i === 6 ? 3 : 1.4);
  fill(c, 'rgba(190,140,60,.16)'); grain(c, .16);
}

/** Round wool rug: a clock of leaves in madder, indigo and cream. */
function rug(c: Ctx, w: number) {
  const m = w / 2; fill(c, '#3a2a30'); c.save(); c.translate(m, m); const disc = (q: number, col: string) => oval(c, 0, 0, m * q, m * q, col), round = (n: number, f: (i: number) => void) => { for (let i = 0; i < n; i++) { c.save(); c.rotate(i / n * TAU); f(i); c.restore(); } };
  const petal = (y: number, a: number, b: number, col: string) => { c.beginPath(); c.moveTo(0, -m * (y - b)); c.quadraticCurveTo(m * a * 2, -m * y, 0, -m * (y + b)); c.quadraticCurveTo(-m * a * 2, -m * y, 0, -m * (y - b)); c.fillStyle = col; c.fill(); };
  disc(1, '#2c3a4e'); disc(.955, '#d9bf8c'); disc(.94, '#7c2f2a'); round(48, i => petal(.885, .016, .036, i % 2 ? '#d9bf8c' : '#c98a4a')); disc(.83, '#d9bf8c'); disc(.818, '#2c3a4e');
  round(24, i => { petal(.7, .034, .085, i % 2 ? '#b9503a' : '#d9bf8c'); petal(.7, .018, .05, i % 2 ? '#e7d2a2' : '#5f7a62'); }); round(24, () => { c.rotate(TAU / 48); oval(c, 0, -m * .655, m * .014, m * .014, '#c98a4a'); oval(c, 0, -m * .76, m * .012, m * .012, '#d9bf8c'); });
  disc(.585, '#d9bf8c'); disc(.572, '#8c3830'); round(12, i => { petal(.45, .05, .1, '#2c3a4e'); petal(.45, .034, .076, '#d9bf8c'); petal(.45, .018, .045, i % 3 ? '#b9503a' : '#5f7a62'); }); round(12, () => { c.rotate(TAU / 24); petal(.42, .012, .07, '#d9bf8c'); oval(c, 0, -m * .52, m * .013, m * .013, '#d9bf8c'); });
  disc(.31, '#d9bf8c'); disc(.298, '#2c3a4e'); round(8, i => petal(.17, .06, .11, i % 2 ? '#d9bf8c' : '#c9764a')); round(8, i => petal(.16, .028, .07, i % 2 ? '#8c3830' : '#ead9b0')); disc(.06, '#d9bf8c'); disc(.035, '#8c3830'); c.restore();
  const r = random(5); c.filter = 'blur(26px)'; for (let i = 0; i < 90; i++) { c.globalAlpha = .06 + r() * .08; oval(c, r() * w, r() * w, 30 + r() * 120, 20 + r() * 70, i % 2 ? '#f0dcb4' : '#20140f', r() * 3); } c.globalAlpha = 1; c.filter = 'none'; cloth(c, .5, 0, 0, w, w);
}

/** Moon phases, printed long ago on dark blue paper. */
function moons(c: Ctx, w: number, h: number) {
  fill(c, '#26344c'); const r = random(9), gold = '#dcbf7c'; for (let i = 0; i < 180; i++) { c.globalAlpha = .3 + r() * .6; oval(c, r() * w, r() * h, .8 + r() * 1.6, .8 + r() * 1.6, '#f0e4c0'); } c.globalAlpha = 1;
  c.strokeStyle = gold; c.lineWidth = 5; c.strokeRect(20, 20, w - 40, h - 40); c.lineWidth = 1.6; c.strokeRect(30, 30, w - 60, h - 60); serif(c, 'THE MOON', w / 2, 96, 50, gold); serif(c, 'as seen from this tower', w / 2, 130, 23, gold, 'italic 400');
  const cx = w / 2, cy = h * .53, moon = (x: number, y: number, q: number, k: number) => { oval(c, x, y, q, q, '#131b2a'); c.save(); c.beginPath(); c.arc(x, y, q, 0, TAU); c.clip(); c.fillStyle = '#efe3bf'; c.beginPath(); c.arc(x, y, q, -Math.PI / 2, Math.PI / 2, k > .5); const e = Math.cos(k * TAU) * q; c.ellipse(x, y, Math.abs(e), q, 0, Math.PI / 2, -Math.PI / 2, k < .5 ? e > 0 : e < 0); c.fill(); for (const [a, b, s] of [[-.3, -.2, .22], [.2, .3, .3], [.35, -.35, .14], [-.1, .5, .12]]) { c.globalAlpha = .22; oval(c, x + a * q, y + b * q, s * q, s * q, '#7a6c50'); } c.restore(); circle(c, x, y, q, gold, 1.6); };
  circle(c, cx, cy, 158, gold, 1.4); circle(c, cx, cy, 104, gold, 1); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU - Math.PI / 2; moon(cx + Math.cos(a) * 158, cy + Math.sin(a) * 158, 36, (i + .001) / 8); line(c, [cx + Math.cos(a) * 74, cy + Math.sin(a) * 74, cx + Math.cos(a) * 104, cy + Math.sin(a) * 104], gold, 2); } moon(cx, cy, 66, .501);
  serif(c, 'a new one every 29 days', w / 2, h - 82, 27, gold, 'italic 400'); serif(c, 'and a half', w / 2, h - 52, 23, gold, 'italic 400'); fill(c, 'rgba(170,120,50,.14)'); age(c); grain(c, .2);
}

/** The clockmaker's drawing of the works. */
function plan(c: Ctx, w: number, h: number) {
  fill(c, '#dcc696'); const ink = '#4a2f1c', red = '#a2432c', r = random(3);
  const wheel = (x: number, y: number, q: number, n: number, sp: number) => { const p: number[] = []; for (let i = 0; i < n * 4; i++) { const a = i / (n * 4) * TAU, k = i % 4 < 2 ? q + 7 : q - 5; p.push(x + Math.cos(a) * k, y + Math.sin(a) * k); } line(c, [...p, p[0], p[1]], ink, 2.4); circle(c, x, y, q - 18, ink, 2); circle(c, x, y, q * .18, ink, 2.4); for (let i = 0; i < sp; i++) { const a = i / sp * TAU + .2; line(c, [x + Math.cos(a) * q * .18, y + Math.sin(a) * q * .18, x + Math.cos(a) * (q - 18), y + Math.sin(a) * (q - 18)], ink, 5); } c.setLineDash([10, 5, 2, 5]); line(c, [x - q - 26, y, x + q + 26, y], red, 1.4); line(c, [x, y - q - 26, x, y + q + 26], red, 1.4); c.setLineDash([]); };
  wheel(w * .36, h * .45, 118, 32, 6); wheel(w * .36 + 178, h * .45, 58, 16, 5); circle(c, w * .82, h * .3, 74, ink, 3); circle(c, w * .82, h * .3, 60, ink, 1.4); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; line(c, [w * .82 + Math.cos(a) * 60, h * .3 + Math.sin(a) * 60, w * .82 + Math.cos(a) * 74, h * .3 + Math.sin(a) * 74], ink, 3); } line(c, [w * .82, h * .3, w * .82 - 30, h * .3 - 26], ink, 5); line(c, [w * .82, h * .3, w * .82 + 40, h * .3 - 34], ink, 3);
  line(c, [w * .82, h * .52, w * .82, h * .8], ink, 3); oval(c, w * .82, h * .83, 22, 22, ink); serif(c, 'one second', w * .82 + 34, h * .72, 20, red, 'italic 400', 'left'); serif(c, 'The Tower Clock', w * .33, h - 52, 46, ink, 'italic 700'); serif(c, '32 teeth', w * .36, h * .45 + 168, 21, red, 'italic 400'); serif(c, '16', w * .36 + 178, h * .45 + 100, 21, red, 'italic 400'); serif(c, 'oil every Sunday', w * .33, h - 24, 22, red, 'italic 400');
  c.globalAlpha = .2; circle(c, w * .62, h * .78, 46, '#6b3f1c', 8); c.globalAlpha = 1; for (let i = 1; i < 4; i++) { fill(c, 'rgba(90,60,30,.18)', w * i / 4, 0, 3, h); fill(c, 'rgba(255,248,225,.3)', w * i / 4 + 3, 0, 3, h); } for (let i = 0; i < 30; i++) { c.globalAlpha = .08; oval(c, r() * w, r() * h, 20 + r() * 70, 14 + r() * 40, '#8a5a2a'); } c.globalAlpha = 1; age(c); grain(c, .22);
}

/** Small oil of the bay with one sail. */
function sea(c: Ctx, w: number, h: number) {
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#8fa3a6'); g.addColorStop(.38, '#ead2a0'); g.addColorStop(.5, '#e9b880'); g.addColorStop(.51, '#5f8286'); g.addColorStop(1, '#2f5358'); c.fillStyle = g; c.fillRect(0, 0, w, h); const r = random(21);
  for (let i = 0; i < 900; i++) { const y = r() * h, sky = y < h * .5; c.globalAlpha = .16 + r() * .22; const x = r() * w, l = 10 + r() * 40; line(c, [x, y, x + l, y + (r() - .5) * 6], sky ? ['#f6e2b4', '#a8b4ac', '#d9a878'][i % 3] : ['#8fb0a8', '#274a50', '#e9c890'][i % 3], sky ? 7 : 3 + (y / h) * 4); } c.globalAlpha = 1;
  poly(c, [0, h * .5, 0, h * .4, w * .1, h * .37, w * .24, h * .44, w * .34, h * .5], '#5d6f5c'); oval(c, w * .62, h * .4, 16, 16, '#fff0c4'); poly(c, [w * .47, h * .66, w * .61, h * .66, w * .585, h * .72, w * .49, h * .72], '#5a2f20'); poly(c, [w * .54, h * .24, w * .54, h * .64, w * .455, h * .64], '#f3e6c6'); poly(c, [w * .55, h * .3, w * .55, h * .64, w * .61, h * .64], '#dcbf94'); line(c, [w * .545, h * .2, w * .545, h * .67], '#4a2c1c', 4); fill(c, 'rgba(150,92,22,.14)'); grain(c, .24);
}

/** What lies outside: village roofs and hills under a low sun, joined left to right. */
function outside(c: Ctx, w: number, h: number) {
  const s = document.createElement('canvas'); s.width = 256; s.height = 256; const q = s.getContext('2d')!, g = q.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#9cc0d6'); g.addColorStop(.45, '#dfe3d2'); g.addColorStop(.62, '#ffe7b4'); g.addColorStop(.7, '#f6cf94'); q.fillStyle = g; q.fillRect(0, 0, 256, 256); const r = random(8);
  for (let i = 0; i < 26; i++) { q.globalAlpha = .2; const x = r() * 256, y = 20 + r() * 110; for (const o of [-256, 0, 256]) oval(q, x + o, y, 14 + r() * 24, 3 + r() * 5, '#fff6e4'); } q.globalAlpha = 1;
  for (const [y, col, k] of [[176, '#a9b59a', 1], [188, '#8a9c74', 2], [204, '#6f8a55', 3]] as [number, string, number][]) { const p = [0, 256]; for (let x = 0; x <= 256; x += 4) p.push(x, y + 7 * Math.sin(x / 256 * TAU * k + k * 2) + 3 * Math.sin(x / 256 * TAU * (k + 3) + k)); p.push(256, 256); poly(q, p, col); }
  for (let i = 0; i < 9; i++) { const x = 10 + i * 27 + r() * 8, y = 206 + r() * 16; poly(q, [x - 9, y, x - 9, y - 9, x + 9, y - 9, x + 9, y], '#efe0c2'); poly(q, [x - 11, y - 8, x - 5, y - 18, x + 5, y - 18, x + 11, y - 8], ['#b5593a', '#9c4c34', '#c4703f'][i % 3]); if (i % 2) tree(q, x + 14, y + 6, .16, ['#8da345', '#5f7f38', '#c9b25a'], i + 2); }
  c.imageSmoothingQuality = 'high'; c.drawImage(s, 0, 0, w, h);
}

export const ART: Record<string, Art> = {
  neontowerface: [1024, 1024, c => dial(c, 1024)],
  towerspines: [1024, 512, spines],
  towerglobe: [1024, 512, globe],
  towerrug: [1024, 1024, c => rug(c, 1024)],
  towermoon: [512, 768, moons],
  towerplan: [840, 614, plan],
  towersea: [640, 426, sea],
  sky_tower: [512, 512, outside],
};
