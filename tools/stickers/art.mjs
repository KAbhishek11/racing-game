// The drawings of all stickers, as SVG on a square of 1000. Forward is to the left. Few flat inks, as on an old decal sheet: ink black, paper, red, amber, blue, green.
// Each: art (the drawing), edge (colour of the die-cut border, none for things that are cut on the line), w (its width), tilt (degrees, how it was stuck on the sheet), key (what is printed last, a hair beside the rest).
export const INK = '#1a1512', PAPER = '#f7f2e6', RED = '#cf2a1c', DEEP = '#951a14', AMBER = '#f4b01c', ORANGE = '#e8701a', BLUE = '#1f4a94', NAVY = '#14285a', GREEN = '#2e7d42', TEAL = '#178f8a';

const f = n => +n.toFixed(1), P = Math.PI, polar = (x, y, r, a) => [x + r * Math.cos(a), y + r * Math.sin(a)];
/** A repeatable chance. */
const dice = seed => () => { seed = seed * 16807 % 2147483647; return seed / 2147483647; };
/** A soft line through points. */
export function soft(p, closed = false, k = 1 / 6) {
  const n = p.length, at = i => closed ? p[(i + n) % n] : p[Math.max(0, Math.min(n - 1, i))]; let d = `M${f(p[0][0])} ${f(p[0][1])}`;
  for (let i = 0; i < (closed ? n : n - 1); i++) { const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; d += `C${f(b[0] + (c[0] - a[0]) * k)} ${f(b[1] + (c[1] - a[1]) * k)} ${f(c[0] - (e[0] - b[0]) * k)} ${f(c[1] - (e[1] - b[1]) * k)} ${f(c[0])} ${f(c[1])}`; }
  return d + (closed ? 'Z' : '');
}
const hard = p => 'M' + p.map(q => q.map(f).join(' ')).join('L') + 'Z';
/** A cut of the knife: a line through points that swells and thins; w gives half its width from 0 to 1 along it. */
function cut(p, w) {
  const q = []; for (let i = 0; i < p.length - 1; i++) for (let j = 0; j < 10; j++) { const t = j / 10, a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], e = p[Math.min(p.length - 1, i + 2)]; q.push([0, 1].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - e[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + e[k]) * t ** 3))); } q.push(p.at(-1));
  const l = [], r = []; q.forEach((c, i) => { const a = q[Math.max(0, i - 1)], b = q[Math.min(q.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], m = Math.hypot(dx, dy) || 1, h = w(i / (q.length - 1)); l.push([c[0] - dy / m * h, c[1] + dx / m * h]); r.push([c[0] + dy / m * h, c[1] - dx / m * h]); });
  return hard([...l, ...r.reverse()]);
}
const lens = (h, a = .5) => t => h * Math.sin(P * t ** (Math.log(.5) / Math.log(a)));
const path = (d, fill, more = '') => `<path d="${d}" fill="${fill}" ${more}/>`, line = (d, color, w, more = '') => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" ${more}/>`;
const at = (x, y, s, r, body) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})">${body}</g>`;
/** What is printed last never sits quite where the rest does. */
const key = body => `<g transform="translate(3.5 -3)">${body}</g>`;
const inside = (id, d, body) => `<clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})">${body}</g>`;

