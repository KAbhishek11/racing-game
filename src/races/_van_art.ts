import { Art, Ctx, age, crayon, fill, grain, handled, oval, poly, random, scribble, serif, small } from '../art';

/** Printed and drawn things in the ice cream van, for its three races. van.py and van_props.py use them as materials art_<name>. */
const TAU = Math.PI * 2, PAPER = '#f6eeda', BROWN = '#5a3826', PINKISH = '#d9628a', MINTY = '#3f9c82';
const hand = (c: Ctx, t: string, x: number, y: number, size: number, col: string, turn = 0, align: CanvasTextAlign = 'center') => { c.save(); c.translate(x, y); c.rotate(turn); c.font = `italic 700 ${size}px "Bradley Hand", "Marker Felt", "Comic Sans MS", cursive`; c.textAlign = align; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(t, 0, 0); c.restore(); };
const stroke = (c: Ctx, col: string, w: number, p: number[]) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
const part = (c: Ctx, x: number, y: number, w: number, h: number, f: () => void) => { c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.translate(x, y); f(); c.restore(); };
/** A ball of ice cream with light from the upper left and a ragged foot. */
function ball(c: Ctx, x: number, y: number, r: number, col: string, dark = 'rgba(70,30,20,.28)') {
  const g = c.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r * 1.1); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(.45, 'rgba(255,255,255,0)'); g.addColorStop(1, dark);
  for (const k of [col, g]) { oval(c, x, y, r, r * .94, k); for (let i = 0; i < 6; i++) oval(c, x - r * .85 + i * r * .34, y + r * (.62 + .07 * (i % 2)), r * .24, r * .2, k); }
}
/** A cone with its scoops, y at the rim of the wafer, s the radius of a scoop. */
function cone(c: Ctx, x: number, y: number, s: number, cols: string[]) {
  poly(c, [x - s * .92, y, x + s * .92, y, x, y + s * 3], '#dba55c'); c.save(); c.beginPath(); c.moveTo(x - s * .92, y); c.lineTo(x + s * .92, y); c.lineTo(x, y + s * 3); c.clip();
  for (let i = -8; i < 9; i++) { stroke(c, 'rgba(140,80,30,.55)', s * .06, [x + i * s * .34, y, x + i * s * .34 + s * 1.2, y + s * 3]); stroke(c, 'rgba(255,225,160,.5)', s * .05, [x + i * s * .34, y, x + i * s * .34 - s * 1.2, y + s * 3]); } c.restore();
  cols.forEach((k, i) => ball(c, x, y - s * .55 - i * s * 1.3, s, k));
}
const sprinkle = (c: Ctx, r: () => number, x: number, y: number, w: number, h: number, n: number, l: number) => { for (let i = 0; i < n; i++) { const a = r() * TAU, u = x + r() * w, v = y + r() * h; stroke(c, ['#d94f4a', '#f0b93f', '#4f9ccc', '#5fb482', '#e27ba4'][i % 5], l * .34, [u, v, u + Math.cos(a) * l, v + Math.sin(a) * l]); } };
/** Clock or gauge: numbers and strokes from angle a0 to a1 (0 is up, clockwise), needle at share t. */
function dial(c: Ctx, w: number, back: string, ink: string, a0: number, a1: number, marks: string[], between: number, t: number, more?: () => void) {
  const m = w / 2, P = (a: number, q: number): [number, number] => [m + Math.sin(a) * m * q, m - Math.cos(a) * m * q], n = (marks.length - 1) * between; fill(c, back);
  const g = c.createRadialGradient(m, m, m * .3, m, m, m); g.addColorStop(0, 'rgba(255,255,255,.08)'); g.addColorStop(1, 'rgba(0,0,0,.28)'); fill(c, g as unknown as string);
  for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, big = i % between === 0; stroke(c, ink, w * (big ? .012 : .006), [...P(a, .93), ...P(a, big ? .8 : .87)]); } marks.forEach((k, i) => { const [x, y] = P(a0 + (a1 - a0) * i / (marks.length - 1), .63); small(c, k, x, y, w * .088, ink); }); more?.();
  const a = a0 + (a1 - a0) * t; poly(c, [...P(a + 1.57, .035), ...P(a, .78), ...P(a - 1.57, .035), ...P(a + Math.PI, .16)], '#e0573c'); oval(c, m, m, w * .045, w * .045, '#1c1d1f'); oval(c, m - 2, m - 2, w * .02, w * .02, '#55585c');
}

