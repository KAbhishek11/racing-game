import './marker.css';
import * as THREE from 'three';
import { clamp, damp } from '../path';
import type { PlayerPlane } from '../plane';
import { gatePos } from '../racers';
import { calm } from './dom';

/** Where the marker goes on a screen w by h, in pixels from the top left. */
export interface Spot { /** On the picture: frame it there. Otherwise point to it from the edge. */ seen: boolean; x: number; y: number; /** Half the size of the hoop on screen. */ size: number; /** Which way the arrow points, clockwise from right. */ turn: number }
/** The oval that arrows run along: inside the panels in the corners and, on a phone, inside the thumb controls. */
export function track(w: number, h: number, thumbs: boolean) {
  const tall = h > w; return tall ? { x: w / 2, y: h * .42, rx: w / 2 - 46, ry: h * .19 } : { x: w / 2, y: h * (thumbs ? .48 : .46), rx: thumbs ? Math.max(90, w / 2 - 165) : w * .4, ry: h * (thumbs ? .27 : .29) };
}
const q = new THREE.Vector3();
/** Finds a hoop of radius r on the screen. The camera's matrices have to be up to date. `was`: seen last time, which gives it a little leeway so it does not flicker at the edge. */
export function spot(at: THREE.Vector3, r: number, camera: THREE.PerspectiveCamera, w: number, h: number, thumbs: boolean, was = false): Spot {
  q.copy(at).applyMatrix4(camera.matrixWorldInverse); const deep = -q.z, k = h / 2 / Math.tan(camera.fov * Math.PI / 360), room = was ? .95 : .88;
  if (deep > 1) { const x = q.x / deep * k, y = -q.y / deep * k; if (Math.abs(x) < w / 2 * room && Math.abs(y) < h / 2 * room) return { seen: true, x: w / 2 + x, y: h / 2 + y, size: r / deep * k, turn: 0 }; }
  // Behind, how high it is says little: what helps is which way round to turn.
  let x = q.x, y = -q.y; if (deep < 0) { y *= .35; x += (Math.sign(x) || 1) * -deep * .5; } if (Math.hypot(x, y) < 1e-4) x = 1;
  const o = track(w, h, thumbs), a = Math.atan2(y, x); return { seen: false, x: o.x + Math.cos(a) * o.rx, y: o.y + Math.sin(a) * o.ry, size: 0, turn: a };
}

const at = new THREE.Vector3(), SMALL = 15;
/** Frames the next hoop, through whatever is in the way, and points to it when it is off the screen. */
export class Marker {
  private root = document.createElement('div'); private frame: HTMLElement; private corners: HTMLElement[]; private arrow: HTMLElement; private label: HTMLElement; private last = new Map<string, string>();
  private gate = -1; private pop = 0; private seen = false; private show = 0; private lost = 0;
  constructor(hud: HTMLElement, private thumbs: boolean) {
    this.root.className = 'mark'; this.root.dataset.bleed = ''; this.root.setAttribute('aria-hidden', 'true');
    this.root.innerHTML = '<div class="m-at"><i></i><i></i><i></i><i></i><b></b></div><div class="m-to"><svg viewBox="0 0 48 48"><path d="M15 7l19 17-19 17"/></svg></div>';
    this.frame = this.root.querySelector('.m-at')!; this.corners = [...this.frame.querySelectorAll('i')]; this.label = this.frame.querySelector('b')!; this.arrow = this.root.querySelector('.m-to')!; hud.prepend(this.root);
  }
  private put(k: string, v: string, f: (v: string) => void) { if (this.last.get(k) !== v) { this.last.set(k, v); f(v); } }

  tick(dt: number, p: PlayerPlane, camera: THREE.PerspectiveCamera, time: number) {
    const w = p.world, n = w.gates.length; if (!n || p.finish) { this.put('on', 'none', v => { this.root.style.display = v; }); return; }
    this.put('on', 'block', v => { this.root.style.display = v; });
    if (p.nextGate !== this.gate) { this.gate = p.nextGate; this.pop = calm() ? 0 : 1; this.show = 0; }
    const g = w.gates[p.nextGate % n], W = innerWidth, H = innerHeight; gatePos(g, time, at); camera.updateMatrixWorld();
    const far = at.distanceTo(p.pos), s = spot(at, g.r, camera, W, H, this.thumbs, this.seen);
    this.lost = s.seen ? 0 : this.lost + dt; this.seen = s.seen; this.pop = Math.max(0, this.pop - dt * 4);
    const near = clamp((far - 14) / 22, 0, 1), pointing = !s.seen && this.lost > .12 && far > 12; this.show += ((s.seen ? near : pointing ? 1 : 0) - this.show) * damp(12, dt);

    this.put('a', (s.seen ? this.show : 0).toFixed(2), v => { this.frame.style.opacity = v; }); this.put('b', (pointing ? this.show : 0).toFixed(2), v => { this.arrow.style.opacity = v; });
    if (s.seen) {
      const half = clamp(s.size * (1.04 + .16 * near) + 4, SMALL, H * .46) * (1 + this.pop * this.pop * .7);
      this.put('at', `${s.x.toFixed(1)}px,${s.y.toFixed(1)}px`, v => { this.frame.style.transform = `translate(${v})`; });
      this.put('half', half.toFixed(1), v => { this.corners.forEach((c, i) => { c.style.transform = `translate(${i % 3 ? v : -v}px,${i > 1 ? v : -v}px) rotate(${i * 90}deg)`; }); });
      this.put('say', `translate(-50%,${(s.y - half < 40 ? half + 7 : -half - 23).toFixed(1)}px)`, v => { this.label.style.transform = v; }); // above, as the plane is mostly just below
      this.put('far', `${Math.max(5, Math.round(far / 5) * 5)} cm`, v => { this.label.textContent = v; });
    } else if (pointing) this.put('to', `translate(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px) rotate(${s.turn.toFixed(2)}rad)`, v => { this.arrow.style.transform = v; });
  }
}
