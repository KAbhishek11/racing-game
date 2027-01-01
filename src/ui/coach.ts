import './coach.css';
import type { Kind } from '../specs';
import type { Player } from '../field';
import type { PlayerPlane } from '../plane';
import type { Corner } from './corners';
import { acted, device, onDevice, pressed, readControls, touch } from '../input';
import { onSettings, settings } from '../settings';
import { read, store } from '../store';
import { play } from '../audio';
import { flies } from '../specs';
import { gatePos } from '../racers';
import { passes } from '../airway';
import { Vector3 } from 'three';
import { type Action, glyph } from './keys';
import { type Lesson, Lessons, type Memory, type Prompt, type Sight } from './lessons';

const KEY = 'coach', AUTO = new URLSearchParams(location.search).has('auto');
const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 21.500-8-8L4.600 10 9 14.300 19.600 3.500 23 7z"/></svg>';
const RING = '<svg class="hoop" viewBox="0 0 44 44" aria-hidden="true"><ellipse class="a" cx="22" cy="22" rx="17" ry="19"/><ellipse class="b" cx="22" cy="22" rx="17" ry="19"/><path d="M22 14.500c1 0 1.600 1.200 1.600 2.500v2.200l8.400 4v2.300l-8.400-1.700v3.400l2.400 1.700v1.500l-4-.9-4 .9v-1.500l2.400-1.700v-3.400L12 25.500v-2.300l8.400-4V17c0-1.300.6-2.500 1.600-2.500z"/></svg>';
const FLAME = '<svg class="flame" viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M13 .5 20 9.500v7L15.500 23h-7L4 16.500V10l3-3.500 2 3.500zM12.500 11 9 16.200l1.600 3.300h3L15 16.200z"/></svg>';
const LAND = '<svg class="land" viewBox="0 0 44 44" aria-hidden="true"><path class="r" d="M4 40 15 8h14l11 32z"/><path class="s" d="M20.500 12h3l.4 5h-3.800zM19.700 21h4.600l.5 7h-5.600zM18.800 32h6.400l.4 6h-7.200z"/><path class="w" d="m22 34-9-10h5.500V8h7v16H31z"/></svg>';
const ring = new Vector3();
/** The on-screen control a prompt sits beside when thumbs are driving. */
const AT: Partial<Record<Lesson, string>> = { gas: '#t-gas', ease: '#t-gas', steer: '#stick i', fly: '#stick i', climb: '#stick i', stall: '#stick i', drift: '#t-drift', line: '#stick i', bend: '#stick i', turn: '#t-drift', boost: '#t-boost', gust: '#t-boost', lift: '#stick i', hover: '#t-brake', power: '#t-power', land: '#stick i' };
type Box = { x: number; y: number; w: number; h: number };

/** Shows how to drive, at the moment each control is useful, and stops once the player has the hang of it. What to teach is decided in lessons.ts; this looks at the player and draws. */
export class Coach {
  private lessons: Lessons; private box?: HTMLElement; private halo?: HTMLElement; private shown?: Prompt; private keys: SVGElement[] = []; private seen = new Map<string, string>(); private plane: boolean; private copter: boolean; private off: () => void;
  constructor(private kind: Kind, private root: HTMLElement, private turns: Corner[]) {
    this.plane = flies(kind); this.copter = kind === 'copter'; this.lessons = this.remember(kind);
    // "Show hints again" empties the memory, also in the middle of a race.
    const heard = onSettings(() => { if (store.get(KEY) === '{}') { this.clear(true); this.lessons = this.remember(kind); } });
    const again = () => { if (this.shown && !this.shown.good) this.draw(this.shown); }; const stop = onDevice(again); addEventListener('resize', again); this.off = () => { stop(); heard(); removeEventListener('resize', again); };
  }
  private remember(kind: Kind) {
    const kept = read<Partial<Memory> | null>(KEY, null), list = (v: unknown) => Array.isArray(v) ? v as Lesson[] : [];
    return new Lessons(kind, { done: list(kept?.done), again: list(kept?.again), shown: { ...kept?.shown } }, m => store.set(KEY, JSON.stringify(m)));
  }

