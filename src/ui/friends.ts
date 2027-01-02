import './friends.css';
import { CODE, SEATS, type Friend, type RoomState, readCode } from '../net/talk';
import { play } from '../audio';
import { HOUSES, type RaceInfo } from '../races';
import { flies, type Kind, type Spec } from '../specs';
import { picture, thumb } from '../thumb';
import { type Cup, cupFor } from '../progress';
import { trophy } from './cup';
import { copy, clock, mount, onDo, ordinal, overlay, ui } from './dom';
import { shot } from './friends_races';
import { CALLED, bring, hop, move, say, slides } from './garage';
import { icon } from './icons';
import { type Action, glyph } from './keys';
import { standings } from './standings';

/** Names come from other people, so they are never taken for anything but letters. */
export const safe = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
/** Somebody is writing. */ const writes = (e: HTMLElement | null) => !!e && e.matches('input[type="text"]');
/** Calls f with Enter in a text box. */
const enter = (e: HTMLElement, q: string, f: () => void) => e.querySelector(q)?.addEventListener('keydown', k => { if ((k as KeyboardEvent).key === 'Enter') { k.preventDefault(); f(); } });

/** What both pages show of the race and the vehicle for it. `kinds`: what the race is for, two in the one that changes vehicles on the way, and `kind` which of them is being chosen. */
export interface Choosing { list: Spec[]; at: number; kinds: Kind[]; kind: Kind; /** Left out as long as nobody knows it: with the code of a room one is not in yet. */ race?: RaceInfo }
interface Picks { /** Another vehicle of the list. */ pick: (at: number) => void; /** The other kind, in a race with two. */ kind: (k: Kind) => void; /** To the page with all the races. */ race: () => void; /** Any other race, by chance. */ dice: () => void; back: () => void }

/** The page with this name, made only if it is not the one on screen: everything that happens in a room is drawn into the page that is there, so that nothing jumps, and nobody loses their place or what they have written. */
function page(of: string, head: string, back: string, side: string, go: string): [e: HTMLElement, fresh: boolean] {
  const old = ui().querySelector<HTMLElement>(':scope > .friends'); if (old?.dataset.of === of) return [old, false];
  const e = mount(`<main class="screen friends" data-layer data-of="${of}"><header class="g-top"><button class="ib" data-do="back" data-back aria-label="${back}">${icon('back')}</button><div class="g-race"><b>${head}</b><span></span></div></header>
    <section class="g-card"><h1 class="word" aria-live="polite"></h1><p class="g-tag"></p>${of === 'room' ? '<ul class="f-keys" aria-label="Controls"></ul>' : ''}</section><div class="f-side">${side}</div>
    <footer class="g-bar"><div class="f-kinds" role="group" aria-label="Kind of vehicle" hidden></div><div class="g-line"><button class="ib g-arrow" data-do="prev" aria-label="Previous">${icon('left')}</button><div class="g-tray"><div class="g-strip" data-bleed></div></div><button class="ib g-arrow" data-do="next" aria-label="Next">${icon('right')}</button></div><div class="g-do">${go}</div></footer></main>`);
  shown = undefined; slides(e.querySelector<HTMLElement>('.g-strip')!); return [e, true];
}
const put = (e: HTMLElement, html: string) => { if (drawn.get(e) === html) return false; drawn.set(e, html); e.innerHTML = html; return true; }, drawn = new WeakMap<HTMLElement, string>();
/** If what had the focus is gone, it goes to what one most likely wants next. A page that lies over this one keeps it. */
const refocus = (e: HTMLElement) => { const a = document.activeElement; if ((!a || a === document.body) && !e.parentElement?.querySelector(':scope > :not(.friends)[data-layer]')) e.querySelector<HTMLElement>('[data-first]')?.focus({ preventScroll: true }); };