// ---------------------------------------------------------------- numbers: one skeleton pen for all nine
const bar = d => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="30" stroke-linejoin="miter"/>`, slab = d => `<path d="${d}" fill="currentColor" fill-rule="evenodd"/>`, SIX = bar('M64 24C60 7 48 0 34 0C11 0 0 19 0 58V76C0 98 12 110 32 110C52 110 64 97 64 78C64 59 52 47 34 47C17 47 4 56 0 74');
const DIGIT = {
  1: slab('M8 14L36 -15H66V125H32V29L8 46Z'), 2: bar('M0 37V33C0 12 12 0 32 0C52 0 64 12 64 31C64 51 52 60 34 73C17 85 4 93 2 112') + slab('M-15 95H80V125H-15Z'),
  3: bar('M0 30C1 11 13 0 32 0C51 0 62 11 62 27C62 43 51 52 34 52H20') + bar('M20 52H35C53 52 65 62 65 81C65 99 51 110 32 110C13 110 0 100 -1 80'),
  4: slab('M26 -15H64V68H81V97H64V125H31V97H-17V70ZM31 69V22L9 69Z'), 5: slab('M-1 -15H79V15H24L20 46L23 69L-11 66Z') + bar('M10 62C17 48 25 42 34 42C53 42 65 55 65 76C65 97 52 110 32 110C13 110 1 100 -2 82'), 6: SIX,
  7: slab('M-15 -15H79V13L40 125H4L42 16H-15Z'), 8: bar('M32 0C50 0 60 10 60 26C60 42 50 51 32 51C14 51 4 42 4 26C4 10 14 0 32 0Z') + bar('M32 51C53 51 65 62 65 81C65 100 53 110 32 110C11 110 -1 100 -1 81C-1 62 11 51 32 51Z'), 9: `<g transform="rotate(180 32 55)">${SIX}</g>`,
};
function number(n) {
  const ink = [RED, BLUE, AMBER][(n - 1) % 3], fig = (color, x, y) => `<g color="${color}" transform="translate(${500 + x} ${500 + y}) skewX(-8) scale(4.95 4.3) translate(${n === 1 ? -36 : n === 4 ? -30 : -32} -55)">${DIGIT[n]}</g>`;
  return { edge: '#fbf8f0', w: 30, art: `<circle cx="500" cy="500" r="455" fill="${INK}"/><circle cx="500" cy="500" r="418" fill="${PAPER}"/>${fig(ink, 26, 24)}` + key(fig(INK, -10, -8)) };
}

// ---------------------------------------------------------------- the rest
function star() {
  const o = (R, r, x = 500, y = 520) => [...Array(10)].map((_, i) => polar(x, y, i % 2 ? r : R, -P / 2 + i * P / 5)), a = o(470, 205), b = o(385, 166); let g = path(hard(a), INK, `stroke="${INK}" stroke-width="34" stroke-linejoin="round"`) + path(hard(o(442, 192)), AMBER);
  g += path(hard(b), PAPER); for (let i = 0; i < 10; i += 2) g += path(hard([[500, 520], b[i], b[(i + 1) % 10]]), BLUE);
  let k = ''; for (let i = 0; i < 10; i++) k += line(`M500 520L${b[i].map(f).join(' ')}`, INK, i % 2 ? 7 : 9); k += line(hard(b), INK, 9);
  for (let i = 0; i < 10; i += 2) { const n = b[(i + 9) % 10], at = (t, u) => [0, 1].map(q => [500, 520][q] * (1 - t - u) + b[i][q] * t + n[q] * u); k += path(cut([at(.2, .52), at(.42, .4), at(.68, .2)], lens(8, .35)), BLUE); }
  return { edge: '#fbf8f0', w: 30, art: g + key(k) };
}
function bolt() {
  const b = [[640, 20], [250, 500], [452, 512], [205, 985], [800, 398], [566, 392], [842, 40]], low = [...Array(12)].map((_, i) => b.map(([x, y]) => [x + i * 5, y + i * 4]));
  return { edge: '#fbf8f0', w: 30, art: low.map(p => path(hard(p), RED, `stroke="${RED}" stroke-width="22" stroke-linejoin="round"`)).join('') + path(hard(b), AMBER) + key(line(hard(b), INK, 26, 'stroke-linejoin="round"') + path(cut([[655, 92], [520, 262], [388, 432]], lens(13, .3)), PAPER) + path(cut([[690, 430], [540, 590], [400, 768]], lens(12, .3)), ORANGE) + path(cut([[640, 432], [520, 556], [420, 684]], lens(8, .3)), ORANGE)) };
}
function stripes() {
  const run = (y, h, x0, cuts) => { let s = ''; const t = .4, para = (a, b) => hard([[a + (1000 - y) * t * .5, y], [b + (1000 - y) * t * .5, y], [b + (1000 - y - h) * t * .5, y + h], [a + (1000 - y - h) * t * .5, y + h]]); for (const [a, b] of [[x0, cuts[0]], ...cuts.slice(1)]) s += para(a, b) + ' '; return s; };
  const c = [560, [600, 660], [698, 736], [772, 792]]; return { edge: '#fbf8f0', w: 26, art: path(run(180, 225, -100, c), BLUE) + path(run(449, 102, -100, c), RED) + path(run(595, 225, -100, c), BLUE) };
}
function paw() {
  const pad = soft([[492, 520], [590, 536], [668, 604], [742, 676], [796, 764], [770, 860], [690, 896], [604, 868], [502, 884], [402, 870], [318, 900], [232, 866], [204, 770], [256, 680], [328, 606], [398, 538]], true), toe = (x, y, r, w, h) => { const c = Math.cos(r * P / 180), n = Math.sin(r * P / 180); return soft([[0, -1.08], [.62, -.8], [1, -.1], [.8, .66], [0, 1], [-.84, .62], [-1, -.14], [-.6, -.84]].map(([a, b]) => [x + a * w * c - b * h * n, y + a * w * n + b * h * c]), true); };
  const all = pad + toe(158, 486, -30, 84, 122) + toe(368, 262, -10, 98, 150) + toe(632, 254, 9, 96, 152) + toe(846, 470, 28, 86, 124);
  return { edge: '#fbf8f0', w: 34, art: `<defs><filter id="skin" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="3" seed="8" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="15" xChannelSelector="R" yChannelSelector="G" result="ink"/><feTurbulence type="fractalNoise" baseFrequency=".03 .022" numOctaves="3" seed="3"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 -30 0 0 10.2" result="dry"/><feComposite in="ink" in2="dry" operator="out"/></filter></defs>` + path(all, PAPER, `stroke="${PAPER}" stroke-width="16"`) + `<g filter="url(#skin)">${path(all, INK)}</g>` };
}
function plaster() {
  const w = 1240, h = 400, x = -w / 2, y = -h / 2, r = 190; let holes = ''; for (const s of [-1, 1]) for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { const u = s * (262 + i * 58), v = (j - 2) * 62; if (Math.hypot(Math.max(0, Math.abs(u) - 430), v) < 150) holes += `<ellipse cx="${u}" cy="${v}" rx="12" ry="12" fill="#7d4a2c"/><path d="M${u - 11} ${v + 5}A12 12 0 0 0 ${u + 11} ${v + 5}" stroke="#f2c9a2" stroke-width="5" fill="none"/>`; }
  return { art: `<defs><pattern id="wv" width="22" height="22" patternUnits="userSpaceOnUse"><rect width="22" height="22" fill="#d39a6c"/><rect x="0" y="1" width="11" height="9" rx="4" fill="#e6b388"/><rect x="11" y="12" width="11" height="9" rx="4" fill="#e6b388"/><rect x="12" y="0" width="8" height="11" rx="4" fill="#c98d5f"/><rect x="1" y="11" width="8" height="11" rx="4" fill="#c98d5f"/></pattern>
    <filter id="rough" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".05" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="9"/></filter><filter id="sh" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="16"/></filter>
    <linearGradient id="ed" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3df" stop-opacity=".45"/><stop offset=".12" stop-color="#fff" stop-opacity="0"/><stop offset=".85" stop-color="#5a2c10" stop-opacity="0"/><stop offset="1" stop-color="#5a2c10" stop-opacity=".42"/></linearGradient></defs>
    <g transform="translate(500 500) rotate(-38)"><g filter="url(#rough)"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="url(#wv)"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="url(#ed)"/>${holes}</g>
    <rect x="-186" y="-176" width="380" height="366" rx="26" fill="#5a2c10" opacity=".55" filter="url(#sh)"/><g filter="url(#rough)"><rect x="-190" y="-182" width="380" height="364" rx="24" fill="url(#wv)"/><rect x="-190" y="-182" width="380" height="364" rx="24" fill="#f6cfa4" opacity=".42"/><rect x="-190" y="-182" width="380" height="364" rx="24" fill="url(#ed)"/></g></g>` };
}
function fruit() {
  const arc = (id, ry, rx, up) => `<path id="${id}" fill="none" d="M${500 - rx} 500A${rx} ${ry} 0 0 ${up ? 1 : 0} ${500 + rx} 500"/>`, word = (id, s, size, ls = 8) => `<text font-family="Chakra" font-weight="700" font-size="${size}" letter-spacing="${ls}" fill="${PAPER}" text-anchor="middle"><textPath href="#${id}" startOffset="50%">${s}</textPath></text>`;
  let rays = ''; for (let i = 0; i < 32; i++) { const a = i * P / 16, [x, y] = polar(500, 500, 420, a - .05), [u, v] = polar(500, 500, 420, a + .05); rays += path(hard([[500, 500], [x, y], [u, v]]), AMBER); }
  let peel = ''; const d = dice(5); for (let i = 0; i < 30; i++) { const a = d() * 7, r = 50 + d() * 125, [x, y] = polar(505, 535, r, a); peel += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(3 + d() * 3)}" fill="${x + y > 1040 ? DEEP : '#f9c268'}"/>`; }
  const leaf = soft([[515, 372], [560, 300], [650, 268], [738, 290], [690, 356], [610, 392]], true, .2);
  return { edge: '#fbf8f0', w: 24, art: `<defs>${arc('ft', 330, 380, 1)}${arc('fb', 392, 442, 0)}</defs><ellipse cx="500" cy="500" rx="490" ry="440" fill="${BLUE}"/><ellipse cx="500" cy="500" rx="462" ry="412" fill="none" stroke="${AMBER}" stroke-width="12"/><ellipse cx="500" cy="500" rx="300" ry="252" fill="${PAPER}"/>${inside('fr', 'M200 500A300 252 0 0 1 800 500A300 252 0 0 1 200 500Z', rays)}
    <circle cx="500" cy="530" r="190" fill="${ORANGE}"/>${path('M640 402A190 190 0 0 1 360 658A215 215 0 0 0 640 402Z', RED, 'opacity=".75"')}${peel}${path(leaf, GREEN)}${word('ft', 'TOP BOWL', 100, 14)}${word('fb', 'SWEET ORANGES', 72, 8)}` + key(`<circle cx="500" cy="530" r="190" fill="none" stroke="${INK}" stroke-width="12"/>${line(leaf, INK, 11)}${line('M508 384C570 350 640 316 716 296', INK, 7)}${line('M512 382C506 366 500 350 484 336', INK, 16)}${path(cut([[372, 500], [396, 440], [446, 400]], lens(11)), PAPER)}`) };
}
function checks() {
  const n = 4, s = 190, sq = (i, j, k = 1) => { const d = s * (1 - k) / 2; return `M${f(i * s + d)} ${f(j * s + d)}h${f(s * k)}v${f(s * k)}h${f(-s * k)}Z`; }; let g = ''; for (let j = 0; j < n; j++) for (let i = 0; i < 6; i++) if ((i + j) % 2 === 0) g += sq(i, j, [1, 1, 1, .84, .62, .4][i]);
  const place = b => `<g transform="translate(20 120) skewX(-9)">${b}</g>`; return { edge: '#fbf8f0', w: 24, art: place(path(`M0 0H${3 * s}V${n * s}H0Z`, PAPER)) + key(place(path(g, INK))) };
}
function splat() {
  // angle, how far, how thick at the end, and how far off the drop that broke loose is
  const arms = [[-168, 330, 22, 0], [-146, 300, 34, 0], [-121, 395, 26, 74], [-96, 330, 40, 0], [-74, 420, 20, 0], [-57, 510, 36, 92], [-36, 610, 30, 100], [-23, 470, 18, 0], [-4, 520, 40, 0], [17, 400, 24, 0], [37, 460, 34, 0], [63, 330, 20, 0], [84, 385, 38, 0], [112, 310, 18, 0], [133, 385, 30, 72], [165, 345, 38, 0]];
  let b = path(soft([[190, 520], [250, 400], [370, 330], [520, 340], [640, 400], [700, 520], [660, 660], [560, 760], [420, 780], [280, 730], [200, 640]], true), '#000'); for (const [deg, R, r, loose] of arms) { const a = deg * P / 180, [x, y] = polar(430, 560, R, a), [u, v] = polar(430, 560, 190, a), [m, n] = polar(430, 560, 190 + (R - 190) * .55, a + .035); b += path(cut([[u, v], [m, n], [x, y]], t => 96 * (1 - t) ** 2.4 + r * .42), '#000') + `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(r * 1.25)}" ry="${r}" transform="rotate(${deg} ${f(x)} ${f(y)})"/>`; if (loose) { const [p, q] = polar(430, 560, R + loose, a - .02); b += `<ellipse cx="${f(p)}" cy="${f(q)}" rx="${f(r * .75)}" ry="${f(r * .62)}" transform="rotate(${deg} ${f(p)} ${f(q)})"/>`; } }
  const goo = `<filter id="goo" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="9"/><feComponentTransfer><feFuncA type="linear" slope="30" intercept="-13"/></feComponentTransfer></filter>`, blob = c => `<g filter="url(#goo)"><g fill="${c}">${b.replaceAll('#000', c)}</g></g>`, wet = (p, h) => path(cut(p, lens(h)), PAPER);
  return { edge: '#fbf8f0', w: 26, art: goo + blob('#0a5f63') + `<g transform="translate(-11 -14)">${blob('#12a096')}</g>` + wet([[244, 580], [270, 470], [364, 390]], 17) + wet([[396, 376], [424, 368], [452, 367]], 9) + wet([[566, 700], [616, 650], [636, 580]], 9) };
}
function fishbone() {
  const spine = [[250, 470], [400, 512], [560, 520], [700, 488], [845, 420]], S = t => { const k = t * 4, i = Math.min(3, k | 0), u = k - i, a = spine[Math.max(0, i - 1)], b = spine[i], c = spine[i + 1], e = spine[Math.min(4, i + 2)]; return [0, 1].map(q => .5 * (2 * b[q] + (c[q] - a[q]) * u + (2 * a[q] - 5 * b[q] + 4 * c[q] - e[q]) * u * u + (3 * b[q] - a[q] - 3 * c[q] + e[q]) * u ** 3)); };
  let g = path(cut(spine, t => 25 - 9 * t), PAPER); for (let i = 0; i < 7; i++) { const t = .13 + i * .118, [x, y] = S(t), L = 305 * Math.sin(P * (.32 + .56 * t)), [u, v] = S(t + .02), a = Math.atan2(v - y, u - x); for (const s of [-1, 1]) { const q = (p, n) => [x + p * Math.cos(a) - n * s * Math.sin(a), y + p * Math.sin(a) + n * s * Math.cos(a)]; g += path(cut([q(0, 0), q(24, L * .45), q(100, L)], t => 21 - 13 * t), PAPER) + `<circle cx="${f(x)}" cy="${f(y)}" r="${f(32 - 12 * t)}" fill="${PAPER}"/>`; } }
  const head = soft([[10, 470], [70, 372], [170, 290], [290, 268], [330, 318], [306, 392], [318, 470], [352, 566], [312, 640], [214, 636], [120, 600], [52, 556], [84, 532], [150, 520], [90, 500]], true, .15), tail = soft([[820, 432], [880, 330], [990, 220], [972, 336], [938, 408], [990, 490], [1004, 604], [900, 515]], true, .15);
  let teeth = ''; for (let i = 0; i < 4; i++) teeth += `M${62 + i * 24} ${497 + i * 6}l9 25l11 -20Z`;
  return { edge: INK, w: 42, art: path(head, PAPER) + path(tail, PAPER) + g + `<g transform="translate(3 -3)">${path(teeth, PAPER)}${path(soft([[150, 386], [190, 344], [236, 356], [244, 404], [206, 438], [160, 428]], true), INK)}${path(cut([[276, 312], [250, 420], [290, 566]], lens(13)), INK)}${path(cut([[884, 420], [934, 350], [968, 276]], lens(8)), INK)}${path(cut([[890, 454], [944, 498], [980, 566]], lens(8)), INK)}</g>` };
}
function flames() {
  const d = 'M210 170C300 80 410 170 540 128C650 92 720 30 880 8C780 84 760 160 650 206C560 242 470 236 432 290C410 336 452 372 508 352C640 300 730 178 1000 150C860 230 820 340 690 400C530 470 330 420 226 492C180 536 214 594 276 586C470 560 590 450 830 474C740 512 720 584 620 622C540 650 450 632 402 674C372 718 410 756 462 748C620 722 740 640 960 752C820 766 760 838 640 866C480 900 330 890 220 838C90 770 10 640 10 520C10 390 90 270 210 170Z';
  return { edge: '#fbf8f0', w: 16, art: path(d, AMBER) + inside('fl', d, line(d, ORANGE, 104) + line(d, RED, 50)) + key(line(d, INK, 15) + path(cut([[84, 600], [80, 460], [160, 320]], lens(12)), PAPER)) };
}
function fragile() {
  const glass = `<path d="M-92 -190H92C100 -60 70 20 14 34V150H70V176H-70V150H-14V34C-70 20 -100 -60 -92 -190Z" fill="${INK}"/><path d="M40 -196L6 -128L34 -96L-6 -24" fill="none" stroke="${PAPER}" stroke-width="15"/>`, up = `<path d="M0 -190L88 -76H34V120H-34V-76H-88Z" fill="${INK}"/>`;
  return { edge: '#fbf8f0', w: 12, tilt: -4, art: `<rect x="0" y="90" width="1000" height="820" rx="20" fill="${PAPER}"/><rect x="26" y="116" width="948" height="768" rx="8" fill="${RED}"/><rect x="58" y="148" width="884" height="398" fill="${PAPER}"/><text x="500" y="742" font-family="Tektur" font-weight="900" font-size="216" text-anchor="middle" textLength="876" lengthAdjust="spacingAndGlyphs" fill="${PAPER}">FRAGILE</text><text x="500" y="842" font-family="Chakra" font-weight="700" font-size="80" text-anchor="middle" textLength="860" lengthAdjust="spacing" fill="${PAPER}">HANDLE WITH CARE</text>` + key(at(500, 352, .98, 0, glass) + at(220, 370, .92, 0, up) + at(780, 370, .92, 0, up) + `<path d="M130 500H310V516H130ZM690 500H870V516H690Z" fill="${INK}"/>`) };
}
function ladybird() {
  const leg = p => line(`M${p[0]}L${p[1]}`, INK, 38) + line(`M${p[1]}L${p[2]}`, INK, 27) + (p[3] ? line(`M${p[2]}L${p[3]}`, INK, 17) : ''); let g = '';
  for (const s of [-1, 1]) { const m = p => p.map(([x, y]) => [500 + s * x, y]); g += leg(m([[230, 400], [350, 330], [388, 244], [372, 196]])) + leg(m([[270, 570], [410, 560], [474, 628], [470, 676]])) + leg(m([[220, 720], [352, 780], [390, 880], [372, 930]])) + line(`M${500 + s * 70} 170Q${500 + s * 96} 92 ${500 + s * 160} 84`, INK, 17) + `<circle cx="${500 + s * 164}" cy="84" r="15" fill="${INK}"/>`; }
  const back = soft([[500, 300], [660, 316], [785, 420], [826, 570], [785, 740], [660, 870], [500, 920], [340, 870], [215, 740], [174, 570], [215, 420], [340, 316]], true), neck = soft([[500, 232], [640, 246], [716, 330], [690, 396], [600, 372], [500, 362], [400, 372], [310, 396], [284, 330], [360, 246]], true), head = soft([[500, 128], [580, 150], [622, 214], [600, 270], [500, 284], [400, 270], [378, 214], [420, 150]], true);
  let sp = ''; for (const s of [-1, 1]) sp += at(500 + s * 170, 470, 1, s * 20, `<ellipse rx="62" ry="70" fill="${INK}"/>`) + at(500 + s * 214, 648, 1, s * 8, `<ellipse rx="54" ry="66" fill="${INK}"/>`) + at(500 + s * 122, 778, 1, s * -20, `<ellipse rx="56" ry="60" fill="${INK}"/>`); sp += `<ellipse cx="500" cy="394" rx="64" ry="60" fill="${INK}"/>`;
  return { edge: '#fbf8f0', w: 28, tilt: -72, art: g + path(back, RED) + inside('lb', back, path('M820 380C860 640 720 880 440 930L900 980V380Z', DEEP) + sp) + key(line(back, INK, 18) + path(cut([[500, 330], [500, 600], [500, 915]], t => 5 + 9 * t), INK) + path(neck, INK) + path(head, INK) + path(soft([[318, 330], [350, 274], [404, 268], [398, 322], [352, 368]], true), PAPER) + path(soft([[682, 330], [650, 274], [596, 268], [602, 322], [648, 368]], true), PAPER) + `<ellipse cx="436" cy="186" rx="15" ry="20" fill="${PAPER}"/><ellipse cx="564" cy="186" rx="15" ry="20" fill="${PAPER}"/>` + path(cut([[262, 640], [246, 540], [286, 436]], lens(16)), PAPER)) };
}
function eyes() {
  const eye = (x, y, r, px, py) => `<g transform="translate(${x} ${y}) scale(${r / 100})"><circle r="100" fill="url(#rim)"/><circle r="93" fill="url(#wh)"/><circle cx="${px + 5}" cy="${py + 7}" r="51" fill="#5d5a55" opacity=".45" filter="url(#bl)"/><circle cx="${px}" cy="${py}" r="50" fill="#100f10"/><circle cx="${px}" cy="${py}" r="47" fill="url(#pu)"/><circle r="93" fill="url(#dome)"/><path d="M-70 -34A78 78 0 0 1 -14 -77A92 92 0 0 0 -70 -34Z" fill="#fff" opacity=".95" stroke="#fff" stroke-width="7" stroke-linejoin="round"/><circle cx="8" cy="-77" r="5" fill="#fff"/><path d="M74 38A84 84 0 0 1 30 78" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none" opacity=".6"/></g>`;
  return { art: `<defs><linearGradient id="rim" x1=".2" y1="0" x2=".8" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="#cfcdc8"/><stop offset="1" stop-color="#85827d"/></linearGradient><radialGradient id="wh" cx=".42" cy=".36" r=".72"><stop offset="0" stop-color="#fff"/><stop offset=".72" stop-color="#f1efea"/><stop offset="1" stop-color="#bdbab4"/></radialGradient><radialGradient id="pu" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#3a383a"/><stop offset=".6" stop-color="#151415"/><stop offset="1" stop-color="#0a0a0b"/></radialGradient><radialGradient id="dome" cx=".5" cy=".5" r=".5"><stop offset=".8" stop-color="#000" stop-opacity="0"/><stop offset=".96" stop-color="#2a2824" stop-opacity=".28"/><stop offset="1" stop-color="#2a2824" stop-opacity=".1"/></radialGradient><filter id="bl" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5"/></filter></defs>` + eye(290, 560, 290, -22, 34) + eye(792, 385, 224, -31, 27) };
}
function shark() {
  const B = (a, b, c, e) => t => [0, 1].map(k => (1 - t) ** 3 * a[k] + 3 * t * (1 - t) ** 2 * b[k] + 3 * t * t * (1 - t) * c[k] + t ** 3 * e[k]), T = [[40, 440], [330, 560], [720, 520], [990, 350]], L = [[110, 975], [450, 1000], [850, 800], [990, 350]], top = B(...T), low = B(...L);
  const mouth = `M${T[0]}C${T[1]} ${T[2]} ${T[3]}C${L[2]} ${L[1]} ${L[0]}C30 860 -20 620 ${T[0]}Z`, teeth = (c, n, s, h, lean) => { let o = ''; for (let i = 0; i < n; i++) { const u = q => 1 - (1 - q) ** 1.0, a = c(u(i / (n + .35))), b = c(u((i + 1) / (n + .35))), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), H = h * (1 - .62 * i / n), tip = [m[0] - dy / l * H * s + dx * lean, m[1] + dx / l * H * s + dy * lean]; o += path(`M${f(a[0] - dy / l * -30 * s)} ${f(a[1] + dx / l * -30 * s)}L${f(a[0])} ${f(a[1])}Q${f(m[0] * .55 + tip[0] * .45 - dx * .22)} ${f(m[1] * .55 + tip[1] * .45 - dy * .22)} ${f(tip[0])} ${f(tip[1])}Q${f(m[0] * .55 + tip[0] * .45 + dx * .34)} ${f(m[1] * .55 + tip[1] * .45 + dy * .34)} ${f(b[0])} ${f(b[1])}L${f(b[0] - dy / l * -30 * s)} ${f(b[1] + dx / l * -30 * s)}Z`, PAPER, `stroke="${INK}" stroke-width="13" stroke-linejoin="round"`); } return o; };
  const eye = 'M392 300L800 88C846 214 776 330 630 344C540 352 456 338 392 300Z';
  return { edge: '#fbf8f0', w: 26, art: path(mouth, RED) + inside('sm', mouth, path('M-20 640C300 760 700 660 900 430C800 700 420 860 -20 840Z', DEEP) + teeth(top, 6, 1, 230, .12) + teeth(low, 6, -1, 215, .12)) + path(eye, PAPER) + key(line(mouth, INK, 34) + line(eye, INK, 30) + path('M340 312L846 34L826 104L404 322Z', INK, `stroke="${INK}" stroke-width="14" stroke-linejoin="round"`) + inside('ey', eye, `<circle cx="600" cy="232" r="66" fill="${INK}"/><circle cx="580" cy="244" r="15" fill="${PAPER}"/>`)) };
}
function pirate() {
  const bone = r => at(500, 640, 1, r, path('M-430 -34C-500 -90 -560 -20 -505 6C-560 40 -500 110 -428 44L428 44C500 110 560 40 505 6C560 -20 500 -90 430 -34Z', PAPER) + path(cut([[-380, 26], [0, 30], [380, 26]], lens(6)), INK));
  const h = [[500, 60], [640, 78], [752, 160], [796, 290], [780, 410], [738, 478], [742, 540], [690, 584], [634, 604], [628, 700], [596, 752], [500, 770]], skull = soft([...h, ...h.slice(1, -1).reverse().map(([x, y]) => [1000 - x, y])], true, .16);
  let k = ''; const eye = soft([[416, 356], [452, 420], [440, 492], [376, 520], [306, 500], [284, 430], [312, 372], [364, 346]], true); k += path(eye, INK) + `<g transform="translate(1000 0) scale(-1 1)">${path(eye, INK)}</g>` + path('M500 486C528 520 552 566 540 590C526 604 512 590 500 576C488 590 474 604 460 590C448 566 472 520 500 486Z', INK);
  for (let i = -2; i <= 2; i++) k += path(cut([[500 + i * 46 + 0, 634], [500 + i * 45, 690], [500 + i * 42, 752]], lens(8)), INK); k += path(cut([[380, 660], [500, 690], [620, 660]], lens(7)), INK);
  k += path(cut([[640, 100], [662, 170], [636, 226], [660, 282]], lens(8, .3)), INK) + path(cut([[762, 250], [768, 340], [744, 430]], lens(9)), INK) + path(cut([[738, 236], [744, 320], [726, 392]], lens(6)), INK) + path(cut([[270, 560], [320, 580], [366, 588]], lens(7)), INK) + path(cut([[730, 560], [680, 580], [634, 588]], lens(7)), INK);
  return { edge: INK, w: 44, art: bone(32) + bone(-32) + path(skull, INK, `stroke="${INK}" stroke-width="56"`) + path(skull, PAPER) + key(k) };
}
function rainbow() {
  const C = [RED, ORANGE, AMBER, GREEN, BLUE]; let g = ''; C.forEach((c, i) => { const r = 440 - i * 74; g += line(`M${500 - r} 880V480A${r} ${r} 0 0 1 ${500 + r} 480V860`, c, 62, 'style="stroke-linecap:butt"'); });
  return { edge: '#fbf8f0', w: 26, art: g };
}
function rosette() {
  const x = 500, y = 390, ring = (n, R, r, a, b, c, off = 0) => { let g = ''; for (let i = 0; i < n; i++) { const t = off + i * 2 * P / n, h = P / n, p = (q, w) => polar(x, y, q, t + w * h).map(f).join(' '); g += path(`M${p(r, -1)}L${p(R * .965, -1)}Q${p(R * 1.03, 0)} ${p(R * .965, 1)}L${p(r, 1)}Z`, a) + path(`M${p(r, .1)}L${p(R * 1.0, .1)}Q${p(R * 1.01, .6)} ${p(R * .965, 1)}L${p(r, 1)}Z`, b) + path(cut([polar(x, y, r, t - .45 * h), polar(x, y, R * .7, t - .45 * h), polar(x, y, R * .97, t - .45 * h)], lens(R * .014, .7)), c); } return g; };
  const tail = (r, d) => at(x, y, 1, r, path('M-88 200H88L112 610L6 545L-104 610Z', d ? NAVY : BLUE) + path('M-88 200H-52L-62 584L-104 610Z', '#4a78c4') + path('M58 200H88L112 610L74 588Z', NAVY));
  return { edge: '#fbf8f0', w: 24, art: tail(20) + tail(-20) + ring(26, 385, 200, BLUE, NAVY, '#5d89d0') + ring(26, 285, 180, PAPER, '#cfc3a6', '#fff', P / 26) + `<circle cx="${x}" cy="${y}" r="196" fill="${AMBER}"/><circle cx="${x}" cy="${y}" r="176" fill="${PAPER}"/>` + key(`<circle cx="${x}" cy="${y}" r="196" fill="none" stroke="${INK}" stroke-width="7"/><text x="${x - 6}" y="${y + 34}" font-family="Tektur" font-weight="900" font-size="196" text-anchor="middle" fill="${RED}">1<tspan font-size="112" dy="-54">ST</tspan></text><text x="${x}" y="${y + 104}" font-family="Chakra" font-weight="700" font-size="72" letter-spacing="4" text-anchor="middle" fill="${INK}">PRIZE</text>`) };
}

export const ART = { star: star(), bolt: bolt(), stripes: stripes(), ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => [`n${n}`, number(n)])), paw: paw(), plaster: plaster(), fruit: fruit(), checks: checks(), splat: splat(), fishbone: fishbone(), flames: flames(), fragile: fragile(), ladybird: ladybird(), eyes: eyes(), shark: shark(), pirate: pirate(), rainbow: rainbow(), rosette: rosette() };
