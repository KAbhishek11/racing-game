import { Art, Ctx, age, fill, grain, handled, oval, poly, random, small } from '../art';

/** Printed and painted things in the ice cream van's freezer race. The Blender room uses them as materials art_<name>. */
const pill = (c: Ctx, x: number, y: number, w: number, h: number, r: number, col: string | CanvasGradient) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = col; c.fill(); };
/** An ice lolly, its middle at x, y, stick down, s pixels wide. */
function lolly(c: Ctx, x: number, y: number, s: number, cols: string[], turn = 0, bite = false) {
  c.save(); c.translate(x, y); c.rotate(turn); c.scale(s / 100, s / 100); pill(c, -13, 90, 26, 88, 12, '#a87a45'); pill(c, -13, 90, 20, 84, 10, '#e2bb80');
  c.save(); c.beginPath(); c.roundRect(-50, -100, 100, 200, [46, 46, 12, 12]); c.clip(); cols.forEach((k, i) => fill(c, k, -50, -100 + i * 200 / cols.length, 100, 200 / cols.length + 1));
  for (const i of [-1, 0, 1]) { pill(c, i * 27 - 6, -72, 12, 150, 6, 'rgba(90,20,40,.18)'); pill(c, i * 27 - 9, -72, 5, 146, 3, 'rgba(255,255,255,.28)'); } const g = c.createLinearGradient(-50, 0, 50, 0); g.addColorStop(0, 'rgba(255,255,255,.38)'); g.addColorStop(.3, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(60,10,40,.28)'); c.fillStyle = g; c.fillRect(-50, -100, 100, 200); c.restore();
  if (bite) { c.globalCompositeOperation = 'destination-out'; for (const [a, b] of [[44, -96], [52, -74], [26, -106]]) oval(c, a, b, 19, 19, '#000'); c.globalCompositeOperation = 'source-over'; } c.restore();
}
/** A cone with one or more scoops, its middle at x, y, s pixels wide. */
function cone(c: Ctx, x: number, y: number, s: number, cols: string[]) {
  c.save(); c.translate(x, y); c.scale(s / 100, s / 100); poly(c, [-40, -4, 40, -4, 0, 130], '#d09a55'); c.save(); c.beginPath(); c.moveTo(-40, -4); c.lineTo(40, -4); c.lineTo(0, 130); c.clip(); c.strokeStyle = 'rgba(120,70,25,.6)'; c.lineWidth = 4; for (let i = -9; i < 12; i++) { c.beginPath(); c.moveTo(i * 17, -10); c.lineTo(i * 17 + 70, 135); c.moveTo(i * 17, -10); c.lineTo(i * 17 - 70, 135); c.stroke(); } c.restore();
  cols.forEach((k, i) => { const v = -30 - i * 50, q = 47 - i * 5; for (let j = -2; j < 3; j++) oval(c, j * q * .42, v + q * .62, q * .28, q * .24, k); oval(c, 0, v, q, q * .92, k); const g = c.createRadialGradient(-q * .4, v - q * .4, 2, 0, v, q * 1.1); g.addColorStop(0, 'rgba(255,255,255,.5)'); g.addColorStop(.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(80,20,40,.28)'); oval(c, 0, v, q, q * .92, g); }); c.restore();
}
/** A tall glass with layers, a cherry and a long spoon. */
function sundae(c: Ctx, x: number, y: number, s: number) {
  c.save(); c.translate(x, y); c.scale(s / 100, s / 100); c.strokeStyle = '#8f9aa0'; c.lineWidth = 7; c.beginPath(); c.moveTo(22, -30); c.lineTo(56, -128); c.stroke(); poly(c, [-40, -60, 40, -60, 20, 80, -20, 80], '#f6d9dc'); poly(c, [-36, -34, 36, -34, 29, 12, -29, 12], '#d9566f'); poly(c, [-29, 12, 29, 12, 23, 52, -23, 52], '#fbf0d4'); poly(c, [-23, 52, 23, 52, 20, 80, -20, 80], '#7a4326'); pill(c, -30, 82, 60, 12, 5, '#cfd9dc');
  for (const [a, b, q, k] of [[-20, -68, 26, '#fbf3df'], [20, -68, 26, '#f3a9b8'], [0, -92, 25, '#fffaf0'], [2, -124, 11, '#c8202f']] as const) { oval(c, a, b, q, q * .9, k); oval(c, a - q * .3, b - q * .3, q * .3, q * .2, 'rgba(255,255,255,.6)'); } poly(c, [-34, -56, -28, -56, -15, 76, -19, 76], 'rgba(255,255,255,.55)'); c.restore();
}

export const FREEZER_ART: Record<string, Art> = {
  // The old price board that lies across the aisle, seven painted panels one after another; the bikes come from below. Twelve by a hundred and twelve centimetres
  frzboard: [232, 2170, (c, w, h) => {
    const one = h / 7, cols = ['#efe3c6', '#9fcdbb', '#f0c9c9', '#efe3c6', '#a9cfdc', '#f3d99a', '#9fcdbb'], r = random(11), price = ['60', '85', '1.20', '75', '95', '1.40', '50'];
    cols.forEach((k, i) => {
      const y = h - (i + 1) * one; fill(c, k, 0, y, w, one); fill(c, '#4a5b58', 0, y, w, 5); const m = y + one * .43;
      [() => lolly(c, w / 2, m, 62, ['#d8344a', '#f0a02c', '#f4d44a']), () => cone(c, w / 2, m, 92, ['#f7efd2']), () => sundae(c, w / 2, m + 18, 96), () => lolly(c, w / 2, m, 62, ['#5a2f1c', '#6d3a22']), () => cone(c, w / 2, m + 18, 84, ['#e88ba4', '#a9d8b4']), () => lolly(c, w / 2, m, 62, ['#3f8fc4', '#f7f2e4', '#d8344a']), () => cone(c, w / 2, m, 92, ['#8a5a94'])][i]();
      oval(c, w - 42, y + one - 40, 31, 26, '#c23b44'); small(c, price[i], w - 42, y + one - 39, 25, '#fff6e2');
    });
    // worn along the middle and scratched
    const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(60,40,20,.25)'); g.addColorStop(.25, 'rgba(255,248,230,.14)'); g.addColorStop(.5, 'rgba(255,248,230,.04)'); g.addColorStop(.75, 'rgba(255,248,230,.14)'); g.addColorStop(1, 'rgba(60,40,20,.25)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.lineCap = 'round'; for (let i = 0; i < 190; i++) { const x = r() * w, y = r() * h, l = 10 + r() * 70; c.strokeStyle = `rgba(${r() > .5 ? '255,250,235' : '80,56,34'},${.08 + r() * .24})`; c.lineWidth = .7 + r() * 1.6; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - .5) * 10, y + l); c.stroke(); }
    grain(c, .08); handled(c, w, h, 5, '#8a6a48');
  }],
  // Boxes of lollies, four kinds side by side: lid 256 by 328, side 256 by 96 under it
  frzbox: [1024, 424, (c, w, h) => {
    const r = random(23), kinds: [string, string, string, string[]][] = [['#2f7fae', '#f4d24a', 'ORANGE', ['#ee8a24', '#f6b23c']], ['#d8455c', '#fbeed2', 'STRAWBERRY', ['#e0314e', '#f6a9b6']], ['#f0b93a', '#c5372f', 'CHOCOLATE', ['#54290f', '#7a4326']], ['#4fa38b', '#fdf6e2', 'LIME', ['#8fc93f', '#e9f3a8', '#3f9a56']]];
    kinds.forEach(([bg, trim, name, cols], i) => {
      const x = i * 256; fill(c, bg, x, 0, 256, 424); c.save(); c.beginPath(); c.rect(x, 0, 256, 328); c.clip(); for (let k = 0; k < 14; k++) { c.save(); c.translate(x + 128, 172); c.rotate(k * Math.PI / 7); poly(c, [0, 0, 300, -26, 300, 26], 'rgba(255,255,255,.12)'); c.restore(); }
      oval(c, x + 128, 176, 98, 98, trim); lolly(c, x + 96, 172, 58, cols, -.2); lolly(c, x + 160, 178, 58, cols, .16); pill(c, x + 20, 18, 216, 46, 8, trim); small(c, 'ICE LOLLIES', x + 128, 42, 29, bg); small(c, name, x + 128, 304, 25, trim); c.restore();
      fill(c, 'rgba(0,0,0,.16)', x, 328, 256, 3); pill(c, x + 78, 344, 164, 60, 8, trim); small(c, 'ICE LOLLIES', x + 160, 364, 21, bg); small(c, `12 x ${name}`, x + 160, 388, 15, bg); lolly(c, x + 40, 366, 26, cols, .3);
    });
    // rubbed corners, frost that has settled in patches
    for (let i = 0; i < 46; i++) { const x = r() * w, y = r() * h, q = 12 + r() * 46, g = c.createRadialGradient(x, y, 0, x, y, q); g.addColorStop(0, `rgba(240,249,255,${.1 + r() * .3})`); g.addColorStop(1, 'rgba(240,249,255,0)'); c.fillStyle = g; c.fillRect(x - q, y - q, 2 * q, 2 * q); }
    grain(c, .07); age(c, .08);
  }],
};
