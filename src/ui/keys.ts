import './keys.css';
import { type Device, device, onDevice } from '../input';
import { type Kind, flies } from '../specs';

/** Things a player can do. The single directions are parts of steer and climb, for when only one is meant. */
export type Action = 'steer' | 'climb' | 'gas' | 'drift' | 'boost' | 'brake' | 'power' | 'pause' | 'reset' | 'mute' | 'ok' | 'back' | 'left' | 'right' | 'up' | 'down';
export interface GlyphOptions { /** Shows the key being tapped or held down, over and over. */ act?: 'tap' | 'hold' | /** Held, then let go. */ 'let'; /** Planes brake with another key, and have no use for the triggers. */ plane?: boolean; /** The drift button shows a bike. */ bike?: boolean; /** Draws the pause and reset buttons on touch too, where a glyph is normally left out because the button itself is on screen. */ always?: boolean }

// ---------------------------------------------------------------- one key or button
/** `.top` is the part that goes down; `data-k` says which control it is, so a live prompt can press it along with the player. */
const svg = (w: number, k: string, body: string, cls = '') => `<svg class="k ${cls}" data-k="${k}" viewBox="0 0 ${w} 44" style="--w:${w / 44}" aria-hidden="true">${body}</svg>`;
const moulded = (w: number) => `<rect class="k-rim" width="${w}" height="44" rx="8"/><rect class="k-lip" x="3" y="9" width="${w - 6}" height="32" rx="5.500"/>`;
const cap = (w: number, k: string, legend: string) => svg(w, k, `${moulded(w)}<g class="k-top"><rect class="k-face" x="3" y="3" width="${w - 6}" height="31" rx="5.500"/><rect class="k-dish" x="7" y="4.500" width="${w - 14}" height="25" rx="4"/>${legend}</g>`);
const word = (t: string, x: number, size = 19, y = 17.4) => `<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle" dominant-baseline="central">${t}</text>`;
const TURN = { left: 180, right: 0, up: -90, down: 90 } as const; type Way = keyof typeof TURN;
/** A fat arrow pointing right, turned the way it should go. */
const arrow = (way: Way, x = 22, y = 17, s = 1) => `<path class="k-mark" transform="translate(${x} ${y}) rotate(${TURN[way]}) scale(${s})" d="M-10-3.400H.8V-9.200L11 0 .8 9.200V3.400H-10z"/>`;
const tip = (way: Way, x: number, y: number, on = true) => `<path class="k-tip${on ? '' : ' dim'}" transform="translate(${x} ${y}) rotate(${TURN[way]})" d="M-3.400-6.500 4.600 0l-8 6.500z"/>`;

/** Controller buttons go by where they are, not by letter: the letters differ from one make to the next. */
const face = (k: string, on: 0 | 1 | 2 | 3) => svg(44, k, `<circle class="k-rim" cx="22" cy="22" r="22"/>${[[22, 32.500], [32.500, 22], [11.500, 22], [22, 11.500]].map(([x, y], i) => i === on ? `<circle class="k-lip" cx="${x}" cy="${y + 1.500}" r="8.500"/><g class="k-top"><circle class="k-dish" cx="${x}" cy="${y - .5}" r="8"/></g>` : `<circle class="k-off" cx="${x}" cy="${y}" r="5"/>`).join('')}`, 'k-round');
const shoulder = (k: string, side: 'L' | 'R') => svg(58, k, `<g${side === 'L' ? '' : ' transform="matrix(-1 0 0 1 58 0)"'}><path class="k-rim" d="M0 44V24C0 9 9 1 25 1h25c5 0 8 3 8 8v35z"/><path class="k-lip" d="M3.500 40.500V26C3.500 14 12 8 25 8h24c4 0 5.500 1 5.500 5v27.500z"/><g class="k-top"><path class="k-dish" d="M3.500 34.500V23C3.500 11 12 4.500 25 4.500h24c4 0 5.500 1.500 5.500 5v25z"/></g></g><g class="k-top">${word(side, 29, 21, 20.500)}</g>`);
/** The two buttons on one shoulder, seen from above, of which one is meant: the long trigger at the back or the narrow one in front of it. That says more than their names, which differ too. */
const shoulders = (k: string, side: 'L' | 'R', back: boolean, both = false) => { const flip = side === 'L' ? '' : ' transform="matrix(-1 0 0 1 58 0)"', T = 'M12 25V13C12 5 18 1 27 1h9c6 0 9 3 9 9v15z', B = 'M1 44v-7C1 31 7 28 18 28h31c5 0 8 3 8 7v9z', [on, off] = back ? [T, B] : [B, T], [x, y] = back ? [side === 'L' ? 28.500 : 29.500, 13.200] : [29, 36.200]; return svg(58, k, `<g${flip}><path class="${both ? 'k-dish k-edge' : 'k-off'}" d="${off}"/></g><g class="k-top"><g${flip}><path class="k-dish k-edge" d="${on}"/></g>${word(side, x, back ? 18 : 13, y)}</g>`, 'k-onpad'); };
const stick = (ways: Way[], name = '') => { const at = { left: [6.5, 22], right: [37.5, 22], up: [22, 6.5], down: [22, 37.5] } as const; return svg(44, ways.join(''), `<circle class="k-well" cx="22" cy="22" r="20.500"/>${ways.map(w => tip(w, at[w][0], at[w][1])).join('')}<g class="k-top k-nub"><circle class="k-lip" cx="22" cy="23" r="11"/><circle class="k-dish" cx="22" cy="21.500" r="10.500"/>${name ? word(name, 22, 15, 22) : ''}</g>`, 'k-stick'); };
const start = (k: string) => svg(44, k, `<rect class="k-rim" y="6" width="44" height="32" rx="16"/><rect class="k-lip" x="3" y="12" width="38" height="23" rx="11.500"/><g class="k-top"><rect class="k-dish" x="3" y="9" width="38" height="22" rx="11"/><path class="k-mark" d="M14 13.500h16v2.800H14zm0 5.100h16v2.800H14zm0 5.100h16v2.800H14z"/></g>`);

