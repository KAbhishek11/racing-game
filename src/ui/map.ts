import './map.css';
import { play } from '../audio';
import { HOUSES, RACES, type RaceInfo } from '../races';
import { best, cup, finalOf, houseCups, houseOpen, leadsTo, type Need, raceNeeds, raceOpen, racesIn, won } from '../progress';
import { nextGoal, purse } from '../purse';
import type { Kind } from '../specs';
import { calm, clock, mount, onDo } from './dom';
import { cupIcon, cupName, cupRow } from './cup';
import { type Icon, icon } from './icons';
import { purseChip } from './purse';
import { ROOM_ART, type RoomArt, roomPicture } from './mapart';
import { type Plan, type Pt, planOf } from './mapplan';

const KIND: Record<Kind, { icon: Icon; name: string }> = { car: { icon: 'car', name: 'Toy car' }, plane: { icon: 'plane', name: 'Toy plane' }, paper: { icon: 'paper', name: 'Paper plane' } };
const kinds = (r: RaceInfo) => `<span class="hm-kinds">${icon(KIND[r.kind].icon)}${KIND[r.kind].name}${r.then ? `<i class="hm-then">then</i>${icon(KIND[r.then].icon)}${KIND[r.then].name}` : ''}</span>`;
const list = (names: string[]) => names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
const count = (n: number, thing: string) => `${n} ${thing}${n === 1 ? '' : 's'}`;

/** What to do, in one sentence. */
const sentence = (needs: Need[]) => `Win a cup in ${list(needs.map(n => `<b>${RACES[n.race].title}</b>`))} to open this room.`;
/** What the stars could buy for this race. */
function saving(r: RaceInfo) {
  const g = nextGoal(r.kind) ?? (r.then && nextGoal(r.then)), have = purse(); if (!g) return '';
  return `<p class="hm-save">${icon('star')}<span>${have >= g.price ? `<b>${g.name}</b> is ready to unlock` : `${have} of ${g.price} for <b>${g.name}</b>`}</span></p>`;
}
/** The race that brings the player closest to opening a locked room: it may be two doors away. */
const wayTo = (i: number): number | undefined => raceOpen(i) ? i : raceNeeds(i).flatMap(n => wayTo(n.race) ?? []).at(0);

// ---- Track ---------------------------------------------------------------------------------------------------------
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** A smooth line through points (Catmull-Rom). */
function line(p: Pt[], each = 24): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < p.length - 1; i++) { const a = p[i - 1] ?? p[i], b = p[i], c = p[i + 1], d = p[i + 2] ?? c;
    for (let k = 0; k < each; k++) { const t = k / each, f = (n: 0 | 1) => .5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t ** 3); out.push([f(0), f(1)]); } }
  return [...out, p.at(-1)!];
}
/** A room's outline in its own picture: the floor, and the same shape again as high as the walls. */
const shape = (a: RoomArt): Pt[] => { const up = a.floor[0][1] - a.top[1], [f0, f1, f2, f3] = a.floor; return [[f0[0], f0[1] - up], [f1[0], f1[1] - up], f1, f2, f3, [f3[0], f3[1] - up]]; };
/** Pictures show more or less of what is round a room, so rooms are placed and measured by the outline, not by the picture's edge. */
function frame(i: number) { const a = ROOM_ART[RACES[i].id], o = shape(a), xs = o.map(q => q[0]), ys = o.map(q => q[1]), x = Math.min(...xs), y = Math.min(...ys), w = Math.max(...xs) - x, h = Math.max(...ys) - y; return { x, y, w, h, tall: h * a.h / (w * a.w), outline: o.map(([u, v]): Pt => [(u - x) / w, (v - y) / h]) }; }
/** Whether a point is well inside a convex outline, and so hidden by the room's picture. */
const under = (p: Pt, o: Pt[], by = 8) => o.every((a, i) => { const b = o[(i + 1) % o.length], x = b[0] - a[0], y = b[1] - a[1]; return (x * (p[1] - a[1]) - y * (p[0] - a[0])) / Math.hypot(x, y) > by; });
/** Cuts a line into dashes of about the same length. */
function cut(pts: Pt[], long: number): { dashes: string[]; mid: Pt; near: Pt } {
  const at = [0]; for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const L = at.at(-1)!, n = Math.max(2, Math.round(L / long)), pick = (s: number): Pt => { let i = at.findIndex(a => a >= s); if (i < 1) i = 1; const t = (s - at[i - 1]) / (at[i] - at[i - 1] || 1); return [lerp(pts[i - 1][0], pts[i][0], t), lerp(pts[i - 1][1], pts[i][1], t)]; };
  const dashes = Array.from({ length: n }, (_, k) => `M${[.2, .5, .8].map(t => pick(L * (k + t) / n).map(v => v.toFixed(1)).join(' ')).join('L')}`);
  return { dashes, mid: pick(L * .5), near: pick(L - 62) };
}