  /** count: seconds left on the start countdown, 0 once racing. power: there is one in the slot that would do something now. */
  tick(dt: number, p: Player, count: number, time: number, power = false) {
    const s = { ...this.look(dt, p, count, time), power }, fresh = !this.lessons.memory.done.includes('gas'), n = this.lessons.tick(dt, s), show = settings.hints || n?.id === 'gas' && (fresh || n === this.shown) ? n : undefined; // with the hints switched off too, everybody is told once that there is a gas pedal now
    if (show !== this.shown) { if (show) this.draw(show, s.rise); else this.clear(); }
    if (show && this.box) this.follow(show, s, p);
  }
  dispose() { this.off(); this.clear(true); }

  /** What the lessons need to know about this frame. */
  private look(dt: number, p: Player, count: number, time: number): Sight {
    const path = p.world.path, at = path.wrap(p.progress), gates = p.world.gates, car = 'stage' in p ? p : undefined, fly = 'nextGate' in p ? p : undefined; let here: Corner | undefined, next: Corner | undefined, dist = Infinity;
    for (const c of this.turns) { if (path.wrap(at - c.from) < c.to - c.from) here = c; else { const d = path.wrap(c.from - at); if (d < dist) { dist = d; next = c; } } }
    const hand = readControls(this.plane), g = fly && gates.length ? gates[fly.nextGate % gates.length] : undefined;
    const ask = AUTO ? { steer: p.steerView, pitch: fly ? fly.pitch * 1.5 : 0, gas: true, drift: Math.abs(p.drifting) > .3, boost: p.boosting, brake: false } : hand;
    return {
      count: Math.max(0, count), time, finish: p.finish > 0, ask: { steer: ask.steer, pitch: ask.pitch, gas: ask.gas, drift: ask.drift, boost: ask.boost, brake: ask.brake, reset: acted('reset'), use: acted('use') }, v: p.v, steer: p.steerView, drifting: p.drifting, stage: car?.stage ?? 0, boost: p.boost, boosting: p.boosting,
      offRoad: !!car?.offRoad, lost: !!car?.lost, wrongWay: p.wrongWay, progress: p.progress, ghost: p.ghost, wide: !!car && !!here && p.v > 20 && p.lateral * here.dir < 0 && (Math.abs(p.lateral) > path.widthAt(p.progress) - .95 || car.skid > .6), here, next, dist,
      gate: fly?.nextGate ?? 0, missed: fly?.missed ?? 0, ring: g && fly ? g.s + Math.floor(fly.nextGate / gates.length) * path.length - p.progress : Infinity, rise: g ? g.pos.y - p.pos.y : 0, ...this.side(fly, time), droop: fly?.droop ?? 0, jump: car && this.kind === 'bike' ? this.gap(p, at) : Infinity, air: car?.airborne ? this.air += dt : this.air = 0, thumbs: touch,
    };
  }

  private air = 0;
  /** Seconds until the road ahead breaks off. */
  private gap(p: Player, at: number) { const path = p.world.path, v = Math.max(10, p.v); for (let d = 0; d < v * 2; d += 2) if (path.gap[path.index(at + d)]) return d / v; return Infinity; }

  /** Which side of the nose the next ring is on, and whether the plane is heading through it. */
  private side(p: PlayerPlane | undefined, time: number) {
    const g = p?.world.gates[p.nextGate % p.world.gates.length]; if (!p || !g) return { off: 0, lined: false };
    gatePos(g, time, ring).sub(p.pos); const a = p.yaw - Math.atan2(-ring.x, -ring.z); return { off: Math.atan2(Math.sin(a), Math.cos(a)), lined: passes(p, g, time) < g.r };
  }