/** Signs on the on-screen buttons: the drawings of hud.css and hud.ts. */
const SIGN: Partial<Record<Action, string>> = {
  boost: '<path class="k-mark" transform="translate(9.500 9.500)" fill-rule="evenodd" d="M13 .5 20 9.500v7L15.500 23h-7L4 16.500V10l3-3.500 2 3.500zM12.500 11 9 16.200l1.600 3.300h3L15 16.200z"/>',
  drift: '<g class="k-mark" transform="translate(10 9.500)"><g transform="translate(15 8.500) rotate(35)"><path fill-rule="evenodd" d="M-2-6.500h4l1 3v9l-1 1h-4l-1-1v-9zM-1.800-1.500v3h3.600v-3z"/><path d="M-5.200-5h1.700v3.500h-1.700zM3.500-5h1.700v3.500H3.500zM-5.200 2.500h1.700V6h-1.700zM3.500 2.500h1.700V6H3.500z"/></g><path class="k-skid" d="M7 14C4 15.500 2.200 18 2 23M13.500 18c-2 1-3 2.500-3.200 5"/></g>',
  brake: '<path class="k-mark" transform="translate(10 10)" fill-rule="evenodd" d="M7.500 1h9L23 7.500v9L16.500 23h-9L1 16.500v-9zM5 10v4h14v-4z"/>',
  power: '<path class="k-mark" transform="translate(10 10)" d="M12 .8l3 8.200 8.200 3-8.200 3-3 8.200-3-8.200-8.200-3 8.200-3z"/>',
  pause: '<path class="k-mark" d="M14 12h5.500v20H14zm10.500 0H30v20h-5.500z"/>', reset: '<path class="k-mark" transform="translate(10 9.500)" d="M.5 14C.5 5.500 4 1 9 1c4.300 0 7 2.300 7.400 5.800H20l-5.800 5.700-5.800-5.700H12C11.700 5.300 10.700 4.600 9 4.600 6 4.600 4.300 7.800 4.300 14zM9.600 13.500h2.600L10.600 23H3.500zM16.200 13.500h2.600L24 23h-6.200zM13.300 16h1.800l.6 7h-3z"/>',
};
const TIGHT = '<path class="k-mark" transform="translate(9.500 10)" d="M3 23V10.500C3 5 6.500 2 11 2s8 3 8 8v2.500h4L16.500 20 10 12.500h4.500V10c0-2.300-1.300-3.700-3.500-3.700S7.500 7.700 7.500 10.500V23z"/>';
const SLIDE = '<g class="k-mark" transform="translate(10 9.500)"><g transform="translate(4 -1.200) rotate(-14 10 20) scale(.86)"><path fill-rule="evenodd" d="M5.200 11.600a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 3.100a1.900 1.900 0 1 0 0 3.800 1.900 1.900 0 0 0 0-3.800zM18.800 11.600a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 3.100a1.900 1.900 0 1 0 0 3.800 1.900 1.900 0 0 0 0-3.800z"/><path d="M1 6.200l7.500 1.600L12 6.400l3.300 1.200-1.200-3.400h-2.300V2h4l3.700 9-1.900.8-.9-2-3 8.200H9.800L8 12.800 4.500 9.900z"/></g><path class="k-skid" d="M1.500 21.800c4.500.6 8-1.700 12-1.300 3 .3 5 1.500 8.500.7"/></g>';
const disc = (k: Action, ring = '#fffdf5', sign = SIGN[k]) => svg(44, k, `<g class="k-top"><circle class="k-disc" cx="22" cy="22" r="20" style="stroke:${ring}"/>${sign}</g>`, 'k-onscreen');

