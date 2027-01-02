import './hud.css';
import { flies } from '../specs';
import { Racer } from '../racers';
import { Path, clamp } from '../path';
import { RaceInfo } from '../races';
import { isMuted, toggleMute } from '../audio';
import { readControls, touch } from '../input';
import { read, store } from '../store';
import { calm, clock, ordinal, ui } from './dom';
import { icon } from './icons';
import { glyph } from './keys';
import { powerIcon } from '../pickups_art';
import { POWERS, type PowerId } from '../power';
import { Corner, arrowPath, corners } from './corners';
import { countdown } from './intro';

type Me = Racer & { boost: number; wrongWay: boolean; offRoad?: boolean; onward?: number; hold?: number; stage?: number; stageFill?: number };
/** Best time through each third of the lap. */
type Splits = [number, number, number];
/** Drawn here because the shared 'reset' does not say road: a hop back onto the lane. */
const TRACK = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M.5 14C.5 5.500 4 1 9 1c4.300 0 7 2.300 7.400 5.800H20l-5.800 5.700-5.800-5.700H12C11.700 5.300 10.700 4.600 9 4.600 6 4.600 4.300 7.800 4.300 14z"/><path d="M9.600 13.500h2.600L10.600 23H3.500zM16.200 13.500h2.600L24 23h-6.200zM13.300 16h1.800l.6 7h-3z"/></svg>';
const FLAME = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M13 .5 20 9.500v7L15.500 23h-7L4 16.500V10l3-3.500 2 3.500zM12.500 11 9 16.200l1.600 3.300h3L15 16.200z"/></svg>';
/** The slot with nothing in it. */
const SPARK = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 .8l3 8.200 8.200 3-8.200 3-3 8.200-3-8.200-8.200-3 8.200-3z"/></svg>';
/** What a corner's number means, so it can be learned by driving. */
const FEEL = ['', 'Hairpin', 'Sharp', 'Medium', 'Medium', 'Easy', 'Easy'];
/** Share of the boost tank each drift stage pays, as in car.ts. */
const PAYS = [0, .1, .2, .34];
const CHUNKS = 60;

/** A race of a single lap goes somewhere and comes back: how far along the course it turns for home, which is where it is furthest from the start. */
export function turning(p: Path) { let far = 0, at = 0; p.pos.forEach((q, i) => { const d = q.distanceToSquared(p.pos[0]); if (d > far) { far = d; at = i; } }); return at * p.ds; }
/** Which ring comes next, of how many. Golden ones are extra and do not count. Nothing where there are none. */
export function ringOf(p: Racer) { const g = p.world.gates, all = g.filter(x => !x.gold).length, next = (p as { nextGate?: number }).nextGate ?? 0; return all && !p.finish ? { at: Math.min(all, g.slice(0, next).filter(x => !x.gold).length + 1), of: all } : undefined; }

