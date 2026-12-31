import { Vector3, Vector4 } from 'three';
import { expect, it } from 'vitest';
import { daylight, vehicleSun, windowBeams } from '../src/daylight';

it('freezes the leaf pattern and keeps daylight in reduced motion', () => {
  const light = (t: number, motion: boolean) => daylight(new Vector4(), t, motion, 'living');
  expect(light(1, false)).toEqual(light(800, false));
  expect(light(1, false).z).toBe(1);
  expect(light(1, true)).not.toEqual(light(800, true));
  for (let t = 0; t < 300; t++) expect(Math.abs(light(t, true).z - 1)).toBeLessThan(.07);
  for (const room of ['cab', 'counter', 'freezer', 'balcony']) expect(daylight(new Vector4(), 2, true, room).w).toBe(0);
});

it('projects sunlight through either wall and ignores missing openings', () => {
  for (const sign of [-1, 1]) {
    const sun = new Vector3(2 * sign, 1, -.5).normalize();
    const [beam, missing] = windowBeams([{ wall: 100 * sign, y0: 10, y1: 110, z0: -60, z1: 0 }], sun);
    expect(beam.toArray()).toEqual([10, -5, 1.9 / 100, 1.9 / 60]);
    expect(missing.z).toBe(0);
  }
  expect(windowBeams([], new Vector3(0, 1, 0)).every(w => w.z === 0)).toBe(true);
});

it('preserves gentle light and rolls off stronger window highlights', () => {
  expect(vehicleSun(7, 1)).toBe(1);
  const sewing = 21 * 1.5 * vehicleSun(21, 1.5), garage = 46 * 2.4 * vehicleSun(46, 2.4);
  expect(garage).toBeGreaterThan(sewing);
  expect(garage).toBeLessThan(21);
});
