import { Color, type Mesh, type ShaderMaterial, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { BAY, HOMING, LAMPS, NEONS, SHORE, SIZES, SPLASHES, flakes } from '../src/climate/shore';
import { type Bird, FLUTTER, birdAt } from '../src/climate/shore_air';
import type { Layout } from '../src/layout';
import type { World } from '../src/racers';
import { LIGHTHOUSE, SEA } from '../src/races/_town';
import { layout as airmail } from '../src/races/airmail';
import { layout as balcony } from '../src/races/balcony';
import * as final from '../src/races/final';
import * as games from '../src/races/games';
import * as garden from '../src/races/garden';
import { layout as lighthouse } from '../src/races/lighthouse';
import { layout as pool } from '../src/races/pool';
import { layout as rooftops } from '../src/races/rooftops';

const PLACES: Layout[] = [garden.layout(), pool(), balcony(), games.layout(), final.layout(), rooftops(), airmail(), lighthouse()];
const make = (layout: Layout, lite = false) => SHORE[layout.id]({ layout, level: 1, exposure: 1, sun: new Vector3(1, .3, .2), sunColor: new Color(), lite });
/** How near a point comes to the course line or to the middle of a hoop. */
const near = (w: World, [x, y, z]: number[]) => { const p = new Vector3(x, y, z); return Math.min(...w.path.pos.map(q => q.distanceTo(p)), ...(w.gates ?? []).map(g => g.pos.distanceTo(p) - g.r)); };

it('has something for all eight places, in at most two meshes each, and nothing on the weakest devices', () => {
  expect(Object.keys(SHORE).sort()).toEqual(PLACES.map(l => l.id).sort());
  for (const l of PLACES) { expect(make(l, true), l.id).toBeUndefined(); const c = make(l)!; expect(c.shade ?? c.add, l.id).toBeDefined(); expect(c.add?.length ?? 0, l.id).toBeLessThanOrEqual(2); c.release?.(); }
});

it('stands still for people who asked for less motion', () => {
  for (const l of PLACES) { const c = make(l)!, clocks = [...Object.values(c.shade?.uniforms ?? {}), ...(c.add ?? []).flatMap(m => Object.values(((m as Mesh).material as ShaderMaterial).uniforms))], now = () => JSON.stringify(clocks.map(u => typeof u.value === 'number' ? u.value : 0));
    c.tick!(3, false, true); const a = now(); c.tick!(90, false, true); expect(now(), l.id).toBe(a); c.tick!(90, true, true); expect(now(), l.id).not.toBe(a); }
});

it('knows the sizes the races have', () => {
  expect(SIZES.glass).toEqual({ x: garden.X, z: garden.Z }); expect(SIZES.table).toEqual({ ...final.TABLE, y: final.T }); expect(SIZES.party).toEqual({ x: final.ROOM.x, z: final.ROOM.z });
  expect(SIZES.cabs).toEqual(games.CABS); expect(SIZES.rock).toEqual({ x: LIGHTHOUSE.x, z: LIGHTHOUSE.z, sea: SEA });
  for (const [[x, y, z], , far] of NEONS) { expect(Math.abs(x)).toBeLessThan(games.ROOM.x); expect(Math.abs(z)).toBeLessThan(games.ROOM.z); expect(y).toBeLessThan(games.ROOM.y); expect(far).toBeLessThan(45); }
  expect(LAMPS.length).toBe(3);
});

it('keeps the birds well away from course and hoops', () => {
  const least = (l: Layout, birds: Bird[]) => { let d = 1e9; for (const b of birds) for (let k = 0; k < 90; k++) d = Math.min(d, near(l.world, birdAt(b, Math.abs(b.time) * k / 90)) - b.wide / 2); return d; };
  expect(least(PLACES[2], BAY)).toBeGreaterThan(40); expect(least(PLACES[5], HOMING)).toBeGreaterThan(50);
});

it('lets no confetti fall on the road, in the way of the planes or into the cake', () => {
  const l = final.layout(), all = flakes([l.world, l.next!], 190); expect(all.length).toBe(190); expect(all).toEqual(flakes([l.world, l.next!], 190));
  for (const f of all) { for (const w of [l.world, l.next!]) for (const p of w.path.pos) expect(Math.hypot(p.x - f.x, p.z - f.z)).toBeGreaterThan(8); expect(f.top).toBeLessThan(final.ROOM.y); expect(Math.abs(f.x) + FLUTTER).toBeLessThan(final.ROOM.x); expect(Math.abs(f.z) + FLUTTER).toBeLessThan(final.ROOM.z); }
});

it('breaks the waves below the course round the lighthouse', () => {
  for (const s of SPLASHES) for (const y of [0, s.high]) expect(near(PLACES[7].world, [s.at[0], s.at[1] + y, s.at[2]])).toBeGreaterThan(20);
});
