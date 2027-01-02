import * as THREE from 'three';
import { clamp } from '../path';
import { powerIcon } from '../pickups_art';
import type { Racer } from '../racers';
import { flies } from '../specs';

const at = new THREE.Vector3();
/** What a name needs to know of whoever it belongs to. */
export type Tagged = Pick<Racer, 'pos' | 'ram' | 'spec'> & { left: number; leg?: number };
/** How high over the middle of it the name floats: clear of a roof, of a rider's head, of a fin, of the rotor. */
const OVER = { car: 1.6, bike: 2.4, plane: 2.2, paper: 1.7, copter: 2.9 };
/** The names of friends over their vehicles, with a ram's head beside them for as long as they are out to hit somebody. */
export class Tags {
  private root = document.createElement('div'); private list: HTMLElement[];
  constructor(hud: HTMLElement, names: string[]) { this.root.className = 'tags'; this.root.setAttribute('aria-hidden', 'true'); this.root.dataset.bleed = ''; this.list = names.map(n => { const b = document.createElement('b'); b.textContent = n; b.insertAdjacentHTML('beforeend', powerIcon('ram')); b.hidden = true; b.dataset.bleed = ''; this.root.append(b); return b; }); hud.prepend(this.root); }
  /** `leg`: which of two legs this is. Whoever is on the other one has no name here. */
  tick(all: Tagged[], camera: THREE.PerspectiveCamera, leg?: number) {
    all.forEach((c, i) => {
      const e = this.list[i]; if (!e) return; const far = camera.position.distanceTo(c.pos), here = c.left === 1 && (leg === undefined || c.leg === undefined || c.leg === leg); at.copy(c.pos); at.y += OVER[c.spec.kind]; at.project(camera); const on = here && at.z < 1 && far > 4 && far < (flies(c.spec.kind) ? 170 : 130) && Math.abs(at.x) < 1.05 && Math.abs(at.y) < 1.05; if (e.hidden === on) e.hidden = !on; if (!on) return;
      const armed = c.ram > 0; if (e.classList.contains('armed') !== armed) e.classList.toggle('armed', armed);
      e.style.transform = `translate(${((at.x + 1) / 2 * innerWidth).toFixed(1)}px, ${((1 - at.y) / 2 * innerHeight).toFixed(1)}px) translate(-50%, -100%) scale(${clamp(1.25 - far / 110, .55, 1.1).toFixed(3)})`;
    });
  }
}