// ---- Screen --------------------------------------------------------------------------------------------------------
/** Inside a house: a cutaway map of its rooms. Rooms in `fresh` have just been opened, and their unveiling plays here. `focus` is the room to have selected. */
export function houseMap(p: { house: number; focus: number; fresh: number[] }, h: { play: (race: number) => void; back: () => void; settings: () => void; saw: (race: number) => void }) {
  const mine = racesIn(p.house), house = HOUSES[p.house], final = finalOf(p.house), all = houseCups(p.house), still = calm();
  /** Rooms still to be unveiled: open in truth, but shown shut until their moment. */
  const waiting = new Set(still ? [] : p.fresh), shows = (i: number) => raceOpen(i) && !waiting.has(i), next = mine.find(i => raceOpen(i) && !won(i));
  let sel = p.focus, touched = false, plan: Plan;

  const room = (i: number) => { const r = RACES[i], n = mine.indexOf(i) + 1;
    return `<button class="hm-room" data-do="room:${i}" data-room="${i}" style="--c:${r.color}"><span class="hm-lift"><span class="hm-body"><img class="hm-shut" src="${roomPicture(r.id, true)}" alt="" draggable="false"><img class="hm-open" src="${roomPicture(r.id, false)}" alt="" draggable="false"></span></span>
      <span class="hm-lock">${icon('lock')}</span><span class="hm-plate"><b class="hm-no">${n}</b><span class="hm-what"></span></span></button>`; };
  const root = mount(`<main class="screen housemap" data-layer data-house="${p.house}">
    <div class="hm-stage" data-bleed><svg class="hm-track" aria-hidden="true"></svg><svg class="hm-over" aria-hidden="true"></svg><div class="hm-rooms">${mine.map(room).join('')}</div></div>
    <header><button class="ib" data-do="back" data-back aria-label="Back to the street">${icon('back')}</button><div><h1 class="word">${house.name}</h1><p class="hm-total">${cupRow(all.list)}<span>${all.cups} of ${all.of} cups</span></p>${goal(p.house)}</div></header>
    <div class="hm-corner">${purseChip(purse())}<button class="ib" data-do="settings" aria-label="Settings">${icon('gear')}</button></div>
    <section class="hm-ticket" aria-live="polite"><div class="hm-info"></div><button class="btn hm-go" data-first></button></section></main>`);
  const $ = <T extends Element>(q: string) => root.querySelector<T>(q)!, el = (i: number) => $<HTMLElement>(`[data-room="${i}"]`), go = $<HTMLElement>('.hm-go');

  /** Brings a room's label, flag and state up to date. */
  function dress(i: number) {
    const e = el(i), r = RACES[i], open = shows(i), n = cup(i), t = best(r);
    e.classList.toggle('is-shut', !open); e.classList.toggle('is-next', open && i === next); e.classList.toggle('is-won', open && n > 0);
    e.querySelector('.hm-what')!.innerHTML = open ? `<b>${r.title}</b>${n ? cupIcon(n) : `<i>${i === next ? 'Next race' : 'New'}</i>`}` : `<b>${i === final ? 'The final' : `Room ${mine.indexOf(i) + 1}`}</b>${icon(KIND[r.kind].icon)}${r.then ? icon(KIND[r.then].icon) : ''}`;
    e.setAttribute('aria-label', open ? `${r.title}. ${n ? `${cupName(n)}, best time ${t ? clock(t) : 'none'}` : 'Not won yet'}` : `Room ${mine.indexOf(i) + 1}, locked`);
  }
  function ticket() {
    const r = RACES[sel], open = raceOpen(sel), n = mine.indexOf(sel) + 1, t = best(r), to = wayTo(sel), needs = raceNeeds(sel);
    $('.hm-ticket').classList.toggle('is-shut', !open);
    $('.hm-info').innerHTML = open ? `<h2>${r.title}</h2><p class="hm-sub">${r.sub}</p>${kinds(r)}<p class="hm-score">${cupIcon(cup(sel))}<span>${cupName(cup(sel))}${t ? `, best ${clock(t)}` : ''}</span></p>${saving(r)}`
      : `<h2>${icon('lock')}${sel === final ? `Room ${n}: the final` : `Room ${n}`}</h2><p class="hm-need">${sentence(needs)}</p>${kinds(r)}`;
    go.dataset.do = open ? `play:${sel}` : to === undefined ? 'back' : `play:${to}`; go.innerHTML = open ? `Race${icon('flag')}` : to === undefined ? 'To the street' : `<small>Race</small> ${RACES[to].title}`; go.classList.toggle('long', !open);
    const light = new Set(open ? [] : needs.map(x => x.race)); mine.forEach(i => { el(i).classList.toggle('is-sel', i === sel); el(i).classList.toggle('is-key', light.has(i)); });
  }
  const again = (e: Element, c: string) => { e.classList.remove(c); void (e as HTMLElement).offsetWidth; e.classList.add(c); };
  /** Moving with keys already ticks by itself, so `pressed` is only for a finger or mouse. */
  function choose(i: number, pressed: boolean) {
    const same = i === sel; if (waiting.has(i)) { unveil(i); }
    sel = i; if (!same) { ticket(); again($('.hm-info'), 'fresh'); }
    if (!raceOpen(i)) { again(el(i), 'shake'); play.locked(); } else if (!same && pressed) play.move();
  }

  // Track, scenery and rooms share the plan's coordinates, so they always meet.
  function lay() {
    const tall = innerWidth / innerHeight < .85; plan = planOf(p.house, tall); const box = `0 0 ${plan.w} ${plan.h}`, stage = $<HTMLElement>('.hm-stage'); stage.style.setProperty('--w', String(plan.w)); stage.style.setProperty('--h', String(plan.h));
    for (const s of ['.hm-track', '.hm-over']) $(s).setAttribute('viewBox', box);
    mine.forEach((i, k) => { const [x, y, w] = plan.rooms[k], f = frame(i), pc = (n: number) => `${(n * 100).toFixed(2)}%`; Object.assign(el(i).style, { left: pc((x - w / 2) / plan.w), top: pc((y - w * f.tall / 2) / plan.h), width: pc(w / plan.w), aspectRatio: String(1 / f.tall) });
      Object.assign(el(i).querySelector<HTMLElement>('.hm-body')!.style, { left: pc(-f.x / f.w), top: pc(-f.y / f.h), width: pc(1 / f.w), height: pc(1 / f.h) }); });
    const walls = plan.rooms.map(([x, y, w], k) => { const f = frame(mine[k]); return f.outline.map(([u, v]): Pt => [x + (u - .5) * w, y + (v - .5) * w * f.tall]); }), free = (q: Pt[]) => q.filter(pt => !walls.some(o => under(pt, o))), links = mine.flatMap(b => leadsTo(b).map(a => ({ a, b })));
    let over = ''; const door = (b: number, end: Pt) => { if (b === next && end[0] > -60 && (!tall || end[0] > 30 && end[1] < plan.h - 60)) over += `<g class="hm-toy${waiting.has(b) ? ' off' : ''}" data-to="${b}" transform="translate(${end[0]} ${end[1]})"><g><circle r="27"/><svg x="-19" y="-19" width="38" height="38" viewBox="0 0 24 24">${inner(KIND[RACES[b].kind].icon)}</svg></g></g>`; };
    const draw = (b: number, pts: Pt[], on: boolean, a?: number) => { const c = cut(free(pts), 26); door(b, a === undefined ? c.near : c.mid); return `<g class="hm-link${on ? '' : ' off'}" data-to="${b}">${c.dashes.map((d, k) => `<path style="--k:${k}" d="${d}"/>`).join('')}</g>`; };
    const mid = (k: number): Pt => [plan.rooms[k][0], plan.rooms[k][1]];
    $('.hm-track').innerHTML = draw(mine[0], line([...plan.start, mid(0)]), !waiting.has(mine[0])) + links.map(({ a, b }) => { const from = mine.indexOf(a), to = mine.indexOf(b); return draw(b, line([mid(from), ...(plan.via[`${from + 1}${to + 1}`] ?? []), mid(to)]), (won(a) || raceOpen(b)) && !waiting.has(b), a); }).join(''); $('.hm-over').innerHTML = over;
  }

  // ---- The unveiling
  const nap = (ms: number) => new Promise<void>(r => setTimeout(r, ms)), here = () => root.isConnected;
  /** The light goes on. Safe to call early, when the player will not wait for it. */
  function unveil(i: number) {
    if (!waiting.delete(i)) return; const e = el(i); root.querySelectorAll(`.hm-link[data-to="${i}"]`).forEach(l => l.classList.remove('off'));
    root.querySelector(`.hm-toy[data-to="${i}"]`)?.classList.remove('off');
    e.classList.remove('rattle'); e.classList.add('lit'); dress(i); play.reveal(); h.saw(i);
    setTimeout(() => e.classList.remove('lit'), 1500);
  }
  async function welcome() {
    await nap(420);
    for (const i of p.fresh) {
      if (!here()) return; if (!waiting.has(i)) continue; const e = el(i), parts = [...root.querySelectorAll<SVGElement>(`.hm-link[data-to="${i}"].off`)];
      e.classList.add('coming'); parts.forEach(l => l.classList.add('snap')); const n = Math.min(5, Math.max(...parts.map(l => l.childElementCount))); for (let k = 0; k < n; k++) { if (!here()) return; if (waiting.has(i)) play.track(); await nap(80); }
      await nap(80); if (!here()) return; if (waiting.has(i)) { e.classList.add('rattle'); play.unlock(); } await nap(330);
      if (!here()) return; unveil(i); if (!touched) { sel = i; ticket(); again($('.hm-info'), 'fresh'); } await nap(620);
    }
    // Everything has been shown: back to the room that comes next.
    await nap(500); if (here() && !touched && sel !== p.focus) choose(p.focus, false);
  }

  mine.forEach(dress); lay(); ticket();
  let was = -1, down = -1e4, keys = false; const busy = () => { touched = true; };
  root.addEventListener('pointerdown', () => { was = sel; down = performance.now(); busy(); }); root.addEventListener('keydown', busy); root.addEventListener('click', e => { keys = e.detail === 0; }, true);
  // With keys or a gamepad, going to a room is choosing it, and confirming plays it. With a finger or mouse the first press chooses.
  root.addEventListener('focusin', e => { const b = (e.target as Element).closest<HTMLElement>('[data-room]'); if (b && performance.now() - down > 900) { busy(); choose(+b.dataset.room!, false); } });
  onDo(root, w => {
    if (w === 'back') return h.back(); if (w === 'settings') return h.settings(); const [what, n] = w.split(':'), i = +n;
    if (what === 'play') { if (waiting.has(i)) unveil(i); return h.play(i); }
    const twice = (keys || was === i) && sel === i; if (twice && raceOpen(i) && !waiting.has(i)) return h.play(i); was = -1; choose(i, !keys);
  });
  let upright = innerWidth / innerHeight < .85; const resized = () => { if (!here()) return removeEventListener('resize', resized); const now = innerWidth / innerHeight < .85; if (now !== upright) { upright = now; lay(); } }; addEventListener('resize', resized);
  if (still) p.fresh.forEach(h.saw); else if (p.fresh.length) void welcome();
}

const inner = (name: Icon) => /<svg[^>]*>(.*)<\/svg>/.exec(icon(name))![1];
/** The prize being worked towards, in one line: the next house, then a golden one. */
function goal(h: number) {
  const { gold, of } = houseCups(h), left = of - gold, to = HOUSES[h + 1], line = (text: string) => `<p class="hm-goal">${text}</p>`;
  if (!left) return line('Golden house: every cup is gold.');
  if (to && !houseOpen(h + 1)) return line(`Win a cup in the final to open <b>${to.name}</b>.`);
  return line(`${count(left, 'more gold cup')} to make this house golden.`);
}