/** The pedals of a car, as in hud.css. */
const pedal = (k: Action, h: number) => svg(44, k, `<g class="k-top"><rect class="k-disc" x="${k === 'gas' ? 6 : 3}" y="${22 - h / 2}" width="${k === 'gas' ? 32 : 38}" height="${h}" rx="8"/>${Array.from({ length: k === 'gas' ? 4 : 3 }, (_, i) => `<rect class="k-mark" x="${k === 'gas' ? 13 : 11}" y="${22 - h / 2 + 8 + i * (k === 'gas' ? 7 : 6)}" width="${k === 'gas' ? 18 : 22}" height="3.200" rx="1.600"/>`).join('')}</g>`, `k-onscreen k-pedal is-${k}`);

const KEYS: Record<Device, Partial<Record<Action, string>>> = {
  keys: {
    left: cap(44, 'left', arrow('left')), right: cap(44, 'right', arrow('right')), up: cap(44, 'up', arrow('up')), down: cap(44, 'down', arrow('down')),
    drift: cap(148, 'drift', word('Space', 74)), boost: cap(98, 'boost', `<path class="k-mark" d="M19 7.500 29 17h-5.500v8.500h-9V17H9z" transform="translate(1.500 .5)"/>${word('Shift', 63)}`), brake: cap(44, 'brake', arrow('down')),
    pause: cap(56, 'pause', word('Esc', 28)), reset: cap(44, 'reset', word('R', 22, 22)), mute: cap(44, 'mute', word('M', 22, 22)), power: cap(44, 'power', word('E', 22, 22)), gas: cap(44, 'gas', word('W', 22, 22)).replace('<svg ', '<svg data-code="KeyW" ') + '<b class="or">or</b>' + cap(44, 'gas', arrow('up')).replace('<svg ', '<svg data-code="ArrowUp" '), ok: cap(100, 'ok', `${word('Enter', 37)}<path class="k-mark" transform="translate(7.500)" d="M80 9v11.500h-9v4L63.500 18.500 71 12.500v4h5V9z"/>`), back: cap(56, 'back', word('Esc', 28)),
  },
  pad: { steer: stick(['left', 'right'], 'L'), climb: stick(['up', 'down'], 'L'), left: stick(['left'], 'L'), right: stick(['right'], 'L'), up: stick(['up'], 'L'), down: stick(['down'], 'L'), gas: shoulders('gas', 'R', true), drift: shoulders('drift', 'R', false), boost: face('boost', 0), power: face('power', 2), brake: shoulders('brake', 'L', true), pause: start('pause'), reset: face('reset', 3), ok: face('ok', 0), back: face('back', 1) },
  touch: { steer: stick(['left', 'right']), climb: stick(['up', 'down']), left: stick(['left']), right: stick(['right']), up: stick(['up']), down: stick(['down']), gas: pedal('gas', 40), drift: disc('drift'), boost: disc('boost', '#ffd21f'), power: disc('power', '#ff8fc7'), brake: pedal('brake', 30) },
};
KEYS.keys.steer = KEYS.keys.left! + KEYS.keys.right!; KEYS.keys.climb = KEYS.keys.up! + KEYS.keys.down!;
/** Controls that are not the same in a plane. */
const PLANE: Record<Device, Partial<Record<Action, string>>> = { keys: { brake: cap(44, 'brake', word('X', 22, 22)) }, pad: { drift: shoulder('drift', 'R'), brake: shoulder('brake', 'L') }, touch: { drift: disc('drift', '#fffdf5', TIGHT), brake: disc('brake') } }, PLANE_BRAKE = PLANE.keys.brake!;
const BIKE = disc('drift', '#fffdf5', SLIDE);
const SPARE: Partial<Record<Action, string>> = { pause: disc('pause'), reset: disc('reset') };

