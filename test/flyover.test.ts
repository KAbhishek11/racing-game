/** The camera's way before a race: nothing may be in its path or fill the picture, everyone on the grid has to be seen, and it has to arrive exactly where the race view is. */
import { describe, expect, it } from 'vitest';
import { PerspectiveCamera, Quaternion } from 'three';
import { chase, chaseState } from '../src/camera';
import { makeField } from '../src/field';
import { Flyover, GRID, LENGTH, SHOTS, SWEEP } from '../src/flyover';
import { V } from '../src/path';
import { RACES } from '../src/races';
import { flies, starters } from '../src/specs';
import { gapTo, sweep } from '../src/stars';
import { blocked } from './people';

const DT = 1 / 60, SCREENS = { desk: 1280 / 720, phone: 844 / 390, upright: 390 / 844 };

describe('the flight over the course before a race', () => {
  it('has a chosen stretch for every race', () => { expect(Object.keys(SHOTS).sort()).toEqual(RACES.map(r => r.id).sort()); });
  it.each(RACES.map(r => [r.id, r] as const))('is clear, shows everyone, and ends in the race view: %s', async (id, race) => {
    const w = (await race.load()).layout().world, path = w.path, air = flies(w.kind), solid = [...w.colliders, ...sweep(w)], [mine, ...rivals] = starters(w.kind), q = V(), was = V(), turned = new Quaternion();
    for (const [name, aspect] of Object.entries(SCREENS)) {
      const { racers, player } = makeField(mine, rivals, w), c = new PerspectiveCamera(60, aspect, .3, 2400), cam = chaseState(), fly = new Flyover(id, w, racers), shown = racers.map(() => 0); let quick = 0, turn = 0, frames = 0, dark = 0;
      const stand = () => chase(c, cam, player, w, { dt: DT, now: 0, intro: 1, shake: 0, time: 0 }); for (let i = 0; i < 90; i++) stand();
      for (let t = 0; t <= LENGTH; t += DT) {
        stand(); fly.place(c, t); c.updateMatrixWorld(); const at = `${name}, ${t.toFixed(2)} s`;
        // The lens is .3 in front of the camera, and its corners a little further out.
        for (const s of solid) expect(gapTo(c.position, s), at).toBeGreaterThan(.9); for (const r of racers) expect(c.position.distanceTo(r.pos), at).toBeGreaterThan(air ? 5 : 3.8);
        // Not through a road either, neither the one it follows nor one that crosses.
        if (!air) for (let i = 0; i < path.n; i++) { const y = c.position.y - path.pos[i].y; if (y < .8 && y > -1.5) expect(Math.hypot(c.position.x - path.pos[i].x, c.position.z - path.pos[i].z), at).toBeGreaterThan(path.hw[i] * .5); }
        if (t < SWEEP) { if (blocked(w, c.position, q.copy(c.position).add(V(0, 0, -6).applyQuaternion(c.quaternion)))) dark++; }
        else {
          racers.forEach((r, i) => { q.copy(r.pos).project(c); if (q.z < 1 && Math.abs(q.x) < .85 && Math.abs(q.y) < .85 && !blocked(w, c.position, q.copy(r.pos).add(V(0, .5)))) shown[i]++; }); frames++;
          if (t > SWEEP + DT * 1.5) { quick = Math.max(quick, c.position.distanceTo(was)); turn = Math.max(turn, turned.angleTo(c.quaternion)); } was.copy(c.position); turned.copy(c.quaternion);
        }
      }
      expect(dark, `${name}: frames with something right in front`).toBeLessThan(6); expect(quick / DT, `${name}: speed past the grid`).toBeLessThan(45); expect(turn / DT * 57.3, `${name}: turning`).toBeLessThan(200);
      shown.forEach((n, i) => expect(n * DT, `${name}: seconds racer ${i} is seen`).toBeGreaterThan(name === 'upright' ? .25 : .5)); expect(frames * DT).toBeCloseTo(GRID, 1);
      stand(); const p = c.position.clone(), o = c.quaternion.clone(), f = c.fov; fly.place(c, LENGTH); expect(c.position.distanceTo(p)).toBeLessThan(1e-6); expect(o.angleTo(c.quaternion)).toBeLessThan(1e-3); expect(c.fov).toBeCloseTo(f, 4);
    }
  }, 60000);
});