  // ---------------------------------------------------------------- the prompt
  private draw(n: Prompt, rise = 0) {
    this.clear(true); this.shown = n; const thumbs = device() === 'touch' && touch, plane = this.plane, side: Action = n.dir < 0 ? 'left' : 'right';
    // With a finger on the glass the prompt points at the real button, so only the stick needs a picture. The gas has other buttons all round it and no room for words, so it is drawn too, and lit up.
    const key = (a: Action, act: 'tap' | 'hold' | 'let') => thumbs && !/gas|steer|climb|left|right|up|down/.test(a) ? '' : glyph(a, { act, plane }), part = (art: string, words: string) => `<div class="part">${art && `<span class="art">${art}<i class="tick">${CHECK}</i></span>`}<p>${words}</p></div>`;
    const both = (a: Action) => { const b = key(a, 'hold'); return key(side, 'hold') + (b && `<b class="plus">+</b>${b}`); };
    const way: Action = rise < 0 ? 'down' : 'up';
    const body: Record<Lesson, () => string> = {
      gas: () => part(key('gas', 'hold'), 'Hold to drive'), ease: () => thumbs ? part(key('gas', 'let'), 'Let go for the bend') : part(key('gas', 'let'), 'Let go for the bend') + part(key('brake', 'hold'), 'or brake'),
      steer: () => part(key('steer', 'tap'), 'Steer'), fly: () => part(key('steer', 'tap'), 'Steer') + part(key('climb', 'tap'), 'Climb and dive'),
      climb: () => part(key(way, 'hold'), way === 'up' ? 'Climb to the ring' : this.copter ? 'Sink to the ring' : 'Dive to the ring'), stall: () => part(key('down', 'hold'), 'Dive to speed up'),
      drift: () => part(both('drift'), `<span class="say-start">Hold to drift</span><span class="say-hold">Keep holding</span><span class="say-go">Let go to boost!</span><span class="say-early">Hold it longer</span><span class="charge"><i></i><i></i><i></i>${FLAME}</span>`), line: () => part(key(side, 'tap'), 'Tap to line up'), bend: () => part(key(side, 'hold'), 'Hold to turn'), turn: () => part(both('drift'), 'Turn tighter'),
      boost: () => part(key('boost', 'hold'), 'Boost!'), gust: () => part(key('boost', 'tap'), 'Boost!'), lift: () => part(key('steer', 'tap'), 'Steer') + part(key('climb', 'tap'), 'Up and down'), hover: () => part(key('brake', 'hold'), 'Hold to hover'), land: () => part(LAND, 'Land straight for a boost'), rings: () => part(RING, 'Fly through the rings'), reset: () => part(key('reset', 'tap'), 'Back on track'), power: () => part(key('power', 'tap'), 'Use your power-up'),
    };
    const box = this.box = document.createElement('div'); box.className = `coach is-${n.id}`; box.dataset.step = n.step; box.setAttribute('role', 'status'); box.innerHTML = `<i class="tail"></i><i class="plate"></i>${body[n.id]()}<i class="tick only">${CHECK}</i>`;
    this.root.append(box); this.root.dataset.coach = n.id; this.keys = [...box.querySelectorAll<SVGElement>('.k')]; this.seen.clear();
    const to = thumbs && AT[n.id]; if (to && to !== '#t-gas' && n.id !== 'drift') this.beside(box, to); else if (touch) { this.between(box); if (to) this.light(to); }
  }
  /** Without a button to point at, the lowest place in the middle that no thumb control is using: someone may also be typing on a touch screen. */
  private between(box: HTMLElement) {
    const w = box.offsetWidth, h = box.offsetHeight, W = innerWidth, H = innerHeight, gap = 10, taken = [...document.querySelectorAll('.tbw, #stick i, .hud .map, .hud .tools')].map(e => e.getBoundingClientRect()).filter(r => r.width);
    let best = [(W - w) / 2, H - h - 14], cost = Infinity;
    for (let y = H - h - 14; y > H * .3; y -= 8) for (let x = 12; x <= W - w - 12; x += 8) {
      if (taken.some(r => x < r.right + gap && x + w > r.left - gap && y < r.bottom + gap && y + h > r.top - gap)) continue;
      const c = Math.abs(x + w / 2 - W / 2) * 1.5 + H - y; if (c < cost) { cost = c; best = [x, y]; }
    }
    Object.assign(box.style, { left: `${best[0]}px`, top: `${best[1]}px`, bottom: 'auto', translate: 'none' });
  }
  /** Finds room next to an on-screen control, clear of everything else, and points at it. */
  private beside(box: HTMLElement, sel: string) {
    const target = document.querySelector(sel), rect = (e: Element): Box => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }; if (!target?.getClientRects().length) return; box.classList.add('by');
    const t = rect(target.closest('.tbw') ?? target), r = t.w / 2, cx = t.x + r, cy = t.y + r, w = box.offsetWidth, h = box.offsetHeight, W = innerWidth, H = innerHeight;
    const inTheWay = [...document.querySelectorAll('.tbw, #stick i, .hud .info, .hud .dash, .hud .map, .hud .tools, .hud .call')].filter(e => !e.contains(target)).map(rect).concat({ x: W / 2 - 70, y: H * .4, w: 140, h: H * .35 }, t), spots: [number, number][] = [[cx - w / 2, cy - r - h - 14], [cx - r - w - 16, cy - h / 2]];
    for (const up of [0, 16, 34, 60, 90]) for (let x = cx - w / 2; x > cx - r - w * 1.2 - 60; x -= 10) spots.push([x, cy - r - h * .7 - up]);
    let best = [0, 0], cost = Infinity;
    for (const [x0, y0] of spots) {
      const x = Math.min(W - w - 12, Math.max(12, x0)), y = Math.min(H - h - 10, Math.max(10, y0));
      const c = inTheWay.reduce((sum, b) => sum + Math.max(0, Math.min(x + w, b.x + b.w) - Math.max(x, b.x)) * Math.max(0, Math.min(y + h, b.y + b.h) - Math.max(y, b.y)), 0) * 4 + Math.hypot(x + w / 2 - cx, y + h / 2 - cy) * .5; if (c < cost - .1) { cost = c; best = [x, y]; }
    }
    const [x, y] = best, ax = Math.min(x + w - 20, Math.max(x + 20, cx)), ay = Math.min(y + h - 16, Math.max(y + 16, cy)), len = Math.hypot(cx - ax, cy - ay) - r + 2;
    Object.assign(box.style, { left: `${x}px`, top: `${y}px` }); box.style.setProperty('--tx', `${ax - x}px`); box.style.setProperty('--ty', `${ay - y}px`); box.style.setProperty('--len', `${Math.max(0, len)}px`); box.style.setProperty('--turn', `${Math.atan2(cy - ay, cx - ax)}rad`);
    this.light(sel);
  }
  /** A ring of light round an on-screen control, in its own shape. */
  private light(sel: string) {
    const target = document.querySelector(sel), at = target?.closest('.tbw') ?? target; if (!at?.getClientRects().length) return; const t = at.getBoundingClientRect();
    const halo = this.halo = document.createElement('i'); halo.className = 'coach-halo'; Object.assign(halo.style, { left: `${t.x}px`, top: `${t.y}px`, width: `${t.width}px`, height: `${t.height}px`, borderRadius: getComputedStyle(at).borderRadius }); document.getElementById('touch')?.append(halo);
  }
  private clear(now = false) {
    const b = this.box; this.halo?.remove(); delete this.root.dataset.coach; this.shown = this.box = this.halo = undefined; if (!b) return; if (now) { b.remove(); return; }
    b.classList.add('out'); setTimeout(() => b.remove(), 200);
  }

  /** Keeps the picture in step with the player's own hands. */
  private put(k: string, v: string, f: (v: string) => void) { if (this.seen.get(k) !== v) { this.seen.set(k, v); f(v); } }
  private follow(n: Prompt, s: Sight, p: Player) {
    const box = this.box!, a = s.ask, down: Record<string, boolean> = { left: a.steer < -.3, right: a.steer > .3, up: a.pitch > .3, down: a.pitch < -.3, gas: a.gas, drift: a.drift, boost: a.boost, brake: a.brake, reset: a.reset, power: !!a.use };
    down.leftright = down.left || down.right; down.updown = down.up || down.down; let any = false;
    for (const k of this.keys) {
      const id = k.dataset.code ?? k.dataset.k!, on = k.dataset.code ? pressed(k.dataset.code) : !!down[id]; any ||= on; const stick = k.classList.contains('k-stick'); if (!stick) this.put(id, String(on), () => k.classList.toggle('down', on));
      else { const flat = /left|right/.test(id), v = flat ? a.steer : -a.pitch; this.put(id, v.toFixed(1), x => k.style.setProperty(flat ? '--x' : '--y', `${Number(x) * 5}px`)); }
    }
    this.put('live', String(any), () => box.classList.toggle('live', any));
    this.put('step', n.step, v => { box.dataset.step = v; });
    if (n.id === 'fly' || n.id === 'lift') this.put('parts', `${n.parts.steer}${n.parts.climb}`, () => [n.parts.steer, n.parts.climb].forEach((on, i) => box.querySelectorAll('.part')[i]?.classList.toggle('done', on)));
    if (n.id === 'drift' && 'stage' in p) { const f = p.drifting ? p.stage + p.stageFill : 0; this.put('charge', f.toFixed(2), () => box.querySelectorAll<HTMLElement>('.charge i').forEach((e, i) => e.style.setProperty('--f', Math.min(1, Math.max(0, f - i)).toFixed(2)))); }
    this.put('good', String(n.good), v => { if (v !== 'true') return; box.classList.add('good'); this.halo?.remove(); play.pick(); });
  }
}
