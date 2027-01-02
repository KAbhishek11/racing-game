import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { Sparks } from '../src/fx';
import { PowerFx, gone } from '../src/pickups_fx';
import type { Pocket } from '../src/power';
import type { Racer } from '../src/racers';
import type { Model } from '../src/vehicles';

const model = () => { const root = new THREE.Group(); root.add(new THREE.Mesh(new THREE.BoxGeometry(2, 1, 3).translate(0, .5, 0), new THREE.MeshStandardMaterial())); return { root } as unknown as Model; };
const racer = (z: number, more = {}) => ({ pos: new THREE.Vector3(0, 0, z), quat: new THREE.Quaternion(), progress: -z, rush: 0, ram: 0, finish: 0, world: { kind: 'car' }, ...more }) as unknown as Racer & { leg?: number };
function field(everybody: boolean, zs = [0, 10, -30]) {
  const racers = zs.map(z => racer(z)), models = zs.map(model), fx = new PowerFx(models, everybody), pocket = {} as Pocket, sparks = { emit() {} } as unknown as Sparks; racers.forEach((r, i) => models[i].root.position.copy(r.pos));
  return { fx, racers, models, run: (s: number, leg?: number) => { for (let t = 0; t < s - 1e-6; t += 1 / 60) fx.tick(1 / 60, t, racers, models, pocket, sparks, leg); }, seen: () => fx.group.children.filter(o => o.visible).length };
}

describe('power-ups at work, as seen by everybody', () => {
  it('alone, shows nothing of a rival but what it suffers, and makes no more than it needs', () => {
    const a = field(false), b = field(true); expect(a.fx.group.children.length).toBe(8); expect(b.fx.group.children.length).toBeGreaterThan(8); a.racers[1].ram = a.racers[1].rush = 5; a.run(.5); expect(a.seen()).toBe(0); expect(a.fx.danger).toBeUndefined();
    a.fx.fling(a.racers[1], a.racers[0]); a.run(.1); expect(a.seen()).toBe(0);
  });
  it('shows the flames and the horns of a friend, and takes them away with the friend', () => {
    const f = field(true); f.racers[2].rush = f.racers[2].ram = 1; f.run(.5); expect(f.seen()).toBe(2); f.models[2].root.visible = false; f.run(.1); expect(f.seen()).toBe(0); f.models[2].root.visible = true; f.racers[2].leg = 1; f.run(.1, 0); expect(f.seen()).toBe(0); f.run(.1, 1); expect(f.seen()).toBe(2);
    expect(gone({ left: .5 } as unknown as Racer)).toBe(true); expect(gone(f.racers[0], 0)).toBe(false);
  });
  it('shows the player glued and dizzy as well', () => { const f = field(true); f.racers[0].woe = { kind: 'glue', t: 1, side: 1 }; f.run(.02); expect(f.seen()).toBe(1); f.racers[0].woe = { kind: 'knock', t: 1, side: 1 }; f.run(.02); expect(f.seen()).toBe(1); });
  it('flies glue from one to the other, and warns only whom it is meant for', () => {
    const f = field(true); f.fx.fling(f.racers[2], f.racers[0]); f.run(.1); expect(f.seen()).toBe(1); expect(f.fx.danger).toBe('glue'); f.run(.4); expect(f.seen()).toBe(0); expect(f.fx.danger).toBeUndefined(); f.fx.fling(f.racers[2], f.racers[1]); f.run(.1); expect(f.seen()).toBe(1); expect(f.fx.danger).toBeUndefined();
  });
  it('warns of a ram close behind, not of one ahead or far off, and does not flicker at the edge', () => {
    const f = field(true), r = f.racers[1]; f.racers[2].ram = 1; f.run(.1); expect(f.fx.danger).toBeUndefined(); r.ram = 1; f.run(.1); expect(f.fx.danger).toBe('ram'); const put = (z: number) => { r.pos.z = z; (r as { progress: number }).progress = -z; f.run(.04); return f.fx.danger; };
    expect(put(28)).toBe('ram'); expect(put(34)).toBeUndefined(); expect(put(28)).toBeUndefined(); expect(put(20)).toBe('ram'); f.racers[0].finish = 60; f.run(.02); expect(f.fx.danger).toBeUndefined();
  });
  it('blows two gales at once, each from whoever let it go', () => { const f = field(true); f.fx.gale(f.racers[1]); f.fx.gale(f.racers[2]); f.run(.1); expect(f.seen()).toBe(2); f.fx.gale(f.racers[0]); f.run(.1); expect(f.seen()).toBe(2); f.run(1); expect(f.seen()).toBe(0); });
});
