import { describe, expect, it } from 'vitest';
import { mark, practice } from './practice';
import { PlayerCar } from '../src/car';
import { noControls } from '../src/racers';
import { SPECS } from '../src/specs';

const w = practice(false), cars = SPECS.filter(s => s.kind === 'car'), DT = 1 / 60;

describe('leaving the road', () => {
  it('lets a car onto the table and leads it back without skipping the lap', () => {
    const p = new PlayerCar(cars[1], w, true), ev: string[] = []; p.onEvent = e => ev.push(e); p.v = 40; p.progress = mark(w, -30, 60);
    let t = 0; while (!p.offRoad && t < 3) p.update(DT, t += DT, { ...noControls(), steer: -1 });
    expect(ev).toContain('off'); const left = p.progress; expect(p.surface).toBe('table');
    for (let e = t + 1.5; t < e;) p.update(DT, t += DT, noControls());
    expect(ev).toContain('back'); expect(p.offRoad).toBe(false); expect(p.lap).toBe(0); expect(p.progress - left).toBeGreaterThan(20); expect(p.progress - left).toBeLessThan(70);
  });
});

describe('steering', () => {
  it('slides rather than spins when a drift is held', () => {
    for (const spec of cars) for (const side of [-1, 1]) for (const drift of [false, true]) {
      const c = new PlayerCar(spec, w, true); c.progress = mark(w, -30, 60); c.v = 36; let worst = 0;
      for (let t = 0; t < 1.2 && !c.offRoad; t += DT) { c.update(DT, t, { ...noControls(), steer: side, drift }); worst = Math.max(worst, Math.abs(c.h)); }
      expect(worst).toBeGreaterThan(.3); expect(worst).toBeLessThan(1.2);
    }
  });
});