/** The same in words, for screen readers. */
const SAY: Record<Device, Partial<Record<Action, string>>> = {
  keys: { steer: 'left and right arrow keys', climb: 'up and down arrow keys', left: 'left arrow key', right: 'right arrow key', up: 'up arrow key', down: 'down arrow key', drift: 'Space bar', boost: 'Shift key', brake: 'down arrow key', pause: 'Escape key', power: 'E key', reset: 'R key', mute: 'M key', gas: 'W key or up arrow key', ok: 'Enter key', back: 'Escape key' },
  pad: { steer: 'left stick, left and right', climb: 'left stick, up and down', left: 'left stick to the left', right: 'left stick to the right', up: 'left stick up', down: 'left stick down', gas: 'right trigger', drift: 'right shoulder button', boost: 'bottom button', brake: 'left trigger', pause: 'start button', power: 'left button', reset: 'top button', ok: 'bottom button', back: 'right button' },
  touch: { steer: 'thumb stick, left and right', climb: 'thumb stick, up and down', left: 'thumb stick to the left', right: 'thumb stick to the right', up: 'thumb stick up', down: 'thumb stick down', gas: 'gas pedal', drift: 'drift button', boost: 'boost button', brake: 'brake button', power: 'power-up button', pause: 'pause button', reset: 'reset button' },
};
const inner = (a: Action, plane = false, always = false, bike = false) => (bike && a === 'drift' && device() === 'touch' ? BIKE : undefined) ?? ((plane ? PLANE[device()][a] : undefined) ?? KEYS[device()][a]) ?? (always && device() === 'touch' ? SPARE[a] : undefined) ?? '';
const said = (a: Action, plane = false) => plane && a === 'brake' && device() !== 'touch' ? device() === 'keys' ? 'X key' : 'left shoulder button' : SAY[device()][a] ?? '';

/** The key, button or thumb control for an action, drawn for whatever the player last used. It redraws itself when that changes. Sized by the text round it. */
export const glyph = (a: Action, o: GlyphOptions = {}) => `<span class="glyph ${o.act ?? ''}" role="img" aria-label="${said(a, o.plane)}" data-glyph="${a}"${o.plane ? ' data-plane' : ''}${o.always ? ' data-always' : ''}${o.bike ? ' data-bike' : ''}>${inner(a, o.plane, o.always, o.bike)}</span>`;

// ---------------------------------------------------------------- all of them, in one picture
/** Puts a key or button into a bigger drawing. */
const put = (art: string, x: number, y: number, h: number) => art.replace('<svg ', `<svg x="${x}" y="${y}" height="${h}" width="${+(h * Number(/viewBox="0 0 (\d+)/.exec(art)![1]) / 44).toFixed(1)}" `);
const label = (t: string, x: number, y: number, at = 'middle') => `<text class="k-say" x="${x}" y="${y}" text-anchor="${at}">${t}</text>`;
const wire = (d: string) => `<path class="k-wire under" d="${d}"/><path class="k-wire" d="${d}"/>`;

