import * as THREE from 'three';
import { C, INK, canvasTexture, dots, lettering, rays } from './kit';

export type Ctx = CanvasRenderingContext2D;
/** Width, height and the drawing. */
export type Art = [number, number, (c: Ctx, w: number, h: number) => void];
/** Printed things in the house. This is where the comic look lives inside the realistic rooms. */

export const fill = (c: Ctx, col: string, x = 0, y = 0, w = c.canvas.width, h = c.canvas.height) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
export const poly = (c: Ctx, p: number[], col: string, line = 0) => { c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fillStyle = col; c.fill(); if (line) { c.lineWidth = line; c.lineJoin = 'round'; c.strokeStyle = INK; c.stroke(); } };
export const small = (c: Ctx, t: string, x: number, y: number, size: number, col: string) => { c.font = `700 ${size}px "Chakra Petch", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(t, x, y); };
/** Paper is never one flat colour: faint blotches and worn, lighter edges. */
export function age(c: Ctx, edge = .16) {
  const { width: w, height: h } = c.canvas;
  for (let i = 0; i < 26; i++) { const x = (i * 197) % w, y = (i * 331) % h, r = 40 + (i * 53) % 130, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, i % 2 ? 'rgba(90,60,30,.045)' : 'rgba(255,250,235,.05)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
  c.strokeStyle = `rgba(255,248,232,${edge})`; for (let i = 0; i < 4; i++) { c.lineWidth = 2 + i * 3; c.strokeRect(0, 0, w, h); }
}

/** Long low racer in profile, about 100 wide, nose to the right. */
export function racer(c: Ctx, x: number, y: number, s: number, col: string, trim: string) {
  c.save(); c.translate(x, y); c.scale(s, s);
  poly(c, [-52, 2, -46, -20, -30, -24, -12, -40, 14, -38, 30, -18, 58, -6, 62, 8, -50, 8], col, 5);
  poly(c, [-10, -34, 12, -33, 24, -18, -14, -18], '#cfefff', 4); poly(c, [-48, -8, 40, -4, 60, 2, -50, 2], trim); poly(c, [-54, -36, -36, -38, -38, -20, -46, -20], trim, 4);
  for (const wx of [-30, 36]) { c.beginPath(); c.arc(wx, 8, 14, 0, 7); c.fillStyle = INK; c.fill(); c.beginPath(); c.arc(wx, 8, 6.5, 0, 7); c.fillStyle = '#e8e2d4'; c.fill(); }
  c.restore();
}
export function plane(c: Ctx, x: number, y: number, s: number, col: string, trim: string, a = -.3) {
  c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s);
  poly(c, [-8, 2, -36, 38, -20, 38, 22, 4], trim, 4); poly(c, [-56, -4, -40, -10, 34, -12, 60, 0, 34, 10, -48, 8], col, 5); poly(c, [-50, -6, -62, -30, -48, -30, -34, -8], trim, 4); poly(c, [2, -11, 10, -22, 24, -20, 30, -11], '#cfefff', 4); poly(c, [-4, -8, -30, -36, -16, -36, 20, -8], trim, 4);
  c.restore();
}
export const burst = (c: Ctx, x: number, y: number, r: number, n: number, col: string, line = 6) => { const p: number[] = []; for (let i = 0; i < n * 2; i++) { const a = i / n * Math.PI, k = i % 2 ? r * .62 : r * (.88 + (i * 37 % 10) * .02); p.push(x + Math.cos(a) * k, y + Math.sin(a) * k); } poly(c, p, col, line); };

/** Wax crayon stroke. */
export function crayon(c: Ctx, pts: number[], col: string, w = 7) {
  c.lineCap = c.lineJoin = 'round'; c.strokeStyle = col;
  for (let k = 0; k < 3; k++) { c.globalAlpha = .5; c.lineWidth = w * (1 - k * .22); c.beginPath(); for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i] + Math.sin(i * 7 + k * 5) * 1.8, pts[i + 1] + Math.cos(i * 5 + k * 3) * 1.8); c.stroke(); }
  c.globalAlpha = 1;
}
export function scribble(c: Ctx, x: number, y: number, w: number, h: number, col: string, step = 9) { const p: number[] = []; for (let i = 0; i * step < w; i++) p.push(x + i * step, i % 2 ? y : y + h); crayon(c, p, col, 7); }

// ---------------------------------------------------------------- printed things the cars drive on, seen from a few centimetres
export const random = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
/** Repeats a small hand-made tile over part of a picture. */
export function tiled(c: Ctx, n: number, px: (x: number, y: number, r: () => number) => [number, number], x: number, y: number, w: number, h: number) {
  const t = document.createElement('canvas'); t.width = t.height = n; const q = t.getContext('2d')!, d = q.createImageData(n, n), r = random(n * 7 + 3);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const [v, a] = px(i, j, r), k = (j * n + i) * 4; d.data[k] = d.data[k + 1] = v; d.data[k + 2] = v * .92; d.data[k + 3] = a * 255; }
  q.putImageData(d, 0, 0); c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = c.createPattern(t, 'repeat')!; c.beginPath(); c.rect(x, y, w, h); c.clip(); c.fillRect(0, 0, c.canvas.width, c.canvas.height); c.restore();
}
/** Paper tooth and ink grain. */
export const grain = (c: Ctx, a: number, x = 0, y = 0, w = c.canvas.width, h = c.canvas.height) => tiled(c, 199, (_i, _j, r) => { const v = r() + r() - 1; return [v > 0 ? 255 : 30, Math.abs(v) * a]; }, x, y, w, h);
/** Book cloth: tight over and under threads with the odd thick one. */
export const cloth = (c: Ctx, a: number, x: number, y: number, w: number, h: number) => tiled(c, 192, (i, j, r) => { const over = (Math.floor(i / 3) + Math.floor(j / 3)) % 2, e = over ? j % 3 : i % 3; return [e === 1 ? 255 : 0, a * (e === 1 ? .5 : .8) * (.55 + r() * .7) * (Math.floor((over ? j : i) / 3) % 11 === 4 ? 1.5 : 1)]; }, x, y, w, h);
export const serif = (c: Ctx, t: string, x: number, y: number, size: number, col: string | CanvasGradient, style = '700', align: CanvasTextAlign = 'center') => { c.font = `${style} ${size}px Georgia, "Times New Roman", serif`; c.textAlign = align; c.textBaseline = 'alphabetic'; c.fillStyle = col; c.fillText(t, x, y); };
export const oval = (c: Ctx, x: number, y: number, a: number, b: number, col: string | CanvasGradient, turn = 0) => { c.beginPath(); c.ellipse(x, y, a, b, turn, 0, 7); c.fillStyle = col; c.fill(); };
/** Soft shaded ball lit from the upper right, with its shadow. */
export function round(c: Ctx, x: number, y: number, r: number, light: string, mid: string, dark: string, flat = 1) {
  c.save(); c.shadowColor = 'rgba(50,30,15,.5)'; c.shadowBlur = r * .35; c.shadowOffsetX = -r * .12; c.shadowOffsetY = r * .16; const g = c.createRadialGradient(x + r * .32, y - r * .36, r * .05, x, y, r * 1.05);
  g.addColorStop(0, light); g.addColorStop(.42, mid); g.addColorStop(1, dark); oval(c, x, y, r, r * flat, g); c.restore();
}
function shine(c: Ctx, x: number, y: number, r: number, a = .8) { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(.35, `rgba(255,255,255,${a * .55})`); g.addColorStop(1, 'rgba(255,255,255,0)'); oval(c, x, y, r, r, g); }
export function herb(c: Ctx, x: number, y: number, l: number, turn: number, col: string, vein = 'rgba(230,240,190,.55)') {
  c.save(); c.translate(x, y); c.rotate(turn); c.shadowColor = 'rgba(40,30,10,.4)'; c.shadowBlur = l * .08; c.shadowOffsetY = l * .05; const g = c.createLinearGradient(0, -l * .3, 0, l * .3); g.addColorStop(0, '#8fbb52'); g.addColorStop(.45, col); g.addColorStop(1, '#2c5325'); c.fillStyle = g;
  c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(l * .2, -l * .42, l * .75, -l * .34, l, 0); c.bezierCurveTo(l * .75, l * .34, l * .2, l * .42, 0, 0); c.fill(); c.shadowColor = 'transparent';
  c.strokeStyle = vein; c.lineWidth = l * .014; c.beginPath(); c.moveTo(0, 0); c.lineTo(l * .95, 0); for (let i = 1; i < 6; i++) for (const s of [-1, 1]) { c.moveTo(l * i * .15, 0); c.quadraticCurveTo(l * (i * .15 + .1), s * l * .1, l * (i * .15 + .15), s * l * .2 * Math.sin(i * .55)); } c.stroke(); c.restore();
}
/** Knocks, rubbed edges and hairline scratches of a book that is really used. */
export function handled(c: Ctx, w: number, h: number, seed: number, rub: string) {
  const r = random(seed); c.save(); c.lineCap = 'round'; c.strokeStyle = rub;
  for (let i = 0; i < 260; i++) { const s = i % 4, t = r(), q = Math.pow(r(), 3) * 22, x = s === 0 ? q : s === 1 ? w - q : t * w, y = s === 2 ? q : s === 3 ? h - q : t * h, l = 4 + r() * 26; c.globalAlpha = .1 + r() * .35; c.lineWidth = 1 + r() * 3; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (s > 1 ? l : r() * 4), y + (s > 1 ? r() * 4 : l)); c.stroke(); }
  for (let i = 0; i < 46; i++) { const x = r() * w, y = r() * h, a = r() * 6, l = 20 + r() * 130; c.globalAlpha = .05 + r() * .13; c.lineWidth = .8 + r(); c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a) * l * .5 + r() * 12, y + Math.sin(a) * l * .5, x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); }
  c.restore();
}
export const foil = (c: Ctx, w: number, h: number) => { const g = c.createLinearGradient(0, 0, w, h); ['#b98d3e', '#f0d58c', '#c39a48', '#e9cb80', '#a87c33', '#ecd189', '#bd9240'].forEach((k, i) => g.addColorStop(i / 6, k)); return g; };
/** One crunchy oat ring. */
export function loop(c: Ctx, x: number, y: number, r: number, col: string, dark: string, squash = .8, turn = 0) {
  c.save(); c.translate(x, y); c.rotate(turn); c.scale(1, squash); c.shadowColor = 'rgba(60,30,10,.55)'; c.shadowBlur = r * .3; c.shadowOffsetY = r * .16; c.lineWidth = r * .62; c.strokeStyle = dark; c.beginPath(); c.arc(0, 0, r * .68, 0, 7); c.stroke(); c.shadowColor = 'transparent';
  c.lineWidth = r * .42; c.strokeStyle = col; c.beginPath(); c.arc(r * .02, -r * .05, r * .68, 0, 7); c.stroke(); c.lineWidth = r * .13; c.strokeStyle = 'rgba(255,240,200,.6)'; c.beginPath(); c.arc(0, -r * .06, r * .76, -2, .1); c.stroke();
  c.fillStyle = 'rgba(110,55,15,.45)'; for (let i = 0; i < 9; i++) c.fillRect(Math.cos(i * 2.4 + x) * r * (.56 + i % 3 * .1), Math.sin(i * 2.4 + x) * r * (.56 + i % 3 * .1), r * .07, r * .06); c.restore();
}
/** Runs a drawing in its own units inside part of a canvas. */
export function area(c: Ctx, x: number, y: number, w: number, h: number, uw: number, uh: number, draw: () => void) { c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.translate(x, y); c.scale(w / uw, h / uh); draw(); c.restore(); }

function tomatoCover(c: Ctx) {
  const g = c.createLinearGradient(0, 0, 0, 1000); g.addColorStop(0, '#eee4cf'); g.addColorStop(.36, '#e9dcc2'); g.addColorStop(1, '#d3bd98'); fill(c, '#eee4cf', 0, 0, 1000, 1000); c.fillStyle = g; c.fillRect(0, 0, 1000, 1000);
  serif(c, 'Slow Sunday', 528, 172, 124, '#a5301f'); serif(c, 'Table', 520, 300, 132, '#a5301f', 'italic 700'); fill(c, '#a5301f', 330, 332, 380, 5); serif(c, 'one hundred unhurried family suppers', 520, 378, 33, '#4b3a2a', 'italic 400');
  // plate of tomatoes, seen from above
  c.save(); c.translate(52, 58); c.scale(.9, .9); c.save(); c.shadowColor = 'rgba(60,40,20,.55)'; c.shadowBlur = 40; c.shadowOffsetX = -14; c.shadowOffsetY = 18; oval(c, 520, 706, 292, 270, '#f3efe6'); c.restore(); const p = c.createRadialGradient(560, 670, 90, 520, 706, 292); p.addColorStop(0, '#fbf8f1'); p.addColorStop(.7, '#ece5d8'); p.addColorStop(.78, '#d5ccbb'); p.addColorStop(.83, '#f6f1e6'); p.addColorStop(1, '#ddd4c4'); oval(c, 520, 706, 290, 268, p); c.lineWidth = 7; c.strokeStyle = '#3b6f86'; c.beginPath(); c.ellipse(520, 706, 279, 257, 0, 0, 7); c.stroke();
  for (const [x, y, r, k] of [[400, 660, 92, 0], [580, 600, 84, 1], [640, 750, 96, 0], [480, 810, 86, 2], [520, 700, 62, 1], [392, 768, 40, 2], [700, 650, 38, 0]]) {
    const [a, b, d] = [['#ff9a6a', '#d8341d', '#7d120c'], ['#ffd27a', '#ee9420', '#9c4a0c'], ['#ff8a5a', '#c42a1c', '#6d0f0c']][k]; round(c, x, y, r, a, b, d, .94); shine(c, x + r * .36, y - r * .42, r * .34); shine(c, x + r * .1, y - r * .62, r * .12, .6);
    for (let i = 0; i < 6; i++) { const t = i * 1.05 + x; c.save(); c.translate(x - r * .1, y + r * .02); c.rotate(t); poly(c, [0, -r * .07, r * .46, 0, 0, r * .07], i % 2 ? '#4f7a2e' : '#3b6324'); c.restore(); }
  }
  herb(c, 446, 560, 130, -.5, '#4e8a35'); herb(c, 610, 840, 150, .35, '#477f31'); herb(c, 300, 700, 105, 2.4, '#5a963c'); herb(c, 560, 660, 90, 1.2, '#4e8a35'); c.restore();
  const r = random(9); for (let i = 0; i < 90; i++) { c.globalAlpha = .75; oval(c, 170 + r() * 720, 460 + r() * 500, 1.5 + r() * 2.5, 1.5 + r() * 2, i % 3 ? '#3a2c20' : '#fffaf0'); } c.globalAlpha = 1;
  small(c, 'MARTA ELLWYN', 520, 978, 30, '#6a5238'); c.strokeStyle = 'rgba(120,72,30,.24)'; c.lineWidth = 7; c.beginPath(); c.arc(170, 470, 88, .3, 5.6); c.stroke(); c.lineWidth = 2; c.beginPath(); c.arc(172, 468, 96, .1, 5.2); c.stroke();  // a mug stood here once
  handled(c, 1000, 1000, 77, '#fffdf4');
}
function breadCover(c: Ctx) {
  fill(c, '#27434a', 0, 0, 1000, 1000); const g = foil(c, 1000, 1000); c.strokeStyle = g; c.lineWidth = 7; c.strokeRect(96, 44, 860, 912); c.lineWidth = 2.5; c.strokeRect(114, 62, 824, 876);
  serif(c, 'Bread, Butter', 526, 214, 116, g); serif(c, '& a Little Salt', 526, 330, 100, g, 'italic 700'); serif(c, 'HOME BAKING FOR COLD MORNINGS', 526, 392, 29, g, '400');
  // loaf inside two ears of wheat
  c.fillStyle = g; c.beginPath(); c.moveTo(356, 730); c.bezierCurveTo(330, 540, 440, 520, 526, 520); c.bezierCurveTo(612, 520, 722, 540, 696, 730); c.closePath(); c.fill(); c.strokeStyle = '#27434a'; c.lineWidth = 11; c.lineCap = 'round'; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(420 + i * 66, 680); c.quadraticCurveTo(410 + i * 66, 610, 452 + i * 60, 560); c.stroke(); }
  for (const s of [-1, 1]) { c.strokeStyle = g; c.lineWidth = 5; c.beginPath(); c.moveTo(526, 858); c.bezierCurveTo(526 + s * 190, 850, 526 + s * 300, 700, 526 + s * 268, 500); c.stroke(); for (let i = 0; i < 9; i++) { const t = .32 + i * .078, u = 1 - t, x = 526 + s * (3 * u * u * t * 0 + 3 * u * t * t * 300 + 3 * u * u * t * 190 + t * t * t * 268), y = u * u * u * 858 + 3 * u * u * t * 850 + 3 * u * t * t * 700 + t * t * t * 500; for (const k of [-1, 1]) oval(c, x + k * 17, y - 6, 9, 25, g, k * .62 + s * (.2 - t * .2)); } }
  serif(c, 'E. R. Thornbury', 526, 916, 40, g, 'italic 400'); 
  const r = random(41); for (let i = 0; i < 420; i++) { const a = r() * 6.3, q = Math.pow(r(), 1.6) * 260; c.globalAlpha = .12 + r() * .5; oval(c, 790 + Math.cos(a) * q, 760 + Math.sin(a) * q * .8, 1 + r() * 3, 1 + r() * 2.4, '#f3ece0'); } c.globalAlpha = 1;  // flour
  handled(c, 1000, 1000, 13, '#8fa9a6');
}
/** Hill with gouache dabs along its slope. */
export function hill(c: Ctx, y: (x: number) => number, base: string, dabs: string[], seed: number, w = 1734, floor = 1000) {
  c.save(); c.beginPath(); c.moveTo(0, floor); for (let x = 0; x <= w; x += 12) c.lineTo(x, y(x)); c.lineTo(w, floor); c.closePath(); c.fillStyle = base; c.fill(); c.clip(); const r = random(seed); c.lineCap = 'round';
  for (let i = 0; i < 520; i++) { const x = r() * w, t = r(), q = y(x) + t * t * 420, l = 14 + r() * 46, s = (y(x + 20) - y(x - 20)) / 40; c.globalAlpha = .12 + r() * .3; c.strokeStyle = dabs[i % dabs.length]; c.lineWidth = 3 + r() * 9; c.beginPath(); c.moveTo(x - l / 2, q - s * l / 2); c.lineTo(x + l / 2, q + s * l / 2 + r() * 5); c.stroke(); }
  c.restore();
}
export function tree(c: Ctx, x: number, y: number, s: number, cols: string[], seed: number) {
  const r = random(seed); c.save(); c.translate(x, y); c.scale(s, s); poly(c, [-7, 0, -4, -70, 4, -70, 8, 0], '#6b4427'); c.strokeStyle = '#6b4427'; c.lineWidth = 5; c.beginPath(); c.moveTo(0, -40); c.lineTo(22, -78); c.moveTo(0, -52); c.lineTo(-20, -86); c.stroke();
  for (let i = 0; i < 150; i++) { const a = r() * 6.3, q = Math.sqrt(r()) * 52, dx = Math.cos(a) * q, dy = Math.sin(a) * q; c.globalAlpha = .75; oval(c, dx, -112 + dy, 6 + r() * 7, 5 + r() * 5, cols[dx - dy > 20 + r() * 20 ? 0 : dy > 14 ? 2 : 1], r() * 3); } c.restore();
}
function storyScene(c: Ctx) {
  const g = c.createLinearGradient(0, 0, 0, 640); g.addColorStop(0, '#f3c98c'); g.addColorStop(.5, '#f8dfae'); g.addColorStop(1, '#fbeed0'); fill(c, '#fbeed0', 0, 0, 1734, 1000); c.fillStyle = g; c.fillRect(0, 0, 1734, 640);
  const r = random(5); for (let i = 0; i < 260; i++) { c.globalAlpha = .1 + r() * .14; oval(c, r() * 1734, r() * 560, 30 + r() * 110, 5 + r() * 12, ['#fff3d2', '#f0b877', '#f6cf9a', '#e9a678'][i % 4], -.05); } c.globalAlpha = 1;
  for (let i = 5; i >= 0; i--) { c.globalAlpha = .16; oval(c, 1300, 250, 104 + i * 26, 104 + i * 26, '#fff0b8'); } c.globalAlpha = 1; oval(c, 1300, 250, 100, 100, '#f6b13f'); oval(c, 1312, 240, 84, 84, '#fac75c');
  for (const [x, y, s] of [[980, 150, 1], [1580, 130, .8], [700, 240, .7]]) { c.globalAlpha = .9; for (const [a, b, q] of [[-60, 6, 34], [-20, -12, 46], [34, -4, 40], [74, 10, 26]]) oval(c, x + a * s, y + b * s, q * 1.3 * s, q * .72 * s, '#fffaf0'); } c.globalAlpha = 1;
  hill(c, x => 470 + 46 * Math.sin(x * .0042 + 1) + 14 * Math.sin(x * .013), '#b7bf8d', ['#cdd0a0', '#9fae7c', '#dcd6a4'], 21); for (let i = 0; i < 12; i++) tree(c, 60 + i * 148 + (i * 37) % 60, 500 + (i * 29) % 34, .42, ['#c5c582', '#8fa367', '#71894f'], 50 + i);
  hill(c, x => 610 + 70 * Math.sin(x * .0031 + 3.6) - x * .02, '#8fa85a', ['#a9bd6a', '#7a9549', '#c2c870', '#6f8a45'], 22);
  // cottage
  poly(c, [186, 610, 186, 500, 330, 500, 330, 610], '#f4e4c4'); poly(c, [166, 506, 212, 420, 312, 420, 352, 506], '#b9502f'); c.strokeStyle = 'rgba(110,38,20,.5)'; c.lineWidth = 3; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(178 + i * 9, 496 - i * 20); c.lineTo(342 - i * 9, 496 - i * 20); c.stroke(); } poly(c, [282, 424, 282, 378, 306, 378, 306, 424], '#8c4a30'); poly(c, [240, 610, 240, 546, 276, 546, 276, 610], '#3f7280'); for (const x of [202, 292]) { poly(c, [x, 566, x, 532, x + 28, 532, x + 28, 566], '#f8c65a'); c.strokeStyle = '#7a4a2c'; c.lineWidth = 4; c.strokeRect(x, 532, 28, 34); }
  for (let i = 0; i < 8; i++) { c.globalAlpha = .5 - i * .05; oval(c, 296 + i * 14 + (i % 2) * 8, 362 - i * 24, 12 + i * 4, 9 + i * 3, '#fffaf0'); } c.globalAlpha = 1;
  tree(c, 440, 640, 1.15, ['#f0b54a', '#d98a2c', '#ad5f22'], 3); tree(c, 92, 660, 1.3, ['#c9c25a', '#8da345', '#5f7f38'], 4); tree(c, 1640, 640, 1.35, ['#f2a950', '#cf6f2e', '#9b4522'], 6); tree(c, 1520, 600, .85, ['#c9c25a', '#93a84a', '#62813a'], 7);
  hill(c, x => 740 + 60 * Math.sin(x * .0036 + 5.2) + x * .015, '#6f9147', ['#86a853', '#5c7d3c', '#a3b95c', '#4e6f37'], 23);
  // sandy road that winds over the hill
  c.lineCap = 'round'; for (const [w, k] of [[92, '#c99a5c'], [80, '#e6c287'], [30, 'rgba(255,240,205,.45)']] as [number, string][]) { c.strokeStyle = k; c.lineWidth = w; c.beginPath(); c.moveTo(-40, 860); c.bezierCurveTo(300, 760, 560, 960, 900, 880); c.bezierCurveTo(1180, 812, 1400, 800, 1790, 880); c.stroke(); }
  for (let i = 0; i < 150; i++) { const x = r() * 1734, y = 800 + r() * 195; c.globalAlpha = .9; if (i % 3) { c.strokeStyle = ['#86a853', '#486a32', '#b5c566'][i % 3]; c.lineWidth = 2.5; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 5, y - 18 - r() * 12); c.moveTo(x + 4, y); c.lineTo(x + 9, y - 15 - r() * 9); c.stroke(); } else { const k = ['#fff6e2', '#e2583a', '#f6c23f', '#7a8fd0'][i % 4]; for (let j = 0; j < 5; j++) oval(c, x + Math.cos(j * 1.26) * 6, y + Math.sin(j * 1.26) * 5, 4.4, 3.6, k); oval(c, x, y, 3, 3, '#8a5520'); } } c.globalAlpha = 1;
  // Bramble the bear in a soapbox cart, hare behind him
  c.save(); c.translate(1130, 806); c.rotate(-.04); oval(c, 0, 62, 190, 14, 'rgba(70,50,20,.35)');
  for (const [x, y, q, k] of [[96, -92, 44, '#cbb79c']] as [number, number, number, string][]) { oval(c, x, y + 62, 40, 58, k); oval(c, x, y, q * .8, q * .74, k); oval(c, x + 4, y - 66, 11, 46, k, .16); oval(c, x + 26, y - 60, 11, 46, k, .42); oval(c, x + 6, y - 64, 5, 34, '#e5a99a', .16); oval(c, x - 14, y - 6, 4.5, 6, '#2c1d14'); oval(c, x - 32, y + 6, 6, 5, '#b0604e'); }
  oval(c, -36, -44, 66, 74, '#8a5630'); oval(c, -50, -36, 38, 50, '#a87042'); oval(c, -54, -132, 56, 50, '#8a5630'); for (const x of [-96, -14]) { oval(c, x, -172, 19, 19, '#8a5630'); oval(c, x, -170, 10, 10, '#c98f63'); } oval(c, -76, -116, 30, 23, '#d3a274'); oval(c, -90, -126, 10, 8, '#2c1d14'); for (const x of [-84, -42]) { oval(c, x, -146, 5.5, 7, '#2c1d14'); oval(c, x + 2, -149, 2, 2, '#fff'); } c.strokeStyle = '#4a2c18'; c.lineWidth = 3.5; c.beginPath(); c.arc(-76, -112, 13, .4, 2.6); c.stroke();
  poly(c, [-104, -92, 2, -92, 6, -70, -100, -68], '#2f7f86'); poly(c, [0, -90, 96, -128, 118, -104, 70, -96, 110, -78, 8, -70], '#2f7f86'); c.strokeStyle = '#f4d58a'; c.lineWidth = 5; for (const x of [-80, -50, -20]) { c.beginPath(); c.moveTo(x, -92); c.lineTo(x + 3, -69); c.stroke(); }
  poly(c, [-196, 40, -170, -14, -100, -24, 130, -24, 150, 40], '#c7412c'); poly(c, [-196, 40, -170, -14, -140, -18, -160, 40], '#a32f20'); fill(c, '#f3dfae', -120, 0, 250, 12); serif(c, 'No. 7', -14, 36, 25, '#f8e7bd'); oval(c, -98, -54, 24, 15, '#8a5630', .5); c.strokeStyle = '#4a2c18'; c.lineWidth = 7; c.beginPath(); c.ellipse(-124, -44, 9, 24, .3, 0, 7); c.stroke();
  for (const x of [-124, 92]) { oval(c, x, 40, 37, 37, '#4a2c18'); oval(c, x, 40, 28, 28, '#e2b46b'); c.strokeStyle = '#4a2c18'; c.lineWidth = 6; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(x + Math.cos(i * .785) * 28, 40 + Math.sin(i * .785) * 28); c.lineTo(x - Math.cos(i * .785) * 28, 40 - Math.sin(i * .785) * 28); c.stroke(); } oval(c, x, 40, 8, 8, '#c7412c'); } c.restore();
  // words
  const ink = '#3b2616'; serif(c, 'B', 90, 150, 112, '#a83722', '700', 'left'); ['ramble gave the little red cart', 'one good push, and then it was', 'too late to change his mind.'].forEach((t, i) => serif(c, t, 176 - (i === 2 ? 86 : 0), 104 + i * 52, 40, ink, '400', 'left')); serif(c, '“Hold on to your ears!” he called.', 90, 288, 40, ink, 'italic 400', 'left'); serif(c, '14', 60, 972, 26, '#fff6dc', '400'); serif(c, '15', 1674, 972, 26, '#fff6dc', '400');
  const s = c.createLinearGradient(780, 0, 954, 0); s.addColorStop(0, 'rgba(70,40,15,0)'); s.addColorStop(.46, 'rgba(70,40,15,.26)'); s.addColorStop(.5, 'rgba(40,20,8,.7)'); s.addColorStop(.54, 'rgba(70,40,15,.2)'); s.addColorStop(1, 'rgba(70,40,15,0)'); c.fillStyle = s; c.fillRect(780, 0, 174, 1000);
  c.strokeStyle = 'rgba(255,248,228,.75)'; c.lineWidth = 10; c.strokeRect(0, 0, 1734, 1000);
}
function cerealFront(c: Ctx) {  // 704 x 1170 units
  const g = c.createRadialGradient(352, 640, 60, 352, 560, 820); g.addColorStop(0, '#ffdc5e'); g.addColorStop(.5, '#f8b71f'); g.addColorStop(1, '#e38a10'); c.fillStyle = g; c.fillRect(0, 0, 704, 1170); rays(c, 352, 640, 18, 'rgba(255,232,120,.45)', 1300);
  dots(c, 0, 0, 704, 330, 15, 6, 0, 'rgba(214,92,16,.55)'); burst(c, 352, 262, 330, 17, '#a81f1a', 0); burst(c, 352, 254, 322, 17, '#d8332c', 9); lettering(c, 'ZOOM', 352, 196, 178, C.white, 34); lettering(c, 'LOOPS', 352, 348, 150, C.yellow, 32);
  racer(c, 362, 622, 3.3, '#2f6fe0', C.white); c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 7; for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(40 + i * 12, 520 + i * 32); c.lineTo(136 + i * 10, 520 + i * 32); c.stroke(); }
  // bowl, milk and loops
  c.save(); c.shadowColor = 'rgba(90,40,5,.6)'; c.shadowBlur = 40; c.shadowOffsetY = 20; const b = c.createLinearGradient(70, 0, 640, 0); b.addColorStop(0, '#1d4e9c'); b.addColorStop(.6, '#3f86e0'); b.addColorStop(.8, '#7db3f2'); b.addColorStop(1, '#2a62b4'); c.fillStyle = b; c.beginPath(); c.moveTo(58, 846); c.bezierCurveTo(74, 1060, 230, 1110, 352, 1110); c.bezierCurveTo(474, 1110, 630, 1060, 646, 846); c.closePath(); c.fill(); c.restore();
  oval(c, 352, 848, 296, 98, '#cfe2f6'); oval(c, 352, 852, 280, 88, '#f3ead8'); oval(c, 360, 846, 262, 78, '#fffaf0'); const r = random(17), all: number[][] = []; for (let i = 0; i < 64; i++) { const a = i * 2.4, q = Math.sqrt(i / 64); all.push([352 + Math.cos(a) * q * 236, 838 + Math.sin(a) * q * 66 - (1 - q) * 46, r()]); }
  all.sort((p, q) => p[1] - q[1]).forEach(([x, y, k], i) => loop(c, x, y, 31, ['#dda04a', '#e0683c', '#e8bb58', '#a4ae48'][i % 4], ['#94541c', '#96331a', '#9c6a1c', '#65701f'][i % 4], .62 + k * .3, k * 3));
  for (const [x, y, q] of [[96, 760, 15], [600, 742, 19], [640, 790, 9], [70, 800, 8], [560, 700, 9]]) { round(c, x, y, q, '#ffffff', '#fbf6ea', '#cfc6b4'); } loop(c, 110, 700, 34, '#dda04a', '#94541c', .9, .4); loop(c, 612, 668, 30, '#e0683c', '#96331a', .8, 1);
  c.save(); c.translate(578, 482); c.rotate(.16); burst(c, 0, 0, 104, 16, '#2f9a55', 6); small(c, 'WHOLE', 0, -22, 36, C.white); small(c, 'GRAIN', 0, 16, 36, C.white); c.restore(); fill(c, '#7d1712', 0, 1112, 704, 58); small(c, 'crunchy oat wheels', 250, 1141, 34, '#ffe9b0'); small(c, '750 g', 630, 1141, 34, C.white);
}
function nutrition(c: Ctx) {  // 1000 x 178 units
  fill(c, '#f0a91c', 0, 0, 1000, 178); fill(c, '#fffaf0', 18, 12, 372, 154); c.strokeStyle = INK; c.lineWidth = 2.5; c.strokeRect(18, 12, 372, 154); const row = (t: string, v: string, y: number, b = '400') => { c.font = `${b} 13px Arial, sans-serif`; c.textBaseline = 'middle'; c.fillStyle = INK; c.textAlign = 'left'; c.fillText(t, 28, y); c.textAlign = 'right'; c.fillText(v, 380, y); fill(c, INK, 28, y + 8, 352, 1); };
  row('NUTRITION', 'per 100 g', 25, '700'); ['Energy|1610 kJ / 381 kcal', 'Fat|3.9 g', 'Carbohydrate|73 g', 'of which sugars|14 g', 'Fibre|8.4 g', 'Protein|10 g', 'Salt|0.65 g'].forEach((t, i) => { const [a, b] = t.split('|'); row(a, b, 43 + i * 17); });
  c.textAlign = 'left'; c.fillStyle = INK; c.font = '700 14px Arial, sans-serif'; c.fillText('INGREDIENTS', 412, 28); c.font = '400 12.5px Arial, sans-serif'; ['Whole grain OAT flour (58%), whole grain WHEAT', 'flour, sugar, maize flour, honey (3%), salt, colour:', 'paprika extract, spinach powder; vitamins B1, B2,', 'B6, D, iron. May contain traces of nuts and milk.', 'Store in a cool dry place, bag folded down, lid shut.', 'Best before: see top of pack.'].forEach((t, i) => c.fillText(t, 412, 50 + i * 19));
  burst(c, 812, 88, 74, 13, '#d8332c', 4); small(c, '8', 812, 70, 52, C.white); small(c, 'vitamins', 812, 110, 19, C.white); fill(c, '#ffffff', 900, 20, 84, 136); const r = random(3); for (let y = 28; y < 148;) { const q = 1 + Math.floor(r() * 3) * 1.4; fill(c, INK, 908, y, 58, q); y += q + 1.5 + r() * 2.6; }
}

const ART: Record<string, Art> = {
  start: [1024, 250, (c, w, h) => {
    fill(c, C.yellow); rays(c, w / 2, h * 1.5, 30, '#ffb20f', 1400); dots(c, 0, 0, w, h, 16, 0, 6, C.orange);
    for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) if ((i + j) % 2) fill(c, INK, i * 14, h - 28 + j * 14, 14, 14), fill(c, INK, w - 14 - i * 14, h - 28 + j * 14, 14, 14);
    lettering(c, 'HOUSE RUSH', w / 2, h / 2, 128, C.white, 26); age(c);
  }],
  check: [384, 64, (c) => { fill(c, '#f3efe4'); for (let i = 0; i < 12; i++) for (let j = 0; j < 2; j++) if ((i + j) % 2) fill(c, '#17151a', i * 32, j * 32, 32, 32); }],
  chevR: [240, 160, (c, w, h) => { fill(c, '#17151a'); for (let i = 0; i < 2; i++) { const x = 26 + i * 92; poly(c, [x, 18, x + 44, 18, x + 92, 80, x + 44, 142, x, 142, x + 48, 80], C.yellow); } c.lineWidth = 8; c.strokeStyle = C.yellow; c.strokeRect(6, 6, w - 12, h - 12); age(c, .1); }],
  chevL: [240, 160, (c, w) => { c.translate(w, 0); c.scale(-1, 1); ART.chevR[2](c, w, 160); }],
  poster1: [512, 768, (c, w, h) => {
    fill(c, '#e0463a'); rays(c, 256, 520, 14, '#f0702e', 1000, .1); dots(c, 0, 330, w, 440, 18, 0, 8, '#a81f2a');
    burst(c, 262, 520, 230, 13, C.yellow, 9); racer(c, 256, 560, 3.7, '#2f6fe0', C.white);
    lettering(c, 'ゴー！', 256, 170, 168, C.white); fill(c, INK, 0, 700, w, 68); small(c, 'TABLE TOP TROPHY', 256, 735, 34, C.yellow); age(c);
  }],
  poster2: [512, 768, (c, w, h) => {
    fill(c, '#3fb4e4'); rays(c, 120, 740, 16, '#6fd0f4', 1200); dots(c, 0, 0, w, 420, 18, 8, 0, '#1f86cf');
    for (const [x, y, r] of [[90, 650, 70], [190, 690, 90], [330, 670, 80], [440, 640, 90]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = C.white; c.fill(); }
    plane(c, 250, 400, 3.6, C.orange, '#ffe9a8'); lettering(c, 'ZOOM', 256, 140, 150, C.yellow, 30); small(c, 'PAPER WING CLUB', 256, 728, 34, INK); age(c);
  }],
  poster3: [512, 768, (c, w, h) => {
    fill(c, C.yellow); rays(c, 256, 420, 18, '#ffb20f', 1000); dots(c, 0, 0, w, h, 20, 0, 7, '#ff8a1a');
    poly(c, [120, 600, 150, 380, 210, 300, 220, 190, 330, 160, 430, 200, 430, 260, 330, 280, 340, 380, 330, 610], '#3f9a55', 10); poly(c, [300, 262, 424, 250, 410, 290, 320, 300], C.red, 7); c.beginPath(); c.arc(312, 205, 17, 0, 7); c.fillStyle = C.white; c.fill(); c.beginPath(); c.arc(318, 207, 8, 0, 7); c.fillStyle = INK; c.fill();
    for (let i = 0; i < 5; i++) poly(c, [206 - i * 18, 250 + i * 62, 150 - i * 20, 262 + i * 62, 192 - i * 18, 304 + i * 62], C.orange, 6);
    lettering(c, 'STOMP!', 256, 674, 108, C.white, 24); age(c);
  }],
  cereal: [416, 704, (c, w, h) => {
    fill(c, '#f6b21c'); rays(c, 208, 420, 16, '#ffd04a', 900); burst(c, 208, 176, 190, 15, '#d8332c', 8); lettering(c, 'ZOOM', 208, 136, 104, C.white, 22); lettering(c, 'LOOPS', 208, 226, 88, C.yellow, 20);
    c.beginPath(); c.ellipse(208, 566, 168, 62, 0, 0, 7); c.fillStyle = '#3a78d8'; c.fill(); c.beginPath(); c.ellipse(208, 536, 160, 44, 0, 0, 7); c.fillStyle = '#fbf6ea'; c.fill();
    for (let i = 0; i < 26; i++) { const a = i * 2.4, r = Math.sqrt(i / 26); c.beginPath(); c.arc(208 + Math.cos(a) * r * 135, 514 + Math.sin(a) * r * 36 - (i % 3) * 8, 17, 0, 7); c.lineWidth = 11; c.strokeStyle = ['#c98232', '#d95b3a', '#e0a23c'][i % 3]; c.stroke(); }
    racer(c, 208, 420, 1.9, '#e23a2e', C.white); small(c, 'crunchy oat wheels', 208, 662, 27, INK); age(c, .1);
  }],
  milk: [320, 560, (c, w, h) => {
    fill(c, '#f7f5ee'); c.beginPath(); c.moveTo(0, 330); for (let x = 0; x <= w; x += 8) c.lineTo(x, 330 + Math.sin(x * .045) * 26); c.lineTo(w, h); c.lineTo(0, h); c.fillStyle = '#2f7fd0'; c.fill();
    lettering(c, 'MOO', 160, 190, 116, '#2f7fd0', 0); small(c, 'whole milk', 160, 280, 30, '#2f5f9a'); burst(c, 160, 446, 66, 11, C.white, 0); small(c, '1 L', 160, 448, 42, '#2f7fd0'); age(c, .1);
  }],
  drawing1: [640, 480, (c, w, h) => {
    fill(c, '#f6f1e4'); crayon(c, [20, 400, 160, 392, 330, 404, 620, 394], '#3f9a45', 9); scribble(c, 24, 408, 590, 40, '#58b050', 11);
    crayon(c, [130, 340, 150, 280, 240, 270, 290, 210, 400, 212, 450, 280, 540, 300, 548, 346, 130, 344], '#d8342c', 10); scribble(c, 170, 286, 350, 48, '#e8564a', 10); crayon(c, [300, 270, 316, 230, 386, 232, 414, 272], '#3a78d8', 7);
    for (const x of [220, 460]) { const p: number[] = []; for (let i = 0; i < 26; i++) p.push(x + Math.cos(i * .55) * (34 - i * .6), 350 + Math.sin(i * .55) * (34 - i * .6)); crayon(c, p, '#2b2733', 9); }
    crayon(c, [120, 310, 60, 290, 96, 322, 40, 330, 118, 336], '#f0a020', 10); const s: number[] = []; for (let i = 0; i < 30; i++) s.push(560 + Math.cos(i * .5) * (44 - i), 82 + Math.sin(i * .5) * (44 - i)); crayon(c, s, '#f3b81c', 11);
    c.font = '900 60px Tektur'; c.fillStyle = '#3a4fa8'; c.globalAlpha = .8; c.save(); c.rotate(-.05); c.fillText('VROOOM', 60, 116); c.restore(); c.globalAlpha = 1; age(c);
  }],
  drawing2: [640, 480, (c, w, h) => {
    fill(c, '#f8f5ec'); for (let y = 30; y < h; y += 30) fill(c, 'rgba(90,140,200,.28)', 0, y, w, 2);
    crayon(c, [180, 390, 180, 220, 320, 120, 460, 220, 460, 390, 180, 390], '#8a4fae', 9); scribble(c, 200, 170, 240, 50, '#d8605a', 12); crayon(c, [290, 390, 290, 300, 350, 300, 350, 390], '#7a4a22', 8); crayon(c, [210, 250, 260, 250, 260, 290, 210, 290, 210, 250], '#3a78d8', 7); crayon(c, [380, 250, 430, 250, 430, 290, 380, 290, 380, 250], '#3a78d8', 7);
    plane(c, 520, 100, 1, '#f0a020', '#3fb4e4', -.2); crayon(c, [30, 170, 120, 110, 210, 90, 330, 60, 450, 110], '#2b2733', 4); c.font = '900 40px Tektur'; c.fillStyle = '#d8342c'; c.globalAlpha = .8; c.fillText('MY RACE HOUSE', 150, 448); c.globalAlpha = 1; age(c);
  }],
  // Two covers side by side along the road, each upright for a driver going north.
  cookbooks: [1024, 1024, (c, w) => {
    area(c, 0, 0, w, 512, 1000, 1000, () => tomatoCover(c)); area(c, 0, 512, w, 512, 1000, 1000, () => breadCover(c));
    grain(c, .16, 0, 0, w, 512); cloth(c, .3, 0, 512, w, 512); grain(c, .1, 0, 512, w, 512);
  }],
  // Front on three quarters of the height, then the two long side panels.
  cerealflat: [1024, 1024, (c, w) => {
    area(c, 0, 0, w, 768, 704, 1170, () => { cerealFront(c); handled(c, 704, 1170, 29, '#f3e2bd'); }); area(c, 0, 768, w, 128, 1000, 178, () => nutrition(c));
    area(c, 0, 896, w, 128, 1000, 178, () => { fill(c, '#d8332c', 0, 0, 1000, 178); dots(c, 0, 0, 1000, 178, 14, 0, 6, '#b3221d'); lettering(c, 'ZOOM LOOPS', 330, 92, 86, C.yellow, 20); racer(c, 800, 104, 1.7, '#2f6fe0', C.white); });
    grain(c, .15);
  }],
  storybook: [1024, 1024, (c, w, h) => { area(c, 0, 0, w, h, 1734, 1000, () => storyScene(c)); grain(c, .14); tiled(c, 128, (i, j, r) => [255, Math.max(0, Math.sin(i * .098) * Math.sin(j * .147) + r() * .4 - .8) * .25], 0, 0, w, h); }],
  // Edges, spines and sleeves. The parts are listed as REG in tools/blender/kitchen_paper.py.
  paperbits: [1024, 1024, (c, w) => {
    const r = random(19); fill(c, '#e6dabf', 0, 0, w, 160); for (let y = 0; y < 160; y += 1) { c.globalAlpha = .1 + r() * .5; fill(c, r() < .45 ? '#8d7a5c' : r() < .5 ? '#fffaf0' : '#cdbd9c', 0, y, w, r() < .2 ? 1.6 : .8); } for (let i = 0; i < 240; i++) { c.globalAlpha = .08 + r() * .2; fill(c, r() < .6 ? '#7d6748' : '#fff8e8', r() * w, r() * 160, 40 + r() * 260, 1 + r() * 2); } for (let i = 0; i < 24; i++) { c.globalAlpha = .06; oval(c, r() * w, r() * 160, 30 + r() * 70, 10 + r() * 24, '#8a6236'); } c.globalAlpha = 1;
    // 18 cm beech ruler
    fill(c, '#e3bf83', 0, 160, w, 96); for (let i = 0; i < 90; i++) { c.globalAlpha = .1 + r() * .2; fill(c, i % 2 ? '#b98a4c' : '#f3d9a6', r() * w - 100, 160 + r() * 96, 120 + r() * 500, 1 + r() * 1.6); } c.globalAlpha = 1;
    for (let i = 0; i <= 180; i++) { const x = 11 + i * 5.57; fill(c, '#3a2616', x, 160, i % 10 ? 1.3 : 2, i % 10 ? i % 5 ? 20 : 29 : 40); if (i % 10 === 0) { c.font = '700 24px Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = '#3a2616'; c.fillText(String(i / 10), Math.min(1006, x + (i ? 0 : 6)), 222); } } c.font = 'italic 400 17px Georgia, serif'; c.fillText('Class 2B', 560, 248);
    const spine = (y: number, col: string, ink: string | CanvasGradient, t: string, who: string, style: string) => { fill(c, col, 0, y, w, 110); c.save(); c.beginPath(); c.rect(0, y, w, 110); c.clip(); for (const x of [26, 40, 978, 992]) fill(c, ink as string, x, y, 5, 110); serif(c, t, 64, y + 70, 45, ink, style, 'left'); serif(c, who, 956, y + 66, 29, ink, '400', 'right'); c.restore(); cloth(c, .3, 0, y, w, 110); };
    spine(256, '#e2d6bd', '#a5301f', 'Slow Sunday Table', 'Ellwyn', '700'); spine(366, '#27434a', foil(c, w, 500), 'Bread, Butter & a Little Salt', 'Thornbury', 'italic 700'); spine(476, '#8e3b2b', foil(c, w, 600), 'The Big Family Kitchen', 'M. & J. Oakley', '700'); spine(586, '#c39a3f', '#3a2418', 'Soups for Every Weather', 'Ida Penrose', '700');
    [['#cf3a30', 696], ['#2f86b8', 728]].forEach(([k, y]) => { fill(c, '#fbf6ea', 0, +y, w, 32); for (let x = 0; x < w; x += 55.3) fill(c, k as string, x, +y, 27, 32); });
    // crayon sleeve, tinted by the model
    fill(c, '#f1ece2', 0, 760, 512, 170); c.fillStyle = '#2a2528'; for (const x of [10, 470]) { c.beginPath(); for (let i = 0; i <= 34; i++) c.lineTo(x + 5 * Math.sin(i * .9), 760 + i * 5); for (let i = 34; i >= 0; i--) c.lineTo(x + 24 + 5 * Math.sin(i * .9), 760 + i * 5); c.fill(); } fill(c, '#2a2528', 46, 760, 4, 170); fill(c, '#2a2528', 456, 760, 4, 170); c.beginPath(); c.ellipse(252, 806, 176, 36, 0, 0, 7); c.fill(); small(c, 'BIG WAX', 252, 808, 52, '#fbf6ea'); small(c, 'non-toxic · washable', 252, 868, 27, '#2a2528'); small(c, 'CHUBBY No. 12', 252, 904, 27, '#2a2528');
    // end flap of the cereal box
    fill(c, '#f2b120', 512, 760, 512, 170); c.save(); c.translate(512, 760); lettering(c, 'ZOOM LOOPS', 176, 62, 46, C.white, 14); small(c, 'crunchy oat wheels', 176, 118, 24, '#7d1712'); small(c, 'BEST BEFORE 14 08', 160, 148, 15, INK); fill(c, '#fff', 372, 26, 116, 118); for (let x = 382; x < 478;) { const q = 1.2 + Math.floor(r() * 3) * 1.5; fill(c, INK, x, 34, q, 88); x += q + 1.4 + r() * 3; } small(c, '4 006 128 77', 430, 133, 13, INK); c.restore();
    // pencil lacquer, six flat sides, tinted by the model
    fill(c, '#f6f2ea', 0, 930, w, 94); for (let i = 0; i < 3; i++) { serif(c, 'MEADOWLARK  ·  school  ·  HB 2', 300, 930 + 13 + i * 31.3, 13, '#2a2016', '700'); fill(c, '#2a2016', 0, 930 + i * 31.3, 14, 32); } for (let i = 0; i < 40; i++) { c.globalAlpha = .25; fill(c, '#8a7a66', r() * w, 930 + r() * 94, 4 + r() * 22, 1); } c.globalAlpha = 1;
    grain(c, .16);
  }],
  // Neutral: every face of a block is tinted by the model.
  // Four letters in one picture; each printed face uses one quarter.
  block: [512, 512, (c, w) => { fill(c, '#fffaf0'); const s = w / 2; c.lineWidth = 14; c.strokeStyle = '#a89c8c'; c.font = '900 168px Tektur'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#4a4038'; [...'RACE'].forEach((l, i) => { const x = (i % 2) * s, y = (i >> 1) * s; c.strokeRect(x + 18, y + 18, s - 36, s - 36); c.fillText(l, x + s / 2 + 2, y + s / 2 + 8); }); age(c, .3); }],
  tv: [1024, 576, (c, w, h) => { fill(c, '#ffb20f'); rays(c, 512, 330, 18, C.orange, 1200); dots(c, 0, 0, w, h, 22, 0, 9, C.red); burst(c, 512, 300, 260, 15, C.yellow, 10); racer(c, 512, 440, 3, '#d8332c', C.white); lettering(c, 'ビュン！', 512, 190, 190, C.white); }],
};

/** Out-of-focus garden and sky, painted tiny and scaled up so the blur is free. */
function sky(c: Ctx, w: number, h: number) {
  const a = document.createElement('canvas'); a.width = 64; a.height = 32; const s = a.getContext('2d')!, g = s.createLinearGradient(0, 0, 0, 32);
  g.addColorStop(0, '#cfe4f5'); g.addColorStop(.42, '#f4f5ee'); g.addColorStop(.5, '#d3d8c4'); g.addColorStop(1, '#8c967a'); s.fillStyle = g; s.fillRect(0, 0, 64, 32);
  for (let i = 0; i < 90; i++) { const x = (i * 29.7) % 64, y = 11 + (i * 7.3) % 12, r = 1.5 + (i * 3.7) % 4; s.globalAlpha = .4; s.fillStyle = ['#7f8b6c', '#9ba586', '#69755a', '#b9bfa2', '#dcdcc4'][i % 5]; s.beginPath(); s.arc(x, y, r, 0, 7); s.fill(); }
  s.globalAlpha = .8; s.fillStyle = '#e9e4d6'; s.fillRect(0, 24, 64, 2); s.globalAlpha = 1;
  const b = document.createElement('canvas'); b.width = 16 * 12; b.height = 8 * 12; const m = b.getContext('2d')!; m.imageSmoothingQuality = 'high'; m.drawImage(a, 0, 0, b.width, b.height); m.globalAlpha = .5; for (const [x, y] of [[4, 2], [-4, -2], [3, -3], [-3, 3]]) m.drawImage(a, x, y, b.width, b.height);
  c.imageSmoothingQuality = 'high'; c.drawImage(b, 0, 0, w, h);
}

/** Adds a room's own prints. */
export const addArt = (more: Record<string, Art>) => { Object.assign(ART, more); };
const cache = new Map<string, THREE.Texture>();
/** Texture for a material called art_<name>, or 'sky'. Oriented for glTF uvs. */
export function artwork(name: string): THREE.Texture | undefined {
  const key = name.replace(/^art_/, ''), [w, h, draw] = key === 'sky' ? [512, 256, sky] as const : ART[key] ?? []; if (!w || !h || !draw) return;
  let t = cache.get(key); if (!t) { t = canvasTexture(w, h, c => draw(c, w, h)); t.flipY = false; t.anisotropy = 8; cache.set(key, t); }
  return t;
}