// ---------------------------------------------------------------- the vehicles, as in the garage
let shown: { list: Spec[]; at: number } | undefined, now: Choosing, picks: Picks, swapped = 0;
const by = (d: number) => { const n = now.list.length; picks.pick((now.at + d + n) % n); };
/** The garage's tray with every vehicle of a kind, and its name. With friends nothing is locked, and all drive the same (`equal` in specs.ts), so there are no figures to compare. */
function tray(e: HTMLElement, p: Choosing, h: Picks) {
  now = p; picks = h; e.classList.toggle('blind', !p.race); const q = (x: string) => e.querySelector<HTMLElement>(x)!, two = p.kinds.length > 1, s = p.list[p.at], anew = shown?.list[0] !== p.list[0], was = anew ? undefined : shown;
  q('.g-race span').textContent = p.race ? `Pick your ${CALLED[p.kind]}` : ''; const k = q('.f-kinds'); k.hidden = !two || !p.race; if (two && k.dataset.of !== p.kinds.join()) { k.dataset.of = p.kinds.join(); k.innerHTML = p.kinds.map(x => `<button class="key" data-do="kind:${x}" data-kind="${x}">${icon(x)}${CALLED[x][0].toUpperCase() + CALLED[x].slice(1)}</button>`).join(''); }
  k.querySelectorAll<HTMLElement>('button').forEach(b => { const on = b.dataset.kind === p.kind; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
  if (was?.at === p.at) return; const row = q('.g-strip');
  if (anew) { row.innerHTML = p.list.map((v, i) => `<button class="g-pick key" data-do="${i}" aria-label="${v.name}"></button>`).join('') + '<i class="g-mark" aria-hidden="true"></i>'; row.querySelectorAll('.g-pick').forEach((b, i) => b.prepend(thumb(p.list[i]))); }
  const tiles = [...row.querySelectorAll<HTMLElement>('.g-pick')], n = tiles.length, far = was ? p.at - was.at : 0, way = Math.sign(Math.abs(far) === n - 1 ? -far : far) || 1, t = performance.now(), hurry = !!far && t - swapped < 190; swapped = t;
  tiles.forEach((b, i) => { b.classList.toggle('on', i === p.at); b.setAttribute('aria-pressed', String(i === p.at)); });
  const mark = q('.g-mark'); mark.style.setProperty('--at', String(p.at)); mark.style.setProperty('--over', String(1 + .75 / Math.max(1, Math.abs(far))));
  bring(row, tiles[p.at], anew); if (far) hop(tiles[p.at].firstElementChild!, way);
  say(q('.word'), s.name, way * .55, 0, hurry); put(q('.g-tag'), `<span>Every ${CALLED[p.kind]} drives the same.</span> <span>Pick the one you like.</span>`); shown = { list: p.list, at: p.at };
}
/** What every button of these pages does, except the ones of a single page. */
function does(e: HTMLElement, w: string) {
  if (w === 'back') picks.back(); else if (w === 'race') picks.race(); else if (w === 'dice') { move(e.querySelector('.f-dice .ico')!, [{ transform: 'rotate(-1turn) scale(.7)' }, {}], 420); picks.dice(); } else if (w === 'prev') by(-1); else if (w === 'next') by(1); else if (w.startsWith('kind:')) picks.kind(w.slice(5) as Kind);
  else if (/^\d+$/.test(w)) { if (+w !== now.at) picks.pick(+w); e.querySelector<HTMLElement>('[data-first]')?.focus({ preventScroll: true }); } // Enter then goes straight on
}
/** Arrow keys and the pad on these pages: left and right choose the vehicle, up and down go through everything else there is to press. False if another page lies on top and should deal with it. */
export function walk(way: 'left' | 'right' | 'up' | 'down') {
  const layers = document.querySelectorAll<HTMLElement>('#ui [data-layer]'), e = layers[layers.length - 1]; if (!e?.matches('.friends')) return false; const at = document.activeElement as HTMLElement | null;
  if (way === 'left' || way === 'right') { if (!writes(at) && !e.matches('.blind')) by(way === 'left' ? -1 : 1); return true; }
  const all = [...e.querySelectorAll<HTMLElement>('button:not([disabled]):not(.g-pick):not(.g-arrow), input')].filter(x => x.getClientRects().length), i = at ? all.indexOf(at) : -1, to = way === 'down' ? i < 0 ? undefined : all[i + 1] ?? e.querySelector<HTMLElement>('[data-first]') : i < 0 ? all[all.length - 1] : all[i - 1];
  document.body.classList.add('by-key'); if (to && to !== at) { to.focus({ preventScroll: true }); play.move(); } return true;
}

/** The race: its picture, name and place, and for whoever chooses it the way to the others. */
const course = (r: RaceInfo, choose: boolean) => { const kinds = [r.kind, ...r.then ? [r.then] : []].map(k => `<i data-kind="${k}">${icon(k)}</i>`).join(''), inside = `<span class="f-pic">${shot(r)}<b>${r.title}</b><small>${kinds}${HOUSES[r.house].name}</small></span>`; return choose ? `<button class="key f-race" data-do="race" aria-label="Change race. Now: ${r.title}">${inside}<span class="f-swap">${icon('map')}Change race</span></button>` : `<div class="f-race" role="status">${inside}</div>`; };
/** Draws it, and lets a new one drop in. */
const show = (e: HTMLElement, r: RaceInfo | undefined, choose: boolean) => { const was = drawn.get(e), held = e.contains(document.activeElement); e.nextElementSibling!.toggleAttribute('hidden', !r || !choose); if (put(e, r ? course(r, choose) : '') && was) { move(e.querySelector('img')!, [{ scale: '1.12', opacity: 0 }, {}], 320); if (held) e.querySelector<HTMLElement>('.f-race[data-do]')?.focus({ preventScroll: true }); } };

const COURSE = `<div class="f-course"><div class="f-what"></div><button class="key f-dice" data-do="dice" aria-label="Random race">${icon('dice')}<span>Random</span></button></div>`;
/** Before there is a room: who you are, which race and vehicle, and a new room or the one of a friend. `code`: the room of the link that was opened. */
export function door(p: Choosing & { name: string; code?: string; /** What went wrong the last time. */ say?: string; busy?: boolean }, h: Picks & { go: (name: string, code?: string) => void }) {
  const [e, fresh] = page(`door${p.code ?? ''}`, p.code ? 'Join the race' : 'Play with friends', 'Back to the first page', `${COURSE}<label class="f-box"><span>Your name</span><input type="text" id="f-name" maxlength="12" autocomplete="off" autocapitalize="words" spellcheck="false" placeholder="Player" value="${safe(p.name)}"></label>
      ${p.code ? `<p class="f-note">Room <b>${p.code}</b></p>` : `<div class="f-box"><label for="f-code">Code from a friend</label><div><input type="text" id="f-code" maxlength="${CODE + 3}" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="5 letters"><button class="btn alt" data-do="join">Join</button></div></div>`}<p class="f-say" role="alert" hidden></p>`, `<button class="btn g-go" data-do="go" data-first>${p.code ? 'Join' : 'Make a room'}</button>`);
  const name = e.querySelector<HTMLInputElement>('#f-name')!, code = e.querySelector<HTMLInputElement>('#f-code'), words = e.querySelector<HTMLElement>('.f-say')!, tell = (s?: string) => { words.hidden = !s; words.textContent = s ?? ''; };
  entering = { ...h, code: p.code }; tray(e, p, h); show(e.querySelector('.f-what')!, p.race, true); tell(p.say); e.querySelectorAll<HTMLButtonElement>('[data-do=go], [data-do=join]').forEach(b => { b.disabled = !!p.busy; });
  if (fresh) {
    const go = () => entering.go(name.value, entering.code), join = () => { const c = readCode(code!.value); if (c) entering.go(name.value, c); else { tell(`A code has ${CODE} letters, like KXQTV.`); code!.focus(); } };
    enter(e, '#f-name', () => code?.value ? join() : go()); enter(e, '#f-code', join); onDo(e, w => { if (w === 'go') go(); else if (w === 'join') join(); else does(e, w); });
  }
  refocus(e); return { /** What has been written so far. */ get name() { return name.value; } };
}
let entering: { go: (name: string, code?: string) => void; code?: string };

const seat = (f: Friend | undefined, r: RoomState, you: number, of: (f: Friend) => Spec) => { if (!f) return '<i></i><span>Free place</span>'; const own = f.id === you; return `<i>${picture(of(f), own)}</i><span><b>${safe(f.name)}</b><small>${r.phase === 'race' && f.grid !== undefined && f.home === undefined && !own ? 'Racing now' : own ? f.id === r.host ? 'You start the race' : 'You' : f.id === r.host ? 'Starts the race' : 'Ready'}</small></span>`; };
/** How to drive the kind of vehicle that is being chosen, for whatever the player has in their hands (keys.ts redraws it when that changes). */
const controls = (k: Kind) => { const plane = flies(k), rows: [Action, string][] = plane ? [['steer', 'Steer'], ['climb', k === 'copter' ? 'Climb, sink' : 'Climb, dive'], ['drift', 'Tight turn'], ['brake', k === 'copter' ? 'Hover' : 'Brake']] : [['gas', 'Gas'], ['steer', 'Steer'], ['brake', 'Brake'], ['drift', 'Drift']];
  return [...rows, ['boost', 'Boost'] as const, ['power', 'Power-up'] as const].map(([a, what]) => `<li>${glyph(a, { plane, bike: k === 'bike' })}<span>${what}</span></li>`).join(''); };
/** The waiting room. Brought up to date whenever anybody comes, goes or chooses something else. `of`: which vehicle a friend has for this race. Where there is only waiting to do, Enter and the gamepad press the words that say so, which does nothing: a key still held from the race must not leave the room. */
export function lobby(p: Choosing & { race: RaceInfo; room: RoomState; you: number; of: (f: Friend) => Spec; link: string }, h: Picks & { start: () => void }) {
  const { room } = p, all = room.friends.filter(f => !f.away), on = room.phase === 'race' || room.phase === 'load', host = all.find(f => f.id === room.host), hosts = room.host === p.you, wait = (s: string) => `<p class="f-wait" data-first tabindex="-1">${s}</p>`;
  const [e, fresh] = page('room', 'Waiting room', 'Leave the room', `${COURSE}<ol class="f-seats">${'<li></li>'.repeat(SEATS)}</ol><div class="f-link"><output></output><button class="btn alt small" data-do="copy"><span aria-live="polite">Copy link</span></button></div>`, ''), q = <T extends HTMLElement>(x: string) => e.querySelector<T>(x)!;
  waiting = { start: h.start, link: p.link }; tray(e, p, h); put(q('.f-keys'), controls(p.kind)); show(q('.f-what'), p.race, hosts && !on); q('output').textContent = p.link.replace(/^https?:\/\//, ''); q('.f-link').hidden = all.length >= SEATS;
  e.querySelectorAll<HTMLElement>('.f-seats li').forEach((li, i) => { const f = all[i], came = !!f && li.classList.contains('empty'); li.className = f ? f.id === p.you ? 'me' : '' : 'empty'; if (put(li, seat(f, room, p.you, p.of)) && came && !fresh) move(li, [{ translate: '40px 0', opacity: 0 }, {}], 300); });
  put(q('.g-do'), on ? wait('A race is on. You are in the next one.') : all.length < 2 ? wait('Waiting for a friend to join') : hosts ? '<button class="btn g-go" data-do="start" data-first>Start race</button>' : wait(`Waiting for ${safe(host?.name ?? 'your friend')} to start`));
  if (fresh) onDo(e, (w, b) => { if (w === 'start') waiting.start(); else if (w === 'copy') void copy(waiting.link).then(ok => { const s = b.querySelector('span')!; s.textContent = ok ? 'Copied' : 'Copy it by hand'; setTimeout(() => { s.textContent = 'Copy link'; }, 2000); }); else does(e, w); });
  refocus(e);
}
let waiting: { start: () => void; link: string };
/** Esc in a race with friends. It cannot be stopped for one of them, so it goes on behind this. */
export function holding(h: { resume: () => void; settings: () => void; quit: () => void }) {
  const e = overlay('pause online', `<div class="side"><div class="main"><h2 class="word">Still racing</h2><button class="btn" data-do="resume" data-first data-back>${icon('play')}Drive on${glyph('pause')}</button>
    <ul><li><button class="key row" data-do="settings">${icon('gear')}<span>Settings</span></button></li><li><button class="key row" data-do="quit">${icon('map')}<span>Leave the race</span></button></li></ul></div></div>`);
  e.setAttribute('role', 'dialog'); e.setAttribute('aria-label', 'Still racing'); onDo(e, w => h[w as 'quit']()); return e;
}

/** How a race with friends stands, for the board: those home first, by their times, then whoever is still out. */
export const ranked = (all: Friend[]) => all.filter(f => f.grid !== undefined).sort((a, b) => (a.home ?? 1e9) - (b.home ?? 1e9) || a.grid! - b.grid!);
/** After the finish. `of`: which vehicle a friend had in this race. Shown as soon as the player is home, and again with every friend who comes in. */
export function afterwards(p: { room: RoomState; you: number; of: (f: Friend) => Spec; time?: number }, h: { again: () => void; lobby: () => void; leave: () => void }, old?: HTMLElement) {
  const { room, you } = p, was = (document.activeElement as HTMLElement | null)?.dataset.do, list = ranked(room.friends), at = list.findIndex(f => f.id === you) + 1, me = list[at - 1], over = room.phase === 'over', hosts = room.host === you, host = room.friends.find(f => f.id === room.host), others = room.friends.some(f => f.id !== you && !f.away), home = me?.home ?? p.time;
  old?.remove(); const cup: Cup = home && list.length > 1 ? cupFor(at) : 0;
  const board = list.map(f => ({ id: p.of(f).id, name: safe(f.name), color: p.of(f).color, time: f.home ?? (f.id === you ? p.time : undefined) ?? 0, me: f.id === you, out: f.home === undefined && !(f.id === you && p.time) ? over ? 'Not finished' : 'Still racing' : undefined }));
  const e = overlay(`results friends-end won told still${cup ? '' : ' quiet'}`, `<div class="r-top"><h1 class="r-place" aria-label="Place ${at}">${home ? `${at}<small>${ordinal(at).toLowerCase()}</small>` : '<small>Out of time</small>'}</h1>${cup ? `<span class="r-cup">${trophy(cup)}</span>` : ''}</div>
    <p class="r-time"><b>${home ? clock(home) : 'Not finished'}</b></p>
    <div class="r-news" role="status"${hosts && over && others ? '' : ' data-first tabindex="-1"'}><div><h2>${!others ? 'Everybody else has left' : !over ? 'Waiting for the others to finish' : !hosts ? `${safe(host?.name ?? '')} starts the next race` : at === 1 && home ? 'You won!' : `${safe(list[0]?.name ?? '')} won`}</h2></div></div>
    <div class="r-acts">${hosts && over && others ? `<button class="btn" data-do="again" data-first>${icon('restart')}Race again</button>` : ''}<button class="btn alt" data-do="lobby"${over ? '' : ' disabled'}>Waiting room</button><button class="btn alt" data-do="leave" data-back>Leave</button></div>
    <div class="r-side">${standings(board)}</div>`);
  (e.querySelector<HTMLElement>(`[data-do="${was}"]:not([disabled])`) ?? e.querySelector<HTMLElement>('[data-first]'))?.focus({ preventScroll: true }); onDo(e, w => h[w as 'again']()); return e;
}
