import './intro.css';
import type * as THREE from 'three';
import { play } from '../audio';
import { Flyover, LENGTH } from '../flyover';
import { clamp } from '../path';
import type { Racer, World } from '../racers';
import { HOUSES, type RaceInfo } from '../races';
import { calm, overlay, ui } from './dom';
import { icon } from './icons';

const query = new URLSearchParams(location.search), /** Races shown since the page was opened. */ seen = new Set<string>();
/** Keys that mean something else: moving between buttons, sound, and the browser's own. */
const NOT = /^(Tab|KeyM|Meta|Control|Alt)/;

/** Shows a race before it starts: a flight along the course, then everyone on the grid, with its name in the corner. Any key, tap or gamepad button goes straight on to the countdown. */
export class Intro {
  private t = 0; private over = false; private root: HTMLElement; private fly: Flyover; private off = new AbortController(); /** Gamepad buttons that were down already. */ private held = true;
  /** The first time in a visit only, and never for tests that drive themselves, unless they ask for it. */
  static due(id: string) { const due = !seen.has(id) && !calm() && (!query.has('auto') || query.has('intro')); seen.add(id); return due; }
  constructor(race: RaceInfo, w: World, racers: Racer[]) {
    this.fly = new Flyover(race.id, w, racers); const rings = w.gates.filter(g => !g.gold).length;
    this.root = overlay('intro', `<div class="in-card" data-kind="${race.kind}"><h1 class="word">${race.title}</h1><p class="in-facts">${icon(race.kind)}<span>${w.laps > 1 ? `${w.laps} laps` : 'There and back'}</span>${race.then ? `<span class="in-then" data-kind="${race.then}">then ${icon(race.then)}</span>` : rings ? `<span>${rings} rings</span>` : ''}<span>${HOUSES[race.house].name}</span></p></div>
      <button class="btn alt small in-skip">Skip${icon('next')}</button>`);
    const on = { capture: true, signal: this.off.signal }, racing = () => document.body.dataset.screen === 'race', skip = () => { this.over = true; };
    this.root.querySelector('button')!.onclick = skip;
    addEventListener('keydown', e => {
      if (!this.root.isConnected) { this.off.abort(); return; } if (!racing() || e.repeat || NOT.test(e.code)) return;
      if (/^(Escape|KeyP|KeyR)$/.test(e.code)) e.stopPropagation(); // it skips, and does not pause or put the toy back on the track as well
      skip();
    }, on);
    addEventListener('pointerdown', e => { if (!this.root.isConnected) this.off.abort(); else if (racing() && !(e.target as Element).closest('.in-skip')) skip(); }, on);
  }
  /** Seconds until the countdown begins. */
  get left() { return LENGTH - this.t; }
  /** Where on the lap the camera is while it flies along the course. */
  get at() { return this.fly.at(this.t); }
  /** Returns false once it is over. */
  tick(dt: number) {
    const down = (navigator.getGamepads?.() ?? []).some(g => g?.connected && g.buttons.some(b => b.pressed)); if (down && !this.held) this.over = true; this.held = down;
    // The panels of the wipe still hide everything until they start to leave (wipe.ts).
    const cut = document.querySelector<HTMLElement>('.cut'); if (!this.over && cut && cut.style.pointerEvents !== 'none') return true;
    if (!this.t && !this.over) { this.root.classList.add('on'); play.sweep(); } this.t += dt; if (!this.over && this.t < LENGTH) return true;
    this.off.abort(); this.root.classList.add('out'); setTimeout(() => this.root.remove(), 260);
    for (const e of [...ui().querySelectorAll('.hud > :not(.pops)'), document.getElementById('touch')!]) e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320, easing: 'ease-out' });
    return false;
  }
  place(camera: THREE.PerspectiveCamera) { this.fly.place(camera, clamp(this.t, 0, LENGTH)); }
}

/** The start of a race: three toy lights drop in on their rods with the first number, one more goes on with each, and at Go all of them are green and are pulled up again. */
export function countdown(box: Element, word: string) {
  const n = Number(word) || 0; let e = box.querySelector<HTMLElement>('.start'); if (!e) { e = document.createElement('div'); e.className = 'start'; e.innerHTML = '<div class="st-rig" aria-hidden="true" data-bleed><i></i><i></i><i></i></div>'; box.append(e); play.lights(); }
  const root = e, b = document.createElement('b'); e.dataset.n = word === 'Go!' ? 'go' : String(n); e.querySelector('b')?.remove(); b.textContent = word; e.append(b); if (n) { setTimeout(() => play.lamp(3 - n), n === 3 ? 240 : 0); return; }
  setTimeout(() => root.classList.add('up'), 420); setTimeout(() => root.remove(), 900);
}
