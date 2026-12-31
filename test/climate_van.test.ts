import { Color, Mesh, ShaderMaterial, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { OPENING, along, clear, outside, pattern } from '../src/climate/van_air';
import { VAN } from '../src/climate/van';
import { mist } from '../src/climate/van_freezer';
import { LID, TUBS, dust, wisps } from '../src/climate/van_warm';
import type { Layout } from '../src/layout';
import { CHEST } from '../src/races/_van';
import { layout as cab } from '../src/races/cab';
import * as counter from '../src/races/counter';
import * as freezer from '../src/races/freezer';

const setting = (layout: Layout, lite = false) => ({ layout, level: 1, exposure: 1, sun: new Vector3(1, .3, .2), sunColor: new Color(), lite });

it('keeps the mist in the freezer and the crystals within its walls', () => {
  const all = mist(freezer.layout()), still = all.filter(p => p.kind === 'mist'); expect(still.length).toBeGreaterThan(80); expect(all.length).toBeLessThan(420);
  expect(all).toEqual(mist(freezer.layout()));
  for (const p of still) { expect(outside(p.at[0], p.at[2])).toBeLessThan(0); expect(p.at[1]).toBeGreaterThan(freezer.SNOW); }
  for (const p of all.filter(p => p.kind === 'glint')) { expect(outside(p.at[0], p.at[2])).toBeLessThan(-3); expect(p.at[1]).toBeLessThan(CHEST.rim + 5); }
});

it('spills outwards over the rim and downwards', () => {
  const spill = mist(freezer.layout()).filter(p => p.kind === 'spill'); expect(spill.length).toBeGreaterThan(40);
  for (const p of spill) { const a = along(p, 0), b = along(p, 1); expect(b.y).toBeLessThan(a.y); expect(b.y).toBeGreaterThan(p.low! - 1); if (p.at[0] < CHEST.x1) expect(outside(b.x, b.z)).toBeGreaterThan(outside(a.x, a.z)); }
});

it('leaves both roads free at the height of rider and camera', () => {
  for (const [l, list] of [[freezer.layout(), mist(freezer.layout())], [counter.layout(), wisps(counter.layout())]] as const) for (const p of list) if (p.kind !== 'glint') expect(clear(p, l.world.path)).toBe(true);
});

it('knows where the races have put snow, lid and tubs', () => {
  expect(CHEST.inner.floor + 14).toBe(freezer.SNOW); expect(LID).toBe(counter.LID.y); expect(TUBS).toEqual(counter.TUBS.map(t => t.slice(0, 4)));
  for (const [x, z] of [[103, -12], [98, 13]]) expect(freezer.PROPS.some(p => p.id === 'tub' && p.cyl![0] === x && p.cyl![1] === z)).toBe(true);
});

it('draws little: one or two meshes, and only the haze of the freezer on the weakest devices', () => {
  const load = (l: Layout) => (VAN[l.id](setting(l))!.add ?? []).length; expect([load(freezer.layout()), load(counter.layout()), load(cab())]).toEqual([1, 1, 2]); expect(dust().length).toBeLessThan(150);
  const low = VAN.freezer(setting(freezer.layout(), true))!; expect(low.add).toBeUndefined(); expect(low.shade!.haze).not.toContain('uTile'); expect(low.shade!.haze).not.toContain('POOL');
  expect(VAN.counter(setting(counter.layout(), true))).toBeUndefined(); expect(VAN.cab(setting(cab(), true))).toBeUndefined(); expect(pattern().image.width).toBeLessThanOrEqual(256); expect(OPENING).not.toContain('NaN');
});

it('stands still for those who asked for less motion, with everything there', () => {
  const c = VAN.freezer(setting(freezer.layout()))!, m = (c.add![0] as Mesh).material as ShaderMaterial, at = () => m.uniforms.t.value; c.tick!(5, false, true); const a = at(); c.tick!(90, false, true); expect(at()).toBe(a); expect(a).toBeGreaterThan(0);
  c.tick!(91, true, true); expect(at()).toBe(91); c.tick!(95, false, true); expect(at()).toBe(91);
});