function keyboard(plane: boolean, copter = false) {
  const K = KEYS.keys, P = 40, x0 = 16, y0 = 42, row = (n: number) => y0 + n * P, blank = (x: number, n: number, w: number) => `<rect class="k-blank" x="${x}" y="${row(n)}" width="${w - 4}" height="${P - 4}" rx="5"/>`;
  const line = (n: number, xs: number[]) => xs.slice(1).map((x, i) => xs[i] < 0 ? '' : blank(xs[i], n, Math.abs(x) - xs[i])).join('');
  const every = (a: number, b: number) => Array.from({ length: Math.round((b - a) / P) + 1 }, (_, i) => a + i * P), end = 400;
  const rest = line(0, [...every(68, 348), end]) + (plane ? line(1, [x0, ...every(72, 152)]) : line(1, [x0, 72, 112]) + '') + line(1, [...every(232, 352), end]) + (plane ? line(2, [x0, ...every(84, 364)]) : line(2, [x0, 84]) + line(2, every(204, 364))) + line(3, every(104, plane ? 144 : 344)) + (plane ? line(3, every(184, 344)) : '') + line(4, [x0, 62, 108]) + line(4, [244, 290, 336, end]);
  const key = (a: Action, x: number, n: number) => put(K[a]!, x, row(n) - 1, P - 1);
  const letter = (k: string, t: string, x: number, n: number) => put(cap(44, k, word(t, 22, 22)), x, row(n) - 1, P - 1);
  // Each wire leaves its key and ends at the word for it, outside the board.
  const cx = 438, mid = cx + P + 19.500;
  return `<svg class="ctl keys" viewBox="0 -20 580 308" role="img" aria-label="Keyboard controls">
    <rect class="k-board" x="6" y="${y0 - 10}" width="${end + 2}" height="${5 * P + 16}" rx="10"/><path class="k-board" d="M${cx - 8} ${row(4) - 10}h${P}v${-P}h${P + 15}v${P}h${P}V${row(4) + P + 6}H${cx - 8}z"/>${rest}
    ${wire(`M212 ${row(1)}V28`)}${wire(`M171.500 ${row(1)}V6H381.500V${row(2)}`)}${plane ? wire(`M150 ${row(3)}V28`) : wire(`M131.500 ${row(1)}V28`)}${wire(`M30 ${row(3) + 36}V252`)}${wire(`M176 ${row(4) + 34}V252`)}${wire(`M364 ${row(3) + 36}V252`)}${wire(`M${mid} ${row(4) + 34}V252`)}
    ${wire(`M${cx + 19.500} ${row(4)}V${row(2) - 26}M${mid + P} ${row(4)}V${row(2) - 26}M${cx + 19.500} ${row(2) - 26}H${mid + P}`)}${wire(`M${mid} ${row(3)}V${row(2) + 26}`)}
    ${put(K.pause!, x0, row(0) - 1, P - 1)}${key('reset', 192, 1)}${put(K.boost!, x0, row(3) - 1, P - 1)}${plane ? put(PLANE_BRAKE, 144, row(3) - 1, P - 1) : letter('gas', 'W', 112, 1) + letter('left', 'A', 84, 2) + letter('brake', 'S', 124, 2) + letter('right', 'D', 164, 2)}${key('power', 152, 1)}${put(cap(44, 'power', '<path class="k-mark" transform="translate(-49.500)" d="M80 9v11.500h-9v4L63.500 18.500 71 12.500v4h5V9z"/>'), 362, row(2) - 1, P - 1)}${key('mute', 344, 3)}${put(K.drift!, 108, row(4) - 1, P - 1)}
    ${key('left', cx, 4)}${key('down', cx + P, 4)}${key('right', cx + P * 2, 4)}${key('up', cx + P, 3)}
    ${label('Pause', x0, 24, 'start')}${plane ? label(copter ? 'Hover' : 'Brake', 158, 24, 'end') : label('Gas', 131.500, 24)}${label('Reset', plane ? 202 : 212, 24, plane ? 'start' : 'middle')}${label('Boost', x0, 272, 'start')}${label(plane ? 'Tight turn' : 'Hold to drift', 176, 272)}${label('Sound', 364, 272)}
    ${label('Power-up', 276, 0)}${label('Steer', mid, row(2) - 36)}${label(plane ? 'Climb' : 'Gas', mid, row(2) + 18)}${label(copter ? 'Sink' : plane ? 'Dive' : 'Brake, reverse', mid, 272)}</svg>`;
}
function controller(plane: boolean, copter = false) {
  const K = KEYS.pad, dim = (x: number, y: number, r: number) => `<circle class="k-blank" cx="${x}" cy="${y}" r="${r}"/>`;
  // On wheels the shoulders are drawn whole: the triggers are the pedals, and the narrow button before the right one drifts.
  return `<svg class="ctl pad" viewBox="0 0 580 288" role="img" aria-label="Controller controls">
    ${plane ? put(PLANE.pad.brake!, 178, 22, 44) + put(PLANE.pad.drift!, 344, 22, 44) : put(K.brake!, 172, 2, 58) + put(shoulders('gas', 'R', true, true), 332, 2, 58)}
    <path class="k-board" d="M204 58h172c34 0 52 18 60 50l22 92c8 34-8 58-34 58-20 0-32-14-46-38-8-13-16-18-30-18H232c-14 0-22 5-30 18-14 24-26 38-46 38-26 0-42-24-34-58l22-92c8-32 26-50 60-50z"/>
    ${dim(335, 170, 22)}<path class="k-blank" d="M236 150h16v12h12v16h-12v12h-16v-12h-12v-16h12z"/>${dim(422, 114, 10)}
    ${wire('M112 112H156')}${plane ? wire('M112 44H176') + wire('M468 44H404') : wire('M112 20H186') + wire('M468 20H396') + wire('M468 54H404')}${wire('M468 90H412')}${wire('M468 138H412')}${wire('M378 114V260')}${wire('M290 30V96')}
    ${put(plane ? ALL('L') : K.steer!, 157, 81, 62)}
    ${[[400, 92], [378, 114], [400, 136]].map(([x, y]) => `<g class="k"><circle class="k-rim" cx="${x}" cy="${y}" r="14"/><circle class="k-lip" cx="${x}" cy="${y + 2}" r="11"/><circle class="k-dish" cx="${x}" cy="${y - 1}" r="10.500"/></g>`).join('')}${put(K.pause!, 273, 92, 34)}
    ${label(copter ? 'Hover' : plane ? 'Brake' : 'Brake, reverse', 104, plane ? 50 : 27, 'end')}${plane ? '' : label('Gas', 476, 27, 'start')}${label('Steer', 104, plane ? 106 : 118, 'end')}${plane ? label('and climb', 104, 130, 'end') : ''}${label(plane ? 'Tight turn' : 'Drift', 476, plane ? 50 : 61, 'start')}${label('Reset', 476, 96, 'start')}${label('Boost', 476, 144, 'start')}${label('Power-up', 378, 279)}${label('Pause', 290, 22)}</svg>`;
}
function screen(plane: boolean, copter = false, bike = false) {
  const at = (a: Action, art: string, x: number, y: number, h: number) => put(art, x - h / 2, y - h / 2, h);
  return `<svg class="ctl touch" viewBox="0 0 520 260" role="img" aria-label="Touch controls">
    <rect class="k-board" x="4" y="4" width="512" height="252" rx="26"/><rect class="k-glass" x="18" y="16" width="484" height="228" rx="14"/>
    ${put(plane ? ALL() : KEYS.touch.steer!, 54, 80, 100)}
    ${plane ? '' : `${wire('M424 180H352')}${at('boost', KEYS.touch.boost!, 462, 117, 56)}${at('power', KEYS.touch.power!, 400, 90, 46)}${at('drift', bike ? BIKE : KEYS.touch.drift!, 388, 146, 54)}${at('gas', KEYS.touch.gas!, 462, 188, 92)}${at('brake', KEYS.touch.brake!, 388, 214, 66)}${label('Boost', 462, 82)}${label('Power-up', 370, 96, 'end')}${label('Hold to drift', 354, 152, 'end')}${label('Gas', 344, 187, 'end')}${label('Brake, reverse', 352, 225, 'end')}`}
    ${plane ? wire('M414 163H424L436 176') + at('boost', KEYS.touch.boost!, 448, 126, 64) + at('power', KEYS.touch.power!, 372, 114, 46) + at('drift', PLANE.touch.drift!, 448, 198, 62) + at('brake', PLANE.touch.brake!, 372, 204, 48) : ''}${at('pause', SPARE.pause!, 470, 42, 38)}${at('reset', SPARE.reset!, 338, 42, 38)}
    ${label(plane ? 'Steer and climb' : 'Steer', plane ? 118 : 104, 212)}${plane ? label('Boost', 448, 86) + label('Power-up', 342, 120, 'end') + label('Tight turn', 408, 168, 'end') + label(copter ? 'Hover' : 'Brake', 340, 211, 'end') : ''}${label('Pause', 444, 49, 'end')}${label('Reset', 312, 49, 'end')}</svg>`;
}
const ALL = (name = '') => stick(['left', 'right', 'up', 'down'], name);
const card = (kind: Kind) => ({ keys: keyboard, pad: controller, touch: screen })[device()](flies(kind), kind === 'copter', kind === 'bike');
/** A picture of all the controls for a kind of vehicle, on whatever the player is holding. Fills the width it is given (at least 340px reads well) and redraws itself for another device. The words take the colour of the text round it. */
export const controlsCard = (kind: Kind): string => `<div class="controls-card" data-controls="${kind}">${card(kind)}</div>`;

onDevice(() => {
  document.querySelectorAll<HTMLElement>('[data-glyph]').forEach(e => { const a = e.dataset.glyph as Action, plane = 'plane' in e.dataset; e.innerHTML = inner(a, plane, 'always' in e.dataset, 'bike' in e.dataset); e.setAttribute('aria-label', said(a, plane)); });
  document.querySelectorAll<HTMLElement>('[data-controls]').forEach(e => { e.innerHTML = card(e.dataset.controls as Kind); });
});