/** An evening over the edge of a small town, all the way round. x 0 is behind the van, a quarter the hatch's side (the sun a little before it), half the way ahead. The horizon is at 372 of 512 on a sheet of 1024. */
function evening(c: Ctx, w: number, h: number) {
  const s = document.createElement('canvas'); s.width = 1024; s.height = 512; const d = s.getContext('2d')!, H = 415, r = random(41), wrap = (f: (o: number) => void) => { for (const o of [-1024, 0, 1024]) f(o); };
  const g = d.createLinearGradient(0, 0, 0, H); ([[0, '#8fb2d8'], [.4, '#b5cde2'], [.66, '#e3dccd'], [.86, '#f8dcab'], [1, '#f6cf98']] as const).forEach(([k, v]) => g.addColorStop(k, v)); fill(d, g as unknown as string);
  const sun = d.createRadialGradient(211, 318, 0, 211, 318, 330); sun.addColorStop(0, 'rgba(255,252,226,1)'); sun.addColorStop(.09, 'rgba(255,238,184,.95)'); sun.addColorStop(.4, 'rgba(255,214,150,.4)'); sun.addColorStop(1, 'rgba(255,205,140,0)'); fill(d, sun as unknown as string);
  // Clouds are drawn small and stretched once: that softens them at no cost, a blur on each oval held the graphics card up for seconds
  const t = document.createElement('canvas'); t.width = 256; t.height = 128; const puff = t.getContext('2d')!; puff.scale(.25, .25);
  for (let i = 0; i < 15; i++) { const x = r() * 1024, y = 190 + r() * 175, k = .5 + r() * .8; for (let j = 0; j < 26; j++) { const dx = (r() - .5) * 170 * k, dy = (r() - .5) * 20 * k, q = (10 + r() * 24) * k, a = r(); wrap(o => { puff.globalAlpha = .10; oval(puff, x + o + dx, y + dy + 5, q * 1.3, q * .34, '#d7a79c', -.03); puff.globalAlpha = .14; oval(puff, x + o + dx - 3, y + dy, q * 1.1, q * .3, a > .5 ? '#fff6e4' : '#ffe6c4', -.03); }); } } d.imageSmoothingQuality = 'high'; d.drawImage(t, 0, 0, 1024, 512);
  const range = (y: number, a: number, col: string, k: number) => { const p = [0, 512]; for (let x = 0; x <= 1024; x += 8) p.push(x, y - a * (Math.sin(x / 1024 * TAU * 2 + k) + .6 * Math.sin(x / 1024 * TAU * 5 + k * 2) + .3 * Math.sin(x / 1024 * TAU * 11 + k))); p.push(1024, 512); poly(d, p, col); };
  range(398, 9, '#b3b5a8', 1); range(406, 6, '#a3a986', 3.4);
  for (let i = 0; i < 210; i++) { const x = (i * 4.9 + r() * 7) % 1024, y = 411 + r() * 8, tall = r(), roof = i % 6 === 3; wrap(o => { d.globalAlpha = .9; if (roof) { const b = 16 + tall * 9; fill(d, ['#d9c4a2', '#cfa48c', '#e2d8c2'][i % 3], x + o, y - 15, b, 22); poly(d, [x + o - 2, y - 14, x + o + b / 2, y - 24, x + o + b + 2, y - 14], ['#96604e', '#7c6a70', '#a8705a'][i % 3]); if (i % 2) fill(d, '#ffd98c', x + o + 4, y - 11, 3, 4); } else for (let j = 0; j < 7; j++) oval(d, x + o + Math.cos(j * 2.4) * 5, y - 4 - tall * 9 + Math.sin(j * 2.4) * 5, 4 + tall * 2.4, 4 + tall * 2, ['#7e8d5c', '#8f9a62', '#6f8054', '#a0a468'][(i + j) % 4]); }); } d.globalAlpha = 1; fill(d, '#8f9862', 0, 420, 1024, 92);
  c.imageSmoothingQuality = 'high'; c.drawImage(s, 0, 0, w, h);
}
const sky: Art = [2048, 1024, evening];