/** In-race display: small, clean and out of the way. Nothing in the page is touched unless its value changed. */
export class Hud {
  private last = new Map<string, string>(); private el: Record<string, HTMLElement> = {}; private leaning: HTMLElement[]; private lean = 0;
  private turns: Corner[]; private corner?: Corner; private plane: boolean; private rises: boolean; private flash = 0; private t = 0;
  private place = 0; private rival = { place: 0, for: 0 }; private trouble = 0; private away = 0; private back = 0; private near = 0; private mark = { at: 0, t: 0 };
  /** Where a single lap turns for home. */ private home: number; private key: string; private best: Splits; private third = -1; private since = 0;
  private chart: { c: CanvasRenderingContext2D; road: CanvasRenderingContext2D; dpr: number; at: (x: number, z: number) => [number, number]; turned: boolean; order: number[]; done: string };
  constructor(private path: Path, private laps: number, private count: number, ev: RaceInfo, h: { pause: () => void; reset: () => void }) {
    this.plane = flies(ev.kind); this.rises = ev.kind === 'copter';
    ui().innerHTML = `<div class="hud${this.plane ? ' flying' : ''}">
      <div class="info"><p class="place" id="h-place"><b></b><i></i></p><div class="clock"><p class="time" id="h-time"></p><p class="lap" id="h-lap"></p><p class="best" id="h-best"></p></div>
        <div class="gaps"><p class="got" id="h-stars" role="img">${icon('star')}<b></b></p><p id="h-ahead" aria-hidden="true" hidden><i></i><b></b></p><p id="h-behind" aria-hidden="true" hidden><i></i><b></b></p></div></div>
      <div class="call" hidden><svg viewBox="0 0 48 48" aria-hidden="true"><path class="edge"/><path/></svg><b id="h-grade"></b><span><em id="h-feel"></em><i id="h-far"></i></span></div>
      <p class="warn" hidden><svg viewBox="0 0 24 24" class="ico" aria-hidden="true"><path d="M5 23V10a7 7 0 0 1 14 0v3h4l-6 7-6-7h4v-3a3 3 0 0 0-6 0v13z"/></svg>Wrong way!</p>
      <p class="note" role="status" hidden></p>
      <p class="danger" aria-hidden="true" hidden><i></i><b></b></p>
      <canvas class="map" aria-hidden="true"></canvas>
      <div class="dash"><p class="speed"><span id="h-speed">0</span><small>km/h</small></p><div class="stages" aria-hidden="true"><i></i><i></i><i></i></div>
        <div class="tank">${glyph('boost')}${FLAME}<div class="meter" role="img" aria-label="Boost"><i class="soon"></i><i class="full"></i></div></div>
        <div class="power" data-s="empty"><p><b></b>${glyph('power')}</p><div class="slot"><i class="arc"></i><span class="p-sign"></span></div></div></div>
      <div class="tools">
        <button class="tool" id="reset" aria-label="Back on track"><span class="say">Back on track ${glyph('reset')}</span><span class="face-of">${TRACK}</span>${glyph('reset')}</button>
        <button class="tool" id="sound"><span class="face-of"></span>${glyph('mute')}</button>
        <button class="tool" id="pause" aria-label="Pause"><span class="face-of">${icon('pause')}</span>${glyph('pause')}</button></div>
      <div class="pops" aria-live="polite"></div></div>`;
    const hud = ui().firstElementChild as HTMLElement, q = (s: string, from: ParentNode = hud) => from.querySelector<HTMLElement>(s)!, pads = document.getElementById('touch')!;
    for (const id of ['place', 'time', 'lap', 'best', 'ahead', 'behind', 'grade', 'feel', 'far', 'speed', 'stars']) this.el[id] = q('#h-' + id);
    // On a phone the meters live round the thumb buttons instead.
    Object.assign(this.el, { note: q('.note'), danger: q('.danger'), call: q('.call'), warn: q('.warn'), reset: q('#reset'), sound: q('#sound'), digit: q('.place b'), suffix: q('.place i'), tank: touch ? q('.tbw.boost', pads) : q('.tank'), stages: touch ? q('.tbw.drift', pads) : q('.stages') });
    this.el.fill = touch ? q('.arc', this.el.tank) : q('.meter .full'); this.el.soon = q('.meter .soon'); this.el.press = q('.tank .glyph'); pads.classList.toggle('flying', this.plane); pads.classList.toggle('riding', ev.kind === 'bike');
    const pw = touch ? q('.tbw.power', pads) : q('.power'); Object.assign(this.el, { power: pw, sign: q('.p-sign', pw), called: q('b', pw), use: q('.power .glyph') }); this.power(undefined, false);
    this.leaning = ['.info', '.map', '.dash', '.call'].map(s => q(s)); this.turns = corners(path); this.home = turning(path);
    // A button that keeps the focus would be pressed again by the drift key.
    for (const [b, f] of [['reset', h.reset], ['pause', h.pause], ['sound', () => { toggleMute(); this.hear(); }]] as const) { const e = q('#' + b); e.onclick = () => { e.blur(); if (b === 'reset') this.trouble = 0; f(); }; }
    this.key = `splits:${ev.id}:${ev.rev ?? 0}:${ev.kind}`; const kept = read<Splits>(this.key, [0, 0, 0]); this.best = Array.isArray(kept) && kept.length === 3 ? kept : [0, 0, 0];
    this.chart = this.plot(q('.map') as HTMLCanvasElement); this.hear();
  }
  /** True when `v` is new for `k`. */
  private fresh(k: string, v: string) { if (this.last.get(k) === v) return false; this.last.set(k, v); return true; }
  private set(id: string, v: string) { if (!this.fresh(id, v)) return false; this.el[id].textContent = v; return true; }
  private hear() { const off = isMuted(); if (!this.fresh('mute', String(off))) return; const b = this.el.sound; b.firstElementChild!.innerHTML = icon(off ? 'silent' : 'sound'); b.setAttribute('aria-label', off ? 'Turn sound on' : 'Turn sound off'); }
  private flip(e: HTMLElement, up: boolean, tint?: string) { if (!calm()) e.animate([{ transform: `translateY(${up ? 70 : -70}%) scaleY(.1)`, opacity: 0, ...(tint && { color: tint }) }, { transform: 'none', opacity: 1, ...(tint && { color: tint }), offset: .28, easing: 'cubic-bezier(.2,1.6,.4,1)' }, { transform: 'scale(1.16)', offset: .4, ...(tint && { color: tint }) }, { transform: 'none', ...(tint && { color: tint }), offset: .85 }, { transform: 'none' }], tint ? 900 : 420); }

