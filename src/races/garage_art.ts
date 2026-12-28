import { Art, Ctx, age, burst, crayon, cloth, fill, grain, handled, oval, poly, random, scribble, serif, small } from '../art';

/** Printed and drawn things in the garage. The Blender room uses them as materials art_<name>. */
const hand = (c: Ctx, t: string, x: number, y: number, size: number, col: string, turn = 0, align: CanvasTextAlign = 'center') => { c.save(); c.translate(x, y); c.rotate(turn); c.font = `italic 700 ${size}px "Bradley Hand", "Marker Felt", "Comic Sans MS", cursive`; c.textAlign = align; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(t, 0, 0); c.restore(); };
/** Wavy marks of the corrugation, tape and dents on a cardboard sheet. */
function board(c: Ctx, w: number, h: number, col = '#c19a6b') {
  fill(c, col); const r = random(31); c.lineWidth = 1; for (let y = 3; y < h; y += 7) { c.strokeStyle = `rgba(90,58,26,${.05 + r() * .06})`; c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
  for (let i = 0; i < 24; i++) { const x = r() * w, y = r() * h, q = 30 + r() * 90, g = c.createRadialGradient(x, y, 0, x, y, q); g.addColorStop(0, i % 2 ? 'rgba(70,42,16,.10)' : 'rgba(255,236,200,.12)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - q, y - q, 2 * q, 2 * q); }
}
/** White outline of a tool painted on the pegboard, brush slightly dry. */
const outline = (c: Ctx, p: number[], closed = true) => { c.lineJoin = c.lineCap = 'round'; for (const [lw, a] of [[9, .35], [6, .75]] as const) { c.lineWidth = lw; c.strokeStyle = `rgba(243,236,218,${a})`; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); if (closed) c.closePath(); c.stroke(); } };

export const GARAGE_ART: Record<string, Art> = {
  // Perforated hardboard, 110 by 56 on the wall, 12 pixels a unit. Outlines sit behind the tools that hang there; two of them are empty.
  garpeg: [1320, 672, (c, w, h) => {
    fill(c, '#9a6f45'); const r = random(17); for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, q = 60 + r() * 160, g = c.createRadialGradient(x, y, 0, x, y, q); g.addColorStop(0, i % 2 ? 'rgba(60,34,12,.10)' : 'rgba(255,220,170,.07)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - q, y - q, 2 * q, 2 * q); }
    for (let y = 14; y < h; y += 23.6) for (let x = 14; x < w; x += 23.6) { oval(c, x + .8, y + 1, 4, 4, 'rgba(255,225,180,.30)'); oval(c, x, y, 3.6, 3.6, '#2c1a0c'); }
    const S = (x: number, y: number, p: number[]) => outline(c, p.map((v, i) => i % 2 ? y - v * 7.5 : x + v * 7.5));   // 7.5 pixels are a centimetre
    S(100, 178, [-15, 18, -7, 17, 2, 18.5, 53, 13.5, 53.5, 5, 0, -2, -9, -4, -14, 0]);                       // saw
    for (const x of [625, 725]) S(x, 330, [-2.4, -1, -2.4, 26, -7, 27, -7, 33, 3, 33.6, 9.4, 28, 9, 25.6, 2.4, 27, 2.4, -1]);  // hammers
    [26, 23, 20.5, 18, 15.5, 13].forEach((l, i) => S(835 + i * 47, 300, [-1.4, -1, -1.4, l - 5, -3, l - 3, -2.6, l + 1.2, 2.6, l + 1.2, 3, l - 3, 1.4, l - 5, 1.4, -1]));    // spanners
    for (const x of [90, 190]) S(x, 480, [-1.6, 8.4, 1.6, 8.4, 3, 1, 4, -8, 2.6, -13.6, 0, -4, -2.6, -13.6, -4, -8, -3, 1]);                                     // pliers
    [0, 1, 2, 3, 4].forEach(i => S(290 + i * 45, 560, [-2.6, -1, -2.6, 9, -1.2, 11, -1.2, 23, 1.2, 23, 1.2, 11, 2.6, 9, 2.6, -1]));                             // screwdrivers
    S(620, 600, [-2, -2, -2, 31, 22, 31, 22, 27, 2.6, 27, 2.6, -2]); S(880, 590, [-4, -2, -4, 5, 62 - 30, 5, 62 - 30, -2]);                                           // square, level
    S(1180, 470, [-9, -2, -11, 8, -8, 17, 0, 20, 8, 17, 11, 8, 9, -2, 6, -2, 7, 8, 0, 14, -7, 8, -6, -2]);                                                       // something borrowed, not brought back
    small(c, 'PUT IT BACK', 1180, 560, 30, 'rgba(243,236,218,.85)'); for (const [x, y, k] of [[430, 60, '#3f6f8a'], [1010, 420, '#b5502f'], [770, 640, '#d8b02c']] as const) { oval(c, x, y, 6, 4, k); oval(c, x + 14, y + 8, 3, 3, k); } grain(c, .10); handled(c, w, h, 21, '#d2a878');
  }],
  // Dial of the bench radio
  gardial: [344, 264, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#f8e2a8'); g.addColorStop(1, '#e8b85e'); fill(c, '#e8c070'); c.fillStyle = g; c.fillRect(8, 8, w - 16, h - 16); c.strokeStyle = '#6b4a22'; c.lineWidth = 3;
    for (const [y, n, a] of [[80, 11, 54], [160, 9, 88]] as const) { c.beginPath(); c.moveTo(24, y); c.lineTo(w - 24, y); c.stroke(); for (let i = 0; i < n * 4 - 3; i++) { const x = 28 + i * (w - 56) / (n * 4 - 4), l = i % 4 ? 8 : 18; c.lineWidth = i % 4 ? 1.5 : 3; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - l); c.stroke(); if (i % 8 === 0) small(c, String(a + i * (a > 60 ? .625 : 3)).slice(0, 3), x, y + 17, 17, '#4d3414'); } }
    fill(c, '#c8321f', 206, 20, 5, h - 60); small(c, 'LONG   MEDIUM   SHORT', w / 2, 226, 19, '#4d3414'); age(c, .1);
  }],
  // Front wall of the box fort: door cut out below, windows, flag and a warning, all in felt pen
  garfort: [900, 640, (c, w, h) => {
    board(c, w, h); const ink = '#2b3a67', red = '#c23a2a';
    for (const x of [90, 590]) { fill(c, '#9fc4d6', x, 120, 190, 170); for (let i = 0; i < 9; i++) crayon(c, [x + 8, 130 + i * 18, x + 182, 136 + i * 18], '#bfe0ea', 10); crayon(c, [x, 118, x + 192, 122, x + 188, 292, x - 2, 288, x, 118], ink, 11); crayon(c, [x + 95, 122, x + 93, 290], ink, 8); crayon(c, [x + 2, 204, x + 190, 206], ink, 8); }
    crayon(c, [52, 104, 186, 52, 316, 106], red, 11); crayon(c, [556, 104, 686, 50, 818, 106], red, 11); scribble(c, 92, 74, 186, 26, red, 12); scribble(c, 596, 74, 186, 26, red, 12);
    for (const [x, k] of [[110, '#d8a02c'], [160, red], [214, '#5a3b8c'], [262, '#d8a02c'], [612, red], [664, '#d8a02c'], [712, '#5a3b8c'], [758, red]] as const) { crayon(c, [x, 346, x + 2, 306], '#3f7a45', 7); burst(c, x + 2, 306, 17, 6, k, 0); oval(c, x + 2, 306, 5, 5, '#fff2c0'); }
    crayon(c, [84, 352, 290, 356, 286, 384, 88, 380, 84, 352], '#7a4a26', 9); crayon(c, [586, 352, 792, 356, 788, 384, 590, 380, 586, 352], '#7a4a26', 9);
    hand(c, 'FORT', 440, 82, 92, ink, -.04); hand(c, 'no grown ups', 184, 560, 47, red, -.03); hand(c, 'Dad can', 700, 552, 38, ink, .02); hand(c, 'bring snacks', 700, 594, 38, ink, .02);
    crayon(c, [440, 180, 440, 300], ink, 8); poly(c, [444, 180, 520, 200, 444, 226], red); burst(c, 468, 202, 13, 5, '#ffd23a', 0);
    for (const [x, y] of [[180, 470], [700, 480], [330, 250], [545, 420]]) burst(c, x, y, 24, 5, '#e2b52e', 0); fill(c, 'rgba(206,166,104,.75)', 0, 0, w, 26); fill(c, 'rgba(255,240,205,.25)', 0, 0, w, 5); handled(c, w, h, 5, '#e4c79a');
  }],
  // Side wall: a car park and the family
  garfort2: [640, 520, (c, w, h) => {
    board(c, w, h); const ink = '#2b3a67'; crayon(c, [40, 440, 600, 446], '#4a4f56', 14); for (let i = 0; i < 8; i++) crayon(c, [60 + i * 70, 470, 96 + i * 70, 471], '#f3ecd8', 7);
    const bike = (x: number, y: number, s: number, k: string) => { for (const d of [-44, 44]) { c.lineWidth = 7 * s; c.strokeStyle = '#23262b'; c.beginPath(); c.arc(x + d * s, y, 26 * s, 0, 7); c.stroke(); } crayon(c, [x - 44 * s, y, x - 14 * s, y - 40 * s, x + 30 * s, y - 38 * s, x, y, x - 14 * s, y - 40 * s], k, 9 * s); crayon(c, [x + 44 * s, y, x + 26 * s, y - 56 * s, x + 42 * s, y - 62 * s], '#4a4f56', 7 * s); crayon(c, [x - 28 * s, y - 50 * s, x, y - 48 * s], '#23262b', 11 * s); };
    bike(170, 402, 1.15, '#c23a2a'); bike(420, 410, .9, '#3a78a8'); hand(c, 'GARAGE RACE', 320, 66, 58, '#c23a2a', -.03); hand(c, 'TODAY', 320, 130, 50, ink, .02);
    for (const [x, s, k] of [[90, 1, '#3f7a45'], [190, .82, '#d8892c'], [470, 1.05, '#5a3b8c'], [560, .7, '#c23a2a']] as const) { const y = 300; c.lineWidth = 6; c.strokeStyle = ink; c.beginPath(); c.arc(x, y - 108 * s, 22 * s, 0, 7); c.stroke(); crayon(c, [x, y - 84 * s, x, y - 30 * s, x - 18 * s, y], k, 9); crayon(c, [x, y - 30 * s, x + 18 * s, y], k, 9); crayon(c, [x - 30 * s, y - 84 * s, x, y - 62 * s, x + 32 * s, y - 88 * s], k, 8); oval(c, x - 7 * s, y - 112 * s, 2.6, 3.4, ink); oval(c, x + 7 * s, y - 112 * s, 2.6, 3.4, ink); c.lineWidth = 3.4; c.beginPath(); c.arc(x, y - 106 * s, 10 * s, .3, 2.8); c.stroke(); }
    oval(c, 330, 218, 30, 30, '#e2b52e'); for (let i = 0; i < 9; i++) { const a = i * .7; crayon(c, [330 + Math.cos(a) * 38, 218 + Math.sin(a) * 38, 330 + Math.cos(a) * 56, 218 + Math.sin(a) * 56], '#e2b52e', 7); } handled(c, w, h, 8, '#e4c79a');
  }],
  // Marker labels on cartons, four on a sheet
  garlabels: [768, 768, (c, w, h) => {
    board(c, w, h, '#c4a075'); const t: [string, string, string][] = [['WINTER', 'coats + boots', '#23262b'], ['TENT', '1 peg missing', '#22406e'], ['BABY STUFF', 'keep', '#8c2f22'], ['CABLES', 'you never know', '#23262b']];
    t.forEach(([a, b, k], i) => { const x = 192 + i % 2 * 384, y = 170 + Math.floor(i / 2) * 384; hand(c, a, x, y, a.length > 8 ? 54 : 74, k, -.03 + i * .02); hand(c, b, x, y + 66, 32, k, .01); c.strokeStyle = 'rgba(60,40,20,.5)'; c.lineWidth = 5; c.strokeRect(x - 40, y + 120, 34, 44); c.beginPath(); c.moveTo(x + 24, y + 164); c.lineTo(x + 24, y + 122); c.lineTo(x + 14, y + 134); c.moveTo(x + 24, y + 122); c.lineTo(x + 34, y + 134); c.stroke(); });
  }],
  // Wall calendar with a picture of hills
  garcal: [352, 520, (c, w, h) => {
    fill(c, '#f4eedd'); const g = c.createLinearGradient(0, 0, 0, 230); g.addColorStop(0, '#6f9fb8'); g.addColorStop(1, '#f2d9a4'); c.fillStyle = g; c.fillRect(0, 0, w, 236); poly(c, [0, 170, 90, 96, 170, 150, 250, 70, 352, 160, 352, 236, 0, 236], '#6d7f86'); poly(c, [0, 200, 120, 150, 240, 196, 352, 158, 352, 236, 0, 236], '#5d7a4c'); poly(c, [150, 236, 176, 190, 182, 190, 236, 236], '#d8c59a');
    fill(c, '#f4eedd', 0, 236, w, h); serif(c, 'October', w / 2, 278, 38, '#7a2f22', 'italic 700'); for (let i = 0; i < 31; i++) { const x = 42 + (i + 4) % 7 * 45, y = 322 + Math.floor((i + 4) / 7) * 38; small(c, String(i + 1), x, y, 18, (i + 4) % 7 > 4 ? '#b1482f' : '#3c4650'); if (i < 16) { c.strokeStyle = 'rgba(60,70,120,.5)'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(x - 11, y - 8); c.lineTo(x + 11, y + 8); c.stroke(); } }
    c.strokeStyle = '#c8321f'; c.lineWidth = 4; c.beginPath(); c.ellipse(42 + 21 % 7 * 45, 322 + 3 * 38, 21, 17, .2, 0, 6.6); c.stroke(); hand(c, 'fix the bike', 178, 492, 27, '#c8321f', -.03, 'center'); fill(c, 'rgba(0,0,0,.35)', w / 2 - 5, 6, 10, 10); grain(c, .06); age(c, .2);
  }],
  // Club race poster, years old
  garposter: [560, 800, (c, w, h) => {
    fill(c, '#e9d9b0'); const g = c.createLinearGradient(0, 0, 0, 560); g.addColorStop(0, '#d9622e'); g.addColorStop(1, '#f0b04a'); c.fillStyle = g; c.fillRect(26, 26, w - 52, 560); oval(c, 390, 210, 96, 96, '#f8dc92'); poly(c, [26, 470, 150, 380, 300, 452, 420, 360, 534, 440, 534, 586, 26, 586], '#7a3a24'); poly(c, [26, 540, 220, 470, 380, 520, 534, 482, 534, 586, 26, 586], '#4a2418');
    c.save(); c.translate(262, 352); c.rotate(-.28); for (const d of [-86, 86]) { c.lineWidth = 15; c.strokeStyle = '#241610'; c.beginPath(); c.arc(d, 46, 44, 0, 7); c.stroke(); c.lineWidth = 3; for (let k = 0; k < 8; k++) { c.beginPath(); c.moveTo(d, 46); c.lineTo(d + Math.cos(k * .785) * 40, 46 + Math.sin(k * .785) * 40); c.stroke(); } }
    poly(c, [-88, 40, -30, -14, 62, -22, 90, 44, 74, 46, 48, 2, 14, 46, -34, 46, -46, 14, -78, 48], '#f4ead2'); poly(c, [-60, -26, 6, -20, 0, -8, -52, -10], '#241610'); poly(c, [-30, -24, -44, -92, -8, -128, 22, -112, 6, -74, 52, -52, 74, -44, 70, -32, 40, -38, -4, -52, 12, -18, 34, 20, 20, 28, -10, -4], '#2d5a78'); oval(c, 10, -146, 26, 25, '#f4ead2'); poly(c, [0, -156, 34, -152, 36, -138, 4, -138], '#241610'); c.restore();
    for (let i = 0; i < 16; i++) oval(c, 110 - i * 5 + (i * 37) % 60, 470 + (i * 53) % 70, 5 + i % 4 * 3, 4 + i % 3 * 3, 'rgba(244,214,160,.6)'); serif(c, 'HILL SCRAMBLE', w / 2, 668, 66, '#7a2f22'); small(c, 'STARTS AT THE OLD MILL', w / 2, 716, 26, '#3b2a1c'); small(c, 'BRING MUD GUARDS AND SANDWICHES', w / 2, 752, 19, '#3b2a1c');
    c.strokeStyle = 'rgba(255,248,230,.5)'; c.lineWidth = 2; for (const y of [268, 536]) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } grain(c, .12); age(c, .3); handled(c, w, h, 13, '#fff6e2');
  }],
  // Cardboard ramp: arrows and tape stripes by a child
  garramp: [420, 840, (c, w, h) => {
    board(c, w, h, '#bd9767'); for (let k = 0; k < 3; k++) { const y = 200 + k * 230; crayon(c, [110, y + 70, 210, y, 310, y + 70], '#c23a2a', 30); crayon(c, [110, y + 70, 210, y, 310, y + 70], '#d8553a', 18); } for (const x of [26, w - 26]) crayon(c, [x, 0, x + 5, h * .4, x - 4, h * .7, x, h], '#f3ecd8', 16); hand(c, 'JUMP', 210, 780, 84, '#2b3a67', 0); handled(c, w, h, 3, '#e4c79a');
  }],
  // Bag of potting soil
  garsoil: [420, 560, (c, w, h) => {
    fill(c, '#3f6b3a'); poly(c, [0, 330, 110, 270, 230, 320, 420, 250, 420, 560, 0, 560], '#6b4527'); for (let i = 0; i < 60; i++) oval(c, (i * 97) % w, 340 + (i * 61) % 210, 5 + i % 5, 4 + i % 4, i % 2 ? '#7d5432' : '#54341d'); fill(c, '#f2e8c9', 40, 70, 340, 130); serif(c, 'Garden Soil', w / 2, 134, 58, '#2f5230', 'italic 700'); small(c, 'FOR POTS AND BEDS   20 KG', w / 2, 172, 23, '#6b4527');
    for (const [x, s] of [[140, 1], [210, 1.3], [280, .9]]) { c.strokeStyle = '#a9d07a'; c.lineWidth = 8; c.beginPath(); c.moveTo(x, 300); c.lineTo(x, 300 - 50 * s); c.stroke(); oval(c, x - 18 * s, 296 - 56 * s, 20 * s, 9 * s, '#a9d07a', .5); oval(c, x + 18 * s, 296 - 56 * s, 20 * s, 9 * s, '#a9d07a', -.5); } cloth(c, .06, 0, 0, w, h); age(c, .1);
  }],
  // Stickers on the tool chest, four on a sheet
  garstick: [512, 512, (c, w) => {
    fill(c, '#e9c23a', 0, 0, 256, 256); burst(c, 128, 128, 116, 12, '#c8321f', 0); small(c, 'NUTS', 128, 112, 50, '#fff4d6'); small(c, '& BOLTS', 128, 156, 34, '#fff4d6'); fill(c, '#22406e', 256, 0, 256, 256); oval(c, 384, 128, 96, 96, '#f3ecd8'); oval(c, 384, 128, 80, 80, '#22406e'); small(c, 'LUCKY', 384, 108, 42, '#f3ecd8'); small(c, '7', 384, 158, 56, '#e9a92a');
    fill(c, '#f3ecd8', 0, 256, 256, 256); for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) if ((i + j) % 2) fill(c, '#23262b', i * 32, 400 + j * 32, 32, 32); small(c, 'PIT CREW', 128, 336, 48, '#c8321f'); fill(c, '#3f7a45', 256, 256, 256, 256); hand(c, 'hands off', 384, 356, 46, '#f3ecd8', -.1); hand(c, 'my spanners', 384, 412, 38, '#f3ecd8', -.1); grain(c, .08, 0, 0, w, w);
  }],
};