export const VAN_ART: Record<string, Art> = {
  sky_counter: sky, sky_freezer: sky, sky_cab: sky,
  van_speed: [320, 320, (c, w) => dial(c, w, '#24282a', '#efe6cf', -2.2, 2.2, ['0', '20', '40', '60', '80', '100'], 4, 0, () => { fill(c, '#0f1112', w * .34, w * .7, w * .32, w * .085); small(c, '0 4 8 1 7', w / 2, w * .744, w * .06, '#efe6cf'); })],
  van_fuel: [224, 224, (c, w) => dial(c, w, '#24282a', '#efe6cf', -1.15, 1.15, ['E', '', 'F'], 2, .42, () => { fill(c, '#efe6cf', w * .43, w * .68, w * .1, w * .14); stroke(c, '#efe6cf', w * .016, [w * .53, w * .72, w * .58, w * .75, w * .58, w * .8]); fill(c, '#24282a', w * .45, w * .7, w * .06, w * .04); })],
  van_clock: [256, 256, (c, w) => { dial(c, w, '#efe5cb', '#3a3532', 0, TAU, ['', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'], 5, .52); const m = w / 2; stroke(c, '#3a3532', w * .03, [m, m, m - m * .28, m + m * .36]); oval(c, m, m, 6, 6, '#3a3532'); }],
  van_radio: [512, 104, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#f7dfa4'); g.addColorStop(1, '#dda650'); fill(c, g as unknown as string); [0, 1].forEach(j => { for (let i = 0; i <= 40; i++) stroke(c, BROWN, i % 5 ? 1.5 : 3, [26 + i * 11.5, 52 + (j ? 4 : -4), 26 + i * 11.5, 52 + (j ? 1 : -1) * (i % 5 ? 11 : 17)]); });
    ['88', '92', '96', '100', '104', '108'].forEach((t, i) => small(c, t, 34 + i * 89, 20, 20, BROWN)); ['54', '60', '70', '80', '100', '140'].forEach((t, i) => small(c, t, 34 + i * 89, 86, 20, '#8a4a2c')); fill(c, '#d0432f', 306, 4, 5, h - 8); fill(c, 'rgba(255,255,255,.18)', 0, 0, w, h * .3);
  }],
  van_badge: [160, 160, (c, w) => { fill(c, '#e07fa4'); const m = w / 2; oval(c, m, m, m * .92, m * .92, PAPER); oval(c, m, m, m * .82, m * .82, '#e58fb2'); cone(c, m, m * .98, m * .27, ['#fbf4e2', '#f6c9d6']); }],
  // Price board: painted by hand on a cream panel, 62 by 40
  van_prices: [1240, 800, (c, w, h) => {
    fill(c, '#f3e7cb'); age(c, .1); c.strokeStyle = PINKISH; c.lineWidth = 10; c.strokeRect(26, 26, w - 52, h - 52); c.strokeStyle = MINTY; c.lineWidth = 3; c.strokeRect(42, 42, w - 84, h - 84); serif(c, 'Fresh Ice Cream', w / 2, 118, 92, PINKISH, 'italic 700'); stroke(c, MINTY, 5, [330, 186, 910, 186]); oval(c, w / 2, 186, 10, 10, PINKISH);
    const L: [string, string][] = [['One scoop', '1.50'], ['Two scoops', '2.50'], ['Three scoops', '3.20'], ['Soft whip', '2.00'], ['Sundae cup', '3.80'], ['Ice lolly', '1.20'], ['Chocolate flake', '.50'], ['Sprinkles or nuts', '.30']];
    L.forEach(([t, p], i) => { const x = i < 4 ? 250 : 716, l = i < 4 ? 410 : 460, y = 270 + (i % 4) * 112; serif(c, t, x, y, 41, BROWN, '700', 'left'); serif(c, p, x + l, y, 43, MINTY, '700', 'right'); c.setLineDash([3, 11]); stroke(c, 'rgba(90,56,38,.45)', 3, [x, y + 34, x + l, y + 34]); c.setLineDash([]); });
    cone(c, 150, 330, 52, ['#f6e3ae', '#f0a0b6', '#8a5a3c']); cone(c, 150, 640, 34, ['#a9dcc0']); hand(c, 'Please ask about nuts and milk', w / 2, 728, 38, '#7a5240', -.008);
    const r = random(8); for (let i = 0; i < 60; i++) { c.globalAlpha = .25 + r() * .4; oval(c, r() * w, r() < .5 ? r() * 50 : h - r() * 50, 2 + r() * 8, 1 + r() * 4, '#c9b48c', r() * 3); } c.globalAlpha = 1; grain(c, .07); handled(c, w, h, 5, '#fff8e6');
  }],
  // Chalk board of the day; its lower 40 per cent also sits on the soft-serve machine
  van_menu: [600, 840, (c, w, h) => {
    fill(c, '#2c3634'); const r = random(12); for (let i = 0; i < 40; i++) { c.globalAlpha = .05; oval(c, r() * w, r() * h, 60 + r() * 160, 16 + r() * 50, '#dfe8e2', -.3 + r() * .6); } c.globalAlpha = 1; hand(c, 'Today', w / 2, 74, 88, '#f6efdc', -.03); stroke(c, '#f2a3b4', 6, [150, 128, 300, 134, 452, 124]);
    ([['Vanilla', '#f6e7bd'], ['Strawberry', '#f2a3b4'], ['Chocolate', '#c08a60'], ['Mint', '#a9dcc0'], ['Mango', '#f4b14a']] as const).forEach(([t, k], i) => { oval(c, 96, 188 + i * 62, 17, 16, k); hand(c, t, 140, 188 + i * 62, 50, '#efe9d8', -.012, 'left'); }); stroke(c, '#efe9d8', 5, [136, 316, 250, 308, 350, 314]); hand(c, 'sold out', 440, 320, 32, '#f2a3b4', -.1);
    fill(c, '#f2dfe4', 0, h * .6, w, h * .4); fill(c, PINKISH, 0, h * .6, w, 14); fill(c, PINKISH, 0, h - 14, w, 14); cone(c, 110, h * .82, 40, ['#fbf1d8']); cone(c, 300, h * .82, 40, ['#f2a3b4', '#fbf1d8']); cone(c, 490, h * .82, 40, ['#7a4c30']); small(c, 'left', 110, h * .65, 26, BROWN); small(c, 'both', 300, h * .65, 26, BROWN); small(c, 'right', 490, h * .65, 26, BROWN); grain(c, .08);
  }],
  // Four round stickers: sundae, cone, sun, wheel
  van_stickers: [512, 512, (c) => {
    const S = (i: number, back: string, f: () => void) => part(c, (i % 2) * 256, (i >> 1) * 256, 256, 256, () => { fill(c, back, 0, 0, 256, 256); oval(c, 128, 128, 126, 126, '#fbf6ea'); oval(c, 128, 128, 112, 112, back); f(); });
    S(0, '#7cc4ae', () => { ball(c, 98, 112, 36, '#f2a3b4'); ball(c, 156, 112, 36, '#f6e7bd'); ball(c, 128, 78, 34, '#7a4c30'); oval(c, 128, 44, 11, 11, '#cf3a3a'); poly(c, [66, 128, 190, 128, 162, 186, 94, 186], '#eaf4f2'); poly(c, [122, 186, 134, 186, 138, 206, 164, 214, 92, 214, 118, 206], '#d4e4e2'); });
    S(1, '#f0b352', () => cone(c, 128, 124, 38, ['#f2a3b4', '#fbf1d8'])); S(2, '#e2738f', () => { for (let i = 0; i < 12; i++) { const a = i * TAU / 12; poly(c, [128 + Math.cos(a - .14) * 56, 128 + Math.sin(a - .14) * 56, 128 + Math.cos(a) * 96, 128 + Math.sin(a) * 96, 128 + Math.cos(a + .14) * 56, 128 + Math.sin(a + .14) * 56], '#f8d166'); } oval(c, 128, 128, 50, 50, '#f8d166'); });
    S(3, '#6ba3c4', () => { oval(c, 128, 128, 84, 84, '#2b2f33'); oval(c, 128, 128, 52, 52, '#e6e9ea'); for (let i = 0; i < 5; i++) oval(c, 128 + Math.cos(i * TAU / 5) * 32, 128 + Math.sin(i * TAU / 5) * 32, 9, 9, '#59626a'); oval(c, 128, 128, 13, 13, '#8d979e'); }); grain(c, .06); handled(c, 512, 512, 4, '#fff8ec');
  }],
  // Sixteen labels, 4 by 4: tubs, sauces, boxes
  van_labels: [1024, 512, (c) => {
    const names = ['Vanilla', 'Strawberry', 'Chocolate', 'Mint', 'Mango', 'Blackcurrant', 'Pistachio', 'Lemon', 'Strawberry', 'Chocolate', 'Caramel', 'Mango', 'Cones', 'Flakes', 'Sprinkles', 'Napkins'], cols = ['#e8c869', '#df7f97', '#7a4c30', '#6cb594', '#eb9f35', '#7c4f8b', '#93a95c', '#dccb4b', '#c23a4a', '#5a3218', '#b8772f', '#e59a26', '#c98a45', '#7a4c30', '#5b9fc7', '#d9628a'];
    names.forEach((t, i) => part(c, (i % 4) * 256, (i >> 2) * 128, 256, 128, () => { fill(c, '#faf3e2', 0, 0, 256, 128); fill(c, cols[i], 0, 0, 256, 15); fill(c, cols[i], 0, 113, 256, 15); if (i < 8 || i > 11) { serif(c, t, 128, 55, t.length > 9 ? 34 : 42, '#4a3026', 'italic 700'); hand(c, i < 8 ? ['tue', 'mon', 'wed', 'mon', 'tue', 'sat', 'fri', 'wed'][i] + ' ' + (3 + i * 2) + '/7' : ['box 2', 'keep dry', 'refill', 'x 500'][i - 12], 150, 92, 26, '#3d5f94', -.04); oval(c, 48, 92, 12, 12, cols[i]); } else { serif(c, t, 128, 56, 36, cols[i], 'italic 700'); small(c, 'SAUCE', 128, 92, 24, '#4a3026'); } })); grain(c, .05);
  }],
  // Four slips of paper: tips, shopping, back soon, a child's drawing
  van_notes: [768, 768, (c) => {
    const N = (i: number, f: () => void) => part(c, (i % 2) * 384, (i >> 1) * 384, 384, 384, f), r = random(6);
    N(0, () => { fill(c, '#f7e9c4', 0, 0, 384, 384); hand(c, 'Tips', 192, 128, 118, PINKISH, -.05); hand(c, 'thank you', 192, 252, 60, BROWN, -.03); stroke(c, PINKISH, 6, [110, 306, 180, 314, 280, 302]); });
    N(1, () => { fill(c, '#fbf8ee', 0, 0, 384, 384); for (let y = 66; y < 384; y += 40) stroke(c, 'rgba(90,130,180,.35)', 2, [0, y, 384, y]); stroke(c, 'rgba(210,80,80,.4)', 2, [52, 0, 52, 384]); ['milk  12', 'cones, 2 boxes', 'strawberries', 'ice', 'napkins', 'till roll', 'dog biscuits'].forEach((t, i) => { hand(c, t, 66, 50 + i * 41, 35, '#2f4f86', -.012 + r() * .02, 'left'); if (i < 3) stroke(c, '#2f4f86', 3, [60, 52 + i * 41, 170 + r() * 90, 48 + i * 41]); }); });
    N(2, () => { fill(c, '#f3c65e', 0, 0, 384, 384); hand(c, 'Back in', 192, 104, 76, '#3a2a22', -.04); hand(c, '5 minutes', 192, 196, 80, '#3a2a22', -.03); cone(c, 192, 280, 20, ['#f2a3b4']); });
    N(3, () => { fill(c, '#fdfaf0', 0, 0, 384, 384); scribble(c, 10, 300, 370, 50, '#6fae5c', 11); crayon(c, [60, 292, 60, 170, 300, 170, 330, 220, 330, 292, 60, 292], '#df6f98', 8); scribble(c, 74, 186, 210, 90, '#f2a9c2', 12); crayon(c, [110, 240, 110, 190, 200, 190, 200, 240, 110, 240], '#3f7ea0', 6); for (const x of [110, 270]) crayon(c, Array.from({ length: 26 }, (_, i) => i % 2 ? 300 + Math.sin(i / 4) * 24 : x + Math.cos(i / 4) * 24), '#3a3a3a', 8); crayon(c, Array.from({ length: 28 }, (_, i) => i % 2 ? 62 + Math.sin(i / 4) * 30 : 320 + Math.cos(i / 4) * 30), '#f0b52f', 10); crayon(c, [170, 168, 190, 110, 210, 168], '#c98a45', 7); crayon(c, Array.from({ length: 26 }, (_, i) => i % 2 ? 90 + Math.sin(i / 4) * 20 : 190 + Math.cos(i / 4) * 20), '#e8839e', 8); hand(c, 'for you', 90, 60, 44, '#5a6fb0', -.12); }); grain(c, .05);
  }],
  van_till: [360, 100, (c, w, h) => { fill(c, '#20302a'); const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,255,255,.14)'); g.addColorStop(.5, 'rgba(255,255,255,0)'); ['0', '3', '5', '0'].forEach((t, i) => { const x = 62 + i * 70 + (i > 1 ? 18 : 0); fill(c, '#f3ecd8', x - 27, 12, 54, 76); fill(c, 'rgba(0,0,0,.18)', x - 27, 49, 54, 2); small(c, t, x, 52, 62, '#26211e'); }); oval(c, 180, 78, 6, 6, '#f3ecd8'); fill(c, g as unknown as string); }],
  // Two carton prints: cones above, tubs below
  van_boxes: [640, 800, (c) => {
    [0, 1].forEach(k => part(c, 0, k * 400, 640, 400, () => { fill(c, k ? '#cfe3da' : '#f3dcb4', 0, 0, 640, 400); fill(c, k ? MINTY : '#c96a4c', 0, 0, 640, 44); fill(c, k ? MINTY : '#c96a4c', 0, 356, 640, 44); if (k) { for (let i = 0; i < 3; i++) ball(c, 100 + i * 74, 212 - (i % 2) * 26, 46, ['#f2a3b4', '#fbf1d8', '#7a4c30'][i]); poly(c, [44, 236, 304, 236, 278, 330, 70, 330], '#faf6ea'); } else for (let i = 0; i < 4; i++) cone(c, 74 + i * 66, 128, 26, []);
      serif(c, k ? 'Ice Cream' : 'Wafer Cones', 472, 150, k ? 54 : 44, '#4a3026', 'italic 700'); small(c, k ? 'KEEP FROZEN' : '200 PIECES', 472, 214, 34, '#4a3026'); small(c, k ? '5 LITRES' : 'THIS WAY UP', 472, 262, 28, '#7a5a48'); })); grain(c, .08); handled(c, 640, 800, 9, '#fff4de');
  }],
  van_permit: [320, 440, (c, w, h) => { fill(c, PAPER); age(c, .1); c.strokeStyle = '#4c7c93'; c.lineWidth = 5; c.strokeRect(18, 18, w - 36, h - 36); c.lineWidth = 1.5; c.strokeRect(27, 27, w - 54, h - 54); serif(c, 'Street Trading', w / 2, 84, 32, '#2f4f63'); serif(c, 'Permit', w / 2, 122, 38, '#2f4f63'); ['Goods', 'Pitch', 'Days', 'Until'].forEach((t, i) => { small(c, t, 68, 184 + i * 38, 17, '#5b7280'); stroke(c, 'rgba(60,80,95,.5)', 1.5, [104, 194 + i * 38, 284, 194 + i * 38]); hand(c, ['ice cream', 'by the green', 'all week', 'September'][i], 190, 182 + i * 38, 24, '#33518c', -.02); }); c.save(); c.translate(230, 372); c.rotate(-.25); c.globalAlpha = .6; c.strokeStyle = '#b8434a'; c.lineWidth = 5; c.beginPath(); c.arc(0, 0, 36, 0, TAU); c.stroke(); small(c, 'PAID', 0, 2, 22, '#b8434a'); c.restore(); grain(c, .05); }],
  van_napkin: [256, 192, (c, w, h) => { fill(c, '#faf6ec'); for (let i = 0; i < 40; i++) { c.globalAlpha = .06; fill(c, i % 2 ? '#c9bfa8' : '#ffffff', 0, i * 5, w, 2); } c.globalAlpha = .8; for (let x = 14; x < w; x += 22) oval(c, x, 14, 5, 5, '#e58fb2'); c.globalAlpha = 1; sprinkle(c, random(3), 60, 60, 136, 90, 22, 9); grain(c, .06); void h; }],
};