  /** Stars caught in this race so far; `more` when some have just been added. STAND-IN for the stars agent. */
  /** Stars caught so far in this race; `more` of them just now, which makes the counter pop once. */
  stars(n: number, more = 0) {
    const e = this.el.stars, b = e.querySelector('b')!; if (this.fresh('stars', String(n))) { b.textContent = String(n); e.setAttribute('aria-label', `${n} ${n === 1 ? 'star' : 'stars'}`); }
    if (more && !calm()) for (const [x, to] of [[e.firstElementChild!, 1.45], [b, 1.18]] as const) x.animate([{ transform: 'scale(1)' }, { transform: `scale(${to})`, offset: .3, easing: 'cubic-bezier(.2,.7,.3,1)' }, { transform: 'scale(1)' }], { duration: 300, easing: 'ease-out' });
  }
  /** The slot: what is in it, whether it has somebody to go for, and how much is left of one that is at work, 1 to 0. */
  power(id: PowerId | undefined, aims: boolean, runs?: { id: PowerId; left: number }) {
    const { power: e, sign, called, use } = this.el, s = id ? aims ? 'aim' : 'held' : runs ? 'run' : 'empty', show = id ?? runs?.id;
    if (this.fresh('slot', `${s}${show}`)) { e.dataset.s = s; use.classList.toggle('tap', s === 'aim'); }
    if (this.fresh('power', String(show))) { sign.innerHTML = show ? powerIcon(show) : SPARK; called.textContent = show ? touch ? POWERS[show].name.split(' ')[0] : POWERS[show].name : ''; if (show) e.style.setProperty('--p', POWERS[show].color); e.setAttribute('aria-label', show ? POWERS[show].name : 'No power-up'); }
    if (this.fresh('held', String(id)) && id && !calm()) sign.animate([{ transform: 'scale(.2) rotate(-30deg)' }, { transform: 'scale(1.45) rotate(6deg)', offset: .5, easing: 'cubic-bezier(.3,0,.3,1)' }, { transform: 'none' }], { duration: 340, easing: 'cubic-bezier(.2,.7,.3,1)' });
    if (this.fresh('runs', runs ? runs.left.toFixed(2) : '')) { e.style.setProperty('--f', runs ? runs.left.toFixed(3) : '0'); if (runs) e.style.setProperty('--run', POWERS[runs.id].color); e.classList.toggle('late', !!runs && runs.left < .22); }
  }
  /** A friend is about to do this to the player; nothing, and it is over. */
  warn(id?: PowerId) { if (!this.fresh('danger', String(id))) return; const e = this.el.danger; e.hidden = !id; if (!id) return; e.style.setProperty('--p', POWERS[id].color); e.firstElementChild!.innerHTML = powerIcon(id); e.lastElementChild!.textContent = id === 'glue' ? 'Glue coming!' : id === 'ram' ? 'Ram behind!' : `${POWERS[id].name}!`; }
  /** The button was pressed with nobody near enough to hit. */
  refuse() { if (!calm()) (this.el.sign.parentElement as HTMLElement).animate([{ translate: '0' }, { translate: '-5px' }, { translate: '5px' }, { translate: '-3px' }, { translate: '0' }], { duration: 240 }); }
  tick(p: Me, place: number, time: number, all: Racer[], frame: number) {
    const dt = clamp(time - this.t, 0, .1); this.t = time;
    this.standing(p, Math.min(place, this.count), dt); this.set('speed', String(Math.round(('pace' in p ? p.pace as number : Math.abs(p.v)) * 5.4)));
    this.lean += ((p.finish ? 0 : p.steerView) - this.lean) * .12; const l = (this.lean * -1.8).toFixed(1); if (this.fresh('lean', l)) for (const e of this.leaning) e.style.rotate = `${l}deg`;
    if (frame % 2 === 0) { this.set('time', clock(p.finish || Math.max(0, time))); if (!this.plane) this.callout(p); }
    if (frame % 3 === 0) this.draw(p, all);
    if (frame % 15 === 0) { this.gaps(p, all); this.hear(); }
    this.tank(p); this.sectors(p, time); this.rescue(p, time, dt); if (!this.plane) this.notice(p, dt);
  }
  /** Place and lap. Two cars side by side swap places many times a second, so a new place has to last a moment before it shows. */
  private standing(p: Me, place: number, dt: number) {
    const was = this.place, r = this.rival; if (place !== r.place) { r.place = place; r.for = 0; } r.for += dt;
    if (place !== was && (!was || r.for > .22 || p.finish)) {
      this.place = place; this.el.digit.textContent = String(place); this.el.suffix.textContent = ordinal(place).toLowerCase(); this.el.place.classList.toggle('first', place === 1);
      if (was) this.flip(this.el.place, place < was, place < was ? '#4be36f' : '#ff6a4d');
    }
    if (this.laps === 1) { // one long way there and back: which ring comes next says more than a lap would
      const back = p.progress > this.home, ring = ringOf(p); if (p.finish) return; if (this.set('lap', `${back ? 'Way back' : 'Way out'}${ring ? `, ring ${ring.at}/${ring.of}` : ''}`) && this.fresh('back', String(back)) && back) { this.el.lap.classList.add('final'); this.flip(this.el.lap, true); }
      return;
    }
    const lap = Math.min(this.laps, p.lap + 1), final = lap === this.laps && this.laps > 1;
    if (this.set('lap', final ? 'Final lap' : `Lap ${lap}/${this.laps}`)) { this.el.lap.classList.toggle('final', final); if (lap > 1) this.flip(this.el.lap, true); }
  }
  private tank(p: Me) {
    const { tank, fill, soon, stages } = this.el, f = clamp(p.boost, 0, 1).toFixed(3), was = this.last.get('tank'), state = p.boosting ? 'on' : p.boost > .97 ? 'full' : p.boost > (was && was !== 'low' ? .12 : .28) ? 'ready' : 'low';
    if (this.fresh('fill', f)) touch ? fill.style.setProperty('--f', f) : fill.style.transform = `scaleX(${f})`;
    if (this.fresh('tank', state)) { tank.dataset.s = state; this.el.press.classList.toggle('tap', state === 'full'); }
    if (this.plane) return;
    const n = p.drifting ? p.stage ?? 0 : 0, st = p.drifting ? n + (p.stageFill ?? 0) : 0;
    if (this.fresh('stage', st.toFixed(2))) for (let i = 0; i < 3; i++) (stages.querySelectorAll<HTMLElement>('i')[i]).style.setProperty('--f', clamp(st - i, 0, 1).toFixed(2));
    if (this.fresh('drift', p.drifting ? String(n) : '')) { if (p.drifting) stages.dataset.n = String(n); else delete stages.dataset.n; soon.dataset.n = String(n); }
    // Shows what letting go of the drift would pay.
    if (!touch && this.fresh('soon', (n ? Math.min(1, p.boost + PAYS[n]) : 0).toFixed(2))) soon.style.transform = `scaleX(${this.last.get('soon')})`;
  }
  /** Seconds to whoever is just in front and just behind. */
  private gaps(p: Me, all: Racer[]) {
    let a: Racer | undefined, b: Racer | undefined; if (!p.finish && this.t > 3) for (const r of all) if (r !== p) { const d = r.progress - p.progress; if (d > 0) { if (!a || r.progress < a.progress) a = r; } else if (!b || r.progress > b.progress) b = r; }
    for (const [k, r] of [['ahead', a], ['behind', b]] as const) {
      const e = this.el[k], s = r ? Math.abs(r.progress - p.progress) / Math.max(20, p.v) : 99, v = s < 9.95 ? s.toFixed(1) : ''; if (!this.fresh(k, v + (v && r!.spec.color))) continue;
      e.hidden = !v; if (v) { e.lastElementChild!.textContent = v; e.style.setProperty('--c', r!.spec.color); }
    }
  }
  /** Times each third of the lap against the best so far. The first one of a race is from a standing start, so it does not count. */
  private sectors(p: Me, time: number) {
    if (this.flash && time > this.flash) { this.flash = 0; this.el.best.className = 'best'; this.last.delete('best'); }
    if (!this.flash && p.lapTimes.length && (this.last.get('laps') !== String(p.lapTimes.length) || !this.last.has('best'))) { this.last.set('laps', String(p.lapTimes.length)); this.set('best', `Best ${clock(Math.min(...p.lapTimes))}`); }
    if (p.progress < 0 || this.third === 99) return; const now = Math.min(this.laps * 3, Math.floor(p.progress / this.path.length * 3)); if (now <= this.third) return;
    const took = time - this.since, i = (now + 2) % 3; if (this.third > 0 && now === this.third + 1) {
      const was = this.best[i], by = took - was; if (!was || by < 0) { this.best[i] = took; store.set(this.key, JSON.stringify(this.best)); }
      if (was && Math.abs(by) < 9) { this.flash = time + 2.4; this.set('best', `${by < 0 ? 'Fastest yet \u2212' : '+'}${Math.abs(by).toFixed(2)}`); this.el.best.className = `best split${by < 0 ? ' record' : ''}`; if (by < 0) this.flip(this.el.best, true); }
    }
    this.third = p.finish ? 99 : now; this.since = time;
  }
  /** Off the road, backwards or getting nowhere for a second: the way out makes itself known, then goes quiet again. */
  private rescue(p: Me, time: number, dt: number) {
    const m = this.mark; if (time < 1 || Math.abs(p.progress - m.at) > 5) { m.at = p.progress; m.t = time; }
    // A helicopter hangs still, or goes straight up, on purpose.
    const turned = this.turned(p, dt), idle = !this.plane && !this.trying(p); if (idle) m.t = time; // left standing is not stuck
    const bad = !p.finish && !this.lost(p) && (turned || time - m.t > (this.rises ? 4 : .8)); this.trouble = bad ? Math.min(2, this.trouble + dt) : Math.max(0, Math.min(1.3, this.trouble) - dt * 4);
    if (this.fresh('lost', String(this.trouble > 1.1))) this.el.reset.classList.toggle('needed', this.trouble > 1.1); if (this.fresh('wrong', String(turned))) this.el.warn.hidden = !turned;
  }
  /** A car that is falling, or being put back. A plane has a number of its own by that name. */
  private lost(p: Me) { return !this.plane && !!(p as { lost?: number }).lost; }
  private trying(p: Me) { const c = readControls(false); return c.gas || c.brake || Math.abs(p.v) > 5; }
  /** Driving the wrong way round, which the vehicle knows itself, or standing with the back to where the road goes for longer than turning round takes. */
  private turned(p: Me, dt: number) {
    this.back = !p.finish && !this.lost(p) && !p.offRoad && !p.drifting && (p.onward ?? 1) < -.35 && Math.abs(p.v) < 8 ? this.back + dt : 0; return !p.finish && !this.lost(p) && !p.offRoad && (p.wrongWay || this.back > 1.4);
  }
  /** Beside the road, or on the way back to it. A wheel over the edge for a moment is not worth a word. */
  private notice(p: Me, dt: number) {
    this.away = p.offRoad && !this.lost(p) && !p.finish ? this.away + dt : 0; const say = this.lost(p) && !p.finish ? 'lost' : this.away > .45 ? 'off' : ''; if (!this.fresh('note', say)) return;
    const e = this.el.note; e.hidden = !say; if (say) e.innerHTML = say === 'lost' ? '<b>Back to the track</b>' : `<b>Off the track</b><span>Steer back, or ${touch ? 'tap' : 'press'} ${glyph('reset', { always: true })}</span>`;
  }
  private callout(p: Me) {
    const s = this.path.wrap(p.progress), fast = Math.max(20, p.v), see = (c: Corner) => Math.max(34, fast * (c.grade && c.grade < 3 ? 2.3 : 1.7)); let best: Corner | undefined, dist = Infinity, first = Infinity; // the sharp ones need slowing down for, so they are called sooner, and before a gentle one that comes first
    if (!p.finish && !p.offRoad && !this.lost(p) && this.el.warn.hidden) for (const c of this.turns) {
      const len = c.to - c.from, d = this.path.wrap(c.from - s), inside = this.path.length - d; // how far past the entry we are
      if (inside < Math.min(len * .45, 26)) { best = c; dist = 0; break; } const rank = d - (c.grade && c.grade < 3 ? fast * .6 : 0); if (d < see(c) && rank < first) { best = c; dist = d; first = rank; }
    }
    const { call } = this.el; if (best !== this.corner) {
      this.corner = best; call.hidden = !best; if (!best) return;
      const d = arrowPath(best); call.querySelectorAll('path').forEach(e => e.setAttribute('d', d)); this.set('grade', best.grade ? String(best.grade) : ''); 
      call.dataset.g = best.grade > 4 ? 'easy' : best.grade > 2 || !best.grade ? 'mid' : 'hard'; if (!calm()) call.animate([{ opacity: 0, transform: 'translateY(-12px) scale(1.25)' }, { opacity: 1, transform: 'none' }], { duration: 180, easing: 'cubic-bezier(.2,1.3,.4,1)' });
    }
    if (!best) return; this.set('far', dist ? `${Math.ceil(dist / 5) * 5} cm` : 'Now');
    // Faster than the tyres will hold in it: the name of the bend gives way to what to do.
    const most = best.k && p.hold ? Math.sqrt(p.hold / best.k) : 99, hot = !p.drifting && p.v > most * ((best.angle > 120 ? 1.05 : 1.14) - this.near * .06) && dist < p.v * 1.5; this.near = +hot; if (this.fresh('hot', String(hot))) call.classList.toggle('hot', hot); this.set('feel', hot ? 'Slow down' : best.label || FEEL[best.grade]);
  }
  /** Fits the whole course into the map, lying down if it is tall. */
  private plot(cv: HTMLCanvasElement) {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of this.path.pos) { const q = this.flat(p); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); z0 = Math.min(z0, q.z); z1 = Math.max(z1, q.z); }
    const turned = !this.rises && z1 - z0 > x1 - x0, w = turned ? z1 - z0 : x1 - x0, h = turned ? x1 - x0 : z1 - z0, box = touch ? [112, 84] : [168, 128], pad = 9, k = Math.min((box[0] - pad * 2) / w, (box[1] - pad * 2) / h), W = Math.ceil(w * k + pad * 2), H = Math.ceil(h * k + pad * 2), dpr = Math.min(2, devicePixelRatio);
    const back = document.createElement('canvas'); for (const c of [cv, back]) { c.width = W * dpr; c.height = H * dpr; } cv.style.width = `${W}px`; cv.style.height = `${H}px`;
    const c = cv.getContext('2d')!, road = back.getContext('2d')!; for (const x of [c, road]) { x.scale(dpr, dpr); x.lineJoin = 'round'; }
    const n = this.path.n, high = Array.from({ length: CHUNKS }, (_, i) => this.path.pos[Math.floor((i + .5) / CHUNKS * n)][this.rises ? 'z' : 'y']);
    return { c, road, dpr, turned, done: '', order: high.map((_, i) => i).sort((a, b) => high[a] - high[b]), at: (x: number, z: number): [number, number] => turned ? [pad + (z - z0) * k, pad + (x1 - x) * k] : [pad + (x - x0) * k, pad + (z - z0) * k] };
  }
  /** A course that winds upwards is drawn from the side and a little from above, so that its turns do not lie on top of each other. */
  private flat(p: { x: number; y: number; z: number }) { return this.rises ? { x: p.x, z: p.z * .3 - p.y } : p; }
  private heading(s: number) { const t = this.flat(this.path.tan[this.path.index(s)]), [x, y] = this.chart.turned ? [t.z, -t.x] : [t.x, t.z]; return Math.atan2(y, x); }
  /** The road itself, lowest parts first so crossings read right. What is left of this lap is bright. Only drawn again when a new piece of it is behind. */
  private pave(done: number, final: boolean) {
    const { road: c, at, order } = this.chart, P = this.path, n = P.n; c.clearRect(0, 0, 999, 999);
    for (const i of order) {
      const a = Math.floor(i / CHUNKS * n), b = Math.floor((i + 1) / CHUNKS * n); c.beginPath(); for (let j = a; ; j = Math.min(b, j + 3)) { const q = this.flat(P.pos[j % n]); c.lineTo(...at(q.x, q.z)); if (j === b) break; }
      c.lineCap = 'butt'; c.strokeStyle = '#140c1780'; c.lineWidth = touch ? 5.5 : 7; c.stroke(); c.lineCap = 'round'; c.strokeStyle = i < done ? '#8b8496' : '#fffdf5'; c.lineWidth = touch ? 2.8 : 3.6; c.stroke();
    }
    const u = final ? 2.6 : 2, q = this.flat(P.pos[0]); c.save(); c.translate(...at(q.x, q.z)); c.rotate(this.heading(0)); c.fillStyle = '#17101f'; c.fillRect(-u - 1.2, -u * 2 - 1.2, u * 2 + 2.4, u * 4 + 2.4); c.fillStyle = final ? '#ffd21f' : '#fffdf5'; for (let i = 0; i < 4; i++) c.fillRect(i % 2 ? 0 : -u, (i - 2) * u, u, u); c.restore();
  }
  private draw(p: Me, all: Racer[]) {
    const m = this.chart, c = m.c, final = p.lap >= this.laps - 1, done = p.progress < 0 ? 0 : Math.floor(this.path.wrap(p.progress) / this.path.length * CHUNKS); if (m.done !== `${done}${final}`) { m.done = `${done}${final}`; this.pave(done, final); }
    c.clearRect(0, 0, 999, 999); c.drawImage(m.road.canvas, 0, 0, m.road.canvas.width / m.dpr, m.road.canvas.height / m.dpr); c.strokeStyle = '#17101f';
    const W = c.canvas.width / m.dpr, H = c.canvas.height / m.dpr, spot = (p: { x: number; y: number; z: number }): [number, number] => { const o = this.flat(p), [x, y] = m.at(o.x, o.z); return [clamp(x, 8, W - 8), clamp(y, 8, H - 8)]; }; // a plane may stray off the chart
    const r = touch ? 3.2 : 4; for (const x of all) if (x !== p) { c.beginPath(); c.arc(...spot(x.pos), r, 0, 7); c.fillStyle = x.spec.color; c.lineWidth = 3; c.stroke(); c.fill(); }
    c.save(); c.translate(...spot(p.pos)); c.rotate(this.heading(p.progress)); if (touch) c.scale(.85, .85); c.beginPath(); c.moveTo(9, 0); c.lineTo(-6, 6.500); c.lineTo(-3, 0); c.lineTo(-6, -6.500); c.closePath(); c.lineWidth = 6.500; c.stroke(); c.lineWidth = 3; c.strokeStyle = '#fffdf5'; c.stroke(); c.fillStyle = p.spec.color; c.fill(); c.restore();
  }
  pop(text: string, color = '#ffd21f', big = false) {
    const box = ui().querySelector('.pops'); if (!box) return; if (/^([123]|Go!)$/.test(text)) { countdown(box, text); return; } const e = document.createElement('div'), flag = text === 'Final lap!'; e.className = `pop${big ? ' big' : ''}${flag ? ' flag' : ''}`; e.style.setProperty('--c', color); e.textContent = text;
    if (!big) box.querySelectorAll('.pop:not(.big)').forEach(x => x.remove()); box.append(e); setTimeout(() => e.remove(), flag ? 1500 : 900);
  }
}
